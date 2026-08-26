import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/saas/password";
import { hashToken, newResetToken } from "@/lib/saas/billing";
import { queueEmail, trackFunnelEvent } from "@/lib/saas/email";
import { writeAudit, captureBackendError } from "@/lib/saas/audit";
import {
  RATE_LIMITS,
  clientKeyFromRequest,
  rateLimit,
  rateLimitHeaders,
} from "@/lib/saas/rate-limit";

const requestSchema = z.object({
  email: z.string().email(),
});

/** Request reset — always returns ok to avoid email enumeration. */
export async function POST(req: Request) {
  const limited = rateLimit(
    clientKeyFromRequest(req, "auth.forgot"),
    RATE_LIMITS.forgotPassword.limit,
    RATE_LIMITS.forgotPassword.windowMs,
  );
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many reset requests. Try again later." },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }

  try {
    const parsed = requestSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ ok: true });
    }
    const email = parsed.data.email.toLowerCase().trim();
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      const { raw, hash } = newResetToken();
      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: hash,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });
      const base =
        process.env.APP_BASE_URL?.replace(/\/$/, "") ?? "http://localhost:3000";
      const link = `${base}/reset-password?token=${raw}`;
      await queueEmail({
        toEmail: user.email,
        template: "password_reset",
        subject: "Reset your RupeeRisk password",
        bodyText: [
          `Hi ${user.username},`,
          "",
          "Reset your password (link expires in 1 hour):",
          link,
          "",
          "If you did not ask for this, ignore this email.",
        ].join("\n"),
        meta: { userId: user.id },
      });
      await writeAudit({ userId: user.id, action: "PASSWORD_RESET_REQUESTED" });
      await trackFunnelEvent({ event: "password_reset_requested", userId: user.id });
    }
    return NextResponse.json({
      ok: true,
      message: "If that email exists, a reset link was queued.",
    });
  } catch (err) {
    await captureBackendError("auth.forgot-password", err);
    return NextResponse.json({ ok: true });
  }
}

const resetSchema = z.object({
  token: z.string().min(20),
  password: z.string().min(8).max(128),
});

/** Complete reset with token from email. */
export async function PUT(req: Request) {
  const limited = rateLimit(
    clientKeyFromRequest(req, "auth.reset"),
    RATE_LIMITS.resetPassword.limit,
    RATE_LIMITS.resetPassword.windowMs,
  );
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many reset attempts. Try again later." },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }

  try {
    const parsed = resetSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid reset payload" }, { status: 400 });
    }
    const tokenHash = hashToken(parsed.data.token);
    const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
    if (!row || row.usedAt || row.expiresAt < new Date()) {
      return NextResponse.json({ error: "Reset link invalid or expired" }, { status: 400 });
    }
    const passwordHash = await hashPassword(parsed.data.password);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: row.userId },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: row.id },
        data: { usedAt: new Date() },
      }),
    ]);
    await writeAudit({ userId: row.userId, action: "PASSWORD_RESET_COMPLETED" });
    await trackFunnelEvent({ event: "password_reset_completed", userId: row.userId });
    return NextResponse.json({ ok: true });
  } catch (err) {
    await captureBackendError("auth.reset-password", err);
    return NextResponse.json({ error: "Reset failed" }, { status: 500 });
  }
}

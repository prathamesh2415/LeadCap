import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/saas/password";
import {
  applySessionCookie,
  clientIpFromHeaders,
  maskIp,
  signSession,
} from "@/lib/saas/session";
import { enforceIpLimit } from "@/lib/saas/ip-gate";
import { writeAudit, captureBackendError, writeSystemEvent } from "@/lib/saas/audit";
import { PLAN } from "@/lib/saas/constants";
import { SystemEventLevel } from "@prisma/client";
import {
  RATE_LIMITS,
  clientKeyFromRequest,
  rateLimit,
  rateLimitHeaders,
} from "@/lib/saas/rate-limit";

const bodySchema = z.object({
  email: z.string().email().max(255),
  username: z
    .string()
    .min(3)
    .max(32)
    .regex(/^[a-zA-Z0-9_]+$/, "Username: letters, numbers, underscore only"),
  password: z.string().min(8).max(128),
  name: z.string().max(120).optional(),
});

export async function POST(req: Request) {
  const limited = rateLimit(
    clientKeyFromRequest(req, "auth.signup"),
    RATE_LIMITS.signup.limit,
    RATE_LIMITS.signup.windowMs,
  );
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many signup attempts. Try again later." },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }

  try {
    const json = await req.json();
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const username = parsed.data.username.toLowerCase().trim();
    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { username }] },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Email or username already registered" },
        { status: 409 },
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await prisma.user.create({
      data: {
        email,
        username,
        passwordHash,
        name: parsed.data.name?.trim() || null,
        subscription: {
          create: {
            status: "NONE",
            planCode: PLAN.code,
            amountInr: 99,
          },
        },
      },
    });

    const ip = clientIpFromHeaders(req.headers);
    await enforceIpLimit(user.id, ip, req.headers.get("user-agent"));
    await writeAudit({
      userId: user.id,
      action: "SIGNUP",
      ipHint: maskIp(ip),
      meta: { email, username },
    });
    await writeSystemEvent({
      level: SystemEventLevel.INFO,
      source: "auth.signup",
      message: "New user registered",
      userId: user.id,
      meta: { email, username },
    });

    const token = await signSession({
      sub: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      subscribed: false,
      subExp: null,
    });
    const res = NextResponse.json({
      ok: true,
      user: { id: user.id, email: user.email, username: user.username },
      subscribed: false,
      next: "/subscribe",
    });
    return applySessionCookie(res, token);
  } catch (err) {
    await captureBackendError("auth.signup", err);
    return NextResponse.json({ error: "Signup failed" }, { status: 500 });
  }
}

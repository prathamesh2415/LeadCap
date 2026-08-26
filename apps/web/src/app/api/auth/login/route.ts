import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, withDbRetry } from "@/lib/db";
import { verifyPassword } from "@/lib/saas/password";
import {
  applySessionCookie,
  clientIpFromHeaders,
  maskIp,
  signSession,
  subscriptionClaims,
} from "@/lib/saas/session";
import { enforceIpLimit } from "@/lib/saas/ip-gate";
import { isSubscriptionActive } from "@/lib/saas/subscription";
import {
  writeAudit,
  writeLoginAttempt,
  writeSystemEvent,
  captureBackendError,
} from "@/lib/saas/audit";
import { SystemEventLevel } from "@prisma/client";
import {
  RATE_LIMITS,
  clientKeyFromRequest,
  rateLimit,
  rateLimitHeaders,
} from "@/lib/saas/rate-limit";

const bodySchema = z.object({
  login: z.string().min(3).max(255),
  password: z.string().min(8).max(128),
});

export async function POST(req: Request) {
  const ip = clientIpFromHeaders(req.headers);
  const ua = req.headers.get("user-agent");

  const limited = rateLimit(
    clientKeyFromRequest(req, "auth.login"),
    RATE_LIMITS.login.limit,
    RATE_LIMITS.login.windowMs,
  );
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many login attempts. Try again later." },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }

  try {
    if (!process.env.DATABASE_URL?.trim()) {
      return NextResponse.json(
        { error: "DATABASE_URL is not set on the server (Vercel env)." },
        { status: 503 },
      );
    }
    if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
      return NextResponse.json(
        { error: "AUTH_SECRET is missing or too short (need 32+ characters in Vercel env)." },
        { status: 503 },
      );
    }
    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) {
      await writeLoginAttempt({
        login: "invalid",
        success: false,
        reason: "INVALID_PAYLOAD",
        ipHint: maskIp(ip),
        userAgent: ua,
      });
      return NextResponse.json({ error: "Invalid credentials" }, { status: 400 });
    }

    const login = parsed.data.login.trim().toLowerCase();
    const user = await withDbRetry(() =>
      prisma.user.findFirst({
        where: {
          OR: [{ email: login }, { username: login }],
        },
        include: { subscription: true },
      }),
    );

    if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
      await writeLoginAttempt({
        login,
        success: false,
        userId: user?.id,
        reason: "BAD_CREDENTIALS",
        ipHint: maskIp(ip),
        userAgent: ua,
      });
      return NextResponse.json({ error: "Invalid username/email or password" }, { status: 401 });
    }

    if (!user.isActive) {
      await writeLoginAttempt({
        login,
        success: false,
        userId: user.id,
        reason: "ACCOUNT_DISABLED",
        ipHint: maskIp(ip),
        userAgent: ua,
      });
      return NextResponse.json({ error: "Account disabled" }, { status: 403 });
    }

    const ipGate = await enforceIpLimit(user.id, ip, ua);
    if (!ipGate.ok) {
      await writeLoginAttempt({
        login,
        success: false,
        userId: user.id,
        reason: "IP_LIMIT",
        ipHint: maskIp(ip),
        userAgent: ua,
      });
      await writeAudit({
        userId: user.id,
        action: "LOGIN_BLOCKED_IP",
        ipHint: maskIp(ip),
        meta: { bound: ipGate.bound },
      });
      return NextResponse.json(
        {
          error:
            "Sign-in blocked on this network. Use a usual device, or clear registered devices in Settings after signing in.",
          code: "IP_LIMIT",
        },
        { status: 403 },
      );
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await writeLoginAttempt({
      login,
      success: true,
      userId: user.id,
      ipHint: maskIp(ip),
      userAgent: ua,
    });
    await writeAudit({
      userId: user.id,
      action: "LOGIN",
      ipHint: maskIp(ip),
    });

    const subscribed = isSubscriptionActive(user.subscription);
    const claims = subscriptionClaims(user.subscription);
    const token = await signSession({
      sub: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      ...claims,
    });

    const res = NextResponse.json({
      ok: true,
      user: { id: user.id, email: user.email, username: user.username },
      subscribed,
      next: subscribed ? "/today" : "/subscribe",
    });
    return applySessionCookie(res, token);
  } catch (err) {
    const dbDown =
      err instanceof Error &&
      /P1001|P1000|P1017|Can't reach|Authentication failed|Environment variable not found|DATABASE_URL/i.test(
        err.message,
      );
    await captureBackendError("auth.login", err);
    await writeSystemEvent({
      level: SystemEventLevel.ERROR,
      source: "auth.login",
      message: "Login route crashed",
      meta: { ipHint: maskIp(ip) },
    }).catch(() => undefined);
    return NextResponse.json(
      {
        error: dbDown
          ? "Database is not connected on this host. Set DATABASE_URL (Neon) and AUTH_SECRET in Vercel, then run db:deploy and db:seed."
          : "Login failed",
      },
      { status: 500 },
    );
  }
}

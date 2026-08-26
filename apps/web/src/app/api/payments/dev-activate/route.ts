import { NextResponse } from "next/server";
import {
  readSession,
  setSessionCookie,
  signSession,
  subscriptionClaims,
} from "@/lib/saas/session";
import { activateSubscription } from "@/lib/saas/subscription";
import { prisma } from "@/lib/db";
import { PLAN } from "@/lib/saas/constants";
import { writeAudit, captureBackendError } from "@/lib/saas/audit";
import {
  RATE_LIMITS,
  clientKeyFromRequest,
  rateLimit,
  rateLimitHeaders,
} from "@/lib/saas/rate-limit";

/** Local/dev only — never enable in production */
export async function POST(req: Request) {
  if (process.env.DEV_FAKE_PAYMENTS !== "1" || process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available" }, { status: 404 });
  }

  const limited = rateLimit(
    clientKeyFromRequest(req, "pay.dev"),
    RATE_LIMITS.payments.limit,
    RATE_LIMITS.payments.windowMs,
  );
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many payment requests. Try again later." },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }

  const session = await readSession();
  if (!session) {
    return NextResponse.json({ error: "Login required" }, { status: 401 });
  }

  try {
    const payment = await prisma.payment.create({
      data: {
        userId: session.sub,
        amountInr: PLAN.amountInr,
        status: "PAID",
        planCode: PLAN.code,
        razorpayOrderId: `dev_${Date.now()}`,
        razorpayPaymentId: `devpay_${Date.now()}`,
      },
    });

    const sub = await activateSubscription(session.sub, payment.razorpayPaymentId ?? payment.id);
    await writeAudit({
      userId: session.sub,
      action: "PAYMENT_DEV_ACTIVATE",
      meta: { paymentId: payment.id, until: sub.currentPeriodEnd?.toISOString() },
    });

    const claims = subscriptionClaims(sub);
    const token = await signSession({
      sub: session.sub,
      email: session.email,
      username: session.username,
      role: session.role,
      ...claims,
    });
    await setSessionCookie(token);

    return NextResponse.json({ ok: true, until: sub.currentPeriodEnd, next: "/today" });
  } catch (err) {
    await captureBackendError("payments.dev-activate", err, { userId: session.sub });
    return NextResponse.json({ error: "Dev activate failed" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { readSession } from "@/lib/saas/session";
import { createSubscriptionOrder, razorpayConfigured } from "@/lib/saas/razorpay";
import { PLAN } from "@/lib/saas/constants";
import { isSubscriptionActive } from "@/lib/saas/subscription";
import { writeAudit, captureBackendError } from "@/lib/saas/audit";
import {
  RATE_LIMITS,
  clientKeyFromRequest,
  rateLimit,
  rateLimitHeaders,
} from "@/lib/saas/rate-limit";

export async function POST(req: Request) {
  const limited = rateLimit(
    clientKeyFromRequest(req, "pay.create"),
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
    const user = await prisma.user.findUnique({
      where: { id: session.sub },
      include: { subscription: true },
    });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (isSubscriptionActive(user.subscription)) {
      return NextResponse.json({
        alreadySubscribed: true,
        until: user.subscription?.currentPeriodEnd,
      });
    }

    if (!razorpayConfigured()) {
      if (process.env.DEV_FAKE_PAYMENTS === "1") {
        return NextResponse.json({
          mode: "dev_fake",
          message: "Razorpay not configured — use /api/payments/dev-activate",
          plan: PLAN,
        });
      }
      return NextResponse.json(
        { error: "Payments not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET." },
        { status: 503 },
      );
    }

    const receipt = `leadcap_${user.id.slice(-8)}_${Date.now()}`;
    const order = await createSubscriptionOrder(receipt);

    const payment = await prisma.payment.create({
      data: {
        userId: user.id,
        amountInr: PLAN.amountInr,
        currency: PLAN.currency,
        status: "CREATED",
        planCode: PLAN.code,
        razorpayOrderId: order.id,
      },
    });

    await writeAudit({
      userId: user.id,
      action: "PAYMENT_ORDER_CREATED",
      meta: { paymentId: payment.id, orderId: order.id, amountInr: PLAN.amountInr },
    });

    return NextResponse.json({
      mode: "razorpay",
      keyId: process.env.RAZORPAY_KEY_ID,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      plan: PLAN,
      prefill: {
        email: user.email,
        name: user.name ?? user.username,
      },
    });
  } catch (err) {
    await captureBackendError("payments.create-order", err, { userId: session.sub });
    return NextResponse.json({ error: "Could not create payment order" }, { status: 500 });
  }
}

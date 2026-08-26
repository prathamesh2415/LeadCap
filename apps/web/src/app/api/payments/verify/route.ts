import { NextResponse } from "next/server";
import { z } from "zod";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  applySessionCookie,
  readSession,
  signSession,
  subscriptionClaims,
} from "@/lib/saas/session";
import { verifyPaymentSignature } from "@/lib/saas/razorpay";
import { activateSubscription } from "@/lib/saas/subscription";
import { writeAudit, captureBackendError } from "@/lib/saas/audit";
import {
  RATE_LIMITS,
  clientKeyFromRequest,
  rateLimit,
  rateLimitHeaders,
} from "@/lib/saas/rate-limit";

const bodySchema = z.object({
  razorpay_order_id: z.string().min(3),
  razorpay_payment_id: z.string().min(3),
  razorpay_signature: z.string().min(3),
});

export async function POST(req: Request) {
  const limited = rateLimit(
    clientKeyFromRequest(req, "pay.verify"),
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

  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payment payload" }, { status: 400 });
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;

  try {
    const valid = verifyPaymentSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });
    if (!valid) {
      await writeAudit({
        userId: session.sub,
        action: "PAYMENT_SIGNATURE_INVALID",
        meta: { orderId: razorpay_order_id },
      });
      return NextResponse.json({ error: "Payment signature invalid" }, { status: 400 });
    }

    const payment = await prisma.payment.findUnique({
      where: { razorpayOrderId: razorpay_order_id },
    });
    if (!payment || payment.userId !== session.sub) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: PaymentStatus.PAID,
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
      },
    });

    const sub = await activateSubscription(session.sub, razorpay_payment_id);
    await writeAudit({
      userId: session.sub,
      action: "PAYMENT_VERIFIED",
      meta: {
        paymentId: payment.id,
        razorpayPaymentId: razorpay_payment_id,
        until: sub.currentPeriodEnd?.toISOString(),
      },
    });

    const claims = subscriptionClaims(sub);
    const token = await signSession({
      sub: session.sub,
      email: session.email,
      username: session.username,
      role: session.role,
      ...claims,
    });
    const res = NextResponse.json({
      ok: true,
      subscribed: true,
      until: sub.currentPeriodEnd,
      next: "/today",
    });
    return applySessionCookie(res, token);
  } catch (err) {
    await captureBackendError("payments.verify", err, { userId: session.sub });
    return NextResponse.json({ error: "Payment verification failed" }, { status: 500 });
  }
}

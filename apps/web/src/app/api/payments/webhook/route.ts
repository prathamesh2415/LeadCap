import { NextResponse } from "next/server";
import { PaymentStatus, SystemEventLevel } from "@prisma/client";
import { prisma } from "@/lib/db";
import { verifyWebhookSignature } from "@/lib/saas/razorpay";
import { activateSubscription } from "@/lib/saas/subscription";
import { writeAudit, captureBackendError, writeSystemEvent } from "@/lib/saas/audit";

export async function POST(req: Request) {
  try {
    const raw = await req.text();
    const signature = req.headers.get("x-razorpay-signature") ?? "";
    if (!verifyWebhookSignature(raw, signature)) {
      await writeSystemEvent({
        level: SystemEventLevel.WARN,
        source: "payments.webhook",
        message: "Invalid webhook signature",
      });
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 400 });
    }

    const event = JSON.parse(raw) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            status?: string;
          };
        };
      };
    };

    if (event.event === "payment.captured") {
      const entity = event.payload?.payment?.entity;
      const orderId = entity?.order_id;
      const paymentId = entity?.id;
      if (orderId && paymentId) {
        const payment = await prisma.payment.findUnique({
          where: { razorpayOrderId: orderId },
        });
        if (payment && payment.status !== PaymentStatus.PAID) {
          await prisma.payment.update({
            where: { id: payment.id },
            data: {
              status: PaymentStatus.PAID,
              razorpayPaymentId: paymentId,
              rawPayload: event as object,
            },
          });
          await activateSubscription(payment.userId, paymentId);
          await writeAudit({
            userId: payment.userId,
            action: "PAYMENT_WEBHOOK_CAPTURED",
            meta: { orderId, paymentId, paymentRowId: payment.id },
          });
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    await captureBackendError("payments.webhook", err);
    return NextResponse.json({ error: "Webhook failed" }, { status: 500 });
  }
}

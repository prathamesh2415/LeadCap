import { SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { PLAN } from "./constants";
import { queueEmail, trackFunnelEvent } from "./email";

export function isSubscriptionActive(sub: {
  status: SubscriptionStatus;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd?: boolean;
} | null): boolean {
  if (!sub) return false;
  if (sub.status !== SubscriptionStatus.ACTIVE) return false;
  if (!sub.currentPeriodEnd) return false;
  return sub.currentPeriodEnd.getTime() > Date.now();
}

export async function getUserAccess(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { subscription: true },
  });
  if (!user) return null;
  const active = isSubscriptionActive(user.subscription);
  return {
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      name: user.name,
      role: user.role,
    },
    subscription: user.subscription,
    subscribed: active,
  };
}

/** Activate / extend 30-day access after successful Razorpay payment */
export async function activateSubscription(userId: string, paymentId: string) {
  const now = new Date();
  const end = new Date(now.getTime() + PLAN.periodDays * 24 * 60 * 60 * 1000);

  const existing = await prisma.subscription.findUnique({ where: { userId } });
  let periodStart = now;
  let periodEnd = end;
  if (
    existing &&
    existing.status === SubscriptionStatus.ACTIVE &&
    existing.currentPeriodEnd &&
    existing.currentPeriodEnd > now
  ) {
    periodStart = existing.currentPeriodStart ?? now;
    periodEnd = new Date(
      existing.currentPeriodEnd.getTime() + PLAN.periodDays * 24 * 60 * 60 * 1000,
    );
  }

  const sub = await prisma.subscription.upsert({
    where: { userId },
    create: {
      userId,
      status: SubscriptionStatus.ACTIVE,
      planCode: PLAN.code,
      planName: `${PLAN.name} — ₹${PLAN.amountInr}/month`,
      amountInr: PLAN.amountInr,
      currentPeriodStart: periodStart,
      currentPeriodEnd: periodEnd,
      lastPaymentId: paymentId,
      cancelAtPeriodEnd: false,
      cancelledAt: null,
      expiryReminderSentAt: null,
    },
    update: {
      status: SubscriptionStatus.ACTIVE,
      planCode: PLAN.code,
      amountInr: PLAN.amountInr,
      currentPeriodStart: periodStart,
      currentPeriodEnd: periodEnd,
      lastPaymentId: paymentId,
      cancelAtPeriodEnd: false,
      cancelledAt: null,
      expiryReminderSentAt: null,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId,
      action: "SUBSCRIPTION_ACTIVATED",
      meta: { paymentId, until: periodEnd.toISOString(), planCode: PLAN.code },
    },
  });

  const user = await prisma.user.findUnique({ where: { id: userId } });
  const invoiceCount = await prisma.invoice.count();
  const invoiceNumber = `LC-${now.getFullYear()}-${String(invoiceCount + 1).padStart(5, "0")}`;
  await prisma.invoice.create({
    data: {
      userId,
      paymentId,
      invoiceNumber,
      amountInr: PLAN.amountInr,
      planCode: PLAN.code,
      periodStart,
      periodEnd,
    },
  });

  if (user) {
    await queueEmail({
      toEmail: user.email,
      template: "payment_receipt",
      subject: `RupeeRisk Pro receipt · ${invoiceNumber}`,
      bodyText: [
        `Hi ${user.username},`,
        "",
        `Payment received: ₹${PLAN.amountInr}`,
        `Invoice: ${invoiceNumber}`,
        `Pro access until: ${periodEnd.toISOString()}`,
        "",
        "Your unlock: live buy zone, stop-loss, and rupee risk on stock-market setups.",
        "Open desk: /today",
      ].join("\n"),
      meta: { invoiceNumber, paymentId, userId },
    });
  }

  await trackFunnelEvent({
    event: "subscription_activated",
    userId,
    meta: { paymentId, until: periodEnd.toISOString() },
  });

  return sub;
}

export async function expireStaleSubscriptions(): Promise<number> {
  const due = await prisma.subscription.findMany({
    where: {
      status: SubscriptionStatus.ACTIVE,
      currentPeriodEnd: { lt: new Date() },
    },
    include: { user: true },
    take: 500,
  });

  if (due.length === 0) return 0;

  await prisma.subscription.updateMany({
    where: { id: { in: due.map((d) => d.id) } },
    data: { status: SubscriptionStatus.EXPIRED },
  });

  for (const sub of due) {
    await prisma.auditLog.create({
      data: {
        userId: sub.userId,
        action: "SUBSCRIPTION_EXPIRED",
        meta: { periodEnd: sub.currentPeriodEnd?.toISOString() },
      },
    });
    await queueEmail({
      toEmail: sub.user.email,
      template: "subscription_expired",
      subject: "RupeeRisk Pro expired — renew to keep setups",
      bodyText: [
        `Hi ${sub.user.username},`,
        "",
        "Your RupeeRisk Pro period ended. Mausam stays free.",
        "Renew to unlock live buy zones, stops, and rupee risk again: /subscribe",
      ].join("\n"),
      meta: { userId: sub.userId },
    });
    await trackFunnelEvent({ event: "subscription_expired", userId: sub.userId });
  }

  return due.length;
}

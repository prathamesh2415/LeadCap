import { createHash, randomBytes } from "crypto";
import { SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { PLAN } from "./constants";
import { writeAudit } from "./audit";
import { queueEmail, trackFunnelEvent } from "./email";
import { activateSubscription, expireStaleSubscriptions } from "./subscription";

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export function newResetToken(): { raw: string; hash: string } {
  const raw = randomBytes(32).toString("base64url");
  return { raw, hash: hashToken(raw) };
}

export async function createInvoiceForPayment(params: {
  userId: string;
  paymentId: string;
  amountInr: number;
  periodStart: Date | null;
  periodEnd: Date | null;
}): Promise<void> {
  const count = await prisma.invoice.count();
  const invoiceNumber = `LC-${new Date().getFullYear()}-${String(count + 1).padStart(5, "0")}`;
  await prisma.invoice.create({
    data: {
      userId: params.userId,
      paymentId: params.paymentId,
      invoiceNumber,
      amountInr: params.amountInr,
      planCode: PLAN.code,
      periodStart: params.periodStart,
      periodEnd: params.periodEnd,
    },
  });
}

export async function cancelSubscriptionAtPeriodEnd(userId: string) {
  const sub = await prisma.subscription.findUnique({ where: { userId } });
  if (!sub || sub.status !== SubscriptionStatus.ACTIVE) {
    return { ok: false as const, error: "No active subscription" };
  }
  const updated = await prisma.subscription.update({
    where: { userId },
    data: {
      cancelAtPeriodEnd: true,
      cancelledAt: new Date(),
    },
  });
  await writeAudit({
    userId,
    action: "SUBSCRIPTION_CANCEL_SCHEDULED",
    meta: { until: updated.currentPeriodEnd?.toISOString() },
  });
  await trackFunnelEvent({ event: "subscription_cancel_scheduled", userId });
  return { ok: true as const, subscription: updated };
}

export async function renewSubscriptionViaPayment(userId: string, paymentId: string) {
  const sub = await activateSubscription(userId, paymentId);
  await prisma.subscription.update({
    where: { userId },
    data: { cancelAtPeriodEnd: false, cancelledAt: null, expiryReminderSentAt: null },
  });
  return sub;
}

/** Daily job: expire overdue + queue expiry reminder emails (3 days before). */
export async function runSubscriptionMaintenance(): Promise<{
  expired: number;
  reminders: number;
}> {
  const expired = await expireStaleSubscriptions();

  const inThreeDays = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  const soon = await prisma.subscription.findMany({
    where: {
      status: SubscriptionStatus.ACTIVE,
      cancelAtPeriodEnd: false,
      expiryReminderSentAt: null,
      currentPeriodEnd: {
        gte: new Date(),
        lte: inThreeDays,
      },
    },
    include: { user: true },
    take: 200,
  });

  let reminders = 0;
  for (const sub of soon) {
    await queueEmail({
      toEmail: sub.user.email,
      template: "expiry_reminder",
      subject: `RupeeRisk Pro ends ${sub.currentPeriodEnd?.toLocaleDateString("en-IN") ?? "soon"}`,
      bodyText: [
        `Hi ${sub.user.username},`,
        "",
        `Your RupeeRisk Pro access ends on ${sub.currentPeriodEnd?.toISOString() ?? "soon"}.`,
        `Renew for ₹${PLAN.amountInr} to keep live buy zones, stops, and rupee risk.`,
        "",
        "Open: /subscribe",
      ].join("\n"),
      meta: { userId: sub.userId, periodEnd: sub.currentPeriodEnd?.toISOString() },
    });
    await prisma.subscription.update({
      where: { id: sub.id },
      data: { expiryReminderSentAt: new Date() },
    });
    reminders += 1;
  }

  return { expired, reminders };
}

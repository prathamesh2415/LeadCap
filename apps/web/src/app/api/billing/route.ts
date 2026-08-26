import { NextResponse } from "next/server";
import { requireSession } from "@/lib/saas/auth-guard";
import { cancelSubscriptionAtPeriodEnd } from "@/lib/saas/billing";
import { prisma } from "@/lib/db";
import { captureBackendError } from "@/lib/saas/audit";
import { isSubscriptionActive } from "@/lib/saas/subscription";

export async function GET() {
  const gate = await requireSession();
  if (!gate.ok) return gate.response;
  try {
    const [sub, invoices, payments] = await Promise.all([
      prisma.subscription.findUnique({ where: { userId: gate.session.sub } }),
      prisma.invoice.findMany({
        where: { userId: gate.session.sub },
        orderBy: { createdAt: "desc" },
        take: 24,
      }),
      prisma.payment.findMany({
        where: { userId: gate.session.sub },
        orderBy: { createdAt: "desc" },
        take: 24,
      }),
    ]);
    return NextResponse.json({
      subscribed: isSubscriptionActive(sub),
      subscription: sub,
      invoices,
      payments,
    });
  } catch (err) {
    await captureBackendError("billing.GET", err, { userId: gate.session.sub });
    return NextResponse.json({ error: "Could not load billing" }, { status: 500 });
  }
}

/** Schedule cancel at period end (keeps Pro until currentPeriodEnd). */
export async function POST() {
  const gate = await requireSession();
  if (!gate.ok) return gate.response;
  try {
    const result = await cancelSubscriptionAtPeriodEnd(gate.session.sub);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({
      ok: true,
      cancelAtPeriodEnd: true,
      until: result.subscription.currentPeriodEnd,
    });
  } catch (err) {
    await captureBackendError("billing.cancel", err, { userId: gate.session.sub });
    return NextResponse.json({ error: "Cancel failed" }, { status: 500 });
  }
}

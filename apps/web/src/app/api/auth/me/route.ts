import { NextResponse } from "next/server";
import { readSession } from "@/lib/saas/session";
import { getUserAccess } from "@/lib/saas/subscription";
import { listIpBindings } from "@/lib/saas/ip-gate";
import { PLAN } from "@/lib/saas/constants";

export async function GET() {
  const session = await readSession();
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  const access = await getUserAccess(session.sub);
  if (!access) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  const ips = await listIpBindings(session.sub);
  return NextResponse.json({
    authenticated: true,
    user: access.user,
    subscribed: access.subscribed,
    subscription: access.subscription
      ? {
          status: access.subscription.status,
          planName: access.subscription.planName,
          currentPeriodEnd: access.subscription.currentPeriodEnd,
          amountInr: access.subscription.amountInr,
        }
      : null,
    ipBindings: ips,
    maxIps: PLAN.maxIps,
    plan: PLAN,
  });
}

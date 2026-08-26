import { NextResponse } from "next/server";
import { getCurrentAccess } from "@/lib/saas/auth-guard";
import { listIpBindings } from "@/lib/saas/ip-gate";
import { PLAN } from "@/lib/saas/constants";

export async function GET() {
  const current = await getCurrentAccess({ persistCookie: true });
  if (!current.authenticated || !current.access || !current.session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  const ips = await listIpBindings(current.session.sub);
  return NextResponse.json({
    authenticated: true,
    user: current.access.user,
    subscribed: current.subscribed,
    subscription: current.access.subscription
      ? {
          status: current.access.subscription.status,
          planName: current.access.subscription.planName,
          currentPeriodEnd: current.access.subscription.currentPeriodEnd,
          amountInr: current.access.subscription.amountInr,
        }
      : null,
    ipBindings: ips,
    maxIps: PLAN.maxIps,
    plan: PLAN,
  });
}

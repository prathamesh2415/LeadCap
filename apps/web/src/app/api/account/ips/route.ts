import { NextResponse } from "next/server";
import { readSession } from "@/lib/saas/session";
import { clearIpBindings, listIpBindings } from "@/lib/saas/ip-gate";
import { PLAN } from "@/lib/saas/constants";

export async function GET() {
  const session = await readSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const ips = await listIpBindings(session.sub);
  return NextResponse.json({ ips, maxIps: PLAN.maxIps });
}

export async function DELETE() {
  const session = await readSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // Simple rate-limit via audit: only allow clear if user is subscribed (verified owner)
  const { getUserAccess } = await import("@/lib/saas/subscription");
  const access = await getUserAccess(session.sub);
  if (!access?.subscribed) {
    return NextResponse.json(
      { error: "Active subscription required to reset device IPs" },
      { status: 403 },
    );
  }
  const count = await clearIpBindings(session.sub);
  return NextResponse.json({ ok: true, cleared: count });
}

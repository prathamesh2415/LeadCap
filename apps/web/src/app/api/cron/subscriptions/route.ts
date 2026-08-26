import { NextResponse } from "next/server";
import { runSubscriptionMaintenance } from "@/lib/saas/billing";
import { writeSystemEvent, captureBackendError } from "@/lib/saas/audit";
import { SystemEventLevel } from "@prisma/client";

/**
 * Call daily (Task Scheduler / cron):
 *   curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/subscriptions
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!secret || token !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await runSubscriptionMaintenance();
    await writeSystemEvent({
      level: SystemEventLevel.INFO,
      source: "cron.subscriptions",
      message: `Expired ${result.expired}; reminders ${result.reminders}`,
      meta: result,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    await captureBackendError("cron.subscriptions", err);
    return NextResponse.json({ error: "Cron failed" }, { status: 500 });
  }
}

export async function GET(req: Request) {
  return POST(req);
}

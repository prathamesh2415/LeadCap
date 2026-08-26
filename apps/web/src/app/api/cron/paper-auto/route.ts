import { NextResponse } from "next/server";
import { runAutoPaperForEnabledUsers } from "@/lib/saas/auto-paper";
import { writeSystemEvent, captureBackendError } from "@/lib/saas/audit";
import { SystemEventLevel } from "@prisma/client";

/**
 * Local / scheduled auto paper for all users with Auto Paper ON.
 * Practice only — never places real broker orders.
 *
 *   curl -X POST -H "Authorization: Bearer %CRON_SECRET%" http://localhost:3000/api/cron/paper-auto
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const localOk = process.env.NODE_ENV !== "production" && !secret;
  if (!localOk && (!secret || token !== secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const out = await runAutoPaperForEnabledUsers();
    await writeSystemEvent({
      level: SystemEventLevel.INFO,
      source: "cron.paper-auto",
      message: `Auto paper ran for ${out.ran} user(s)`,
      meta: {
        ran: out.ran,
        opened: out.results.reduce((s, r) => s + r.opened.length, 0),
        closed: out.results.reduce((s, r) => s + r.closed.length, 0),
      },
    });
    return NextResponse.json({ ok: true, ...out });
  } catch (err) {
    await captureBackendError("cron.paper-auto", err);
    return NextResponse.json({ error: "Auto paper cron failed" }, { status: 500 });
  }
}

export async function GET(req: Request) {
  return POST(req);
}

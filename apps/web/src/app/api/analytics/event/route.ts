import { NextResponse } from "next/server";
import { z } from "zod";
import { trackFunnelEvent } from "@/lib/saas/email";
import { readSession } from "@/lib/saas/session";

const schema = z.object({
  event: z.string().min(1).max(64),
  path: z.string().max(256).optional(),
  meta: z.record(z.string(), z.any()).optional(),
});

/** Public beacon for funnel (pulse_view, cta_click, signup_start, …). */
export async function POST(req: Request) {
  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const session = await readSession();
    await trackFunnelEvent({
      event: parsed.data.event,
      path: parsed.data.path,
      userId: session?.sub,
      meta: parsed.data.meta,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}

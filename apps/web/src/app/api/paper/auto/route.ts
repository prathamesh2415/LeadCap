import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireSession, authDisabled } from "@/lib/saas/auth-guard";
import { runAutoPaperForUser } from "@/lib/saas/auto-paper";
import { captureBackendError, writeAudit } from "@/lib/saas/audit";
import { DEFAULT_SETTINGS } from "@/lib/presets";

export async function GET() {
  if (authDisabled()) {
    return NextResponse.json({
      autoPaperEnabled: false,
      note: "AUTH_DISABLED — turn AUTH_DISABLED=0 and login to use auto paper in Postgres",
    });
  }
  const gate = await requireSession();
  if (!gate.ok) return gate.response;

  const row = await prisma.userSettings.findUnique({ where: { userId: gate.session.sub } });
  return NextResponse.json({
    autoPaperEnabled: row?.autoPaperEnabled ?? false,
    autoPaperMaxOpen: row?.autoPaperMaxOpen ?? 3,
    autoPaperMinScore: row?.autoPaperMinScore ?? 7,
    autoPaperMinRs: row?.autoPaperMinRs ?? 70,
    autoPaperLastRunAt: row?.autoPaperLastRunAt ?? null,
    autoPaperLastSummary: row?.autoPaperLastSummary ?? null,
    defaults: DEFAULT_SETTINGS,
  });
}

const patchSchema = z.object({
  autoPaperEnabled: z.boolean().optional(),
  autoPaperMaxOpen: z.number().int().min(1).max(10).optional(),
  autoPaperMinScore: z.number().int().min(5).max(8).optional(),
  autoPaperMinRs: z.number().min(50).max(99).optional(),
});

/** Toggle / configure auto paper (practice only). */
export async function PATCH(req: Request) {
  if (authDisabled()) {
    return NextResponse.json({ error: "Auth disabled" }, { status: 503 });
  }
  const gate = await requireSession();
  if (!gate.ok) return gate.response;

  try {
    const parsed = patchSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid config" }, { status: 400 });
    }
    const data = parsed.data;
    const row = await prisma.userSettings.upsert({
      where: { userId: gate.session.sub },
      create: {
        userId: gate.session.sub,
        autoPaperEnabled: data.autoPaperEnabled ?? false,
        autoPaperMaxOpen: data.autoPaperMaxOpen ?? 3,
        autoPaperMinScore: data.autoPaperMinScore ?? 7,
        autoPaperMinRs: data.autoPaperMinRs ?? 70,
      },
      update: {
        ...(data.autoPaperEnabled != null ? { autoPaperEnabled: data.autoPaperEnabled } : {}),
        ...(data.autoPaperMaxOpen != null ? { autoPaperMaxOpen: data.autoPaperMaxOpen } : {}),
        ...(data.autoPaperMinScore != null ? { autoPaperMinScore: data.autoPaperMinScore } : {}),
        ...(data.autoPaperMinRs != null ? { autoPaperMinRs: data.autoPaperMinRs } : {}),
      },
    });
    await writeAudit({
      userId: gate.session.sub,
      action: "AUTO_PAPER_CONFIG",
      meta: data,
    });
    return NextResponse.json({
      autoPaperEnabled: row.autoPaperEnabled,
      autoPaperMaxOpen: row.autoPaperMaxOpen,
      autoPaperMinScore: row.autoPaperMinScore,
      autoPaperMinRs: row.autoPaperMinRs,
    });
  } catch (err) {
    await captureBackendError("paper.auto.PATCH", err, { userId: gate.session.sub });
    return NextResponse.json({ error: "Could not save auto paper config" }, { status: 500 });
  }
}

/** Run one auto cycle now: close stops/targets, open new Trend Template names. */
export async function POST() {
  if (authDisabled()) {
    return NextResponse.json(
      {
        error:
          "AUTH_DISABLED=1 — login with Postgres auth to run auto paper (practice trades need a user).",
      },
      { status: 503 },
    );
  }
  const gate = await requireSession();
  if (!gate.ok) return gate.response;

  try {
    const result = await runAutoPaperForUser(gate.session.sub);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    await captureBackendError("paper.auto.POST", err, { userId: gate.session.sub });
    return NextResponse.json({ error: "Auto paper run failed" }, { status: 500 });
  }
}

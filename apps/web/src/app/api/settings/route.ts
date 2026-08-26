import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, authDisabled } from "@/lib/saas/auth-guard";
import {
  getUserTradingSettings,
  upsertUserTradingSettings,
} from "@/lib/saas/user-settings";
import { DEFAULT_SETTINGS } from "@/lib/presets";
import { writeAudit, captureBackendError } from "@/lib/saas/audit";

const schema = z.object({
  accountSizeInr: z.number().positive().max(1_000_000_000),
  maxRiskPctPerTrade: z.number().positive().max(10),
  maxPositionWeightPct: z.number().positive().max(100),
  maxPortfolioHeatPct: z.number().positive().max(100),
  universe: z.string().min(1).max(64),
  defaultStopPct: z.number().positive().max(50),
  riskPreset: z.string().max(32).optional(),
});

export async function GET() {
  if (authDisabled()) {
    return NextResponse.json(DEFAULT_SETTINGS);
  }
  const gate = await requireSession();
  if (!gate.ok) return gate.response;
  try {
    const settings = await getUserTradingSettings(gate.session.sub);
    return NextResponse.json(settings);
  } catch (err) {
    await captureBackendError("settings.GET", err, { userId: gate.session.sub });
    return NextResponse.json(DEFAULT_SETTINGS);
  }
}

export async function PUT(req: Request) {
  if (authDisabled()) {
    return NextResponse.json({
      ...DEFAULT_SETTINGS,
      warning: "AUTH_DISABLED — settings not persisted to Postgres",
    });
  }
  const gate = await requireSession();
  if (!gate.ok) return gate.response;

  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid settings" }, { status: 400 });
    }
    const saved = await upsertUserTradingSettings(gate.session.sub, {
      ...parsed.data,
      riskPreset: parsed.data.riskPreset,
    });
    await writeAudit({
      userId: gate.session.sub,
      action: "SETTINGS_UPDATED",
      meta: { accountSizeInr: saved.accountSizeInr, riskPreset: saved.riskPreset },
    });
    return NextResponse.json(saved);
  } catch (err) {
    await captureBackendError("settings.PUT", err, { userId: gate.session.sub });
    return NextResponse.json({ error: "Could not save settings" }, { status: 500 });
  }
}

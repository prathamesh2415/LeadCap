import { prisma } from "@/lib/db";
import type { TradingSettings } from "@/lib/api";
import { DEFAULT_SETTINGS } from "@/lib/presets";

export function rowToSettings(row: {
  accountSizeInr: number;
  maxRiskPctPerTrade: number;
  maxPositionWeightPct: number;
  maxPortfolioHeatPct: number;
  universe: string;
  defaultStopPct: number;
  riskPreset: string;
}): TradingSettings {
  return {
    accountSizeInr: row.accountSizeInr,
    maxRiskPctPerTrade: row.maxRiskPctPerTrade,
    maxPositionWeightPct: row.maxPositionWeightPct,
    maxPortfolioHeatPct: row.maxPortfolioHeatPct,
    universe: row.universe,
    defaultStopPct: row.defaultStopPct,
    riskPreset: row.riskPreset,
  };
}

export async function getUserTradingSettings(userId: string): Promise<TradingSettings> {
  const row = await prisma.userSettings.findUnique({ where: { userId } });
  if (!row) return { ...DEFAULT_SETTINGS };
  return rowToSettings(row);
}

export async function upsertUserTradingSettings(
  userId: string,
  data: TradingSettings,
): Promise<TradingSettings> {
  const row = await prisma.userSettings.upsert({
    where: { userId },
    create: {
      userId,
      accountSizeInr: data.accountSizeInr,
      maxRiskPctPerTrade: data.maxRiskPctPerTrade,
      maxPositionWeightPct: data.maxPositionWeightPct,
      maxPortfolioHeatPct: data.maxPortfolioHeatPct,
      universe: data.universe,
      defaultStopPct: data.defaultStopPct,
      riskPreset: data.riskPreset ?? "balanced",
    },
    update: {
      accountSizeInr: data.accountSizeInr,
      maxRiskPctPerTrade: data.maxRiskPctPerTrade,
      maxPositionWeightPct: data.maxPositionWeightPct,
      maxPortfolioHeatPct: data.maxPortfolioHeatPct,
      universe: data.universe,
      defaultStopPct: data.defaultStopPct,
      riskPreset: data.riskPreset ?? "custom",
    },
  });
  return rowToSettings(row);
}

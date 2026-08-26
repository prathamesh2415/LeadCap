import type { TradingSettings } from "@/lib/api";

export type RiskPresetId = "cautious" | "balanced" | "aggressive";

export const RISK_PRESETS: Record<
  RiskPresetId,
  {
    label: string;
    blurb: string;
    maxRiskPctPerTrade: number;
    maxPositionWeightPct: number;
    maxPortfolioHeatPct: number;
    defaultStopPct: number;
  }
> = {
  cautious: {
    label: "Cautious (0.5%)",
    blurb: "Best while you are learning. Small pain if you are wrong.",
    maxRiskPctPerTrade: 0.5,
    maxPositionWeightPct: 15,
    maxPortfolioHeatPct: 4,
    defaultStopPct: 6,
  },
  balanced: {
    label: "Balanced (1%)",
    blurb: "Standard risk sizing for a salaried account you cannot replace quickly.",
    maxRiskPctPerTrade: 1,
    maxPositionWeightPct: 20,
    maxPortfolioHeatPct: 6,
    defaultStopPct: 8,
  },
  aggressive: {
    label: "Aggressive (1.5%)",
    blurb: "Only after paper results are stable. Bigger swings either way.",
    maxRiskPctPerTrade: 1.5,
    maxPositionWeightPct: 25,
    maxPortfolioHeatPct: 8,
    defaultStopPct: 8,
  },
};

export const DEFAULT_SETTINGS: TradingSettings = {
  accountSizeInr: 1_000_000,
  maxRiskPctPerTrade: 1,
  maxPositionWeightPct: 20,
  maxPortfolioHeatPct: 6,
  universe: "ALL",
  defaultStopPct: 8,
  riskPreset: "balanced",
};

export function applyPreset(
  current: TradingSettings,
  id: RiskPresetId,
): TradingSettings {
  const p = RISK_PRESETS[id];
  return {
    ...current,
    maxRiskPctPerTrade: p.maxRiskPctPerTrade,
    maxPositionWeightPct: p.maxPositionWeightPct,
    maxPortfolioHeatPct: p.maxPortfolioHeatPct,
    defaultStopPct: p.defaultStopPct,
    riskPreset: id,
  };
}

export function matchPreset(settings: TradingSettings): RiskPresetId | "custom" {
  const ids: RiskPresetId[] = ["cautious", "balanced", "aggressive"];
  const hit = ids.find((id) => {
    const p = RISK_PRESETS[id];
    return (
      settings.maxRiskPctPerTrade === p.maxRiskPctPerTrade &&
      settings.maxPositionWeightPct === p.maxPositionWeightPct &&
      settings.maxPortfolioHeatPct === p.maxPortfolioHeatPct &&
      settings.defaultStopPct === p.defaultStopPct
    );
  });
  return hit ?? "custom";
}

import type { ScreenerResponse, TradingSettings, VcpResult, VcpStatus } from "@/lib/api";

export type ScreenerRow = ScreenerResponse["rows"][number];

export type SetupAction = "BUY" | "WAIT" | "EXTENDED" | "STUDY";

export type PositionPlan = {
  entry: number;
  stop: number;
  stopPct: number;
  riskPerShare: number;
  shares: number;
  positionValue: number;
  rupeeRisk: number;
  targets: { rr: number; price: number }[];
  cappedByWeight: boolean;
  badge: "green" | "yellow" | "red";
  badgeNote: string;
  action: SetupAction;
  actionLabel: string;
  vcp: VcpResult | null;
  usedPivot: boolean;
};

function vcpOf(row: ScreenerRow): VcpResult | null {
  return row.vcp ?? null;
}

export function setupActionFromVcp(status: VcpStatus | undefined | null): SetupAction {
  if (status === "BUY") return "BUY";
  if (status === "WAIT") return "WAIT";
  if (status === "EXTENDED") return "EXTENDED";
  return "STUDY";
}

export function sizePosition(row: ScreenerRow, settings: TradingSettings): PositionPlan {
  const vcp = vcpOf(row);
  const usedPivot =
    vcp != null &&
    vcp.pivot != null &&
    vcp.stop != null &&
    vcp.pivot > vcp.stop &&
    (vcp.status === "BUY" || vcp.status === "WAIT" || vcp.status === "EXTENDED");

  const entry = usedPivot && vcp?.pivot != null ? vcp.pivot : row.ltp;
  const stop = usedPivot && vcp?.stop != null ? vcp.stop : entry * (1 - settings.defaultStopPct / 100);
  const riskPerShare = Math.max(entry - stop, 0.01);
  const stopPct = (riskPerShare / entry) * 100;
  const rupeeRiskBudget = settings.accountSizeInr * (settings.maxRiskPctPerTrade / 100);
  const sharesByRisk = Math.floor(rupeeRiskBudget / riskPerShare);
  const maxValue = settings.accountSizeInr * (settings.maxPositionWeightPct / 100);
  const maxShares = Math.floor(maxValue / entry);
  const shares = Math.max(0, Math.min(sharesByRisk, maxShares));
  const cappedByWeight = shares === maxShares && maxShares < sharesByRisk;
  const positionValue = shares * entry;
  const rupeeRisk = shares * riskPerShare;

  const action = setupActionFromVcp(vcp?.status);
  let badge: PositionPlan["badge"] = "yellow";
  let badgeNote =
    vcp?.plain ??
    "Checklist only — no VCP pivot yet. Study, do not force a buy.";
  let actionLabel = "Study";

  if (action === "BUY") {
    badge = "green";
    actionLabel = "Buy";
    badgeNote =
      vcp?.plain ??
      "Price cleared the pivot. Size from the stop under the last contraction.";
  } else if (action === "WAIT") {
    badge = "yellow";
    actionLabel = "Wait";
    badgeNote =
      vcp?.plain ??
      "Tight base forming — wait until price clears the pivot.";
  } else if (action === "EXTENDED") {
    badge = "red";
    actionLabel = "Extended";
    badgeNote =
      vcp?.plain ??
      "Already ran past the pivot — do not chase.";
  } else if (row.pctFrom52wHigh < -15 || row.trendScore < 7) {
    badge = "red";
    actionLabel = "Wait";
    badgeNote = "Too far from highs or checklist weak — do not chase.";
  }

  return {
    entry,
    stop,
    stopPct,
    riskPerShare,
    shares,
    positionValue,
    rupeeRisk,
    targets: [2, 3].map((rr) => ({ rr, price: entry + rr * riskPerShare })),
    cappedByWeight,
    badge,
    badgeNote,
    action,
    actionLabel,
    vcp,
    usedPivot,
  };
}

export const INR = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

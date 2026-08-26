export type FnoInstrument = "FUTURES" | "CALL" | "PUT";

export type FnoPlanInput = {
  entry: number;
  stop: number;
  target: number;
  lotSize: number;
  lots: number;
  /** For options: premium paid per share from live chain or broker */
  premium?: number;
  instrument: FnoInstrument;
};

export type FnoPlan = {
  riskPerShare: number;
  rewardPerShare: number;
  riskPerLot: number;
  rewardPerLot: number;
  totalRisk: number;
  totalReward: number;
  rewardRisk: number;
  notional: number;
  approxMargin: number;
  qty: number;
};

export type FnoMetaResponse = {
  symbol: string;
  name: string | null;
  isFno: boolean;
  lotSize: number | null;
  lotUpdatedAt: string | null;
  lotSource: string | null;
  lastPrice: number | null;
  priceSource: string | null;
  optionAtm: {
    symbol: string;
    spot: number;
    atmStrike: number;
    callLtp: number | null;
    putLtp: number | null;
    asOf: string;
    source: string;
  } | null;
};

export function computeFnoPlan(input: FnoPlanInput): FnoPlan {
  const { entry, stop, target, lotSize, lots, instrument } = input;
  const qty = Math.max(0, lotSize * Math.max(0, lots));
  const premium = Math.max(0, input.premium ?? 0);

  let riskPerShare = 0;
  let rewardPerShare = 0;
  let notional = 0;
  let approxMargin = 0;

  if (instrument === "FUTURES") {
    riskPerShare = Math.max(entry - stop, 0);
    rewardPerShare = Math.max(target - entry, 0);
    notional = entry * qty;
    approxMargin = notional * 0.18;
  } else if (instrument === "CALL") {
    riskPerShare = premium;
    const intrinsicAtTarget = Math.max(target - entry, 0);
    rewardPerShare = Math.max(intrinsicAtTarget - premium, 0);
    notional = premium * qty;
    approxMargin = notional;
  } else {
    riskPerShare = premium;
    const intrinsicAtTarget = Math.max(entry - target, 0);
    rewardPerShare = Math.max(intrinsicAtTarget - premium, 0);
    notional = premium * qty;
    approxMargin = notional;
  }

  const riskPerLot = riskPerShare * lotSize;
  const rewardPerLot = rewardPerShare * lotSize;
  const totalRisk = riskPerShare * qty;
  const totalReward = rewardPerShare * qty;
  const rewardRisk = totalRisk > 0 ? totalReward / totalRisk : 0;

  return {
    riskPerShare,
    rewardPerShare,
    riskPerLot,
    rewardPerLot,
    totalRisk,
    totalReward,
    rewardRisk,
    notional,
    approxMargin,
    qty,
  };
}

export function suggestLots(
  riskBudgetInr: number,
  riskPerLot: number,
  maxLots = 20,
): number {
  if (riskPerLot <= 0) return 1;
  return Math.max(1, Math.min(maxLots, Math.floor(riskBudgetInr / riskPerLot)));
}

export function isAaaSetup(row: {
  trendScore: number;
  rsRating: number;
  pctFrom52wHigh: number;
}): boolean {
  return row.trendScore >= 8 && row.rsRating >= 80 && row.pctFrom52wHigh >= -12;
}

export async function fetchFnoMeta(symbol: string): Promise<FnoMetaResponse> {
  const res = await fetch(`/api/fno/${encodeURIComponent(symbol)}`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(await res.text());
  }
  return res.json() as Promise<FnoMetaResponse>;
}

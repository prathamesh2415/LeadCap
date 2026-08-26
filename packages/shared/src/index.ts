import criteriaJson from "../criteria.json";

export type MarketState =
  | "CONFIRMED_UPTREND"
  | "UPTREND_UNDER_PRESSURE"
  | "RALLY_ATTEMPT"
  | "CORRECTION";

export type TrendStage = 1 | 2 | 3 | 4;

export const MARKET_STATE_LABEL: Record<MarketState, string> = {
  CONFIRMED_UPTREND: "Healthy uptrend",
  UPTREND_UNDER_PRESSURE: "Uptrend under pressure",
  RALLY_ATTEMPT: "Rally attempt",
  CORRECTION: "Correction",
};

/** Plain Buy / Wait / Cash call for salaried learners — not a terminal status. */
export type CoachVerdict = "BUY" | "WAIT" | "CASH";

export const MARKET_VERDICT: Record<
  MarketState,
  { verdict: CoachVerdict; headline: string; oneLiner: string }
> = {
  CONFIRMED_UPTREND: {
    verdict: "BUY",
    headline: "Look for buys",
    oneLiner: "The market is healthy. You can take 1–2 checklist setups with your normal size.",
  },
  UPTREND_UNDER_PRESSURE: {
    verdict: "WAIT",
    headline: "Wait — or keep size tiny",
    oneLiner: "Selling pressure is showing up. Prefer cash. If you trade, cut size in half.",
  },
  RALLY_ATTEMPT: {
    verdict: "WAIT",
    headline: "Wait for confirmation",
    oneLiner: "This looks like a bounce, not a confirmed uptrend. Stay mostly in cash.",
  },
  CORRECTION: {
    verdict: "CASH",
    headline: "Stay in cash",
    oneLiner: "Do nothing today. No new buys. Capital protection comes first.",
  },
};

export const MARKET_STATE_COLOR: Record<MarketState, string> = {
  CONFIRMED_UPTREND: "green",
  UPTREND_UNDER_PRESSURE: "yellow",
  RALLY_ATTEMPT: "orange",
  CORRECTION: "red",
};

export const MARKET_STATE_ACTION: Record<MarketState, string> = {
  CONFIRMED_UPTREND: "Look for buys. Take 1–2 checklist setups with your normal size.",
  UPTREND_UNDER_PRESSURE: "Wait, or keep size tiny. Selling pressure is showing up.",
  RALLY_ATTEMPT: "Wait. This is a bounce until the market confirms a new uptrend.",
  CORRECTION: "Stay in cash. Do nothing today — protect your capital.",
};

export const STAGE_PLAIN: Record<number, string> = {
  1: "Quiet / recovering — not a buy zone yet",
  2: "Uptrend — the best environment for new buys",
  3: "Topping / stalling — be careful",
  4: "Downtrend — prefer cash",
};

export interface TrendTemplateRuleResult {
  rule: number;
  name: string;
  passed: boolean;
  value: number | string | null;
  threshold: string;
}

export interface ScreenerRow {
  symbol: string;
  name: string;
  sector: string | null;
  ltp: number;
  rsRating: number;
  pctFrom52wHigh: number;
  pctAbove52wLow: number;
  trendScore: number;
  volumeVs50Avg: number;
  rules: TrendTemplateRuleResult[];
}

export const criteria = criteriaJson;

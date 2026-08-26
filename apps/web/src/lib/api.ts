const WORKER = process.env.WORKER_API_URL ?? "http://localhost:8000";

export async function workerFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${WORKER}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status}: ${text}`);
  }
  return res.json() as Promise<T>;
}

export type MarketHealthResponse = {
  asOf: string;
  marketState: string;
  rationale: string;
  payload: {
    market_state: string;
    rationale: string[];
    indices: Array<{
      index_symbol: string;
      stage: number;
      label: string;
      price: number;
      sma50: number | null;
      sma200: number | null;
      sma50_rising: boolean;
      sma200_rising: boolean;
    }>;
    commodities?: Array<{
      index_symbol: string;
      stage: number;
      label: string;
      price: number;
      sma50: number | null;
      sma200: number | null;
      sma50_rising: boolean;
      sma200_rising: boolean;
    }>;
    breadth: {
      pct_above_sma50: number | null;
      pct_above_sma200: number | null;
      advance_decline_daily: number | null;
      advance_decline_10d: number | null;
      new_highs: number | null;
      new_lows: number | null;
    };
    distribution_days: number;
    follow_through: boolean;
    follow_through_detail: string | null;
  };
};

export type CapSegment = "LARGE" | "MID" | "SMALL" | "UNKNOWN";

export type VcpStatus = "NONE" | "WAIT" | "BUY" | "EXTENDED";

export type VcpResult = {
  status: VcpStatus;
  pivot: number | null;
  stop: number | null;
  contractions: number;
  contractionPcts: number[];
  volumeDryUp: boolean;
  pctPastPivot: number | null;
  plain: string;
  reasons: string[];
};

export type ScreenerResponse = {
  asOf: string | null;
  capFilter?: string;
  rows: Array<{
    symbol: string;
    name: string | null;
    sector: string | null;
    capSegment?: CapSegment | string;
    ltp: number;
    rsRating: number;
    pctFrom52wHigh: number;
    pctAbove52wLow: number;
    trendScore: number;
    volumeVs50Avg: number;
    rules: Array<{
      rule: number;
      name: string;
      passed: boolean;
      value: number | string | null;
      threshold: string;
    }>;
    vcp?: VcpResult | null;
    isFno?: boolean;
    fnoLotSize?: number | null;
    lotUpdatedAt?: string | null;
  }>;
};

export type MarketLeadersResponse = {
  asOf: string | null;
  bulls: Array<{
    symbol: string;
    name: string | null;
    sector: string | null;
    ltp: number;
    dayChangePct?: number;
    rsRating?: number;
    trendScore?: number;
    pctFrom52wHigh?: number;
    pctAbove52wLow?: number;
  }>;
  bears: Array<{
    symbol: string;
    name: string | null;
    sector: string | null;
    ltp: number;
    dayChangePct?: number;
    rsRating?: number;
    trendScore?: number;
    pctFrom52wHigh?: number;
    pctAbove52wLow?: number;
  }>;
  mode?: string;
};

export type SectorHeatmapResponse = {
  asOf: string | null;
  capFilter?: string;
  focusNote?: string;
  sectors: Array<{
    sector: string;
    count: number;
    avgRs: number;
    pctTrendTemplate8: number;
    pctRs80Plus: number;
    pctNear52wHigh: number;
    rallyScore: number;
    label: string;
    leaders: Array<{
      symbol: string;
      rsRating: number;
      trendScore: number;
      pctFrom52wHigh: number;
    }>;
  }>;
  capSummary: Array<{
    capSegment: string;
    count: number;
    avgRs: number;
    passTrendTemplate8: number;
    pctTrendTemplate8: number;
    highRs: number;
  }>;
};

export type TradingSettings = {
  accountSizeInr: number;
  maxRiskPctPerTrade: number;
  maxPositionWeightPct: number;
  maxPortfolioHeatPct: number;
  universe: string;
  defaultStopPct: number;
  riskPreset?: string;
  autoPaperEnabled?: boolean;
  autoPaperMaxOpen?: number;
  autoPaperMinScore?: number;
  autoPaperMinRs?: number;
  autoPaperLastRunAt?: string | null;
  autoPaperLastSummary?: string | null;
};

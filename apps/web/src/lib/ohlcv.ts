export type OhlcvBar = {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  sma50: number | null;
  sma150: number | null;
  sma200: number | null;
  high52w: number | null;
  low52w: number | null;
};

export type OhlcvResponse = {
  symbol: string;
  name: string | null;
  bars: OhlcvBar[];
  levels: {
    sma50: number | null;
    sma150: number | null;
    sma200: number | null;
    high52w: number | null;
    low52w: number | null;
    last: number | null;
  };
};

export type ChartLevel = {
  price: number;
  label: string;
  color: string;
  lineStyle?: number; // LineStyle enum from lightweight-charts
};

export async function fetchOhlcv(symbol: string, days = 252): Promise<OhlcvResponse> {
  const res = await fetch(`/api/ohlcv/${encodeURIComponent(symbol)}?days=${days}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Failed to load chart for ${symbol}`);
  }
  return res.json() as Promise<OhlcvResponse>;
}

export async function fetchIndexOhlcv(symbol: string, days = 252): Promise<OhlcvResponse> {
  const res = await fetch(`/api/index/${encodeURIComponent(symbol)}/ohlcv?days=${days}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Failed to load index chart for ${symbol}`);
  }
  return res.json() as Promise<OhlcvResponse>;
}

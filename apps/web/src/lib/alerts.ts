import type { MarketHealthResponse, ScreenerResponse } from "@/lib/api";
import { asMarketState } from "@/lib/coach";
import type { PaperTrade } from "@/lib/paper";

export type AppAlert = {
  id: string;
  kind: "market" | "buy-level" | "stop" | "cash";
  title: string;
  body: string;
  href: string;
  tone: "down" | "warn" | "up" | "neutral";
};

const LAST_STATE_KEY = "sepa-last-market-state";

export function rememberMarketState(state: string): string | null {
  if (typeof window === "undefined") return null;
  const prev = localStorage.getItem(LAST_STATE_KEY);
  localStorage.setItem(LAST_STATE_KEY, state);
  return prev;
}

export function computeAlerts(input: {
  health: MarketHealthResponse | null;
  rows: ScreenerResponse["rows"];
  watchSymbols: string[];
  openTrades: PaperTrade[];
  previousState: string | null;
}): AppAlert[] {
  const alerts: AppAlert[] = [];
  const state = asMarketState(input.health?.marketState);
  const bySymbol = new Map(input.rows.map((r) => [r.symbol, r]));

  if (
    input.previousState &&
    state &&
    input.previousState !== state &&
    state === "CORRECTION"
  ) {
    alerts.push({
      id: "market-correction",
      kind: "market",
      title: "Market flipped to Correction",
      body: "Stay in cash. No new buys until the tape heals. Protect the account first.",
      href: "/",
      tone: "down",
    });
  } else if (state === "CORRECTION") {
    alerts.push({
      id: "stay-cash",
      kind: "cash",
      title: "Stay in cash today",
      body: "Correction is still on. Do nothing is a valid — and often the best — trade.",
      href: "/",
      tone: "down",
    });
  }

  for (const symbol of input.watchSymbols) {
    const row = bySymbol.get(symbol);
    if (!row) continue;
    if (row.pctFrom52wHigh >= -5 && row.trendScore >= 7) {
      alerts.push({
        id: `near-${symbol}`,
        kind: "buy-level",
        title: `${symbol} is near a buy zone`,
        body: `It is ${row.pctFrom52wHigh.toFixed(1)}% from the 52-week high with checklist ${row.trendScore}/8. Watch for a tight breakout — don't chase.`,
        href: "/watchlist",
        tone: "up",
      });
    }
  }

  for (const trade of input.openTrades) {
    const row = bySymbol.get(trade.symbol);
    const px = row?.ltp ?? trade.entry;
    if (px <= trade.stop) {
      alerts.push({
        id: `stop-${trade.id}`,
        kind: "stop",
        title: `${trade.symbol} — stop hit (paper)`,
        body: `Last price ₹${px.toFixed(2)} is at or below your stop ₹${trade.stop.toFixed(2)}. Close the paper trade and journal why.`,
        href: "/paper",
        tone: "down",
      });
    }
  }

  return alerts;
}

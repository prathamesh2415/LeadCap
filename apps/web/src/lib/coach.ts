import {
  MARKET_VERDICT,
  type CoachVerdict,
  type MarketState,
} from "@sepa/shared";
import type { MarketHealthResponse, ScreenerResponse } from "@/lib/api";

export type ScreenerRow = ScreenerResponse["rows"][number];

export function asMarketState(raw: string | null | undefined): MarketState | null {
  if (
    raw === "CONFIRMED_UPTREND" ||
    raw === "UPTREND_UNDER_PRESSURE" ||
    raw === "RALLY_ATTEMPT" ||
    raw === "CORRECTION"
  ) {
    return raw;
  }
  return null;
}

export function formatRelativeStrength(rs: number): string {
  return `Stronger than ~${Math.round(rs)}% of stocks lately`;
}

export function formatRsCompact(rs: number): string {
  return `Beats ~${Math.round(rs)}%`;
}

export function paperEntriesAllowed(state: MarketState | null): boolean {
  return state === "CONFIRMED_UPTREND" || state === "UPTREND_UNDER_PRESSURE";
}

export function coachReasons(health: MarketHealthResponse): string[] {
  const state = asMarketState(health.marketState);
  const b = health.payload.breadth;
  const dist = health.payload.distribution_days;
  const pct50 = b.pct_above_sma50;
  const reasons: string[] = [];

  if (state === "CORRECTION") {
    reasons.push("The overall market is in a downtrend. New buys usually fail here.");
    if (dist >= 4) {
      reasons.push(
        `${dist} heavy selling days recently — big money has been dumping, not buying.`,
      );
    }
    if (pct50 != null) {
      reasons.push(
        `Only ${pct50.toFixed(0)}% of stocks are holding above their 50-day average.`,
      );
    }
  } else if (state === "RALLY_ATTEMPT") {
    reasons.push("This looks like a bounce. Wait until the market proves a new uptrend.");
    if (health.payload.follow_through) {
      reasons.push("A follow-through day showed up — watch closely, still don't chase.");
    } else {
      reasons.push("No follow-through day yet, so the bounce is unconfirmed.");
    }
    if (pct50 != null) {
      reasons.push(`${pct50.toFixed(0)}% of stocks sit above their 50-day average.`);
    }
  } else if (state === "UPTREND_UNDER_PRESSURE") {
    reasons.push("The uptrend is still on, but selling pressure is leaking in.");
    if (dist >= 4) {
      reasons.push(`${dist} distribution days — institutions have been selling into strength.`);
    }
    if (pct50 != null && pct50 < 55) {
      reasons.push(
        `Breadth is soft: ${pct50.toFixed(0)}% of stocks above the 50-day average (healthy is ~55%+).`,
      );
    }
  } else {
    reasons.push("The main index is in an uptrend (Stage 2) — historically the best time to buy.");
    if (pct50 != null) {
      reasons.push(`${pct50.toFixed(0)}% of stocks are above their 50-day average.`);
    }
    if (dist < 4) {
      reasons.push(`Only ${dist} heavy selling days lately — selling is not out of control.`);
    }
  }

  return reasons.slice(0, 3);
}

export function ideaReasons(row: ScreenerRow): string[] {
  const reasons: string[] = [];
  if (row.vcp && row.vcp.status !== "NONE" && row.vcp.reasons?.length) {
    reasons.push(...row.vcp.reasons.slice(0, 2));
  } else {
    reasons.push(formatRelativeStrength(row.rsRating));
    const passed = row.rules.filter((r) => r.passed).length;
    reasons.push(`Checklist ${row.trendScore}/8 (${passed} rules passed).`);
  }
  if (row.pctFrom52wHigh >= -5) {
    reasons.push(`Sitting near its 52-week high (${row.pctFrom52wHigh.toFixed(1)}%) — leaders live here.`);
  } else if (row.pctFrom52wHigh >= -12) {
    reasons.push(`${Math.abs(row.pctFrom52wHigh).toFixed(1)}% below the 52-week high — close enough to study.`);
  } else if (reasons.length < 3) {
    reasons.push(
      `${Math.abs(row.pctFrom52wHigh).toFixed(1)}% below the 52-week high — often too extended to chase.`,
    );
  }
  return reasons.slice(0, 3);
}

function vcpRank(row: ScreenerRow): number {
  const s = row.vcp?.status;
  if (s === "BUY") return 3;
  if (s === "WAIT") return 2;
  if (s === "EXTENDED") return 0;
  return 1;
}

export function pickTodaysIdeas(rows: ScreenerRow[], limit = 3): ScreenerRow[] {
  return rows
    .filter((r) => r.trendScore >= 7 && r.rsRating >= 70)
    .sort(
      (a, b) =>
        vcpRank(b) - vcpRank(a) ||
        b.rsRating - a.rsRating ||
        b.trendScore - a.trendScore,
    )
    .slice(0, limit);
}

export function emptyAaaCopy(state: MarketState | null, aaaCount: number): {
  title: string;
  body: string;
} | null {
  if (aaaCount > 0) return null;
  if (state === "CORRECTION") {
    return {
      title: "Zero AAA setups — and that is the point",
      body: "The market is in a correction. High-quality breakouts almost disappear here. The app is not broken — the checklist is keeping you in cash on purpose.",
    };
  }
  if (state === "RALLY_ATTEMPT" || state === "UPTREND_UNDER_PRESSURE") {
    return {
      title: "No AAA names today — weak or choppy tape",
      body: "AAA means 8/8 checklist, strong vs the rest of the market, and near a 52-week high. When breadth is soft, that filter correctly returns nothing. Study, don't force a trade.",
    };
  }
  return {
    title: "No AAA names passed the filter",
    body: "AAA is deliberately strict. Refresh after the close, or study the 'almost AAA' list. Never invent a setup because the list is empty.",
  };
}

export function verdictFor(state: string | null | undefined): {
  verdict: CoachVerdict;
  headline: string;
  oneLiner: string;
} {
  const key = asMarketState(state ?? null) ?? "RALLY_ATTEMPT";
  return MARKET_VERDICT[key];
}

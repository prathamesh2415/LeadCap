import type { ScreenerResponse } from "@/lib/api";
import type { SetupTeaserCard } from "@/components/BlurredSetupsTeaser";
import { DEFAULT_SETTINGS } from "@/lib/presets";

function fmt(n: number): string {
  return n.toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

/** Build blurred teaser cards from live screener rows (numbers still shown blurred). */
export function buildLiveTeasers(
  rows: ScreenerResponse["rows"] | undefined,
  accountSizeInr = DEFAULT_SETTINGS.accountSizeInr,
  riskPct = DEFAULT_SETTINGS.maxRiskPctPerTrade,
): SetupTeaserCard[] {
  if (!rows?.length) return [];
  const budget = accountSizeInr * (riskPct / 100);
  return rows
    .filter((r) => r.trendScore >= 7 && r.ltp > 0)
    .sort((a, b) => {
      const score = (r: (typeof rows)[number]) =>
        r.vcp?.status === "BUY" ? 3 : r.vcp?.status === "WAIT" ? 2 : 1;
      return score(b) - score(a) || b.rsRating - a.rsRating || b.trendScore - a.trendScore;
    })
    .slice(0, 3)
    .map((r) => {
      const pivot = r.vcp?.pivot;
      const vcpStop = r.vcp?.stop;
      const entry = pivot && pivot > 0 ? pivot : r.ltp;
      const stop =
        vcpStop && vcpStop < entry ? vcpStop : entry * (1 - 0.08);
      const riskPerShare = Math.max(entry - stop, 0.01);
      const shares = Math.max(1, Math.floor(budget / riskPerShare));
      const risk = shares * riskPerShare;
      const target = entry + 2 * riskPerShare;
      return {
        symbol: r.symbol,
        name: r.name,
        badge:
          r.vcp?.status === "BUY"
            ? "Buy"
            : r.vcp?.status === "WAIT"
              ? "Wait"
              : (r.sector ?? r.capSegment ?? "NSE").slice(0, 14),
        score: `${r.trendScore}/8`,
        entry: fmt(entry),
        stop: fmt(stop),
        risk: `₹${fmt(risk)}`,
        target: fmt(target),
      };
    });
}

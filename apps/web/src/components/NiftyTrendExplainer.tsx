"use client";

import { PriceChart } from "@/components/PriceChart";

type IndexStage = {
  index_symbol: string;
  stage: number;
  label: string;
  price: number;
  sma50: number | null;
  sma200: number | null;
  sma50_rising: boolean;
  sma200_rising: boolean;
};

const STAGE_HOW: Record<number, { title: string; meaning: string }> = {
  1: {
    title: "Stage 1 — Quiet base",
    meaning: "Price is recovering sideways. Not the ideal buy zone yet — wait for Stage 2.",
  },
  2: {
    title: "Stage 2 — Uptrend (buy zone)",
    meaning:
      "Price is above rising 50-day and 200-day averages, and the 150-day sits in the right order. This is where RupeeRisk prefers new buys.",
  },
  3: {
    title: "Stage 3 — Topping / stalling",
    meaning: "Momentum is fading. Be careful with new buys — risk rises here.",
  },
  4: {
    title: "Stage 4 — Downtrend (prefer cash)",
    meaning: "Price is below falling long-term averages. Capital protection comes first.",
  },
};

export function NiftyTrendExplainer({
  nifty,
}: {
  nifty: IndexStage | null | undefined;
}) {
  const stage = nifty?.stage ?? 0;
  const how = STAGE_HOW[stage] ?? {
    title: "Reading the market trend",
    meaning: "We use Nifty 50 price vs key moving averages to judge the overall market climate.",
  };

  const levels = [
    nifty?.sma50 != null
      ? { price: nifty.sma50, label: "50-day avg", color: "#0f6e56" }
      : null,
    nifty?.sma200 != null
      ? { price: nifty.sma200, label: "200-day avg", color: "#6b7a8d" }
      : null,
  ].filter(Boolean) as { price: number; label: string; color: string }[];

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-display text-xl text-slate-ink">Why we say this trend</h2>
        <p className="mt-1 max-w-2xl text-sm text-slate-soft">
          Nifty 50 is the market thermometer. RupeeRisk does not guess — we read price against the
          50-day and 200-day averages (Stage analysis).
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="panel overflow-hidden p-3 sm:p-4">
          <p className="mb-2 text-xs font-medium text-slate-soft">Nifty 50 · with 50 & 200-day averages</p>
          <PriceChart symbol="NIFTY50" kind="index" height={280} days={252} levels={levels} />
        </div>

        <div className="space-y-3">
          <div className="rounded-2xl border border-brand/25 bg-brand-soft/40 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand">
              Current read
            </p>
            <p className="mt-1 font-display text-xl text-slate-ink">{how.title}</p>
            <p className="mt-2 text-sm text-slate-body">{how.meaning}</p>
            {nifty && (
              <dl className="mt-3 space-y-1.5 text-sm text-slate-body">
                <div className="flex justify-between gap-2">
                  <dt>Nifty last</dt>
                  <dd className="tabular font-medium">{nifty.price.toFixed(2)}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Above 50-day?</dt>
                  <dd>{nifty.sma50 != null && nifty.price > nifty.sma50 ? "Yes" : "No"}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Above 200-day?</dt>
                  <dd>{nifty.sma200 != null && nifty.price > nifty.sma200 ? "Yes" : "No"}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Averages rising?</dt>
                  <dd>
                    50d: {nifty.sma50_rising ? "Yes" : "No"} · 200d:{" "}
                    {nifty.sma200_rising ? "Yes" : "No"}
                  </dd>
                </div>
              </dl>
            )}
          </div>

          <ol className="space-y-2 rounded-2xl border border-slate-line bg-white p-4 text-sm text-slate-body">
            <li>
              <strong className="text-slate-ink">1.</strong> Plot Nifty vs 50-day & 200-day averages
              on the chart.
            </li>
            <li>
              <strong className="text-slate-ink">2.</strong> Stage 2 needs price above rising
              averages — that is our “healthy uptrend” for new buys.
            </li>
            <li>
              <strong className="text-slate-ink">3.</strong> If Stage 4, we prefer cash even if
              individual stocks look tempting.
            </li>
            <li>
              <strong className="text-slate-ink">4.</strong> Then we scan the stock market for
              Trend Template names that match that climate.
            </li>
          </ol>
        </div>
      </div>
    </section>
  );
}

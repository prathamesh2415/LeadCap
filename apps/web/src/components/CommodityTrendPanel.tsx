"use client";

import { useEffect, useState } from "react";
import { PriceChart } from "@/components/PriceChart";
import { STAGE_PLAIN } from "@sepa/shared";

type CommodityItem = {
  symbol: string;
  name: string;
  available: boolean;
  index_symbol?: string;
  label?: string;
  stage?: number;
  stageLabel?: string;
  price?: number;
  sma50?: number | null;
  sma200?: number | null;
  dayChangePct?: number | null;
  weekChangePct?: number | null;
  monthChangePct?: number | null;
  pctVsSma50?: number | null;
  pctVsSma200?: number | null;
  traderTake?: string;
  asOf?: string;
};

function stageBadge(stage: number): string {
  if (stage === 2) return "bg-up-soft text-up";
  if (stage === 4) return "bg-down-soft text-down";
  if (stage === 3) return "bg-warn-soft text-warn";
  return "bg-canvas-muted text-slate-soft";
}

function Pct({ value }: { value: number | null | undefined }) {
  if (value == null || Number.isNaN(value)) return <span className="text-slate-soft">—</span>;
  const tone = value > 0 ? "text-up" : value < 0 ? "text-down" : "text-slate-ink";
  const sign = value > 0 ? "+" : "";
  return (
    <span className={`tabular font-medium ${tone}`}>
      {sign}
      {value.toFixed(2)}%
    </span>
  );
}

export function CommodityTrendPanel() {
  const [items, setItems] = useState<CommodityItem[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/commodities")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok && (!data.items || data.items.length === 0)) {
          throw new Error(data.error ?? "Commodity data unavailable");
        }
        if (cancelled) return;
        setItems(data.items ?? []);
        setNote(data.proxyNote ?? null);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Unavailable");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-display text-xl text-slate-ink">Commodity climate</h2>
        <p className="mt-1 text-sm text-slate-soft">
          {note ??
            "Gold & silver via INR ETF proxies — price, day move, and trend stage for traders."}
        </p>
      </div>

      {loading && (
        <div className="panel px-4 py-6 text-sm text-slate-soft">
          Loading gold &amp; silver (first load may fetch Yahoo bars)…
        </div>
      )}
      {!loading && error && (
        <div className="panel px-4 py-6 text-sm text-slate-soft">{error}</div>
      )}

      {!loading && !error && (
        <div className="grid gap-4 lg:grid-cols-2">
          {items.map((c) => {
            if (!c.available || c.price == null) {
              return (
                <article key={c.symbol} className="panel p-4">
                  <p className="font-display text-lg text-slate-ink">{c.name}</p>
                  <p className="mt-2 text-sm text-slate-soft">{c.traderTake}</p>
                </article>
              );
            }

            const levels = [
              c.sma50 != null ? { price: c.sma50, label: "50-day", color: "#0f6e56" } : null,
              c.sma200 != null ? { price: c.sma200, label: "200-day", color: "#6b7a8d" } : null,
            ].filter(Boolean) as { price: number; label: string; color: string }[];

            return (
              <article key={c.symbol} className="panel overflow-hidden p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-slate-soft">{c.name}</p>
                    <p className="mt-1 font-display text-2xl tabular text-slate-ink">
                      ₹{c.price.toFixed(2)}
                    </p>
                    <p className="mt-1 text-sm">
                      Day <Pct value={c.dayChangePct} />
                      <span className="text-slate-soft"> · </span>
                      Week <Pct value={c.weekChangePct} />
                    </p>
                    <p className="mt-2 text-sm font-medium text-slate-body">
                      {c.traderTake}
                      {c.stage != null ? ` · Stage ${c.stage}` : ""}
                    </p>
                    {c.stage != null && (
                      <p className="mt-1 text-xs text-slate-soft">{STAGE_PLAIN[c.stage]}</p>
                    )}
                  </div>
                  {c.stage != null && (
                    <span className={`badge ${stageBadge(c.stage)}`}>Stage {c.stage}</span>
                  )}
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-2 text-sm text-slate-body sm:grid-cols-4">
                  <div>
                    <dt className="text-xs text-slate-soft">vs 50-day</dt>
                    <dd>
                      <Pct value={c.pctVsSma50} />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-soft">vs 200-day</dt>
                    <dd>
                      <Pct value={c.pctVsSma200} />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-soft">Month</dt>
                    <dd>
                      <Pct value={c.monthChangePct} />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-soft">As of</dt>
                    <dd className="text-xs tabular text-slate-ink">{c.asOf ?? "—"}</dd>
                  </div>
                </dl>

                <div className="mt-3 overflow-hidden rounded-xl border border-slate-line">
                  <PriceChart
                    symbol={c.symbol}
                    kind="index"
                    height={180}
                    days={180}
                    levels={levels}
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

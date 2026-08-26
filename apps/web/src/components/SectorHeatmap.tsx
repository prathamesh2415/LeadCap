"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import Link from "next/link";

type Leader = {
  symbol: string;
  rsRating: number;
  trendScore: number;
  pctFrom52wHigh: number;
};

type SectorCell = {
  sector: string;
  count: number;
  avgRs: number;
  pctTrendTemplate8: number;
  pctRs80Plus: number;
  pctNear52wHigh: number;
  rallyScore: number;
  label: string;
  leaders: Leader[];
};

type HeatmapPayload = {
  asOf?: string | null;
  focusNote?: string;
  sectors?: SectorCell[];
  error?: string;
};

/** Classic hitmap palette: hot green → cool slate */
function hitColor(score: number): { bg: string; fg: string } {
  if (score >= 75) return { bg: "#0a5c45", fg: "#ffffff" };
  if (score >= 65) return { bg: "#0f6e56", fg: "#ffffff" };
  if (score >= 55) return { bg: "#1a8f6e", fg: "#ffffff" };
  if (score >= 45) return { bg: "#7cbc9a", fg: "#12352a" };
  if (score >= 35) return { bg: "#d4e8dc", fg: "#1c2430" };
  return { bg: "#e8ecf0", fg: "#6b7a8d" };
}

function cellSpan(score: number, count: number, maxCount: number): string {
  const weight = score / 100 + (count / Math.max(maxCount, 1)) * 0.5;
  if (weight >= 1.1) return "sm:col-span-2 sm:row-span-2";
  if (weight >= 0.85) return "sm:col-span-2";
  return "";
}

export function SectorHeatmap({ initialCap = "ALL" }: { initialCap?: string }) {
  const [cap, setCap] = useState(initialCap);
  const [data, setData] = useState<HeatmapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [hover, setHover] = useState<SectorCell | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/sectors/heatmap?cap=${encodeURIComponent(cap)}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!cancelled) setData(json);
      } catch {
        if (!cancelled) setData({ error: "Could not load sector hitmap", sectors: [] });
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [cap]);

  const sectors = data?.sectors ?? [];
  const maxCount = Math.max(...sectors.map((s) => s.count), 1);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl text-slate-ink">Sector hitmap</h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-soft">
            Hot = industries in rally. Cool = lagging. Across the full stock market.
            {data?.asOf ? ` · as of ${data.asOf}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["ALL", "All stocks"],
              ["LARGE", "Large"],
              ["MID", "Mid"],
              ["SMALL", "Small"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={clsx(
                "rounded-xl px-3 py-1.5 text-xs font-medium transition",
                cap === value
                  ? "bg-brand text-white"
                  : "bg-white text-slate-body ring-1 ring-slate-line hover:bg-canvas-muted",
              )}
              onClick={() => setCap(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-soft">
        <span>Cool</span>
        <div className="flex h-2.5 overflow-hidden rounded-full">
          {["#e8ecf0", "#d4e8dc", "#7cbc9a", "#1a8f6e", "#0f6e56", "#0a5c45"].map((c) => (
            <span key={c} className="h-full w-6" style={{ background: c }} />
          ))}
        </div>
        <span>Hot rally</span>
      </div>

      {loading && <p className="text-sm text-slate-soft">Building sector hitmap…</p>}

      {!loading && sectors.length === 0 && (
        <div className="panel border-dashed p-6 text-sm text-slate-soft">
          {data?.error ?? "No sector data yet — refresh market data first."}
        </div>
      )}

      {!loading && sectors.length > 0 && (
        <div className="grid auto-rows-[minmax(88px,auto)] grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-6">
          {sectors.map((s) => {
            const { bg, fg } = hitColor(s.rallyScore);
            return (
              <button
                type="button"
                key={s.sector}
                className={clsx(
                  "relative flex flex-col justify-between rounded-lg p-2.5 text-left transition hover:ring-2 hover:ring-slate-ink/20",
                  cellSpan(s.rallyScore, s.count, maxCount),
                )}
                style={{ background: bg, color: fg }}
                onMouseEnter={() => setHover(s)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(s)}
                onBlur={() => setHover(null)}
              >
                <span className="text-[11px] font-semibold leading-tight line-clamp-2">
                  {s.sector}
                </span>
                <span className="mt-1 text-xl font-semibold tabular leading-none">
                  {s.rallyScore.toFixed(0)}
                </span>
                <span className="mt-1 text-[10px] opacity-90">{s.count} stocks · {s.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {hover && (
        <div className="rounded-xl border border-slate-line bg-white px-4 py-3 text-sm shadow-card">
          <p className="font-medium text-slate-ink">{hover.sector}</p>
          <p className="mt-1 text-slate-soft">
            Hit score {hover.rallyScore} · {hover.count} names · avg strength ~{hover.avgRs}% ·{" "}
            {hover.pctTrendTemplate8}% pass 8/8 · {hover.pctNear52wHigh}% near highs
          </p>
          {hover.leaders.length > 0 && (
            <p className="mt-1 text-xs text-slate-soft">
              Leaders:{" "}
              {hover.leaders.map((L, i) => (
                <span key={L.symbol}>
                  {i > 0 ? ", " : ""}
                  <Link href={`/screener?symbol=${L.symbol}`} className="text-brand underline">
                    {L.symbol}
                  </Link>
                </span>
              ))}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

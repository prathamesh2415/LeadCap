"use client";

import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import Link from "next/link";
import { SegmentBanner } from "@/components/SegmentBanner";
import { PriceChart } from "@/components/PriceChart";

type AthRow = {
  symbol: string;
  name: string | null;
  sector: string | null;
  capSegment: string;
  ltp: number;
  ath: number;
  pctFromAth: number;
  atAth: boolean;
  asOf: string;
  rsRating: number | null;
  trendScore: number | null;
  isFno?: boolean;
};

type AthPayload = {
  asOf?: string | null;
  atAthCount?: number;
  nearAthCount?: number;
  segmentNote?: string;
  rows?: AthRow[];
  error?: string;
};

export function AthDesk() {
  const [data, setData] = useState<AthPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"AT" | "NEAR">("AT");
  const [cap, setCap] = useState<"ALL" | "MID,SMALL" | "MID" | "SMALL" | "LARGE">("ALL");
  const [selected, setSelected] = useState<AthRow | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/ath?cap=${encodeURIComponent(cap)}&near_pct=3`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!cancelled) setData(json);
      } catch {
        if (!cancelled) setData({ error: "Could not load ATH list", rows: [] });
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [cap]);

  const rows = useMemo(() => {
    const all = data?.rows ?? [];
    if (mode === "AT") return all.filter((r) => r.atAth);
    return all;
  }, [data, mode]);

  useEffect(() => {
    if (selected && !rows.find((r) => r.symbol === selected.symbol)) {
      setSelected(rows[0] ?? null);
    } else if (!selected && rows[0]) {
      setSelected(rows[0]);
    }
  }, [rows, selected]);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-brand">
          Stock market · ATH
        </p>
        <h1 className="font-display text-3xl text-slate-ink">All-time highs</h1>
        <p className="mt-1 max-w-2xl text-slate-soft">
          Names printing or sitting on all-time highs across the NSE stock market. ATH uses full
          price history in your data, not only the 52-week high.
        </p>
      </div>

      <SegmentBanner />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["AT", `At ATH (${data?.atAthCount ?? 0})`],
              ["NEAR", `Within 3% (${data?.nearAthCount ?? 0})`],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={clsx(
                "rounded-xl px-3 py-1.5 text-xs font-medium",
                mode === value ? "bg-brand text-white" : "bg-white ring-1 ring-slate-line",
              )}
              onClick={() => setMode(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1 text-xs text-slate-soft">
          Cap
          <select
            className="field !w-auto !py-2"
            value={cap}
            onChange={(e) => setCap(e.target.value as typeof cap)}
          >
            <option value="ALL">All stocks</option>
            <option value="LARGE">Largecap</option>
            <option value="MID,SMALL">Mid + Small</option>
            <option value="MID">Midcap only</option>
            <option value="SMALL">Smallcap only</option>
          </select>
        </label>
      </div>

      {loading && <p className="text-sm text-slate-soft">Scanning stock-market ATH…</p>}

      {!loading && rows.length === 0 && (
        <div className="panel border-dashed p-6 text-sm text-slate-soft">
          {data?.error ??
            "No names at ATH right now. Refresh today’s data, or switch to Within 3%."}
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="panel overflow-hidden">
          <div className="panel-head">
            <span className="panel-title">ATH leaders</span>
            <span className="text-xs text-slate-soft">{rows.length} stocks</span>
          </div>
          <div className="max-h-[70vh] overflow-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Stock</th>
                  <th>Cap</th>
                  <th>Sector</th>
                  <th className="!text-right">Price</th>
                  <th className="!text-right">ATH</th>
                  <th className="!text-right">vs ATH</th>
                  <th className="!text-right">RS</th>
                  <th className="!text-right">Score</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.symbol}
                    className={clsx(
                      "cursor-pointer",
                      selected?.symbol === r.symbol && "!bg-brand-soft",
                    )}
                    onClick={() => setSelected(r)}
                  >
                    <td>
                      <div className="font-medium text-slate-ink">{r.symbol}</div>
                      <div className="max-w-[140px] truncate text-xs text-slate-soft">{r.name}</div>
                    </td>
                    <td>
                      <span
                        className={clsx(
                          "badge text-[10px]",
                          r.capSegment === "MID"
                            ? "bg-brand-soft text-brand"
                            : "bg-up-soft text-up",
                        )}
                      >
                        {r.capSegment}
                      </span>
                    </td>
                    <td className="text-slate-body">{r.sector ?? "—"}</td>
                    <td className="text-right tabular">{r.ltp.toFixed(2)}</td>
                    <td className="text-right tabular text-slate-soft">{r.ath.toFixed(2)}</td>
                    <td
                      className={clsx(
                        "text-right tabular font-medium",
                        r.atAth ? "text-up" : "text-warn",
                      )}
                    >
                      {r.atAth ? "ATH" : `${r.pctFromAth.toFixed(1)}%`}
                    </td>
                    <td className="text-right tabular">{r.rsRating?.toFixed(0) ?? "—"}</td>
                    <td className="text-right">
                      {r.trendScore != null ? `${r.trendScore}/8` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <aside className="panel p-4 sm:p-5">
          {selected ? (
            <>
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <p className="panel-title">Chart</p>
                  <h2 className="font-display text-2xl">{selected.symbol}</h2>
                  <p className="text-sm text-slate-soft">
                    {selected.name} · {selected.capSegment}
                    {selected.atAth ? " · At all-time high" : ` · ${selected.pctFromAth.toFixed(1)}% from ATH`}
                  </p>
                </div>
                <Link href="/screener" className="btn-ghost text-xs">
                  Ideas
                </Link>
              </div>
              <PriceChart
                symbol={selected.symbol}
                height={300}
                days={252}
                levels={[
                  { price: selected.ath, label: "ATH", color: "#0f6e56" },
                  { price: selected.ltp, label: "Last", color: "#64748b" },
                ]}
              />
            </>
          ) : (
            <p className="text-sm text-slate-soft">Pick an ATH name to chart.</p>
          )}
        </aside>
      </div>
    </div>
  );
}

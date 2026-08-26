"use client";

import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { useRouter } from "next/navigation";
import type { ScreenerResponse } from "@/lib/api";
import { fetchWatchlistRemote, toggleWatchlistRemote } from "@/lib/watchlist";
import { PriceChart } from "@/components/PriceChart";
import { Explainer } from "@/components/Explainer";
import { SegmentBanner } from "@/components/SegmentBanner";
import { formatRelativeStrength, formatRsCompact } from "@/lib/coach";

type Row = ScreenerResponse["rows"][number];
type CapFocus = "ALL" | "MID_SMALL" | "MID" | "SMALL" | "LARGE";

function matchesCap(row: Row, focus: CapFocus): boolean {
  const seg = (row.capSegment ?? "UNKNOWN").toUpperCase();
  if (focus === "ALL") return true;
  if (focus === "MID_SMALL") return seg === "MID" || seg === "SMALL";
  return seg === focus;
}

function capBadge(seg: string | undefined): string {
  const s = (seg ?? "UNKNOWN").toUpperCase();
  if (s === "MID") return "bg-brand-soft text-brand";
  if (s === "SMALL") return "bg-up-soft text-up";
  if (s === "LARGE") return "bg-canvas-muted text-slate-soft";
  return "bg-canvas-muted text-slate-soft";
}

export function ScreenerTable({ rows, asOf }: { rows: Row[]; asOf: string | null }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Row | null>(null);
  const [minScore, setMinScore] = useState(8);
  const [minRs, setMinRs] = useState(70);
  const [capFocus, setCapFocus] = useState<CapFocus>("ALL");
  const [starred, setStarred] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [jobMsg, setJobMsg] = useState<string | null>(null);

  useEffect(() => {
    void fetchWatchlistRemote().then(setStarred);
  }, []);

  const capScoped = useMemo(
    () => rows.filter((r) => matchesCap(r, capFocus)),
    [rows, capFocus],
  );

  useEffect(() => {
    const strict = capScoped.filter((r) => r.trendScore >= 8 && r.rsRating >= 70);
    if (capScoped.length > 0 && strict.length === 0) {
      setMinScore(0);
      setMinRs(0);
    }
  }, [capScoped]);

  const filtered = useMemo(
    () => capScoped.filter((r) => r.trendScore >= minScore && r.rsRating >= minRs),
    [capScoped, minScore, minRs],
  );

  async function runScreener() {
    setRunning(true);
    setJobMsg("Updating the stock list…");
    try {
      const res = await fetch("/api/jobs/screener", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not run screener");
      setJobMsg(`Updated ${data.count ?? 0} stocks`);
      router.refresh();
    } catch (err) {
      setJobMsg(err instanceof Error ? err.message : "Could not run screener");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-slate-ink">Ideas · Stock market</h1>
          <p className="mt-1 text-sm text-slate-soft">
            Trend Template across NSE stocks. {capScoped.length} in view
            {asOf ? ` · as of ${asOf}` : ""}. Showing {filtered.length}.{" "}
            <Explainer id="trendTemplate">What is the Trend Template?</Explainer>
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <button type="button" onClick={runScreener} disabled={running} className="btn-primary">
            {running ? "Updating…" : "Refresh list"}
          </button>
          <label className="flex flex-col gap-1 text-xs text-slate-soft">
            Universe
            <select
              className="field !w-auto !py-2"
              value={capFocus}
              onChange={(e) => setCapFocus(e.target.value as CapFocus)}
            >
              <option value="ALL">All stocks</option>
              <option value="LARGE">Largecap</option>
              <option value="MID_SMALL">Mid + Small</option>
              <option value="MID">Midcap only</option>
              <option value="SMALL">Smallcap only</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-slate-soft">
            Min checklist score
            <select
              className="field !w-auto !py-2"
              value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value))}
            >
              {[8, 7, 6, 5, 0].map((n) => (
                <option key={n} value={n}>
                  {n} / 8
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-slate-soft">
            Min relative strength
            <select
              className="field !w-auto !py-2"
              value={minRs}
              onChange={(e) => setMinRs(Number(e.target.value))}
            >
              {[90, 80, 70, 50, 0].map((n) => (
                <option key={n} value={n}>
                  Beats ~{n}%+
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {jobMsg && <p className="text-sm text-brand">{jobMsg}</p>}

      <SegmentBanner />

      {rows.length === 0 && (
        <div className="panel border-dashed p-6">
          <p className="font-medium">No screener results yet</p>
          <p className="mt-1 text-sm text-slate-soft">
            Click <strong>Refresh list</strong> (worker must be running on port 8000).
          </p>
        </div>
      )}

      {capScoped.length > 0 && minScore === 0 && (
        <div className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">
          Almost no stocks meet the strict 8/8 + &ldquo;beats ~70%&rdquo; filter right now (common in
          weak markets). Showing the full list so you can still explore — the app is not broken.
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="panel overflow-hidden">
          <div className="panel-head">
            <span className="panel-title">Results</span>
            <span className="text-xs text-slate-soft">{filtered.length} stocks</span>
          </div>
          <div className="max-h-[70vh] overflow-auto">
            <ul className="divide-y divide-slate-faint md:hidden">
              {filtered.length === 0 ? (
                <li className="px-4 py-10 text-center text-sm text-slate-soft">
                  Nothing matches these filters — try All caps or lower the score.
                </li>
              ) : (
                filtered.map((r) => (
                  <li key={r.symbol}>
                    <button
                      type="button"
                      onClick={() => setSelected(r)}
                      className={clsx(
                        "flex min-h-[72px] w-full items-center gap-3 px-4 py-3 text-left",
                        selected?.symbol === r.symbol && "bg-brand-soft",
                      )}
                    >
                      <span
                        role="presentation"
                        className={clsx(
                          "text-lg",
                          starred.includes(r.symbol) ? "text-warn" : "text-slate-line",
                        )}
                        onClick={(e) => {
                          e.stopPropagation();
                          void toggleWatchlistRemote(r.symbol).then(setStarred);
                        }}
                      >
                        ★
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium text-slate-ink">{r.symbol}</span>
                        <span className="block truncate text-xs text-slate-soft">
                          {formatRsCompact(r.rsRating)} · {r.trendScore}/8
                        </span>
                      </span>
                      <span className="tabular text-sm">₹{r.ltp.toFixed(2)}</span>
                    </button>
                  </li>
                ))
              )}
            </ul>
            <table className="data-table hidden md:table">
              <thead>
                <tr>
                  <th className="w-8" />
                  <th>Stock</th>
                  <th>Cap</th>
                  <th>Sector</th>
                  <th className="!text-right">Price</th>
                  <th className="!text-right">vs the list</th>
                  <th className="!text-right">vs 52w high</th>
                  <th className="!text-right">Score</th>
                  <th className="!text-right">Volume</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="!py-10 text-center text-slate-soft">
                      Nothing matches — try Mid only / Small only or lower the score.
                    </td>
                  </tr>
                ) : (
                  filtered.map((r) => (
                    <tr
                      key={r.symbol}
                      className={clsx(
                        "cursor-pointer",
                        selected?.symbol === r.symbol && "!bg-brand-soft",
                      )}
                      onClick={() => setSelected(r)}
                    >
                      <td>
                        <button
                          type="button"
                          className={clsx(
                            "text-base",
                            starred.includes(r.symbol) ? "text-warn" : "text-slate-line",
                          )}
                          onClick={(e) => {
                            e.stopPropagation();
                            void toggleWatchlistRemote(r.symbol).then(setStarred);
                          }}
                          aria-label="Add to watchlist"
                        >
                          ★
                        </button>
                      </td>
                      <td>
                        <div className="font-medium text-slate-ink">{r.symbol}</div>
                        <div className="max-w-[160px] truncate text-xs text-slate-soft">{r.name}</div>
                      </td>
                      <td>
                        <span className={clsx("badge text-[10px]", capBadge(r.capSegment))}>
                          {r.capSegment ?? "—"}
                        </span>
                      </td>
                      <td className="text-slate-body">{r.sector ?? "—"}</td>
                      <td className="text-right tabular">{r.ltp.toFixed(2)}</td>
                      <td
                        className={clsx(
                          "text-right text-xs",
                          r.rsRating >= 80 ? "text-up font-medium" : "text-slate-body",
                        )}
                        title={formatRsCompact(r.rsRating)}
                      >
                        {formatRsCompact(r.rsRating)}
                      </td>
                      <td
                        className={clsx(
                          "text-right tabular",
                          r.pctFrom52wHigh >= -5 ? "text-up" : "text-down",
                        )}
                      >
                        {r.pctFrom52wHigh.toFixed(1)}%
                      </td>
                      <td className="text-right">
                        <span
                          className={clsx(
                            "badge",
                            r.trendScore === 8
                              ? "bg-up-soft text-up"
                              : "bg-canvas-muted text-slate-soft",
                          )}
                        >
                          {r.trendScore}/8
                        </span>
                      </td>
                      <td className="text-right tabular text-slate-soft">
                        {r.volumeVs50Avg.toFixed(2)}×
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <aside className="panel overflow-hidden">
          {selected ? (
            <div className="p-4 sm:p-5">
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <p className="panel-title">Chart & checklist</p>
                  <h2 className="font-display text-2xl">{selected.symbol}</h2>
                  <p className="text-sm text-slate-soft">
                    {selected.name}
                    {selected.capSegment ? ` · ${selected.capSegment}` : ""}
                    {selected.sector ? ` · ${selected.sector}` : ""}
                  </p>
                  <p className="mt-1 text-xs text-slate-body">
                    {formatRelativeStrength(selected.rsRating)}{" "}
                    <Explainer id="rs">What is relative strength?</Explainer>
                  </p>
                </div>
                <button type="button" className="btn-ghost" onClick={() => setSelected(null)}>
                  Close
                </button>
              </div>

              <PriceChart
                symbol={selected.symbol}
                height={300}
                days={252}
                className="mb-4"
                levels={[
                  { price: selected.ltp, label: "Last", color: "#3d4a5c" },
                  ...(selected.vcp?.pivot != null
                    ? [{ price: selected.vcp.pivot, label: "Pivot", color: "#0f6e56" }]
                    : []),
                  ...(selected.vcp?.stop != null
                    ? [{ price: selected.vcp.stop, label: "Stop", color: "#c0392b" }]
                    : []),
                ]}
              />

              {selected.vcp && selected.vcp.status !== "NONE" && (
                <div
                  className={clsx(
                    "mb-4 rounded-xl px-3 py-2.5 text-sm",
                    selected.vcp.status === "BUY" && "bg-up-soft text-up",
                    selected.vcp.status === "WAIT" && "bg-warn-soft text-warn",
                    selected.vcp.status === "EXTENDED" && "bg-down-soft text-down",
                  )}
                >
                  <p className="font-medium">
                    VCP:{" "}
                    {selected.vcp.status === "BUY"
                      ? "Buy"
                      : selected.vcp.status === "WAIT"
                        ? "Wait"
                        : "Extended"}{" "}
                    <Explainer id="vcp">what is this?</Explainer>
                  </p>
                  <p className="mt-1 text-xs opacity-90">{selected.vcp.plain}</p>
                </div>
              )}

              <p className="mb-2 text-sm font-medium text-slate-ink">Checklist (pass / fail)</p>
              <ul className="space-y-2">
                {selected.rules.map((rule) => (
                  <li
                    key={rule.rule}
                    className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-slate-line px-3 py-2 text-sm"
                  >
                    <span>
                      <span
                        className={clsx(
                          "mr-2 text-xs font-semibold",
                          rule.passed ? "text-up" : "text-down",
                        )}
                      >
                        {rule.passed ? "Pass" : "Fail"}
                      </span>
                      {rule.rule}. {rule.name}
                    </span>
                    <span className="tabular text-xs text-slate-soft">
                      {String(rule.value)} · {rule.threshold}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="flex min-h-[280px] flex-col items-center justify-center gap-2 p-8 text-center">
              <p className="font-medium text-slate-ink">Pick a stock</p>
              <p className="max-w-xs text-sm text-slate-soft">
                Click any row to see its chart and why it passed or failed each rule.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

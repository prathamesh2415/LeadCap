"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import type { ScreenerResponse, TradingSettings } from "@/lib/api";
import {
  closePaperTradeRemote,
  fetchPaperAccount,
  openPaperTradeRemote,
  paperScorecard,
  subscribePaper,
  type PaperAccount,
  type PaperTrade,
  type TradeGrade,
} from "@/lib/paper";
import { asMarketState, paperEntriesAllowed } from "@/lib/coach";
import { INR, sizePosition } from "@/lib/position";
import { Explainer } from "@/components/Explainer";
import { AutoPaperPanel } from "@/components/AutoPaperPanel";

function EquityChart({ points }: { points: { label: string; equity: number }[] }) {
  if (points.length < 2) return null;
  const w = 320;
  const h = 88;
  const pad = 6;
  const ys = points.map((p) => p.equity);
  const min = Math.min(...ys);
  const max = Math.max(...ys);
  const span = Math.max(max - min, 1);
  const d = points
    .map((p, i) => {
      const x = pad + (i / (points.length - 1)) * (w - pad * 2);
      const y = h - pad - ((p.equity - min) / span) * (h - pad * 2);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-24 w-full text-brand" role="img" aria-label="Practice equity">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function PaperDesk({
  rows,
  settings,
  marketState,
}: {
  rows: ScreenerResponse["rows"];
  settings: TradingSettings;
  marketState: string | null;
}) {
  const [account, setAccount] = useState<PaperAccount>({ startingCapital: settings.accountSizeInr, trades: [] });
  const [exitId, setExitId] = useState<string | null>(null);
  const [exitPx, setExitPx] = useState(0);
  const [exitReason, setExitReason] = useState("");
  const [grade, setGrade] = useState<TradeGrade>("B");
  const [pick, setPick] = useState("");

  useEffect(() => {
    void fetchPaperAccount().then(setAccount);
    return subscribePaper(() => {
      void fetchPaperAccount().then(setAccount);
    });
  }, []);

  const lastPrices = useMemo(
    () => Object.fromEntries(rows.map((r) => [r.symbol, r.ltp])),
    [rows],
  );
  const card = paperScorecard(account, lastPrices);
  const state = asMarketState(marketState);
  const canOpen = paperEntriesAllowed(state);
  const open = account.trades.filter((t) => t.status === "OPEN");
  const closed = account.trades.filter((t) => t.status === "CLOSED");

  async function submitClose(e: FormEvent) {
    e.preventDefault();
    if (!exitId) return;
    const next = await closePaperTradeRemote(
      exitId,
      exitPx,
      exitReason || "Stop or target / manual",
      grade,
    );
    setAccount(next);
    setExitId(null);
    setExitReason("");
  }

  async function quickOpen() {
    const row = rows.find((r) => r.symbol === pick);
    if (!row) return;
    const plan = sizePosition(row, settings);
    const next = await openPaperTradeRemote({
      symbol: row.symbol,
      name: row.name,
      qty: plan.shares,
      entry: plan.entry,
      stop: plan.stop,
      target: plan.targets[0].price,
      entryReason: `Checklist ${row.trendScore}/8 · ${row.rsRating.toFixed(0)} vs the list · paper from Practice`,
      marketState: marketState ?? "UNKNOWN",
      startingCapital: settings.accountSizeInr,
    });
    setAccount(next);
    setPick("");
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl">Practice account</h1>
        <p className="mt-1 max-w-2xl text-slate-soft">
          Pretend rupees, real rules — manual journal or <strong>auto paper</strong> bot. Never real
          broker orders. <Explainer id="paper">Why paper first?</Explainer>
        </p>
      </div>

      <AutoPaperPanel onRan={() => void fetchPaperAccount().then(setAccount)} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="kpi">
          <p className="kpi-label">Practice equity</p>
          <p className="kpi-value !text-xl">{INR.format(card.equity)}</p>
        </div>
        <div className="kpi">
          <p className="kpi-label">Win rate</p>
          <p className="kpi-value !text-xl">
            {card.winRate == null ? "—" : `${card.winRate.toFixed(0)}%`}
          </p>
          <p className="text-xs text-slate-soft">{card.closedCount} closed trades</p>
        </div>
        <div className="kpi">
          <p className="kpi-label">Biggest loss</p>
          <p className={clsx("kpi-value !text-xl", card.biggestLoss < 0 && "text-down")}>
            {card.closedCount === 0 ? "—" : INR.format(card.biggestLoss)}
          </p>
        </div>
        <div className="kpi">
          <p className="kpi-label">₹ at risk if all stops hit</p>
          <p className="kpi-value !text-xl text-warn">{INR.format(card.rupeeAtRiskIfStopsHit)}</p>
          <p className="text-xs text-slate-soft">{card.openCount} open</p>
        </div>
      </div>

      {card.equityCurve.length > 1 && (
        <div className="panel p-4">
          <p className="panel-title">Practice P&amp;L</p>
          <EquityChart points={card.equityCurve} />
          <p className="mt-1 text-xs text-slate-soft">
            Starting {INR.format(card.startingCapital)} · realized {INR.format(card.realizedPnl)}
          </p>
        </div>
      )}

      <section className="panel p-4 sm:p-5">
        <p className="panel-title">Open a practice trade</p>
        {!canOpen ? (
          <p className="mt-2 text-sm text-slate-body">
            New entries are blocked while the market is weak (Correction or unconfirmed bounce).
            Protecting capital is the drill.
          </p>
        ) : (
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="block flex-1 text-sm">
              <span className="text-slate-soft">Stock from today&apos;s list</span>
              <select className="field mt-1" value={pick} onChange={(e) => setPick(e.target.value)}>
                <option value="">Choose…</option>
                {rows
                  .filter((r) => r.trendScore >= 7)
                  .slice(0, 40)
                  .map((r) => (
                    <option key={r.symbol} value={r.symbol}>
                      {r.symbol} · {r.trendScore}/8
                    </option>
                  ))}
              </select>
            </label>
            <button type="button" className="btn-primary" disabled={!pick} onClick={quickOpen}>
              Open paper trade
            </button>
          </div>
        )}
        <p className="mt-2 text-xs text-slate-soft">
          Or pick a name on{" "}
          <Link href="/" className="text-brand underline">
            Today&apos;s plan
          </Link>
          .
        </p>
      </section>

      <section className="panel overflow-hidden">
        <div className="panel-head">
          <p className="panel-title">Open trades</p>
        </div>
        {open.length === 0 ? (
          <p className="p-5 text-sm text-slate-soft">Nothing open. Practice is sitting in cash.</p>
        ) : (
          <ul className="divide-y divide-slate-faint">
            {open.map((t) => (
              <OpenRow
                key={t.id}
                trade={t}
                last={lastPrices[t.symbol] ?? t.entry}
                onClose={() => {
                  setExitId(t.id);
                  setExitPx(lastPrices[t.symbol] ?? t.entry);
                }}
              />
            ))}
          </ul>
        )}
      </section>

      {exitId && (
        <form onSubmit={submitClose} className="panel space-y-3 p-5">
          <p className="font-medium">Close paper trade — journal it</p>
          <label className="block text-sm">
            <span className="text-slate-soft">Exit price</span>
            <input
              type="number"
              step="0.05"
              className="field mt-1"
              value={exitPx}
              onChange={(e) => setExitPx(Number(e.target.value))}
            />
          </label>
          <label className="block text-sm">
            <span className="text-slate-soft">Why did you exit?</span>
            <input
              className="field mt-1"
              value={exitReason}
              onChange={(e) => setExitReason(e.target.value)}
              placeholder="Stop hit / target / thesis broken"
            />
          </label>
          <fieldset className="text-sm">
            <legend className="text-slate-soft">Grade this trade</legend>
            <div className="mt-2 flex gap-2">
              {(["A", "B", "C"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGrade(g)}
                  className={clsx(
                    "min-h-11 min-w-11 rounded-lg border px-3",
                    grade === g ? "border-brand bg-brand text-white" : "border-slate-line",
                  )}
                >
                  {g}
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-slate-soft">
              A = followed the plan. C = chased, skipped stop, or sized too big.
            </p>
          </fieldset>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary">
              Save close
            </button>
            <button type="button" className="btn-ghost" onClick={() => setExitId(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <section className="panel overflow-hidden">
        <div className="panel-head">
          <p className="panel-title">Journal</p>
        </div>
        {closed.length === 0 ? (
          <p className="p-5 text-sm text-slate-soft">Closed trades will land here with P&amp;L and grade.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Stock</th>
                  <th className="!text-right">P&amp;L</th>
                  <th>Grade</th>
                  <th>Why in / why out</th>
                </tr>
              </thead>
              <tbody>
                {closed.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <div className="font-medium">{t.symbol}</div>
                      <div className="text-xs text-slate-soft">
                        {t.qty} sh · {t.entry.toFixed(2)} → {t.exit?.toFixed(2)}
                      </div>
                    </td>
                    <td
                      className={clsx(
                        "!text-right tabular font-medium",
                        (t.pnl ?? 0) >= 0 ? "text-up" : "text-down",
                      )}
                    >
                      {INR.format(t.pnl ?? 0)}
                    </td>
                    <td>{t.grade ?? "—"}</td>
                    <td className="max-w-[280px] text-xs text-slate-body">
                      <div>{t.entryReason}</div>
                      <div className="mt-1 text-slate-soft">{t.exitReason}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function OpenRow({
  trade,
  last,
  onClose,
}: {
  trade: PaperTrade;
  last: number;
  onClose: () => void;
}) {
  const unreal = (last - trade.entry) * trade.qty;
  const stopHit = last <= trade.stop;
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div>
        <p className="font-medium">
          {trade.symbol}{" "}
          {stopHit && <span className="badge bg-down-soft text-down">Stop hit</span>}
        </p>
        <p className="text-xs text-slate-soft">
          {trade.qty} sh @ {trade.entry.toFixed(2)} · stop {trade.stop.toFixed(2)} · last{" "}
          {last.toFixed(2)}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <p className={clsx("tabular text-sm font-medium", unreal >= 0 ? "text-up" : "text-down")}>
          {INR.format(unreal)}
        </p>
        <button type="button" className="btn-ghost min-h-11" onClick={onClose}>
          Close
        </button>
      </div>
    </li>
  );
}

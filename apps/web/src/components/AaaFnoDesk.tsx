"use client";

import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { PriceChart } from "@/components/PriceChart";
import { Explainer } from "@/components/Explainer";
import type { ScreenerResponse, TradingSettings } from "@/lib/api";
import {
  computeFnoPlan,
  fetchFnoMeta,
  isAaaSetup,
  suggestLots,
  type FnoInstrument,
  type FnoMetaResponse,
} from "@/lib/fno";
import { INR } from "@/lib/position";
import { asMarketState, emptyAaaCopy, formatRsCompact } from "@/lib/coach";

type Row = ScreenerResponse["rows"][number];

export function AaaFnoDesk({
  rows,
  settings,
  marketState,
}: {
  rows: Row[];
  settings: TradingSettings;
  marketState: string | null;
}) {
  const aaa = useMemo(
    () =>
      rows
        .filter(isAaaSetup)
        .sort((a, b) => b.rsRating - a.rsRating || b.trendScore - a.trendScore),
    [rows],
  );

  const nearAaa = useMemo(
    () =>
      rows
        .filter((r) => !isAaaSetup(r) && r.trendScore >= 7 && r.rsRating >= 70)
        .sort((a, b) => b.rsRating - a.rsRating)
        .slice(0, 8),
    [rows],
  );

  const [selected, setSelected] = useState<Row | null>(null);
  const [meta, setMeta] = useState<FnoMetaResponse | null>(null);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [metaLoading, setMetaLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const [instrument, setInstrument] = useState<FnoInstrument>("FUTURES");
  const [showOptions, setShowOptions] = useState(false);
  const [entry, setEntry] = useState(0);
  const [stop, setStop] = useState(0);
  const [target, setTarget] = useState(0);
  const [lotSize, setLotSize] = useState(0);
  const [lots, setLots] = useState(1);
  const [premium, setPremium] = useState(0);

  useEffect(() => {
    if (!selected && aaa[0]) setSelected(aaa[0]);
  }, [aaa, selected]);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    setMetaLoading(true);
    setMetaError(null);

    fetchFnoMeta(selected.symbol)
      .then((data) => {
        if (cancelled) return;
        setMeta(data);
        const e = data.lastPrice ?? selected.ltp;
        const stopPct = Math.min(settings.defaultStopPct, 6);
        const s = e * (1 - stopPct / 100);
        const risk = Math.max(e - s, 0.01);
        const t = e + 2 * risk;
        const lot = data.lotSize ?? 0;
        setEntry(Number(e.toFixed(2)));
        setStop(Number(s.toFixed(2)));
        setTarget(Number(t.toFixed(2)));
        setLotSize(lot);
        if (lot > 0) {
          const budget = settings.accountSizeInr * (settings.maxRiskPctPerTrade / 100);
          setLots(suggestLots(budget, risk * lot));
        } else {
          setLots(1);
        }
        // Real ATM premium only — never invent
        const atm = data.optionAtm;
        if (atm?.callLtp != null) setPremium(Number(atm.callLtp.toFixed(2)));
        else setPremium(0);
        setInstrument("FUTURES");
      })
      .catch((err) => {
        if (cancelled) return;
        setMeta(null);
        setMetaError(err instanceof Error ? err.message : "Could not load NSE F&O meta");
        // Still use real screener LTP for cash levels
        const e = selected.ltp;
        const stopPct = Math.min(settings.defaultStopPct, 6);
        const s = e * (1 - stopPct / 100);
        const risk = Math.max(e - s, 0.01);
        setEntry(Number(e.toFixed(2)));
        setStop(Number(s.toFixed(2)));
        setTarget(Number((e + 2 * risk).toFixed(2)));
        setLotSize(selected.fnoLotSize ?? 0);
        setPremium(0);
      })
      .finally(() => {
        if (!cancelled) setMetaLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selected, settings]);

  useEffect(() => {
    if (!meta?.optionAtm) return;
    if (instrument === "CALL" && meta.optionAtm.callLtp != null) {
      setPremium(Number(meta.optionAtm.callLtp.toFixed(2)));
    }
    if (instrument === "PUT" && meta.optionAtm.putLtp != null) {
      setPremium(Number(meta.optionAtm.putLtp.toFixed(2)));
    }
  }, [instrument, meta]);

  const plan = useMemo(
    () =>
      computeFnoPlan({
        entry,
        stop,
        target,
        lotSize: Math.max(lotSize, 0),
        lots,
        premium,
        instrument,
      }),
    [entry, stop, target, lotSize, lots, premium, instrument],
  );

  const riskBudget = settings.accountSizeInr * (settings.maxRiskPctPerTrade / 100);
  const withinBudget = plan.totalRisk <= riskBudget * 1.01;
  const canPlan = lotSize > 0 && entry > 0;
  const empty = emptyAaaCopy(asMarketState(marketState), aaa.length);

  async function syncNse() {
    setSyncing(true);
    setSyncMsg("Pulling Nifty 500 + F&O lots from NSE…");
    try {
      const res = await fetch("/api/jobs/sync-nse", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Sync failed");
      setSyncMsg(
        `Synced · universe ${data.universe?.total ?? "?"} · lots ${data.fnoLots?.lotsLoaded ?? "?"}`,
      );
    } catch (err) {
      setSyncMsg(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl bg-brand-soft px-4 py-3 text-sm text-brand-deep">
        <p className="max-w-2xl">
          <strong>AAA</strong> = checklist 8/8, strength 80+, near 52-week high.{" "}
          <Explainer id="aaa">What is AAA?</Explainer> Futures first. Options stay hidden until you
          turn them on.
        </p>
        <button type="button" className="btn-primary shrink-0 min-h-11" disabled={syncing} onClick={syncNse}>
          {syncing ? "Syncing…" : "Refresh NSE lots & list"}
        </button>
      </div>
      {syncMsg && <p className="text-sm text-slate-soft">{syncMsg}</p>}

      <div className="rounded-2xl border border-down/25 bg-down-soft/50 px-4 py-3 text-sm text-down">
        <p className="font-medium">F&amp;O can wipe a salaried account quickly</p>
        <p className="mt-1 text-slate-body">
          Options: you can lose the <strong>full premium</strong>. Futures: losses can exceed the
          margin you put up. This page only plans risk — it never places live orders.
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="space-y-4">
          <section className="panel overflow-hidden">
            <div className="panel-head">
              <div>
                <p className="panel-title">AAA setups</p>
                <p className="text-sm font-medium text-slate-ink">{aaa.length} ready to study</p>
              </div>
            </div>
            {aaa.length === 0 ? (
              <div className="p-6 text-sm text-slate-body">
                <p className="font-medium text-slate-ink">{empty?.title ?? "No AAA names today"}</p>
                <p className="mt-2 text-slate-soft">
                  {empty?.body ??
                    "Weak markets often produce zero. That means the filter is working, not that the app is broken."}
                </p>
              </div>
            ) : (
              <ul className="max-h-[420px] divide-y divide-slate-faint overflow-auto">
                {aaa.map((r) => (
                  <li key={r.symbol}>
                    <button
                      type="button"
                      onClick={() => setSelected(r)}
                      className={clsx(
                        "flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-canvas-muted",
                        selected?.symbol === r.symbol && "bg-brand-soft",
                      )}
                    >
                      <div>
                        <p className="font-medium text-slate-ink">
                          {r.symbol}
                          {r.isFno && (
                            <span className="ml-2 badge bg-canvas-muted text-slate-soft">F&O</span>
                          )}
                        </p>
                        <p className="text-xs text-slate-soft">{r.sector ?? r.name}</p>
                      </div>
                      <div className="text-right text-xs">
                        <p className="tabular font-medium text-slate-ink">₹{r.ltp.toFixed(2)}</p>
                        <p className="text-up">
                          {r.trendScore}/8 · {formatRsCompact(r.rsRating)}
                        </p>
                        {r.fnoLotSize != null && (
                          <p className="text-slate-soft">Lot {r.fnoLotSize}</p>
                        )}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {nearAaa.length > 0 && (
            <section className="panel overflow-hidden">
              <div className="panel-head">
                <p className="panel-title">Almost AAA (watch)</p>
              </div>
              <ul className="divide-y divide-slate-faint">
                {nearAaa.map((r) => (
                  <li key={r.symbol}>
                    <button
                      type="button"
                      onClick={() => setSelected(r)}
                      className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm hover:bg-canvas-muted"
                    >
                      <span className="font-medium">{r.symbol}</span>
                      <span className="tabular text-slate-soft">
                        {r.trendScore}/8 · {formatRsCompact(r.rsRating)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <section className="panel overflow-hidden">
          {!selected ? (
            <div className="flex min-h-[360px] items-center justify-center p-8 text-center text-sm text-slate-soft">
              Select an AAA stock to plan F&O entry, risk, and reward.
            </div>
          ) : (
            <div className="p-4 sm:p-5">
              <div className="mb-4">
                <p className="panel-title">F&O risk planner</p>
                <h2 className="font-display text-2xl">{selected.symbol}</h2>
                <p className="text-sm text-slate-soft">{selected.name}</p>
                {metaLoading && (
                  <p className="mt-1 text-xs text-slate-soft">Loading NSE lot size & price…</p>
                )}
                {metaError && <p className="mt-1 text-xs text-down">{metaError}</p>}
                {meta && (
                  <p className="mt-1 text-xs text-slate-soft">
                    Price: {meta.priceSource ?? "—"} · Lot:{" "}
                    {meta.lotSize != null
                      ? `${meta.lotSize} (${meta.lotSource}${meta.lotUpdatedAt ? ` · ${meta.lotUpdatedAt.slice(0, 10)}` : ""})`
                      : "not in F&O / not synced"}
                    {!meta.isFno && " · Not an F&O stock"}
                  </p>
                )}
              </div>

              <PriceChart
                symbol={selected.symbol}
                height={220}
                days={120}
                className="mb-4"
                levels={[
                  { price: entry, label: "Entry", color: "#0f6e56" },
                  { price: stop, label: "Stop", color: "#c0392b" },
                  { price: target, label: "Target", color: "#0d7a4f" },
                ]}
              />

              <div className="mb-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setInstrument("FUTURES")}
                  className={clsx(
                    "min-h-11 rounded-lg px-3 py-1.5 text-sm",
                    instrument === "FUTURES"
                      ? "bg-brand text-white"
                      : "bg-canvas-muted text-slate-body hover:bg-slate-line",
                  )}
                >
                  Futures (study)
                </button>
                {showOptions &&
                  (
                    [
                      ["CALL", "Call option"],
                      ["PUT", "Put option"],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setInstrument(value)}
                      className={clsx(
                        "min-h-11 rounded-lg px-3 py-1.5 text-sm",
                        instrument === value
                          ? "bg-brand text-white"
                          : "bg-canvas-muted text-slate-body hover:bg-slate-line",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                <label className="ml-auto flex min-h-11 cursor-pointer items-center gap-2 text-xs text-slate-body">
                  <input
                    type="checkbox"
                    checked={showOptions}
                    onChange={(e) => {
                      setShowOptions(e.target.checked);
                      if (!e.target.checked) setInstrument("FUTURES");
                    }}
                  />
                  Options are advanced — show anyway
                </label>
              </div>

              {instrument === "FUTURES" && (
                <p className="mb-3 rounded-xl bg-warn-soft px-3 py-2 text-xs text-warn">
                  Futures: you can lose more than the margin you post if the move goes against you.
                </p>
              )}
              {instrument !== "FUTURES" && (
                <p className="mb-3 rounded-xl bg-warn-soft px-3 py-2 text-xs text-warn">
                  Options: you can lose the full premium. No iron condors or multi-leg tricks here
                  — this is a study tool, not a strategy desk.
                </p>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm">
                  <span className="text-slate-soft">Entry price (from market data)</span>
                  <input
                    type="number"
                    step="0.05"
                    className="field mt-1"
                    value={entry}
                    onChange={(e) => setEntry(Number(e.target.value))}
                  />
                </label>
                <label className="text-sm">
                  <span className="text-slate-soft">Stop-loss</span>
                  <input
                    type="number"
                    step="0.05"
                    className="field mt-1"
                    value={stop}
                    onChange={(e) => setStop(Number(e.target.value))}
                  />
                </label>
                <label className="text-sm">
                  <span className="text-slate-soft">Target</span>
                  <input
                    type="number"
                    step="0.05"
                    className="field mt-1"
                    value={target}
                    onChange={(e) => setTarget(Number(e.target.value))}
                  />
                </label>
                <label className="text-sm">
                  <span className="text-slate-soft">Lot size (NSE)</span>
                  <input
                    type="number"
                    step="1"
                    className="field mt-1"
                    value={lotSize || ""}
                    readOnly
                    placeholder="Sync NSE lots"
                  />
                </label>
                <label className="text-sm">
                  <span className="text-slate-soft">Number of lots</span>
                  <input
                    type="number"
                    step="1"
                    min={1}
                    className="field mt-1"
                    value={lots}
                    disabled={!canPlan}
                    onChange={(e) => setLots(Number(e.target.value))}
                  />
                </label>
                {instrument !== "FUTURES" && (
                  <label className="text-sm">
                    <span className="text-slate-soft">
                      Option premium ₹/share
                      {meta?.optionAtm
                        ? ` (ATM ${meta.optionAtm.atmStrike} from NSE)`
                        : " (enter from broker — live chain unavailable)"}
                    </span>
                    <input
                      type="number"
                      step="0.05"
                      className="field mt-1"
                      value={premium || ""}
                      onChange={(e) => setPremium(Number(e.target.value))}
                      placeholder={meta?.optionAtm ? undefined : "Required"}
                    />
                  </label>
                )}
              </div>

              {!canPlan && (
                <p className="mt-3 rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn">
                  No NSE lot size for this symbol yet. Click <strong>Refresh NSE lots & list</strong>{" "}
                  (stock must be in F&O).
                </p>
              )}

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-down-soft p-4">
                  <p className="text-xs font-medium text-down">If stop hits — you lose about</p>
                  <p className="mt-1 text-2xl font-semibold tabular text-down">
                    {canPlan ? INR.format(plan.totalRisk) : "—"}
                  </p>
                  <p className="mt-1 text-xs text-slate-soft">
                    {canPlan
                      ? `₹${plan.riskPerShare.toFixed(2)} per share · ${plan.qty.toLocaleString("en-IN")} qty`
                      : "Waiting for lot size"}
                  </p>
                </div>
                <div className="rounded-xl bg-up-soft p-4">
                  <p className="text-xs font-medium text-up">If target hits — you make about</p>
                  <p className="mt-1 text-2xl font-semibold tabular text-up">
                    {canPlan ? INR.format(plan.totalReward) : "—"}
                  </p>
                  <p className="mt-1 text-xs text-slate-soft">
                    {canPlan ? `Reward : risk = ${plan.rewardRisk.toFixed(2)} : 1` : "—"}
                  </p>
                </div>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <dt className="text-slate-soft">Your max risk budget</dt>
                <dd className="text-right tabular">{INR.format(riskBudget)}</dd>
                <dt className="text-slate-soft">Within budget?</dt>
                <dd
                  className={clsx(
                    "text-right font-medium",
                    !canPlan ? "text-slate-soft" : withinBudget ? "text-up" : "text-down",
                  )}
                >
                  {!canPlan ? "—" : withinBudget ? "Yes" : "No — reduce lots"}
                </dd>
                {instrument === "FUTURES" && canPlan && (
                  <>
                    <dt className="text-slate-soft">Approx. margin (rough 18%)</dt>
                    <dd className="text-right tabular">{INR.format(plan.approxMargin)}</dd>
                    <dt className="text-slate-soft">Notional value</dt>
                    <dd className="text-right tabular">{INR.format(plan.notional)}</dd>
                  </>
                )}
                {instrument !== "FUTURES" && canPlan && (
                  <>
                    <dt className="text-slate-soft">Premium paid</dt>
                    <dd className="text-right tabular">{INR.format(plan.approxMargin)}</dd>
                  </>
                )}
              </dl>

              <p className="mt-4 rounded-xl bg-canvas-muted px-3 py-2 text-xs text-slate-soft">
                Lot size is read-only from NSE. Entry defaults to last traded price in your database.
                Option premiums use live ATM when NSE returns a chain; otherwise enter the premium
                your broker shows — we never invent one. Futures margin is still an estimate (not
                SPAN).
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

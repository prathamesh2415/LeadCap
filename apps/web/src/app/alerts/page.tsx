"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import type { MarketHealthResponse, ScreenerResponse } from "@/lib/api";
import { computeAlerts, rememberMarketState, type AppAlert } from "@/lib/alerts";
import { fetchPaperAccount } from "@/lib/paper";
import { fetchWatchlistRemote } from "@/lib/watchlist";

const toneClass: Record<AppAlert["tone"], string> = {
  down: "border-down/20 bg-down-soft/40",
  warn: "border-warn/20 bg-warn-soft/40",
  up: "border-up/20 bg-up-soft/40",
  neutral: "border-slate-line bg-white",
};

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<AppAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [notify, setNotify] = useState(false);
  const [notifyMsg, setNotifyMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [healthRes, screenRes, watchSymbols, paper] = await Promise.all([
          fetch("/api/market-health"),
          fetch("/api/screener?min_score=0&min_rs=0"),
          fetchWatchlistRemote(),
          fetchPaperAccount(),
        ]);
        const health = healthRes.ok ? ((await healthRes.json()) as MarketHealthResponse) : null;
        const screener = (await screenRes.json()) as ScreenerResponse;
        const prev = health ? rememberMarketState(health.marketState) : null;
        const next = computeAlerts({
          health,
          rows: screener.rows ?? [],
          watchSymbols,
          openTrades: paper.trades.filter((t) => t.status === "OPEN"),
          previousState: prev,
        });
        if (!cancelled) setAlerts(next);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function enableBrowser() {
    if (typeof Notification === "undefined") {
      setNotifyMsg("This browser does not support notifications.");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm !== "granted") {
      setNotifyMsg("Notifications were blocked. You can still read alerts here.");
      return;
    }
    setNotify(true);
    setNotifyMsg("This browser will ping on Correction / stop / near-buy alerts.");
    if (alerts[0]) {
      new Notification(alerts[0].title, { body: alerts[0].body });
    }
  }

  if (loading) {
    return <p className="text-sm text-slate-soft">Checking alerts…</p>;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl">Alerts</h1>
        <p className="mt-1 max-w-xl text-slate-soft">
          Near buy level, stop hit, or market flipped to Correction. Built for a 5-minute after-work
          check — not a firehose.
        </p>
      </div>

      <div className="panel space-y-3 p-4">
        <p className="font-medium">How you get pinged</p>
        <p className="text-sm text-slate-body">
          Browser alerts work now. Email, WhatsApp, and Telegram come after the paper-trading habit
          is solid — we will not auto-fire live F&amp;O orders either.
        </p>
        <button type="button" className="btn-primary" onClick={enableBrowser} disabled={notify}>
          {notify ? "Browser alerts on" : "Enable browser alerts"}
        </button>
        {notifyMsg && <p className="text-xs text-slate-soft">{notifyMsg}</p>}
      </div>

      {alerts.length === 0 ? (
        <div className="panel border-dashed p-8">
          <p className="font-medium">Nothing needs you right now</p>
          <p className="mt-1 text-sm text-slate-soft">
            Star names on the{" "}
            <Link href="/screener" className="text-brand underline">
              Ideas
            </Link>{" "}
            list and keep paper stops so this page has something to watch.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {alerts.map((a) => (
            <li key={a.id} className={clsx("panel border p-4", toneClass[a.tone])}>
              <p className="font-medium text-slate-ink">{a.title}</p>
              <p className="mt-1 text-sm text-slate-body">{a.body}</p>
              <Link href={a.href} className="mt-3 inline-block text-sm font-medium text-brand">
                Open →
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

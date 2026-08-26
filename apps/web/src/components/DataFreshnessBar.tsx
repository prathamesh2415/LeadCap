"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";

type Freshness = {
  todayIst?: string;
  latestPriceBar?: string | null;
  latestScreener?: string | null;
  latestMarketHealth?: string | null;
  stale?: boolean;
  message?: string;
};

export function DataFreshnessBar() {
  const router = useRouter();
  const [fresh, setFresh] = useState<Freshness | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [subscribed, setSubscribed] = useState<boolean | null>(null);

  async function load() {
    try {
      const res = await fetch("/api/data/freshness", { cache: "no-store" });
      const data = await res.json();
      setFresh(data);
    } catch {
      setFresh({ stale: true, message: "Cannot reach data worker" });
    }
  }

  useEffect(() => {
    load();
    fetch("/api/auth/me", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setSubscribed(Boolean(d?.subscribed)))
      .catch(() => setSubscribed(false));
  }, []);

  async function refreshToday() {
    setBusy(true);
    setMsg("Pulling today’s session (IST) from the market… this can take a few minutes");
    try {
      const res = await fetch("/api/jobs/refresh-today", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Refresh failed");
      setMsg(
        `Updated · prices as of ${data.freshness?.latestPriceBar ?? data.marketAsOf} · screener ${data.screenerCount} names`,
      );
      await load();
      router.refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Refresh failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={clsx(
        "mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm",
        fresh?.stale
          ? "border-warn/30 bg-warn-soft text-warn"
          : "border-slate-line bg-white text-slate-body",
      )}
    >
      <div>
        <p className="font-medium text-slate-ink">
          {fresh?.stale ? "Data may be old" : "Using latest available session"}
        </p>
        <p className="text-xs text-slate-soft">
          Today (IST): {fresh?.todayIst ?? "—"} · Prices: {fresh?.latestPriceBar ?? "—"} · Screener:{" "}
          {fresh?.latestScreener ?? "—"}
          {msg ? ` · ${msg}` : ""}
        </p>
      </div>
      {subscribed ? (
        <button type="button" className="btn-primary" disabled={busy} onClick={refreshToday}>
          {busy ? "Refreshing…" : "Refresh today’s data"}
        </button>
      ) : subscribed === false ? (
        <Link href="/subscribe" className="btn-primary">
          Unlock Pro to refresh
        </Link>
      ) : null}
    </div>
  );
}

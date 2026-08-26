"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { ScreenerResponse } from "@/lib/api";
import { formatRsCompact } from "@/lib/coach";
import {
  fetchWatchlistRemote,
  toggleWatchlistRemote,
  writeWatchNoteRemote,
  readWatchNotes,
} from "@/lib/watchlist";

type Row = ScreenerResponse["rows"][number];

const QUICK_NOTES = ["Waiting for breakout", "Too extended — wait", "Watching stop on paper"];

export default function WatchlistPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [stars, setStars] = useState<string[]>([]);
  const [notes, setNotes] = useState<Record<string, { note: string }>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const symbols = await fetchWatchlistRemote();
      setStars(symbols);
      setNotes(readWatchNotes());
      try {
        const res = await fetch("/api/screener?min_score=0&min_rs=0");
        const data = (await res.json()) as ScreenerResponse;
        setRows(data.rows ?? []);
      } catch {
        setError("Could not load stocks from the worker");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const watched = rows.filter((r) => stars.includes(r.symbol));

  if (loading) {
    return <p className="text-sm text-slate-soft">Loading your watchlist…</p>;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl">Watchlist</h1>
        <p className="mt-1 text-slate-soft">
          Names you starred — synced to your RupeeRisk account (not just this browser).
        </p>
      </div>

      {error && <p className="text-sm text-down">{error}</p>}

      {stars.length === 0 ? (
        <div className="panel border-dashed p-8">
          <p className="font-medium">Nothing saved yet</p>
          <p className="mt-1 text-sm text-slate-soft">
            Go to{" "}
            <Link href="/screener" className="font-medium text-brand underline">
              Ideas
            </Link>{" "}
            and tap the star on any stock.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {watched.map((r) => {
            const note = notes[r.symbol]?.note ?? "";
            const nearBuy = r.pctFrom52wHigh >= -5 && r.trendScore >= 7;
            return (
              <li key={r.symbol} className="panel p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-xl">{r.symbol}</p>
                    <p className="text-sm text-slate-soft">{r.name}</p>
                    <p className="mt-1 text-xs text-slate-body">
                      {formatRsCompact(r.rsRating)} · checklist {r.trendScore}/8 ·{" "}
                      {r.pctFrom52wHigh.toFixed(1)}% vs 52w high
                    </p>
                    {nearBuy && (
                      <p className="mt-1 text-xs font-medium text-up">Near buy level — don&apos;t chase</p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn-ghost min-h-11 text-xs"
                    onClick={() => void toggleWatchlistRemote(r.symbol).then(setStars)}
                  >
                    Remove
                  </button>
                </div>
                <label className="mt-3 block text-sm">
                  <span className="text-xs text-slate-soft">Note</span>
                  <input
                    className="field mt-1 min-h-11"
                    value={note}
                    placeholder="Waiting for breakout"
                    onChange={(e) => {
                      void writeWatchNoteRemote(r.symbol, e.target.value).then(setNotes);
                    }}
                  />
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {QUICK_NOTES.map((q) => (
                    <button
                      key={q}
                      type="button"
                      className="rounded-full bg-canvas-muted px-3 py-1.5 text-xs text-slate-body"
                      onClick={() => void writeWatchNoteRemote(r.symbol, q).then(setNotes)}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </li>
            );
          })}
          {watched.length === 0 && stars.length > 0 && (
            <li className="panel border-dashed p-6 text-sm text-slate-soft">
              Saved symbols aren&apos;t in the latest screener — refresh Ideas first.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

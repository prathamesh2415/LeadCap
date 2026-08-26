"use client";

import { useCallback, useEffect, useState } from "react";
import clsx from "clsx";

type AutoConfig = {
  autoPaperEnabled: boolean;
  autoPaperMaxOpen: number;
  autoPaperMinScore: number;
  autoPaperMinRs: number;
  autoPaperLastRunAt?: string | null;
  autoPaperLastSummary?: string | null;
  note?: string;
};

type RunResult = {
  ok?: boolean;
  marketState?: string | null;
  entriesAllowed?: boolean;
  closed?: Array<{ symbol: string; reason: string }>;
  opened?: Array<{ symbol: string; qty: number }>;
  summary?: string;
  error?: string;
};

/** Auto paper = practice bot only. Never sends broker orders. */
export function AutoPaperPanel({ onRan }: { onRan?: () => void }) {
  const [cfg, setCfg] = useState<AutoConfig | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [lastRun, setLastRun] = useState<RunResult | null>(null);

  const load = useCallback(() => {
    fetch("/api/paper/auto")
      .then((r) => r.json())
      .then((d: AutoConfig & { error?: string }) => {
        if (d.error || d.note) {
          setCfg({
            autoPaperEnabled: false,
            autoPaperMaxOpen: 3,
            autoPaperMinScore: 7,
            autoPaperMinRs: 70,
            note: d.note ?? d.error,
          });
          return;
        }
        setCfg(d);
      })
      .catch(() => setMsg("Could not load auto paper settings"));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save(patch: Partial<AutoConfig>) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/paper/auto", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Save failed");
      setCfg((c) => ({ ...(c as AutoConfig), ...data }));
      setMsg(data.autoPaperEnabled ? "Auto paper ON" : "Auto paper OFF");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function runNow() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/paper/auto", { method: "POST" });
      const data = (await res.json()) as RunResult;
      if (!res.ok) throw new Error(data.error ?? "Run failed");
      setLastRun(data);
      setMsg(data.summary ?? "Run complete");
      onRan?.();
      load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Run failed");
    } finally {
      setBusy(false);
    }
  }

  if (!cfg) {
    return <p className="text-sm text-slate-soft">Loading auto paper…</p>;
  }

  return (
    <section className="panel space-y-4 border-brand/20 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="panel-title">Auto paper trading</p>
          <p className="mt-1 max-w-xl text-sm text-slate-soft">
            Practice bot only — opens Trend Template quality names and closes at stop / ~2R target using
            latest prices. <strong>Never places real broker orders.</strong>
          </p>
        </div>
        <button
          type="button"
          disabled={busy || Boolean(cfg.note)}
          className={clsx(
            "rounded-xl px-4 py-2 text-sm font-semibold",
            cfg.autoPaperEnabled ? "bg-brand text-white" : "bg-canvas-muted text-slate-body",
          )}
          onClick={() => save({ autoPaperEnabled: !cfg.autoPaperEnabled })}
        >
          {cfg.autoPaperEnabled ? "Auto ON" : "Auto OFF"}
        </button>
      </div>

      {cfg.note && (
        <p className="rounded-xl bg-warn-soft/50 px-3 py-2 text-xs text-slate-body">{cfg.note}</p>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-xs text-slate-soft">
          Max open trades
          <input
            type="number"
            min={1}
            max={10}
            className="field mt-1"
            value={cfg.autoPaperMaxOpen}
            onChange={(e) =>
              setCfg({ ...cfg, autoPaperMaxOpen: Number(e.target.value) || 3 })
            }
            onBlur={() => save({ autoPaperMaxOpen: cfg.autoPaperMaxOpen })}
          />
        </label>
        <label className="text-xs text-slate-soft">
          Min checklist
          <input
            type="number"
            min={5}
            max={8}
            className="field mt-1"
            value={cfg.autoPaperMinScore}
            onChange={(e) =>
              setCfg({ ...cfg, autoPaperMinScore: Number(e.target.value) || 7 })
            }
            onBlur={() => save({ autoPaperMinScore: cfg.autoPaperMinScore })}
          />
        </label>
        <label className="text-xs text-slate-soft">
          Min relative strength
          <input
            type="number"
            min={50}
            max={99}
            className="field mt-1"
            value={cfg.autoPaperMinRs}
            onChange={(e) =>
              setCfg({ ...cfg, autoPaperMinRs: Number(e.target.value) || 70 })
            }
            onBlur={() => save({ autoPaperMinRs: cfg.autoPaperMinRs })}
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary" disabled={busy} onClick={runNow}>
          {busy ? "Running…" : "Run auto cycle now"}
        </button>
        <p className="text-xs text-slate-soft">
          Opens only in Confirmed uptrend / Uptrend under pressure. Closes stops &amp; targets every
          run.
        </p>
      </div>

      {(cfg.autoPaperLastSummary || lastRun?.summary) && (
        <p className="rounded-xl bg-canvas-muted px-3 py-2 font-mono text-[11px] text-slate-body">
          Last: {lastRun?.summary ?? cfg.autoPaperLastSummary}
          {cfg.autoPaperLastRunAt && (
            <span className="text-slate-soft">
              {" "}
              · {new Date(cfg.autoPaperLastRunAt).toLocaleString("en-IN")}
            </span>
          )}
        </p>
      )}

      {msg && <p className="text-sm text-slate-body">{msg}</p>}

      {lastRun && (lastRun.opened?.length || lastRun.closed?.length) ? (
        <div className="grid gap-2 text-xs sm:grid-cols-2">
          <div>
            <p className="font-medium text-slate-ink">Opened</p>
            <p className="text-slate-soft">
              {lastRun.opened?.length
                ? lastRun.opened.map((o) => `${o.symbol}×${o.qty}`).join(", ")
                : "—"}
            </p>
          </div>
          <div>
            <p className="font-medium text-slate-ink">Closed</p>
            <p className="text-slate-soft">
              {lastRun.closed?.length
                ? lastRun.closed.map((c) => `${c.symbol} (${c.reason})`).join(", ")
                : "—"}
            </p>
          </div>
        </div>
      ) : null}
    </section>
  );
}

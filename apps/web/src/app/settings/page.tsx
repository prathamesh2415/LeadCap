"use client";

import { FormEvent, useEffect, useState } from "react";
import type { TradingSettings } from "@/lib/api";
import {
  DEFAULT_SETTINGS,
  RISK_PRESETS,
  applyPreset,
  matchPreset,
  type RiskPresetId,
} from "@/lib/presets";
import { Explainer } from "@/components/Explainer";
import { DeviceIpPanel } from "@/components/DeviceIpPanel";
import { INR } from "@/lib/position";
import clsx from "clsx";

export default function SettingsPage() {
  const [form, setForm] = useState<TradingSettings>(DEFAULT_SETTINGS);
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data) => setForm({ ...DEFAULT_SETTINGS, ...data }))
      .catch(() => setStatus("Could not load settings"))
      .finally(() => setLoading(false));
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus("Saving…");
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error(await res.text());
      setStatus("Saved");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
    }
  }

  const preset = matchPreset(form);
  const rupeeRisk = form.accountSizeInr * (form.maxRiskPctPerTrade / 100);

  if (loading) {
    return <p className="text-sm text-slate-soft">Loading settings…</p>;
  }

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <div>
        <h1 className="font-display text-3xl">Settings</h1>
        <p className="mt-1 text-slate-soft">
          How much you can lose if you are wrong — in rupees — before you care about targets.
          Saved to <strong>your</strong> account in PostgreSQL.
        </p>
      </div>

      <DeviceIpPanel />

      <div className="grid gap-2">
        {(Object.keys(RISK_PRESETS) as RiskPresetId[]).map((id) => {
          const p = RISK_PRESETS[id];
          const active = preset === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setForm((f) => applyPreset(f, id))}
              className={clsx(
                "rounded-2xl border px-4 py-3 text-left transition",
                active ? "border-brand bg-brand-soft" : "border-slate-line bg-white hover:bg-canvas-muted",
              )}
            >
              <p className="font-medium text-slate-ink">{p.label}</p>
              <p className="mt-0.5 text-sm text-slate-soft">{p.blurb}</p>
            </button>
          );
        })}
      </div>

      <form onSubmit={onSubmit} className="panel space-y-4 p-5">
        <p className="text-sm text-slate-body">
          Max loss per trade ≈ <strong>{INR.format(rupeeRisk)}</strong>{" "}
          <Explainer id="heat">What is heat?</Explainer>
        </p>
        {(
          [
            ["accountSizeInr", "Account size (₹)"],
            ["maxRiskPctPerTrade", "Max risk per trade (%)"],
            ["maxPositionWeightPct", "Max in one stock (%)"],
            ["maxPortfolioHeatPct", "Max total risk open (%)"],
            ["defaultStopPct", "Default stop-loss (%)"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="block text-sm">
            <span className="text-slate-body">{label}</span>
            <input
              type="number"
              step="any"
              className="field mt-1.5 min-h-11"
              value={form[key]}
              onChange={(e) =>
                setForm((f) => ({ ...f, [key]: Number(e.target.value), riskPreset: "custom" }))
              }
            />
          </label>
        ))}
        <label className="block text-sm">
          <span className="text-slate-body">Stock universe</span>
          <select
            className="field mt-1.5 min-h-11"
            value={form.universe}
            onChange={(e) => setForm((f) => ({ ...f, universe: e.target.value }))}
          >
            <option value="ALL">All NSE stocks (RupeeRisk)</option>
            <option value="NIFTY50">Nifty 50</option>
            <option value="NIFTY500">Nifty 500</option>
            <option value="MID_SMALL">Mid + Small</option>
            <option value="NIFTYMIDCAP150">Nifty Midcap 150</option>
            <option value="NIFTYSMALLCAP250">Nifty Smallcap 250</option>
          </select>
        </label>
        <button type="submit" className="btn-primary min-h-11 w-full sm:w-auto">
          Save
        </button>
        {status && <p className="text-sm text-slate-soft">{status}</p>}
      </form>
    </div>
  );
}

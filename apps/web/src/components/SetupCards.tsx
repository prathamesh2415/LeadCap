"use client";

import clsx from "clsx";
import { PriceChart } from "@/components/PriceChart";
import { Explainer } from "@/components/Explainer";
import { OpenPaperButton } from "@/components/OpenPaperButton";
import type { ScreenerResponse, TradingSettings } from "@/lib/api";
import { formatRelativeStrength } from "@/lib/coach";
import { INR, sizePosition } from "@/lib/position";

type Row = ScreenerResponse["rows"][number];

const actionTone: Record<string, string> = {
  BUY: "bg-up-soft text-up",
  WAIT: "bg-warn-soft text-warn",
  EXTENDED: "bg-down-soft text-down",
  STUDY: "bg-canvas-muted text-slate-soft",
};

export function SetupCards({
  rows,
  settings,
  marketState,
}: {
  rows: Row[];
  settings: TradingSettings;
  marketState: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="panel border-dashed p-8">
        <p className="font-medium">No setups to show yet</p>
        <p className="mt-1 text-sm text-slate-soft">
          We need stocks with checklist score 7 or higher. Open Ideas → Refresh list, then come
          back.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {rows.map((row) => {
        const plan = sizePosition(row, settings);
        const levels = [
          { price: plan.entry, label: plan.usedPivot ? "Pivot" : "Buy zone", color: "#0f6e56" },
          { price: plan.stop, label: "Stop", color: "#c0392b" },
          { price: plan.targets[0].price, label: "2× reward", color: "#0d7a4f" },
          { price: plan.targets[1].price, label: "3× reward", color: "#0a5240" },
        ];
        if (plan.usedPivot && Math.abs(row.ltp - plan.entry) / plan.entry > 0.002) {
          levels.push({ price: row.ltp, label: "Last", color: "#3d4a5c" });
        }
        return (
          <article key={row.symbol} className="panel overflow-hidden">
            <div className="panel-head">
              <div>
                <p className="font-display text-xl text-slate-ink">{row.symbol}</p>
                <p className="text-sm text-slate-soft">{row.name}</p>
              </div>
              <span className={clsx("badge", actionTone[plan.action] ?? actionTone.STUDY)}>
                {plan.actionLabel}
              </span>
            </div>

            <div className="p-4">
              <PriceChart symbol={row.symbol} height={240} days={180} levels={levels} />

              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <dt className="text-slate-soft">Checklist / strength</dt>
                <dd className="text-right tabular font-medium">{row.trendScore}/8</dd>
                <dt className="text-slate-soft">
                  vs other stocks <Explainer id="rs">what is this?</Explainer>
                </dt>
                <dd className="text-right text-xs font-medium">
                  {formatRelativeStrength(row.rsRating)}
                </dd>
                <dt className="text-slate-soft">
                  {plan.usedPivot ? "Pivot (buy point)" : "Suggested buy"}
                </dt>
                <dd className="text-right tabular font-medium text-brand">
                  {plan.entry.toFixed(2)}
                </dd>
                <dt className="text-slate-soft">
                  Stop if wrong ({plan.stopPct.toFixed(1)}%)
                </dt>
                <dd className="text-right tabular text-down">{plan.stop.toFixed(2)}</dd>
                <dt className="text-slate-soft">Shares</dt>
                <dd className="text-right tabular">{plan.shares.toLocaleString("en-IN")}</dd>
                <dt className="text-slate-soft">Position size</dt>
                <dd className="text-right tabular">{INR.format(plan.positionValue)}</dd>
                <dt className="text-slate-soft">₹ at risk</dt>
                <dd className="text-right tabular text-warn">{INR.format(plan.rupeeRisk)}</dd>
                <dt className="text-slate-soft">Targets (2× / 3×)</dt>
                <dd className="text-right tabular text-up">
                  {plan.targets[0].price.toFixed(1)} / {plan.targets[1].price.toFixed(1)}
                </dd>
              </dl>

              {plan.vcp && plan.vcp.status !== "NONE" && (
                <ul className="mt-3 space-y-1 border-t border-slate-line pt-3 text-xs text-slate-body">
                  {plan.vcp.reasons.slice(0, 3).map((r) => (
                    <li key={r}>· {r}</li>
                  ))}
                </ul>
              )}

              <p className="mt-3 border-t border-slate-line pt-3 text-xs text-slate-soft">
                {plan.badgeNote} <Explainer id="vcp">What is a pivot?</Explainer>
              </p>

              <div className="mt-3">
                <OpenPaperButton
                  draft={{
                    symbol: row.symbol,
                    name: row.name,
                    qty: plan.shares,
                    entry: plan.entry,
                    stop: plan.stop,
                    target: plan.targets[0].price,
                    entryReason: plan.usedPivot
                      ? `VCP ${plan.actionLabel} · pivot ₹${plan.entry.toFixed(2)} · ${formatRelativeStrength(row.rsRating)}`
                      : `Checklist ${row.trendScore}/8 · ${formatRelativeStrength(row.rsRating)}`,
                    marketState,
                    startingCapital: settings.accountSizeInr,
                    rupeeRisk: plan.rupeeRisk,
                  }}
                  compact={plan.action === "EXTENDED" || plan.action === "WAIT"}
                />
                {(plan.action === "WAIT" || plan.action === "EXTENDED") && (
                  <p className="mt-1 text-xs text-slate-soft">
                    {plan.action === "WAIT"
                      ? "Practice only after the pivot clears — papering early is optional study."
                      : "Papering an extended name is for journaling mistakes, not a signal to buy."}
                  </p>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

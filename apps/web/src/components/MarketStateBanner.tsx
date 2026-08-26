import {
  MARKET_STATE_ACTION,
  MARKET_STATE_COLOR,
  MARKET_STATE_LABEL,
  type MarketState,
} from "@sepa/shared";
import clsx from "clsx";
import { Explainer } from "@/components/Explainer";

const tone: Record<string, string> = {
  green: "bg-up-soft text-up",
  yellow: "bg-warn-soft text-warn",
  orange: "bg-orange-50 text-orange-700",
  red: "bg-down-soft text-down",
};

export function MarketStateBanner({
  state,
  rationale,
  asOf,
}: {
  state: string;
  rationale: string[];
  asOf: string;
}) {
  const key = state as MarketState;
  const label = MARKET_STATE_LABEL[key] ?? state;
  const action = MARKET_STATE_ACTION[key] ?? "Review market conditions before sizing.";
  const color = MARKET_STATE_COLOR[key] ?? "yellow";

  return (
    <section className="panel overflow-hidden">
      <div className="border-b border-slate-line bg-slate-ink px-5 py-5 text-white sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-white/60">Should you buy, wait, or stay in cash?</p>
            <h1 className="mt-2 font-display text-2xl sm:text-3xl">
              Market looks like:{" "}
              <span className={clsx("rounded-md px-2 py-0.5 text-xl sm:text-2xl", tone[color])}>
                {label}
              </span>
            </h1>
            <p className="mt-3 max-w-2xl text-sm text-white/75">{action}</p>
          </div>
          <p className="text-xs text-white/50">Updated {asOf}</p>
        </div>
      </div>
      <div className="px-5 py-4 sm:px-6">
        <p className="mb-2 text-xs font-medium text-slate-soft">
          Why we think that — <Explainer id="stage2">Stage 2</Explainer> ·{" "}
          <Explainer id="distribution">distribution</Explainer>
        </p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {rationale.slice(0, 6).map((line) => (
            <li key={line} className="flex gap-2 text-sm text-slate-body">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
              {line}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

import Link from "next/link";
import clsx from "clsx";
import {
  MARKET_STATE_COLOR,
  STAGE_PLAIN,
  type MarketState,
} from "@sepa/shared";
import type { MarketHealthResponse, ScreenerResponse, TradingSettings } from "@/lib/api";
import {
  asMarketState,
  coachReasons,
  ideaReasons,
  paperEntriesAllowed,
  pickTodaysIdeas,
  verdictFor,
} from "@/lib/coach";
import { sizePosition, INR } from "@/lib/position";
import { Explainer } from "@/components/Explainer";
import { OpenPaperButton } from "@/components/OpenPaperButton";
import { RiskTodayBar } from "@/components/RiskTodayBar";
import { SegmentBanner } from "@/components/SegmentBanner";

const tone: Record<string, string> = {
  green: "bg-up-soft text-up",
  yellow: "bg-warn-soft text-warn",
  orange: "bg-orange-50 text-orange-700",
  red: "bg-down-soft text-down",
};

const verdictTone: Record<string, string> = {
  BUY: "bg-up text-white",
  WAIT: "bg-warn text-white",
  CASH: "bg-down text-white",
};

export function TodaysPlan({
  health,
  rows,
  settings,
}: {
  health: MarketHealthResponse;
  rows: ScreenerResponse["rows"];
  settings: TradingSettings;
}) {
  const state = asMarketState(health.marketState);
  const call = verdictFor(health.marketState);
  const reasons = coachReasons(health);
  const allowIdeas = paperEntriesAllowed(state);
  const ideas = allowIdeas ? pickTodaysIdeas(rows, 3) : [];
  const nifty = health.payload.indices.find((i) => i.index_symbol === "NIFTY50");
  const lastPrices = Object.fromEntries(rows.map((r) => [r.symbol, r.ltp]));

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-slate-soft">
          5–10 minute routine
        </p>
        <h1 className="font-display text-3xl text-slate-ink">Today&apos;s plan</h1>
        <p className="mt-1 max-w-xl text-slate-soft">
          Stock market · RupeeRisk — market health → three ideas → one setup. Then you&apos;re
          done.
        </p>
      </div>

      <SegmentBanner />

      <section className="panel overflow-hidden">
        <div className="bg-slate-ink px-5 py-5 text-white sm:px-6">
          <p className="text-xs text-white/60">Plain answer first</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <span
              className={clsx(
                "rounded-lg px-3 py-1.5 text-lg font-semibold sm:text-xl",
                verdictTone[call.verdict],
              )}
            >
              {call.verdict === "BUY"
                ? "Buy (carefully)"
                : call.verdict === "WAIT"
                  ? "Wait"
                  : "Stay in cash"}
            </span>
            <span
              className={clsx(
                "rounded-md px-2 py-0.5 text-sm",
                tone[MARKET_STATE_COLOR[(state ?? "RALLY_ATTEMPT") as MarketState]],
              )}
            >
              {call.headline}
            </span>
          </div>
          <p className="mt-3 max-w-2xl text-sm text-white/80">{call.oneLiner}</p>
          <p className="mt-2 text-xs text-white/50">Updated {health.asOf}</p>
        </div>
        <div className="px-5 py-4 sm:px-6">
          <p className="mb-2 text-xs font-medium text-slate-soft">Why — in normal language</p>
          <ul className="space-y-2">
            {reasons.map((line) => (
              <li key={line} className="flex gap-2 text-sm text-slate-body">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                {line}
              </li>
            ))}
          </ul>
          {nifty && (
            <p className="mt-3 text-xs text-slate-soft">
              Nifty looks like: {STAGE_PLAIN[nifty.stage] ?? `Stage ${nifty.stage}`}{" "}
              <Explainer id="stage2">What is Stage 2?</Explainer>
              {" · "}
              {health.payload.distribution_days} heavy selling days{" "}
              <Explainer id="distribution">What is distribution?</Explainer>
            </p>
          )}
        </div>
      </section>

      <ol className="grid gap-3 sm:grid-cols-3">
        {[
          ["1. Market", call.verdict === "CASH" ? "Stay in cash" : call.headline],
          [
            "2. Ideas",
            allowIdeas ? `${ideas.length} names to study` : "Skip — do nothing",
          ],
          ["3. One setup", allowIdeas ? "Paper at most one" : "No new trades"],
        ].map(([step, detail]) => (
          <li key={step} className="kpi">
            <p className="kpi-label">{step}</p>
            <p className="text-base font-medium text-slate-ink">{detail}</p>
          </li>
        ))}
      </ol>

      <RiskTodayBar lastPrices={lastPrices} />

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-xl">
              {allowIdeas ? "Today's 3 ideas" : "Do nothing today"}
            </h2>
            <p className="text-sm text-slate-soft">
              {allowIdeas
                ? "Mid/small names that pass the checklist. Practice before real money."
                : "Forcing a buy in a weak market is how salaried accounts get hurt."}
            </p>
          </div>
          <Link href="/screener" className="btn-ghost">
            Full checklist
          </Link>
        </div>

        {!allowIdeas && (
          <div className="panel border-dashed p-6">
            <p className="font-medium text-slate-ink">The correct trade is cash</p>
            <p className="mt-2 max-w-xl text-sm text-slate-body">
              Zero setups on a Correction or unconfirmed bounce is a feature. Come back after a{" "}
              <Explainer id="followThrough">follow-through day</Explainer>, or review{" "}
              <Link href="/watchlist" className="font-medium text-brand underline">
                your watchlist
              </Link>{" "}
              without buying.
            </p>
          </div>
        )}

        {allowIdeas && ideas.length === 0 && (
          <div className="panel border-dashed p-6">
            <p className="font-medium">No names cleared the bar</p>
            <p className="mt-2 text-sm text-slate-soft">
              Need checklist 7/8+ and strength 70+. The market may be healthy
              while leaders are still too far from highs — wait rather than lower the bar.
            </p>
          </div>
        )}

        {allowIdeas && ideas.length > 0 && (
          <div className="grid gap-4">
            {ideas.map((row) => {
              const plan = sizePosition(row, settings);
              const reasonsFor = ideaReasons(row);
              const ideaCall =
                plan.action === "BUY"
                  ? call.verdict === "WAIT"
                    ? "Buy / tiny"
                    : "Buy"
                  : plan.action === "EXTENDED"
                    ? "Extended"
                    : plan.action === "WAIT"
                      ? "Wait for pivot"
                      : call.verdict === "WAIT"
                        ? "Wait / tiny"
                        : "Study";
              return (
                <article key={row.symbol} className="panel p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-2xl text-slate-ink">{row.symbol}</p>
                      <p className="text-sm text-slate-soft">{row.name}</p>
                    </div>
                    <span
                      className={clsx(
                        "badge",
                        plan.action === "BUY"
                          ? "bg-up-soft text-up"
                          : plan.action === "EXTENDED"
                            ? "bg-down-soft text-down"
                            : "bg-warn-soft text-warn",
                      )}
                    >
                      {ideaCall}
                    </span>
                  </div>
                  <ul className="mt-3 space-y-1.5 text-sm text-slate-body">
                    {reasonsFor.map((r) => (
                      <li key={r}>· {r}</li>
                    ))}
                  </ul>
                  <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
                    <div>
                      <dt className="text-xs text-slate-soft">
                        {plan.usedPivot ? "Pivot" : "Buy zone"}
                      </dt>
                      <dd className="tabular font-medium">{plan.entry.toFixed(2)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-soft">Stop (if wrong)</dt>
                      <dd className="tabular font-medium text-down">{plan.stop.toFixed(2)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-soft">₹ at risk</dt>
                      <dd className="tabular font-medium text-warn">{INR.format(plan.rupeeRisk)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-soft">2× target</dt>
                      <dd className="tabular font-medium text-up">
                        {plan.targets[0].price.toFixed(1)}
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-3 text-xs text-slate-soft">
                    {plan.badgeNote} <Explainer id="vcp">What is a pivot?</Explainer>
                  </p>
                  <div className="mt-4">
                    <OpenPaperButton
                      draft={{
                        symbol: row.symbol,
                        name: row.name,
                        qty: plan.shares,
                        entry: plan.entry,
                        stop: plan.stop,
                        target: plan.targets[0].price,
                        entryReason: reasonsFor.join(" "),
                        marketState: health.marketState,
                        startingCapital: settings.accountSizeInr,
                        rupeeRisk: plan.rupeeRisk,
                      }}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <p className="text-center text-sm text-slate-soft">
        Want the underlying math?{" "}
        <Link href="/mausam" className="font-medium text-brand underline">
          Open market details
        </Link>
        {" · "}
        <Link href="/aaa" className="font-medium text-brand underline">
          F&amp;O planner
        </Link>
      </p>
    </div>
  );
}

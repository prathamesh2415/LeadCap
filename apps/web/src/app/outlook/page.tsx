import { MarketStateBanner } from "@/components/MarketStateBanner";
import { SectorHeatmap } from "@/components/SectorHeatmap";
import { Explainer } from "@/components/Explainer";
import { BlurredSetupsTeaser, ProFeatureTeasers } from "@/components/BlurredSetupsTeaser";
import { NiftyTrendExplainer } from "@/components/NiftyTrendExplainer";
import { PulseMarketingHero } from "@/components/PulseMarketingHero";
import { CommodityTrendPanel } from "@/components/CommodityTrendPanel";
import { BullBearLeaders } from "@/components/BullBearLeaders";
import { MarketNewsPanel } from "@/components/MarketNewsPanel";
import {
  workerFetch,
  type MarketHealthResponse,
  type MarketLeadersResponse,
  type ScreenerResponse,
} from "@/lib/api";
import { BRAND, PLAN, OUTLOOK } from "@/lib/saas/constants";
import { STAGE_PLAIN } from "@sepa/shared";
import Link from "next/link";
import { buildLiveTeasers } from "@/lib/teasers";
import { DEFAULT_SETTINGS } from "@/lib/presets";
import { getCurrentAccess } from "@/lib/saas/auth-guard";
import { trackFunnelEvent } from "@/lib/saas/email";

export const dynamic = "force-dynamic";

export const metadata = {
  title: `${BRAND.name} — Free ${OUTLOOK.name} · Pro from ₹${PLAN.amountInr}/mo`,
  description: `${BRAND.tagline}. Free NSE market outlook, Nifty trend, gold/silver, bulls & bears. Unlock setups for ₹${PLAN.amountInr}/month.`,
};

async function loadHealth(): Promise<{
  health: MarketHealthResponse | null;
  workerDown: boolean;
}> {
  try {
    const health = await workerFetch<MarketHealthResponse>("/market-health/latest");
    return { health, workerDown: false };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    return { health: null, workerDown: !msg.startsWith("404") };
  }
}

async function loadLeaders(): Promise<MarketLeadersResponse> {
  try {
    return await workerFetch<MarketLeadersResponse>("/market/leaders?limit=8");
  } catch {
    return { asOf: null, bulls: [], bears: [] };
  }
}

function Kpi({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "up" | "down" | "warn" | "neutral";
}) {
  const valueClass =
    tone === "up"
      ? "text-up"
      : tone === "down"
        ? "text-down"
        : tone === "warn"
          ? "text-warn"
          : "text-slate-ink";
  return (
    <div className="kpi">
      <p className="kpi-label">{label}</p>
      <p className={`kpi-value ${valueClass}`}>{value}</p>
      {hint && <p className="text-xs text-slate-soft">{hint}</p>}
    </div>
  );
}

function stageBadge(stage: number): string {
  if (stage === 2) return "bg-up-soft text-up";
  if (stage === 4) return "bg-down-soft text-down";
  if (stage === 3) return "bg-warn-soft text-warn";
  return "bg-canvas-muted text-slate-soft";
}

export default async function OutlookPage() {
  const { subscribed } = await getCurrentAccess();
  const [{ health, workerDown }, leaders] = await Promise.all([loadHealth(), loadLeaders()]);
  void trackFunnelEvent({ event: "outlook_view", path: OUTLOOK.href });

  let teasers = buildLiveTeasers([]);
  try {
    const screener = await workerFetch<ScreenerResponse>("/screener?min_score=7&min_rs=70&cap=ALL");
    teasers = buildLiveTeasers(
      screener.rows,
      DEFAULT_SETTINGS.accountSizeInr,
      DEFAULT_SETTINGS.maxRiskPctPerTrade,
    );
  } catch {
    /* fallback hardcoded inside teaser */
  }

  if (!health) {
    return (
      <div className="space-y-6">
        <PulseMarketingHero subscribed={subscribed} />
        <div className="panel p-8 text-center">
          <h1 className="font-display text-2xl">
            {workerDown ? "Market data is not connected" : `${OUTLOOK.name} is warming up`}
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-body">
            {workerDown
              ? "The website is live, but the market worker is not reachable from this host — so Nifty, sectors, and bulls/bears cannot load."
              : "Free market outlook will appear here once data is loaded."}
            {subscribed
              ? " Open Today or Setups from the nav."
              : " Meanwhile, peek at what Pro setups look like."}
          </p>
        </div>
        <BullBearLeaders bulls={leaders.bulls} bears={leaders.bears} asOf={leaders.asOf} />
        <MarketNewsPanel />
        {!subscribed && (
          <>
            <BlurredSetupsTeaser teasers={teasers} />
            <ProFeatureTeasers />
          </>
        )}
      </div>
    );
  }

  const b = health.payload.breadth;
  const indices = health.payload.indices ?? [];
  const dist = health.payload.distribution_days;
  const distTone = dist >= 6 ? "down" : dist >= 4 ? "warn" : "up";

  return (
    <div className="space-y-6">
      <PulseMarketingHero subscribed={subscribed} />

      <div>
        <h1 className="font-display text-2xl text-slate-ink sm:text-3xl">{OUTLOOK.name}</h1>
        <p className="mt-1 max-w-xl text-slate-soft">
          {subscribed
            ? "Today’s NSE outlook — Nifty stage, breadth, commodities, bulls & bears, and news."
            : `Today's NSE outlook — Nifty stage, breadth, commodities, bulls & bears, news — then a blurred peek at Pro setups for ₹${PLAN.amountInr}/month.`}
        </p>
      </div>

      <MarketStateBanner
        state={health.marketState}
        rationale={health.payload.rationale ?? health.rationale.split(" | ")}
        asOf={health.asOf}
      />

      <NiftyTrendExplainer
        nifty={indices.find((i) => i.index_symbol === "NIFTY50") ?? indices[0]}
      />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label="Stocks above 50-day average"
          value={b.pct_above_sma50 != null ? `${b.pct_above_sma50.toFixed(1)}%` : "—"}
          hint="Higher is healthier"
          tone={b.pct_above_sma50 != null && b.pct_above_sma50 >= 55 ? "up" : "warn"}
        />
        <Kpi
          label="Stocks above 200-day average"
          value={b.pct_above_sma200 != null ? `${b.pct_above_sma200.toFixed(1)}%` : "—"}
          hint="Long-term strength"
        />
        <Kpi
          label="Heavy selling days"
          value={String(dist)}
          hint="Last 25 sessions"
          tone={distTone}
        />
        <Kpi
          label="New highs vs new lows"
          value={
            b.new_highs != null && b.new_lows != null ? `${b.new_highs} / ${b.new_lows}` : "—"
          }
          hint="More highs is better"
        />
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <Kpi
          label="Advance / Decline (today)"
          value={b.advance_decline_daily != null ? b.advance_decline_daily.toFixed(2) : "—"}
        />
        <Kpi
          label="Advance / Decline (10 days)"
          value={b.advance_decline_10d != null ? b.advance_decline_10d.toFixed(2) : "—"}
        />
        <Kpi
          label="Follow-through day"
          value={health.payload.follow_through ? "Yes — watch closely" : "Not flagged"}
          hint={health.payload.follow_through_detail ?? "Classic buy-signal after a correction"}
          tone={health.payload.follow_through ? "up" : "neutral"}
        />
      </section>

      <section>
        <h2 className="mb-3 font-display text-xl">
          Index stages <Explainer id="stage2">What is Stage 2?</Explainer>
        </h2>
        <p className="mb-3 text-sm text-slate-soft">
          Stage 2 = uptrend (best for buying). Stage 4 = decline (prefer cash).
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          {indices.map((ix) => (
            <article key={ix.index_symbol} className="panel p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium text-slate-soft">{ix.index_symbol}</p>
                <span className={`badge ${stageBadge(ix.stage)}`}>Stage {ix.stage}</span>
              </div>
              <p className="mt-2 font-display text-lg">{ix.label}</p>
              <p className="mt-1 text-xs text-slate-soft">{STAGE_PLAIN[ix.stage]}</p>
              <dl className="mt-3 space-y-1.5 text-sm text-slate-body">
                <div className="flex justify-between">
                  <dt>Price</dt>
                  <dd className="tabular font-medium text-slate-ink">{ix.price.toFixed(2)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>50-day avg</dt>
                  <dd className="tabular">{ix.sma50?.toFixed(2) ?? "—"}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>200-day avg</dt>
                  <dd className="tabular">{ix.sma200?.toFixed(2) ?? "—"}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </section>

      <CommodityTrendPanel />

      <BullBearLeaders bulls={leaders.bulls} bears={leaders.bears} asOf={leaders.asOf} />

      <SectorHeatmap initialCap="ALL" />

      <MarketNewsPanel />

      {!subscribed && (
        <>
          <div className="border-t border-slate-line pt-8">
            <BlurredSetupsTeaser teasers={teasers} />
          </div>

          <ProFeatureTeasers />

          <section className="rounded-3xl bg-slate-ink px-6 py-10 text-center text-white">
            <p className="font-display text-2xl">Try {BRAND.name} Pro for one month</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-white/75">
              ₹{PLAN.amountInr} — {BRAND.tagline}. Cancel if it isn&apos;t for you.
            </p>
            <Link
              href="/signup"
              className="mt-6 inline-flex rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white"
            >
              Start 1 month · ₹{PLAN.amountInr}
            </Link>
            <p className="mt-3 text-xs text-white/45">
              <Link href="/welcome" className="underline underline-offset-2">
                Why {BRAND.name}?
              </Link>
            </p>
          </section>
        </>
      )}
    </div>
  );
}

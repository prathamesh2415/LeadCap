import { cookies } from "next/headers";
import { SetupCards } from "@/components/SetupCards";
import { BlurredSetupsTeaser } from "@/components/BlurredSetupsTeaser";
import { workerFetch, type MarketHealthResponse, type ScreenerResponse } from "@/lib/api";
import { AUTH_COOKIE } from "@/lib/saas/constants";
import { verifySessionToken } from "@/lib/saas/session";
import { loadTradingSettings } from "@/lib/load-settings";
import { buildLiveTeasers } from "@/lib/teasers";

export const dynamic = "force-dynamic";

async function isSubscribed(): Promise<boolean> {
  try {
    const jar = await cookies();
    const token = jar.get(AUTH_COOKIE)?.value;
    if (!token) return false;
    const session = await verifySessionToken(token);
    return Boolean(session?.subscribed);
  } catch {
    return false;
  }
}

export default async function SetupsPage() {
  const subscribed = await isSubscribed();
  const settings = await loadTradingSettings();

  let rows: ScreenerResponse["rows"] = [];
  let marketState = "RALLY_ATTEMPT";
  try {
    const [screener, health] = await Promise.all([
      workerFetch<ScreenerResponse>("/screener?min_score=0&min_rs=0&cap=ALL"),
      workerFetch<MarketHealthResponse>("/market-health/latest").catch(() => null),
    ]);
    rows = screener.rows ?? [];
    marketState = health?.marketState ?? marketState;
  } catch {
    // worker down
  }

  if (!subscribed) {
    const teasers = buildLiveTeasers(rows, settings.accountSizeInr, settings.maxRiskPctPerTrade);
    return (
      <div className="space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">Pro preview</p>
          <h1 className="font-display text-3xl">Trade setups</h1>
          <p className="mt-1 max-w-2xl text-slate-soft">
            Live names from today’s list — buy zone, stop, and rupee risk stay blurred until you try
            one month.
          </p>
        </div>
        <BlurredSetupsTeaser
          title="Your setups look like this"
          subtitle="Unlock to see live stock-market levels sized to your account risk."
          teasers={teasers}
        />
      </div>
    );
  }

  const vcpScore = (r: ScreenerResponse["rows"][number]) => {
    const s = r.vcp?.status;
    if (s === "BUY") return 3;
    if (s === "WAIT") return 2;
    if (s === "EXTENDED") return 0;
    return 1;
  };
  const candidates = rows
    .filter((r) => r.trendScore >= 7)
    .sort(
      (a, b) =>
        vcpScore(b) - vcpScore(a) || b.rsRating - a.rsRating || b.trendScore - a.trendScore,
    )
    .slice(0, 12);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl">Trade setups</h1>
        <p className="mt-1 max-w-2xl text-slate-soft">
          Pivot buy point when a VCP is present, stop if wrong, and ₹ at risk — sized to your
          settings. Buy / Wait / Extended in plain language.
        </p>
      </div>
      <SetupCards rows={candidates} settings={settings} marketState={marketState} />
    </div>
  );
}

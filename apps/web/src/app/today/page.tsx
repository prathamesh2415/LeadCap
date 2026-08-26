import { TodaysPlan } from "@/components/TodaysPlan";
import { workerFetch, type MarketHealthResponse, type ScreenerResponse } from "@/lib/api";
import { loadTradingSettings } from "@/lib/load-settings";
import { requireProPage } from "@/lib/saas/require-pro-page";

export const dynamic = "force-dynamic";

async function loadHealth(): Promise<MarketHealthResponse | null> {
  try {
    return await workerFetch<MarketHealthResponse>("/market-health/latest");
  } catch {
    return null;
  }
}

export default async function TodaysPlanPage() {
  await requireProPage("/today");
  const health = await loadHealth();

  if (!health) {
    return (
      <div className="panel p-8 text-center">
        <h1 className="font-display text-2xl">Today&apos;s plan isn&apos;t ready yet</h1>
        <p className="mx-auto mt-2 max-w-lg text-sm text-slate-body">
          Start the data worker, load prices, then compute market health. This screen is your daily
          coach — it needs that snapshot first.
        </p>
        <pre className="mx-auto mt-4 max-w-xl overflow-x-auto rounded-xl bg-slate-ink p-4 text-left text-xs text-white/90">
{`cd apps/worker
python -m scripts.run_market_health
uvicorn app.main:app --reload --port 8000`}
        </pre>
      </div>
    );
  }

  let rows: ScreenerResponse["rows"] = [];
  const settings = await loadTradingSettings();
  try {
    const screener = await workerFetch<ScreenerResponse>("/screener?min_score=0&min_rs=0");
    rows = screener.rows ?? [];
  } catch {
    // worker partially up
  }

  return <TodaysPlan health={health} rows={rows} settings={settings} />;
}

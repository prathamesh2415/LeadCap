import { AaaFnoDesk } from "@/components/AaaFnoDesk";
import { workerFetch, type MarketHealthResponse, type ScreenerResponse } from "@/lib/api";
import { loadTradingSettings } from "@/lib/load-settings";
import { requireProPage } from "@/lib/saas/require-pro-page";

export const dynamic = "force-dynamic";

export default async function AaaPage() {
  await requireProPage("/aaa");
  let rows: ScreenerResponse["rows"] = [];
  let marketState: string | null = null;
  const settings = await loadTradingSettings();
  try {
    const [screener, health] = await Promise.all([
      workerFetch<ScreenerResponse>("/screener?min_score=0&min_rs=0&cap=ALL"),
      workerFetch<MarketHealthResponse>("/market-health/latest").catch(() => null),
    ]);
    rows = screener.rows ?? [];
    marketState = health?.marketState ?? null;
  } catch {
    // worker down
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl">AAA · F&amp;O study</h1>
        <p className="mt-1 max-w-2xl text-slate-soft">
          Highest-conviction stock-market names using the Trend Template. Futures study first — always
          see rupee risk before anything else.
        </p>
      </div>
      <AaaFnoDesk rows={rows} settings={settings} marketState={marketState} />
    </div>
  );
}

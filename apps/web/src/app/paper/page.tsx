import { PaperDesk } from "@/components/PaperDesk";
import { workerFetch, type MarketHealthResponse, type ScreenerResponse } from "@/lib/api";
import { loadTradingSettings } from "@/lib/load-settings";
import { requireProPage } from "@/lib/saas/require-pro-page";

export const dynamic = "force-dynamic";

export default async function PaperPage() {
  await requireProPage("/paper");
  let rows: ScreenerResponse["rows"] = [];
  let marketState: string | null = null;
  const settings = await loadTradingSettings();
  try {
    const [screener, health] = await Promise.all([
      workerFetch<ScreenerResponse>("/screener?min_score=0&min_rs=0"),
      workerFetch<MarketHealthResponse>("/market-health/latest").catch(() => null),
    ]);
    rows = screener.rows ?? [];
    marketState = health?.marketState ?? null;
  } catch {
    // empty desk still usable with local journal
  }

  return <PaperDesk rows={rows} settings={settings} marketState={marketState} />;
}

import { ScreenerTable } from "@/components/ScreenerTable";
import { workerFetch, type ScreenerResponse } from "@/lib/api";
import { requireProPage } from "@/lib/saas/require-pro-page";

export const dynamic = "force-dynamic";

export default async function ScreenerPage() {
  await requireProPage("/screener");
  let data: ScreenerResponse = { asOf: null, rows: [] };
  try {
    data = await workerFetch<ScreenerResponse>("/screener?min_score=0&min_rs=0&cap=ALL");
  } catch {
    // empty state handled in table
  }

  return <ScreenerTable rows={data.rows} asOf={data.asOf} />;
}

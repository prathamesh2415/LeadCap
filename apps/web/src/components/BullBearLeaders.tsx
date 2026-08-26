export type LeaderRow = {
  symbol: string;
  name: string | null;
  sector: string | null;
  ltp: number;
  dayChangePct?: number;
  rsRating?: number;
  trendScore?: number;
  pctFrom52wHigh?: number;
  pctAbove52wLow?: number;
};

export type MarketLeadersResponse = {
  asOf: string | null;
  bulls: LeaderRow[];
  bears: LeaderRow[];
  mode?: string;
};

function Pct({ value }: { value: number | undefined }) {
  if (value == null || Number.isNaN(value)) return <span className="text-slate-soft">—</span>;
  const tone = value > 0 ? "text-up" : value < 0 ? "text-down" : "text-slate-ink";
  const sign = value > 0 ? "+" : "";
  return (
    <span className={`tabular font-semibold ${tone}`}>
      {sign}
      {value.toFixed(2)}%
    </span>
  );
}

function LeaderTable({
  title,
  tone,
  blurb,
  rows,
}: {
  title: string;
  tone: "up" | "down";
  blurb: string;
  rows: LeaderRow[];
}) {
  const head =
    tone === "up" ? "border-up/30 bg-up-soft/40 text-up" : "border-down/30 bg-down-soft/40 text-down";

  return (
    <div className="panel overflow-hidden">
      <div className={`border-b px-4 py-3 ${head}`}>
        <p className="font-display text-lg">{title}</p>
        <p className="mt-0.5 text-xs opacity-90">{blurb}</p>
      </div>
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-slate-soft">No movers yet — refresh market data.</p>
      ) : (
        <ul className="divide-y divide-slate-line">
          {rows.map((r) => (
            <li key={r.symbol} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-slate-ink">{r.symbol}</p>
                <p className="truncate text-xs text-slate-soft">
                  {r.name ?? "—"}
                  {r.sector ? ` · ${r.sector}` : ""}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <Pct value={r.dayChangePct} />
                <p className="mt-0.5 tabular text-xs text-slate-soft">₹{r.ltp.toFixed(2)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function BullBearLeaders({
  bulls,
  bears,
  asOf,
}: {
  bulls: LeaderRow[];
  bears: LeaderRow[];
  asOf?: string | null;
}) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-display text-xl text-slate-ink">Bulls &amp; bears</h2>
        <p className="mt-1 text-sm text-slate-soft">
          Top day gainers vs top day losers across the NSE universe
          {asOf ? ` · session ${asOf}` : ""}. Not a watchlist and not Trend Template filters.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <LeaderTable title="Bull stocks" tone="up" blurb="Biggest % gainers today" rows={bulls} />
        <LeaderTable title="Bear stocks" tone="down" blurb="Biggest % losers today" rows={bears} />
      </div>
    </section>
  );
}

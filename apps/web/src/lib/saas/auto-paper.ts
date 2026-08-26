import { prisma } from "@/lib/db";
import { workerFetch, type MarketHealthResponse, type ScreenerResponse } from "@/lib/api";
import { asMarketState, paperEntriesAllowed } from "@/lib/coach";
import { sizePosition } from "@/lib/position";
import { getUserTradingSettings } from "@/lib/saas/user-settings";
import { writeAudit } from "@/lib/saas/audit";
import { DEFAULT_SETTINGS } from "@/lib/presets";

export type AutoPaperRunResult = {
  userId: string;
  marketState: string | null;
  entriesAllowed: boolean;
  closed: Array<{ symbol: string; reason: string; exit: number; pnl: number }>;
  opened: Array<{ symbol: string; entry: number; stop: number; qty: number }>;
  skipped: string[];
  summary: string;
};

type ScreenerRow = ScreenerResponse["rows"][number];

function heatIfStopsHit(
  opens: Array<{ entry: number; stop: number; qty: number }>,
): number {
  return opens.reduce((s, t) => s + Math.max(t.entry - t.stop, 0) * t.qty, 0);
}

function shouldAutoOpen(row: ScreenerRow, minScore: number, minRs: number): boolean {
  if (row.ltp <= 0) return false;
  if (row.trendScore < minScore) return false;
  if (row.rsRating < minRs) return false;
  if (row.pctFrom52wHigh < -12) return false;
  const vcp = row.vcp?.status;
  if (vcp === "EXTENDED") return false;
  if (vcp === "BUY") return true;
  if (vcp === "WAIT") return false;
  // No VCP yet — allow strong checklist names near highs
  return row.trendScore >= 8 && row.rsRating >= 80;
}

/**
 * Auto paper engine (practice only — never places real broker orders).
 * 1) Close open trades hitting stop or 2R target using latest screener LTP
 * 2) Open new names when market state allows + Trend Template filters pass
 */
export async function runAutoPaperForUser(userId: string): Promise<AutoPaperRunResult> {
  const settingsRow = await prisma.userSettings.findUnique({ where: { userId } });
  const settings = {
    ...DEFAULT_SETTINGS,
    ...(settingsRow ? await getUserTradingSettings(userId) : {}),
    autoPaperMaxOpen: settingsRow?.autoPaperMaxOpen ?? 3,
    autoPaperMinScore: settingsRow?.autoPaperMinScore ?? 7,
    autoPaperMinRs: settingsRow?.autoPaperMinRs ?? 70,
  };

  const maxOpen = Math.max(1, Math.min(10, settings.autoPaperMaxOpen ?? 3));
  const minScore = settings.autoPaperMinScore ?? 7;
  const minRs = settings.autoPaperMinRs ?? 70;

  let health: MarketHealthResponse | null = null;
  let screener: ScreenerResponse | null = null;
  try {
    [health, screener] = await Promise.all([
      workerFetch<MarketHealthResponse>("/market-health/latest").catch(() => null),
      workerFetch<ScreenerResponse>("/screener?min_score=0&min_rs=0&cap=ALL"),
    ]);
  } catch {
    screener = null;
  }

  const rows = screener?.rows ?? [];
  const ltpMap = Object.fromEntries(rows.map((r) => [r.symbol, r.ltp]));
  const marketState = health?.marketState ?? null;
  const state = asMarketState(marketState);
  const entriesAllowed = paperEntriesAllowed(state);

  const account = await prisma.paperAccount.upsert({
    where: { userId },
    create: { userId, startingCapital: settings.accountSizeInr },
    update: {},
  });

  const closed: AutoPaperRunResult["closed"] = [];
  const opened: AutoPaperRunResult["opened"] = [];
  const skipped: string[] = [];

  const openTrades = await prisma.paperTrade.findMany({
    where: { accountId: account.id, status: "OPEN" },
  });

  for (const trade of openTrades) {
    const ltp = ltpMap[trade.symbol];
    if (ltp == null || ltp <= 0) {
      skipped.push(`${trade.symbol}: no LTP`);
      continue;
    }
    if (ltp <= trade.stop) {
      const pnl = (trade.stop - trade.entry) * trade.qty;
      await prisma.paperTrade.update({
        where: { id: trade.id },
        data: {
          status: "CLOSED",
          exit: trade.stop,
          pnl,
          exitReason: "AUTO · stop hit",
          grade: "C",
          closedAt: new Date(),
        },
      });
      closed.push({ symbol: trade.symbol, reason: "stop", exit: trade.stop, pnl });
      continue;
    }
    if (ltp >= trade.target) {
      const pnl = (trade.target - trade.entry) * trade.qty;
      await prisma.paperTrade.update({
        where: { id: trade.id },
        data: {
          status: "CLOSED",
          exit: trade.target,
          pnl,
          exitReason: "AUTO · target hit (≈2R)",
          grade: "A",
          closedAt: new Date(),
        },
      });
      closed.push({ symbol: trade.symbol, reason: "target", exit: trade.target, pnl });
    }
  }

  const stillOpen = await prisma.paperTrade.findMany({
    where: { accountId: account.id, status: "OPEN" },
  });
  const openSymbols = new Set(stillOpen.map((t) => t.symbol));
  let heat = heatIfStopsHit(stillOpen);
  const heatCap = settings.accountSizeInr * (settings.maxPortfolioHeatPct / 100);

  if (entriesAllowed && stillOpen.length < maxOpen) {
    const candidates = rows
      .filter((r) => shouldAutoOpen(r, minScore, minRs))
      .filter((r) => !openSymbols.has(r.symbol))
      .sort((a, b) => b.rsRating - a.rsRating || b.trendScore - a.trendScore);

    for (const row of candidates) {
      if (stillOpen.length + opened.length >= maxOpen) break;
      const plan = sizePosition(row, settings);
      if (plan.shares <= 0) {
        skipped.push(`${row.symbol}: size 0`);
        continue;
      }
      if (heat + plan.rupeeRisk > heatCap) {
        skipped.push(`${row.symbol}: heat cap`);
        continue;
      }
      await prisma.paperTrade.create({
        data: {
          accountId: account.id,
          symbol: row.symbol,
          name: row.name,
          qty: plan.shares,
          entry: plan.entry,
          stop: plan.stop,
          target: plan.targets[0]?.price ?? plan.entry * 1.12,
          entryReason: `AUTO · checklist ${row.trendScore}/8 · RS ${row.rsRating.toFixed(0)} · ${plan.actionLabel}`,
          marketState: marketState ?? "UNKNOWN",
          status: "OPEN",
        },
      });
      opened.push({
        symbol: row.symbol,
        entry: plan.entry,
        stop: plan.stop,
        qty: plan.shares,
      });
      heat += plan.rupeeRisk;
      openSymbols.add(row.symbol);
    }
  } else if (!entriesAllowed) {
    skipped.push(`entries blocked · market ${marketState ?? "unknown"}`);
  }

  const summary = [
    `mkt=${marketState ?? "?"}`,
    `closed=${closed.length}`,
    `opened=${opened.length}`,
    closed.map((c) => `${c.symbol}:${c.reason}`).join(",") || "—",
    opened.map((o) => o.symbol).join(",") || "—",
  ].join(" · ");

  await prisma.userSettings.upsert({
    where: { userId },
    create: {
      userId,
      accountSizeInr: settings.accountSizeInr,
      autoPaperLastRunAt: new Date(),
      autoPaperLastSummary: summary.slice(0, 500),
    },
    update: {
      autoPaperLastRunAt: new Date(),
      autoPaperLastSummary: summary.slice(0, 500),
    },
  });

  await writeAudit({
    userId,
    action: "AUTO_PAPER_RUN",
    meta: { closed: closed.length, opened: opened.length, marketState, summary },
  });

  return {
    userId,
    marketState,
    entriesAllowed,
    closed,
    opened,
    skipped: skipped.slice(0, 40),
    summary,
  };
}

export async function runAutoPaperForEnabledUsers(): Promise<{
  ran: number;
  results: AutoPaperRunResult[];
}> {
  const enabled = await prisma.userSettings.findMany({
    where: { autoPaperEnabled: true },
    select: { userId: true },
    take: 200,
  });
  const results: AutoPaperRunResult[] = [];
  for (const row of enabled) {
    results.push(await runAutoPaperForUser(row.userId));
  }
  return { ran: results.length, results };
}

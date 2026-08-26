import type { PaperTrade as DbTrade, PaperAccount as DbAccount, TradeGrade } from "@prisma/client";
import type { PaperAccount, PaperTrade, TradeGrade as LocalGrade } from "@/lib/paper";

export function toClientTrade(t: DbTrade): PaperTrade {
  return {
    id: t.id,
    symbol: t.symbol,
    name: t.name,
    qty: t.qty,
    entry: t.entry,
    stop: t.stop,
    target: t.target,
    openedAt: t.openedAt.toISOString(),
    closedAt: t.closedAt?.toISOString() ?? null,
    exit: t.exit,
    pnl: t.pnl,
    entryReason: t.entryReason,
    exitReason: t.exitReason,
    grade: (t.grade as LocalGrade | null) ?? null,
    marketState: t.marketState,
    status: t.status,
  };
}

export function toClientAccount(
  account: DbAccount & { trades: DbTrade[] },
): PaperAccount {
  return {
    startingCapital: account.startingCapital,
    trades: account.trades.map(toClientTrade),
  };
}

export function asDbGrade(grade: string): TradeGrade {
  if (grade === "A" || grade === "B" || grade === "C") return grade;
  return "B";
}

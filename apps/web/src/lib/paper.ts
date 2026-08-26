export type TradeGrade = "A" | "B" | "C";

export type PaperTrade = {
  id: string;
  symbol: string;
  name: string | null;
  qty: number;
  entry: number;
  stop: number;
  target: number;
  openedAt: string;
  closedAt: string | null;
  exit: number | null;
  pnl: number | null;
  entryReason: string;
  exitReason: string | null;
  grade: TradeGrade | null;
  marketState: string;
  status: "OPEN" | "CLOSED";
};

export type PaperAccount = {
  startingCapital: number;
  trades: PaperTrade[];
};

export type OpenPaperInput = {
  symbol: string;
  name: string | null;
  qty: number;
  entry: number;
  stop: number;
  target: number;
  entryReason: string;
  marketState: string;
  startingCapital: number;
};

const KEY = "sepa-paper-v1";
const EVENT = "sepa-paper";

function emptyAccount(startingCapital = 1_000_000): PaperAccount {
  return { startingCapital, trades: [] };
}

function emitChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(EVENT));
  }
}

export function readPaper(): PaperAccount {
  if (typeof window === "undefined") return emptyAccount();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyAccount();
    const parsed = JSON.parse(raw) as PaperAccount;
    if (!Array.isArray(parsed.trades)) return emptyAccount();
    return {
      startingCapital: Number(parsed.startingCapital) || 1_000_000,
      trades: parsed.trades,
    };
  } catch {
    return emptyAccount();
  }
}

export function writePaper(account: PaperAccount): void {
  localStorage.setItem(KEY, JSON.stringify(account));
  emitChange();
}

export function subscribePaper(onChange: () => void): () => void {
  const handler = () => onChange();
  window.addEventListener(EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

/** Load from PostgreSQL when logged in; falls back to browser storage. */
export async function fetchPaperAccount(): Promise<PaperAccount> {
  try {
    const res = await fetch("/api/paper", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as PaperAccount;
      writePaper(data);
      return data;
    }
  } catch {
    /* use local */
  }
  return readPaper();
}

export function openPaperTrade(input: OpenPaperInput): PaperAccount {
  const account = readPaper();
  if (account.trades.length === 0) {
    account.startingCapital = input.startingCapital;
  }
  const trade: PaperTrade = {
    id: `${Date.now()}-${input.symbol}`,
    symbol: input.symbol,
    name: input.name,
    qty: input.qty,
    entry: input.entry,
    stop: input.stop,
    target: input.target,
    openedAt: new Date().toISOString(),
    closedAt: null,
    exit: null,
    pnl: null,
    entryReason: input.entryReason,
    exitReason: null,
    grade: null,
    marketState: input.marketState,
    status: "OPEN",
  };
  account.trades.unshift(trade);
  writePaper(account);
  return account;
}

export async function openPaperTradeRemote(input: OpenPaperInput): Promise<PaperAccount> {
  try {
    const res = await fetch("/api/paper", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (res.ok) {
      const data = (await res.json()) as PaperAccount;
      writePaper(data);
      return data;
    }
  } catch {
    /* fallback */
  }
  return openPaperTrade(input);
}

export function closePaperTrade(
  id: string,
  exit: number,
  exitReason: string,
  grade: TradeGrade,
): PaperAccount {
  const account = readPaper();
  account.trades = account.trades.map((t) => {
    if (t.id !== id || t.status !== "OPEN") return t;
    const pnl = (exit - t.entry) * t.qty;
    return {
      ...t,
      status: "CLOSED" as const,
      exit,
      pnl,
      exitReason,
      grade,
      closedAt: new Date().toISOString(),
    };
  });
  writePaper(account);
  return account;
}

export async function closePaperTradeRemote(
  id: string,
  exit: number,
  exitReason: string,
  grade: TradeGrade,
): Promise<PaperAccount> {
  try {
    const res = await fetch(`/api/paper/${encodeURIComponent(id)}/close`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ exit, exitReason, grade }),
    });
    if (res.ok) {
      const data = (await res.json()) as PaperAccount;
      writePaper(data);
      return data;
    }
  } catch {
    /* fallback */
  }
  return closePaperTrade(id, exit, exitReason, grade);
}

export type PaperScorecard = {
  startingCapital: number;
  openCount: number;
  closedCount: number;
  winRate: number | null;
  biggestLoss: number;
  realizedPnl: number;
  unrealizedPnl: number;
  equity: number;
  rupeeAtRiskIfStopsHit: number;
  equityCurve: { label: string; equity: number }[];
};

export function paperScorecard(
  account: PaperAccount,
  lastPrices: Record<string, number>,
): PaperScorecard {
  const open = account.trades.filter((t) => t.status === "OPEN");
  const closed = account.trades.filter((t) => t.status === "CLOSED" && t.pnl != null);
  const wins = closed.filter((t) => (t.pnl ?? 0) > 0);
  const realizedPnl = closed.reduce((s, t) => s + (t.pnl ?? 0), 0);
  const unrealizedPnl = open.reduce((s, t) => {
    const px = lastPrices[t.symbol] ?? t.entry;
    return s + (px - t.entry) * t.qty;
  }, 0);
  const losses = closed.map((t) => t.pnl ?? 0).filter((p) => p < 0);
  const biggestLoss = losses.length ? Math.min(...losses) : 0;
  const rupeeAtRiskIfStopsHit = open.reduce(
    (s, t) => s + Math.max(t.entry - t.stop, 0) * t.qty,
    0,
  );

  const chronological = [...closed].sort(
    (a, b) => new Date(a.closedAt ?? 0).getTime() - new Date(b.closedAt ?? 0).getTime(),
  );
  let running = account.startingCapital;
  const equityCurve: { label: string; equity: number }[] = [
    { label: "Start", equity: account.startingCapital },
  ];
  chronological.forEach((t, i) => {
    running += t.pnl ?? 0;
    equityCurve.push({ label: t.symbol || `T${i + 1}`, equity: running });
  });
  if (open.length > 0) {
    equityCurve.push({
      label: "Now",
      equity: account.startingCapital + realizedPnl + unrealizedPnl,
    });
  }

  return {
    startingCapital: account.startingCapital,
    openCount: open.length,
    closedCount: closed.length,
    winRate: closed.length ? (wins.length / closed.length) * 100 : null,
    biggestLoss,
    realizedPnl,
    unrealizedPnl,
    equity: account.startingCapital + realizedPnl + unrealizedPnl,
    rupeeAtRiskIfStopsHit,
    equityCurve,
  };
}

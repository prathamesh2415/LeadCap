const KEY = "sepa-watchlist";
const NOTES_KEY = "sepa-watchlist-notes";
export const WATCHLIST_KEY = KEY;

export type WatchNote = {
  symbol: string;
  note: string;
  updatedAt: string;
};

export function readWatchlist(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function writeWatchlist(symbols: string[]): void {
  localStorage.setItem(KEY, JSON.stringify(symbols));
}

export function readWatchNotes(): Record<string, WatchNote> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, WatchNote>) : {};
  } catch {
    return {};
  }
}

export function writeWatchNoteLocal(symbol: string, note: string): Record<string, WatchNote> {
  const all = readWatchNotes();
  if (!note.trim()) {
    delete all[symbol];
  } else {
    all[symbol] = { symbol, note: note.trim(), updatedAt: new Date().toISOString() };
  }
  localStorage.setItem(NOTES_KEY, JSON.stringify(all));
  return all;
}

/** Load from Postgres when logged in; cache to localStorage. */
export async function fetchWatchlistRemote(): Promise<string[]> {
  try {
    const res = await fetch("/api/watchlist", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as {
        symbols: string[];
        notes?: Record<string, WatchNote>;
      };
      writeWatchlist(data.symbols);
      if (data.notes) {
        localStorage.setItem(NOTES_KEY, JSON.stringify(data.notes));
      }
      return data.symbols;
    }
  } catch {
    /* local */
  }
  return readWatchlist();
}

export function toggleWatchlist(symbol: string): string[] {
  const current = readWatchlist();
  const next = current.includes(symbol)
    ? current.filter((s) => s !== symbol)
    : [...current, symbol];
  writeWatchlist(next);
  return next;
}

export async function toggleWatchlistRemote(symbol: string): Promise<string[]> {
  try {
    const res = await fetch("/api/watchlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbol }),
    });
    if (res.ok) {
      const data = (await res.json()) as { symbols: string[] };
      writeWatchlist(data.symbols);
      return data.symbols;
    }
  } catch {
    /* local */
  }
  return toggleWatchlist(symbol);
}

export async function writeWatchNoteRemote(
  symbol: string,
  note: string,
): Promise<Record<string, WatchNote>> {
  const local = writeWatchNoteLocal(symbol, note);
  try {
    await fetch("/api/watchlist", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbol, note }),
    });
  } catch {
    /* local already saved */
  }
  return local;
}

/** @deprecated use writeWatchNoteRemote */
export function writeWatchNote(symbol: string, note: string): Record<string, WatchNote> {
  return writeWatchNoteLocal(symbol, note);
}

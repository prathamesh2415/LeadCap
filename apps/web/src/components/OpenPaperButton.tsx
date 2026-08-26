"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { paperEntriesAllowed, asMarketState } from "@/lib/coach";
import { openPaperTrade } from "@/lib/paper";
import { INR } from "@/lib/position";

export type PaperDraft = {
  symbol: string;
  name: string | null;
  qty: number;
  entry: number;
  stop: number;
  target: number;
  entryReason: string;
  marketState: string;
  startingCapital: number;
  rupeeRisk: number;
};

export function OpenPaperButton({ draft, compact }: { draft: PaperDraft; compact?: boolean }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const allowed = paperEntriesAllowed(asMarketState(draft.marketState));

  function open() {
    if (!allowed) {
      setMsg("Paper entries are blocked in this market. Stay in cash.");
      return;
    }
    if (draft.qty <= 0) {
      setMsg("Position size is 0 — check Settings (account size / risk %).");
      return;
    }
    openPaperTrade(draft);
    router.push("/paper");
  }

  return (
    <div>
      <button
        type="button"
        className={compact ? "btn-ghost !py-2" : "btn-primary w-full sm:w-auto"}
        onClick={open}
        disabled={!allowed}
      >
        Practice this (paper)
      </button>
      {!allowed && (
        <p className="mt-1 text-xs text-slate-soft">New buys are off while the market is weak.</p>
      )}
      {msg && <p className="mt-1 text-xs text-down">{msg}</p>}
      {allowed && (
        <p className="mt-1 text-xs text-slate-soft">
          If you are wrong: about {INR.format(draft.rupeeRisk)} at the stop.
        </p>
      )}
    </div>
  );
}

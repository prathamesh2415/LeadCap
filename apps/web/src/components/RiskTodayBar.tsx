"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { paperScorecard, readPaper, subscribePaper } from "@/lib/paper";
import { INR } from "@/lib/position";
import { Explainer } from "@/components/Explainer";

export function RiskTodayBar({ lastPrices }: { lastPrices: Record<string, number> }) {
  const [risk, setRisk] = useState(0);
  const [openCount, setOpenCount] = useState(0);
  const [equity, setEquity] = useState<number | null>(null);

  useEffect(() => {
    function refresh() {
      const card = paperScorecard(readPaper(), lastPrices);
      setRisk(card.rupeeAtRiskIfStopsHit);
      setOpenCount(card.openCount);
      setEquity(card.closedCount + card.openCount > 0 ? card.equity : null);
    }
    refresh();
    return subscribePaper(refresh);
  }, [lastPrices]);

  if (openCount === 0) {
    return (
      <div className="panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <p className="text-xs font-medium text-slate-soft">
            ₹ at risk today <Explainer id="heat">what is heat?</Explainer>
          </p>
          <p className="font-display text-xl">₹0 — no open paper trades</p>
        </div>
        <Link href="/paper" className="btn-ghost">
          Open practice
        </Link>
      </div>
    );
  }

  return (
    <div className="panel flex flex-wrap items-center justify-between gap-3 border-warn/30 bg-warn-soft/40 p-4">
      <div>
        <p className="text-xs font-medium text-warn">
          ₹ at risk today if all stops hit <Explainer id="heat">what is heat?</Explainer>
        </p>
        <p className="font-display text-2xl text-warn">{INR.format(risk)}</p>
        <p className="text-xs text-slate-soft">
          {openCount} open paper trade{openCount === 1 ? "" : "s"}
          {equity != null ? ` · practice equity ${INR.format(equity)}` : ""}
        </p>
      </div>
      <Link href="/paper" className="btn-primary">
        Review paper
      </Link>
    </div>
  );
}

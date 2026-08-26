"use client";

import { useMemo } from "react";
import { quoteOfDay, type TraderQuote } from "@/lib/trader-quotes";

export function TraderQuoteCard({
  quote,
  compact = false,
}: {
  quote?: TraderQuote;
  compact?: boolean;
}) {
  const q = useMemo(() => quote ?? quoteOfDay(), [quote]);

  if (compact) {
    return (
      <p className="text-sm italic text-slate-body">
        “{q.text}”
        <span className="mt-1 block text-xs not-italic text-slate-soft">— RupeeRisk · trading principle</span>
      </p>
    );
  }

  return (
    <figure className="rounded-2xl border border-slate-line bg-white px-4 py-4 sm:px-5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-brand">RupeeRisk principle</p>
      <blockquote className="mt-2 font-display text-lg leading-snug text-slate-ink sm:text-xl">
        “{q.text}”
      </blockquote>
      <figcaption className="mt-3 text-xs text-slate-soft">
        Educational trading discipline for NSE stock-market users on RupeeRisk. Not investment advice.
      </figcaption>
    </figure>
  );
}

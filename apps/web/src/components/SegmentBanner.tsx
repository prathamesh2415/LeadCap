"use client";

import { BRAND } from "@/lib/saas/constants";

export function SegmentBanner({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <p className="text-xs font-medium text-brand">
        {BRAND.name} · NSE stock market
      </p>
    );
  }
  return (
    <div className="rounded-2xl border border-brand/25 bg-brand-soft/50 px-4 py-3">
      <p className="text-sm font-semibold text-slate-ink">Full stock-market desk</p>
      <p className="mt-1 text-sm text-slate-body">
        {BRAND.name} covers the <strong>NSE stock market</strong> (large, mid &amp; small) with a
        clear process: trend checklist, risk first, Stage 2 leadership, sector hitmap, and
        all-time highs.
      </p>
    </div>
  );
}

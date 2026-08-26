"use client";

import Link from "next/link";
import { PLAN } from "@/lib/saas/constants";
import { useEffect } from "react";

export type SetupTeaserCard = {
  symbol: string;
  name: string | null;
  badge: string;
  score: string;
  /** Display strings — already formatted; values stay blurred in UI */
  entry: string;
  stop: string;
  risk: string;
  target: string;
};

const FALLBACK: SetupTeaserCard[] = [
  {
    symbol: "PERSISTENT",
    name: "Persistent Systems",
    badge: "IT",
    score: "8/8",
    entry: "5,842",
    stop: "5,490",
    risk: "₹14,200",
    target: "6,546",
  },
  {
    symbol: "RELIANCE",
    name: "Reliance Industries",
    badge: "Energy",
    score: "8/8",
    entry: "2,918",
    stop: "2,740",
    risk: "₹12,400",
    target: "3,274",
  },
  {
    symbol: "KAYNES",
    name: "Kaynes Technology",
    badge: "Electronics",
    score: "8/8",
    entry: "4,210",
    stop: "3,950",
    risk: "₹11,800",
    target: "4,730",
  },
];

function track(event: string, path?: string) {
  void fetch("/api/analytics/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, path }),
  });
}

export function BlurredSetupsTeaser({
  title = "Trade setups (Pro)",
  subtitle = "Live buy zone · stop-loss · rupee risk — numbers stay locked until you try one month.",
  teasers,
}: {
  title?: string;
  subtitle?: string;
  teasers?: SetupTeaserCard[];
}) {
  const cards = teasers && teasers.length > 0 ? teasers.slice(0, 3) : FALLBACK;

  useEffect(() => {
    track("setups_teaser_view", "/mausam");
  }, []);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-xl text-slate-ink">{title}</h2>
          <p className="mt-1 max-w-xl text-sm text-slate-soft">{subtitle}</p>
        </div>
        <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-brand">
          Preview · unlock ₹{PLAN.amountInr}
        </span>
      </div>

      <div className="relative">
        <div className="grid gap-3 md:grid-cols-3" aria-hidden>
          {cards.map((t) => (
            <article
              key={t.symbol}
              className="select-none rounded-2xl border border-slate-line bg-white p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-slate-ink">{t.symbol}</p>
                  <p className="text-xs text-slate-soft">{t.name ?? "—"}</p>
                </div>
                <span className="badge bg-brand-soft text-[10px] text-brand">{t.badge}</span>
              </div>
              <p className="mt-2 text-xs text-slate-soft">Checklist {t.score}</p>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-soft">Buy near (entry)</dt>
                  <dd className="tabular font-medium blur-[6px]">₹{t.entry}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-soft">Stop-loss</dt>
                  <dd className="tabular blur-[6px]">₹{t.stop}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="font-medium text-down">If you are wrong</dt>
                  <dd className="tabular font-semibold text-down blur-[6px]">{t.risk}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-soft">Target</dt>
                  <dd className="tabular text-up blur-[6px]">₹{t.target}</dd>
                </div>
              </dl>
              <div className="mt-3 h-14 rounded-xl bg-gradient-to-r from-canvas-muted to-brand-soft/40 blur-[2px]" />
            </article>
          ))}
        </div>

        <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-gradient-to-t from-white via-white/70 to-white/40">
          <div className="mx-4 max-w-md rounded-2xl border border-slate-line bg-white p-5 text-center shadow-card">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand">
              Real names · locked numbers
            </p>
            <p className="mt-2 font-display text-xl text-slate-ink">
              Unlock live entry, stop &amp; rupee risk
            </p>
            <p className="mt-2 text-sm text-slate-soft">
              Try one month for ₹{PLAN.amountInr}. Get setups sized to your account — then decide.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Link
                href="/signup"
                className="btn-primary"
                onClick={() => track("cta_try_pro", "/mausam")}
              >
                Try 1 month · ₹{PLAN.amountInr}
              </Link>
              <Link href="/subscribe" className="btn-ghost">
                I have an account
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ProFeatureTeasers() {
  const items = [
    {
      href: "/signup",
      title: "Today’s plan",
      blurb: "Buy / Wait / Cash in plain language — then your top ideas.",
    },
    {
      href: "/signup",
      title: "Ideas screener",
      blurb: "Trend Template checklist across the stock market.",
    },
    {
      href: "/signup",
      title: "All-time highs",
      blurb: "Leaders printing new highs — where momentum often starts.",
    },
  ];

  return (
    <section className="space-y-3">
      <h2 className="font-display text-xl text-slate-ink">More inside Pro</h2>
      <p className="text-sm text-slate-soft">
        Mausam is free. These unlock when you try RupeeRisk Pro for ₹{PLAN.amountInr}/month.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {items.map((item) => (
          <Link
            key={item.title}
            href={item.href}
            className="group relative overflow-hidden rounded-2xl border border-slate-line bg-white p-4"
          >
            <div className="pointer-events-none select-none blur-[3px]">
              <p className="font-medium text-slate-ink">{item.title}</p>
              <p className="mt-2 text-sm text-slate-soft">{item.blurb}</p>
              <div className="mt-3 h-16 rounded-xl bg-canvas-muted" />
            </div>
            <div className="absolute inset-0 flex items-end bg-gradient-to-t from-white via-white/80 to-transparent p-4">
              <span className="text-sm font-medium text-brand group-hover:underline">
                Unlock · ₹{PLAN.amountInr}/mo →
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

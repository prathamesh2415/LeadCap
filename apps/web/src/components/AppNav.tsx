"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { MARKET_STATE_LABEL, type MarketState } from "@sepa/shared";
import { BrandMark } from "@/components/BrandMark";
import { OUTLOOK } from "@/lib/saas/constants";

/** Free for everyone (incl. non-subscribers) */
const freeLinks = [
  { href: OUTLOOK.href, label: OUTLOOK.shortName },
  { href: "/setups", label: "Setups" },
];

/** RupeeRisk Pro only */
const proPrimary = [
  { href: "/today", label: "Today" },
  { href: "/screener", label: "Ideas" },
  { href: "/ath", label: "ATH" },
];

// Setups stays in freeLinks — Pro users see live data; free users see blur
const proMore = [
  { href: "/watchlist", label: "Watch" },
  { href: "/paper", label: "Practice" },
  { href: "/aaa", label: "AAA · F&O" },
  { href: "/alerts", label: "Alerts" },
  { href: "/settings", label: "Settings" },
  { href: "/billing", label: "Billing" },
];

const adminLinks = [{ href: "/ops", label: "Ops" }];

const stateTone: Record<string, string> = {
  CONFIRMED_UPTREND: "bg-up-soft text-up",
  UPTREND_UNDER_PRESSURE: "bg-warn-soft text-warn",
  RALLY_ATTEMPT: "bg-orange-50 text-orange-700",
  CORRECTION: "bg-down-soft text-down",
};

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppNav() {
  const pathname = usePathname();
  const [marketState, setMarketState] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [subscribed, setSubscribed] = useState<boolean | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    fetch("/api/market-health")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setMarketState(d.marketState))
      .catch(() => undefined);
  }, [pathname]);

  useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        setSubscribed(Boolean(d?.subscribed));
        setIsAdmin(d?.user?.role === "ADMIN");
      })
      .catch(() => {
        setSubscribed(false);
        setIsAdmin(false);
      });
  }, [pathname]);

  const label =
    marketState != null
      ? MARKET_STATE_LABEL[marketState as MarketState] ?? marketState
      : null;

  const isPro = subscribed === true;
  const showPaywallCta = subscribed === false;

  const mobilePrimary = isPro
    ? [
        { href: OUTLOOK.href, label: OUTLOOK.shortName },
        { href: "/today", label: "Today" },
        { href: "/screener", label: "Ideas" },
      ]
    : [
        { href: OUTLOOK.href, label: OUTLOOK.shortName },
        { href: "/setups", label: "Setups" },
        { href: "/signup", label: "₹99" },
      ];

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <BrandMark href={isPro ? "/today" : OUTLOOK.href} size="sm" />
            {label && (
              <span
                className={clsx(
                  "rounded-full px-2.5 py-1 text-xs font-medium",
                  stateTone[marketState ?? ""] ?? "bg-canvas-muted text-slate-soft",
                )}
              >
                {label}
              </span>
            )}
            {showPaywallCta && (
              <span className="rounded-full bg-canvas-muted px-2.5 py-1 text-xs text-slate-soft">
                Free {OUTLOOK.shortName}
              </span>
            )}
          </div>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
            {freeLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={clsx(
                  "rounded-lg px-3 py-2 text-sm transition",
                  isActive(pathname, l.href)
                    ? "bg-brand text-white"
                    : "text-slate-body hover:bg-canvas-muted hover:text-slate-ink",
                )}
              >
                {l.label}
              </Link>
            ))}
            {isPro ? (
              <>
                {proPrimary.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    className={clsx(
                      "rounded-lg px-3 py-2 text-sm transition",
                      isActive(pathname, l.href)
                        ? "bg-brand text-white"
                        : "text-slate-body hover:bg-canvas-muted hover:text-slate-ink",
                    )}
                  >
                    {l.label}
                  </Link>
                ))}
                <div className="relative">
                  <button
                    type="button"
                    className={clsx(
                      "rounded-lg px-3 py-2 text-sm",
                      moreOpen || proMore.some((l) => isActive(pathname, l.href))
                        ? "bg-canvas-muted text-slate-ink"
                        : "text-slate-body hover:bg-canvas-muted",
                    )}
                    aria-expanded={moreOpen}
                    onClick={() => setMoreOpen((v) => !v)}
                  >
                    More
                  </button>
                  {moreOpen && (
                    <div className="absolute right-0 mt-1 w-48 rounded-xl border border-slate-line bg-white p-1 shadow-card">
                      {[...proMore, ...(isAdmin ? adminLinks : [])].map((l) => (
                        <Link
                          key={l.href}
                          href={l.href}
                          className={clsx(
                            "block rounded-lg px-3 py-2.5 text-sm",
                            isActive(pathname, l.href)
                              ? "bg-brand-soft text-brand"
                              : "text-slate-body hover:bg-canvas-muted",
                          )}
                        >
                          {l.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : showPaywallCta ? (
              <>
                <Link href="/subscribe" className="rounded-lg bg-brand px-3 py-2 text-sm text-white">
                  Unlock Pro
                </Link>
                <Link
                  href="/login"
                  className="rounded-lg px-3 py-2 text-sm text-slate-body hover:bg-canvas-muted"
                >
                  Log in
                </Link>
              </>
            ) : null}
          </nav>
        </div>
      </header>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-line bg-white md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        aria-label="Mobile"
      >
        <div className={clsx("grid", isPro ? "grid-cols-4" : "grid-cols-3")}>
          {mobilePrimary.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={clsx(
                "flex min-h-[52px] flex-col items-center justify-center px-1 text-[11px] font-medium",
                isActive(pathname, l.href) ? "text-brand" : "text-slate-soft",
              )}
            >
              {l.label}
            </Link>
          ))}
          {isPro && (
            <button
              type="button"
              className={clsx(
                "flex min-h-[52px] flex-col items-center justify-center px-1 text-[11px] font-medium",
                moreOpen || proMore.some((l) => isActive(pathname, l.href))
                  ? "text-brand"
                  : "text-slate-soft",
              )}
              onClick={() => setMoreOpen((v) => !v)}
            >
              More
            </button>
          )}
        </div>
      </nav>

      {moreOpen && isPro && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-slate-ink/30"
            aria-label="Close menu"
            onClick={() => setMoreOpen(false)}
          />
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-white p-4 pb-8">
            <p className="mb-2 text-xs font-medium text-slate-soft">Pro desk</p>
            <div className="grid gap-1">
              {[...proMore, ...(isAdmin ? adminLinks : [])].map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="rounded-xl px-3 py-3 text-base text-slate-ink hover:bg-canvas-muted"
                >
                  {l.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

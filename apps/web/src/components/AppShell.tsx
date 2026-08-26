"use client";

import { usePathname } from "next/navigation";
import { AppNav } from "@/components/AppNav";
import { DataFreshnessBar } from "@/components/DataFreshnessBar";
import { AccountMenu } from "@/components/AccountMenu";

const MARKETING = new Set([
  "/login",
  "/signup",
  "/subscribe",
  "/pricing",
  "/terms",
  "/terms-and-conditions",
  "/privacy",
  "/disclaimer",
  "/forgot-password",
  "/reset-password",
  "/access-denied",
  "/welcome",
]);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isMarketing = MARKETING.has(pathname);

  if (isMarketing) {
    return <div className="min-h-screen bg-desk text-slate-ink">{children}</div>;
  }

  return (
    <div className="min-h-screen bg-desk text-slate-ink">
      <AppNav />
      <div className="mx-auto flex w-full max-w-6xl items-center justify-end px-4 pt-3 sm:px-6 lg:px-8">
        <AccountMenu />
      </div>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 pb-24 sm:px-6 lg:px-8 md:pb-6">
        <DataFreshnessBar />
        {children}
      </main>
      <footer className="hidden border-t border-slate-line px-4 py-4 text-center text-xs text-slate-soft md:block">
        Decision support for NSE stock-market traders — not investment advice. Educational SaaS only;
        not SEBI-registered. No live orders.{" "}
        <a href="/terms" className="underline">
          Terms &amp; Conditions
        </a>
        {" · "}
        <a href="/privacy" className="underline">
          Privacy
        </a>
        {" · "}
        <a href="/disclaimer" className="underline">
          SEBI Disclaimer
        </a>
        {" · "}
        <a href="/pricing" className="underline">
          Pricing
        </a>
        . Not SEBI-registered. Securities investments are subject to market risk.
      </footer>
    </div>
  );
}

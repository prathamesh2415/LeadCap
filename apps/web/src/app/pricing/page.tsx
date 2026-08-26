import { BRAND, PLAN } from "@/lib/saas/constants";
import Link from "next/link";

export const metadata = {
  title: `Pricing · ${BRAND.name}`,
  description: `Free Market Pulse. ${BRAND.name} Pro ₹${PLAN.amountInr}/month — live buy zone, stop, rupee risk.`,
};

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <Link href="/pulse" className="text-sm text-brand underline">
        ← Back to Pulse
      </Link>
      <h1 className="mt-4 font-display text-4xl text-slate-ink">Simple pricing</h1>
      <p className="mt-2 max-w-xl text-slate-soft">
        Free market health for everyone. Pay only when you want live entry, stop-loss, and rupee
        risk on stock-market setups.
      </p>

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <article className="panel p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-soft">Free</p>
          <p className="mt-2 font-display text-3xl">₹0</p>
          <ul className="mt-4 space-y-2 text-sm text-slate-body">
            <li>✓ Market Pulse (Buy / Wait / Cash climate)</li>
            <li>✓ Nifty 50 trend chart + how we decide Stage</li>
            <li>✓ Sector hitmap</li>
            <li>✓ Blurred preview of Pro setups</li>
          </ul>
          <Link href="/pulse" className="btn-ghost mt-6 inline-flex">
            Open free Pulse
          </Link>
        </article>

        <article className="panel border-brand/30 p-6 ring-1 ring-brand/20">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">Pro</p>
          <p className="mt-2 font-display text-3xl">
            ₹{PLAN.amountInr}
            <span className="text-base font-sans text-slate-soft"> / {PLAN.periodDays} days</span>
          </p>
          <ul className="mt-4 space-y-2 text-sm text-slate-body">
            <li>✓ Live buy zone, stop-loss &amp; rupee risk</li>
            <li>✓ Today’s plan · Ideas screener · ATH leaders</li>
            <li>✓ AAA risk sizing · paper practice journal</li>
            <li>✓ Watchlist synced to your account</li>
          </ul>
          <Link href="/signup" className="btn-primary mt-6 inline-flex">
            Try Pro · ₹{PLAN.amountInr}
          </Link>
        </article>
      </div>

      <p className="mt-8 text-center text-xs text-slate-soft">
        <Link href="/terms" className="underline">
          Terms &amp; Conditions
        </Link>
        {" · "}
        <Link href="/privacy" className="underline">
          Privacy
        </Link>
        {" · "}
        <Link href="/disclaimer" className="underline">
          SEBI / Risk Disclaimer
        </Link>
        . LeadCap is a SaaS tool — <strong>not SEBI-registered</strong>. Not investment advice.
      </p>
    </div>
  );
}

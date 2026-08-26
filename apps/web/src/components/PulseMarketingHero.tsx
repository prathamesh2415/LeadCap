import Link from "next/link";
import { BRAND, PLAN } from "@/lib/saas/constants";

/** Top-of-Outlook marketing strip */
export function PulseMarketingHero({ subscribed = false }: { subscribed?: boolean }) {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-slate-line bg-white">
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden
        style={{
          background:
            "radial-gradient(ellipse 70% 80% at 100% 0%, rgba(15,110,86,0.12), transparent 55%), linear-gradient(135deg, #f7faf8 0%, #ffffff 45%, #eef6f2 100%)",
        }}
      />
      <div className="relative space-y-5 px-5 py-6 sm:px-8 sm:py-8">
        <div className="flex flex-wrap items-center gap-2">
          {subscribed ? (
            <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-brand">
              Pro · active
            </span>
          ) : (
            <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-brand">
              Free Outlook
            </span>
          )}
          <span className="rounded-full bg-canvas-muted px-2.5 py-1 text-[11px] font-medium text-slate-soft">
            NSE · stock market
          </span>
        </div>

        <div className="max-w-2xl">
          <p className="font-display text-2xl leading-tight text-slate-ink sm:text-3xl md:text-[2.15rem]">
            Stop guessing the market.
            <span className="text-brand"> Read the outlook.</span>
          </p>
          <p className="mt-3 max-w-xl font-display text-xl text-brand sm:text-2xl">
            {BRAND.tagline}
          </p>
          <p className="mt-3 max-w-xl text-base text-slate-body sm:text-lg">
            {subscribed
              ? "Your Pro desk is unlocked — Market Outlook is the climate view; setups and ideas are in the nav."
              : "Free Market Outlook shows Nifty trend, breadth, and sector heat — then peeks at Pro setups with entry, stop, and rupee risk."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {subscribed ? (
            <>
              <Link href="/today" className="btn-primary">
                Open today’s plan
              </Link>
              <Link href="/setups" className="btn-ghost">
                Trade setups
              </Link>
            </>
          ) : (
            <>
              <Link href="/signup" className="btn-primary">
                Unlock live setups · ₹{PLAN.amountInr}
              </Link>
              <Link href="/pricing" className="btn-ghost">
                Free vs Pro
              </Link>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

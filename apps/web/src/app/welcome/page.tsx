import Link from "next/link";
import Image from "next/image";
import { BRAND, PLAN } from "@/lib/saas/constants";

export const metadata = {
  title: `Why ${BRAND.name}? · Stock-market desk from ₹${PLAN.amountInr}`,
  description: BRAND.tagline,
};

export default function WelcomePage() {
  return (
    <div className="relative overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 50% -20%, rgba(15,110,86,0.16), transparent), linear-gradient(180deg, #f7faf8 0%, #eef3f0 45%, #f7faf8 100%)",
        }}
      />
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
        <Link href="/mausam" className="inline-flex items-center gap-2.5">
          <Image src={BRAND.iconPath} alt={BRAND.name} width={36} height={36} className="rounded-lg" />
          <span className="font-display text-2xl text-slate-ink">
            {BRAND.name}
            <span className="text-brand">.</span>
          </span>
        </Link>
        <Link href="/mausam" className="btn-primary">
          Open free Mausam
        </Link>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <h1 className="font-display text-4xl text-slate-ink">Stop guessing stock-market trades.</h1>
        <p className="mt-3 font-display text-2xl text-brand">{BRAND.tagline}</p>
        <p className="mt-4 text-lg text-slate-body">
          Start with free Mausam — Nifty trend explained with a chart, sector hitmap, then
          blurred setups that show entry, stop, and rupee risk. Unlock Pro for ₹{PLAN.amountInr}
          /month.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/mausam" className="btn-primary">
            Go to free Mausam
          </Link>
          <Link href="/signup" className="btn-ghost">
            Try Pro · ₹{PLAN.amountInr}
          </Link>
        </div>
      </main>
    </div>
  );
}

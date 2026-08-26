import Link from "next/link";
import type { ReactNode } from "react";
import { BRAND } from "@/lib/saas/constants";

export function LegalShell({
  title,
  subtitle,
  children,
  updated = "26 August 2026",
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  updated?: string;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <nav className="flex flex-wrap gap-3 text-sm text-slate-soft">
        <Link href="/pricing" className="text-brand underline">
          Pricing
        </Link>
        <Link href="/terms" className="hover:text-brand">
          Terms &amp; Conditions
        </Link>
        <Link href="/privacy" className="hover:text-brand">
          Privacy Policy
        </Link>
        <Link href="/disclaimer" className="hover:text-brand">
          SEBI / Risk Disclaimer
        </Link>
      </nav>
      <h1 className="mt-6 font-display text-3xl text-slate-ink sm:text-4xl">{title}</h1>
      {subtitle && <p className="mt-2 text-slate-soft">{subtitle}</p>}
      <p className="mt-2 text-xs text-slate-soft">
        Operator: {BRAND.legalName} · Last updated: {updated} · Governing law: {BRAND.governingLaw}
      </p>
      <div className="legal-doc mt-8 space-y-8 text-sm leading-relaxed text-slate-body">{children}</div>
      <p className="mt-10 rounded-xl border border-warn/30 bg-warn-soft/40 p-4 text-xs text-slate-body">
        These documents are provided for your SaaS product. They are <strong>not a substitute for
        advice from a qualified Indian advocate</strong>. Have them reviewed before charging real
        customers or running paid ads. Contact:{" "}
        <a className="text-brand underline" href={`mailto:${BRAND.supportEmail}`}>
          {BRAND.supportEmail}
        </a>
        .
      </p>
    </div>
  );
}

export function LegalH2({ children }: { children: ReactNode }) {
  return <h2 className="font-display text-xl text-slate-ink">{children}</h2>;
}

export function LegalH3({ children }: { children: ReactNode }) {
  return <h3 className="mt-4 font-medium text-slate-ink">{children}</h3>;
}

export function LegalP({ children }: { children: ReactNode }) {
  return <p className="mt-2">{children}</p>;
}

export function LegalUl({ items }: { items: ReactNode[] }) {
  return (
    <ul className="mt-2 list-disc space-y-1.5 pl-5">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

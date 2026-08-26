"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PLAN } from "@/lib/saas/constants";

type Billing = {
  subscribed?: boolean;
  subscription?: {
    status: string;
    currentPeriodEnd?: string;
    cancelAtPeriodEnd?: boolean;
    amountInr?: number;
  } | null;
  invoices?: Array<{
    id: string;
    invoiceNumber: string;
    amountInr: number;
    createdAt: string;
    periodEnd?: string | null;
  }>;
  payments?: Array<{
    id: string;
    status: string;
    amountInr: number;
    createdAt: string;
  }>;
};

export default function BillingPage() {
  const [data, setData] = useState<Billing | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function load() {
    fetch("/api/billing")
      .then((r) => r.json())
      .then(setData)
      .catch(() => setMsg("Could not load billing"));
  }

  useEffect(() => {
    load();
  }, []);

  async function cancel() {
    if (!confirm("Cancel at period end? You keep Pro until the current end date.")) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/billing", { method: "POST" });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error ?? "Cancel failed");
      setMsg(`Scheduled. Access until ${out.until ?? "period end"}.`);
      load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Cancel failed");
    } finally {
      setBusy(false);
    }
  }

  if (!data) {
    return <p className="p-8 text-sm text-slate-soft">Loading billing…</p>;
  }

  const sub = data.subscription;

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h1 className="font-display text-3xl">Billing</h1>
        <p className="mt-1 text-slate-soft">
          Renew, cancel, and invoices for RupeeRisk Pro (₹{PLAN.amountInr} / {PLAN.periodDays} days).
        </p>
      </div>

      <section className="panel space-y-3 p-5">
        <p className="text-sm text-slate-soft">Status</p>
        <p className="font-display text-xl">
          {data.subscribed ? "Pro active" : sub?.status ?? "None"}
        </p>
        {sub?.currentPeriodEnd && (
          <p className="text-sm text-slate-body">
            Period ends {new Date(sub.currentPeriodEnd).toLocaleString("en-IN")}
            {sub.cancelAtPeriodEnd ? " · cancel scheduled" : ""}
          </p>
        )}
        <div className="flex flex-wrap gap-2 pt-2">
          {data.subscribed ? (
            <Link href="/today" className="btn-primary">
              Open desk
            </Link>
          ) : (
            <Link href="/subscribe" className="btn-primary">
              Get Pro · ₹{PLAN.amountInr}
            </Link>
          )}
          {data.subscribed && !sub?.cancelAtPeriodEnd && (
            <button type="button" className="btn-ghost" disabled={busy} onClick={cancel}>
              Cancel at period end
            </button>
          )}
        </div>
        {msg && <p className="text-sm text-warn">{msg}</p>}
      </section>

      <section className="panel overflow-hidden">
        <div className="panel-head">
          <p className="panel-title">Invoices</p>
        </div>
        {(data.invoices?.length ?? 0) === 0 ? (
          <p className="p-4 text-sm text-slate-soft">No invoices yet.</p>
        ) : (
          <ul className="divide-y divide-slate-faint text-sm">
            {data.invoices!.map((inv) => (
              <li key={inv.id} className="flex justify-between gap-2 px-4 py-3">
                <span>
                  {inv.invoiceNumber}
                  <span className="block text-xs text-slate-soft">
                    {new Date(inv.createdAt).toLocaleDateString("en-IN")}
                  </span>
                </span>
                <span className="tabular font-medium">₹{inv.amountInr}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel overflow-hidden">
        <div className="panel-head">
          <p className="panel-title">Payments</p>
        </div>
        {(data.payments?.length ?? 0) === 0 ? (
          <p className="p-4 text-sm text-slate-soft">No payments yet.</p>
        ) : (
          <ul className="divide-y divide-slate-faint text-sm">
            {data.payments!.map((p) => (
              <li key={p.id} className="flex justify-between gap-2 px-4 py-3">
                <span>
                  {p.status}
                  <span className="block text-xs text-slate-soft">
                    {new Date(p.createdAt).toLocaleDateString("en-IN")}
                  </span>
                </span>
                <span className="tabular">₹{p.amountInr}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

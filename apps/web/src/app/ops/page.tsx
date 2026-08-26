"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type OpsPayload = {
  paidUsers?: unknown[];
  recentPayments?: unknown[];
  recentAudit?: unknown[];
  recentErrors?: unknown[];
  recentLogins?: unknown[];
  paperSummary?: unknown[];
  generatedAt?: string;
  error?: string;
};

export default function OpsPage() {
  const [data, setData] = useState<OpsPayload | null>(null);
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const [h, o] = await Promise.all([
          fetch("/api/ops/health").then((r) => r.json()),
          fetch("/api/ops/overview").then(async (r) => {
            const j = await r.json();
            if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
            return j;
          }),
        ]);
        setHealth(h);
        setData(o);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Failed to load ops");
      }
    })();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-brand">Admin</p>
        <h1 className="font-display text-3xl text-slate-ink">Backend ops</h1>
        <p className="mt-1 max-w-2xl text-slate-soft">
          Payments, who has Pro, audit trail, login attempts, paper trading, and backend errors —
          stored in PostgreSQL so issues can be traced.
        </p>
      </div>

      {health && (
        <div className="panel p-4 text-sm">
          <p className="font-medium">DB health</p>
          <pre className="mt-2 overflow-auto rounded-xl bg-canvas-muted p-3 text-xs">
            {JSON.stringify(health, null, 2)}
          </pre>
        </div>
      )}

      {err && (
        <div className="panel border-warn/40 p-4 text-sm text-warn">
          {err}. Admin role required — seed user <code>admin</code> /{" "}
          <Link href="/login" className="underline">
            login
          </Link>
          .
        </div>
      )}

      {data && (
        <div className="grid gap-4 lg:grid-cols-2">
          {(
            [
              ["Paid / active Pro users", data.paidUsers],
              ["Recent payments", data.recentPayments],
              ["Audit log", data.recentAudit],
              ["Backend errors / warnings", data.recentErrors],
              ["Login attempts", data.recentLogins],
              ["Paper accounts", data.paperSummary],
            ] as const
          ).map(([title, rows]) => (
            <section key={title} className="panel overflow-hidden">
              <div className="panel-head">
                <p className="panel-title">{title}</p>
              </div>
              <pre className="max-h-80 overflow-auto p-3 text-[11px] leading-relaxed text-slate-body">
                {JSON.stringify(rows ?? [], null, 2)}
              </pre>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

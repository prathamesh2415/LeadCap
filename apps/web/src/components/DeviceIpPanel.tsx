"use client";

import { useEffect, useState } from "react";

type IpRow = {
  id: string;
  ipHint: string | null;
  firstSeenAt: string;
  lastSeenAt: string;
};

export function DeviceIpPanel() {
  const [ips, setIps] = useState<IpRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/account/ips");
    if (!res.ok) return;
    const data = await res.json();
    setIps(data.ips ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  async function clearAll() {
    if (!confirm("Clear all registered devices? You can sign in again from your usual networks.")) {
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/account/ips", { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setMsg(`Cleared ${data.cleared} device(s)`);
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel space-y-3 p-5">
      <h2 className="font-medium text-slate-ink">Registered devices</h2>
      <p className="text-sm text-slate-soft">
        Networks used with this account. Clear if you changed home/office connection and cannot sign
        in.
      </p>
      {ips.length === 0 ? (
        <p className="text-sm text-slate-soft">No devices registered yet.</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {ips.map((ip) => (
            <li
              key={ip.id}
              className="flex justify-between gap-2 rounded-xl border border-slate-line px-3 py-2"
            >
              <span className="tabular text-slate-ink">{ip.ipHint ?? "—"}</span>
              <span className="text-xs text-slate-soft">
                last {new Date(ip.lastSeenAt).toLocaleString("en-IN")}
              </span>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn-ghost" disabled={busy} onClick={clearAll}>
        {busy ? "Clearing…" : "Clear all devices"}
      </button>
      {msg && <p className="text-sm text-slate-soft">{msg}</p>}
    </div>
  );
}

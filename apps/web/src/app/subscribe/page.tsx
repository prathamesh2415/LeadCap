"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Script from "next/script";
import { PLAN } from "@/lib/saas/constants";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

type Me = {
  authenticated: boolean;
  subscribed?: boolean;
  user?: { username: string; email: string };
};

export default function SubscribePage() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        setMe(d);
        if (d.subscribed) router.replace("/today");
      })
      .catch(() => setMe({ authenticated: false }));
  }, [router]);

  async function pay() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/payments/create-order", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not start payment");

      if (data.alreadySubscribed) {
        router.push("/today");
        return;
      }

      if (data.mode === "dev_fake") {
        const act = await fetch("/api/payments/dev-activate", { method: "POST" });
        const out = await act.json();
        if (!act.ok) throw new Error(out.error ?? "Dev activate failed");
        setMsg("Dev subscription activated");
        router.push("/today");
        router.refresh();
        return;
      }

      if (!window.Razorpay) throw new Error("Razorpay checkout not loaded yet — retry");

      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: "RupeeRisk Pro",
        description: PLAN.name,
        order_id: data.orderId,
        prefill: data.prefill,
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verify = await fetch("/api/payments/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(response),
          });
          const out = await verify.json();
          if (!verify.ok) {
            setMsg(out.error ?? "Payment verification failed");
            return;
          }
          router.push("/today");
          router.refresh();
        },
      });
      rzp.open();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Payment failed");
    } finally {
      setBusy(false);
    }
  }

  if (!me) {
    return <p className="p-8 text-sm text-slate-soft">Checking account…</p>;
  }

  if (!me.authenticated) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="font-medium">Log in to subscribe</p>
        <Link href="/login" className="btn-primary mt-4 inline-flex">
          Log in
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />
      <Link href="/" className="inline-flex items-center gap-2 font-display text-2xl text-slate-ink">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/rupeerisk-icon.png" alt="" width={32} height={32} className="rounded-lg" />
        RupeeRisk<span className="text-brand">.</span>
      </Link>
      <h1 className="mt-6 font-display text-3xl">Unlock live setups</h1>
      <p className="mt-2 text-slate-body">
        Hi {me.user?.username} — for ₹{PLAN.amountInr}/month you get live buy zones, stop-loss, and
        rupee risk sized to your account. Mausam (Nifty trend + hitmap) stays free.
      </p>
      <div className="panel mt-8 space-y-3 p-6">
        <p className="font-display text-4xl">₹{PLAN.amountInr}</p>
        <p className="text-sm text-slate-soft">
          / {PLAN.periodDays} days · pay with UPI or card
        </p>
        <ul className="space-y-2 text-sm text-slate-body">
          <li>✓ Live buy zone, stop-loss &amp; rupee risk</li>
          <li>✓ Clear Buy / Wait / Cash call every day</li>
          <li>✓ Ideas screener + all-time high leaders</li>
          <li>✓ AAA risk planning before you enter</li>
        </ul>
        <button type="button" className="btn-primary w-full" disabled={busy} onClick={pay}>
          {busy ? "Opening checkout…" : `Pay ₹${PLAN.amountInr} · start now`}
        </button>
        {msg && <p className="text-sm text-warn">{msg}</p>}
        <p className="text-center text-xs text-slate-soft">
          <Link href="/pricing" className="underline">
            Compare Free vs Pro
          </Link>
          {" · "}
          <Link href="/terms" className="underline">
            Terms
          </Link>
          {" · "}
          <Link href="/disclaimer" className="underline">
            SEBI disclaimer
          </Link>
          . Software access only — not SEBI-registered advice.
        </p>
      </div>
    </div>
  );
}

"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!accepted) {
      setError("Please accept the Terms, Privacy Policy, and SEBI disclaimer to continue.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, username, password, name: name || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Signup failed");
      router.push("/subscribe");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Signup failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-10">
      <Link href="/" className="mb-8 inline-flex items-center gap-2 font-display text-2xl text-slate-ink">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/rupeerisk-icon.png" alt="" width={32} height={32} className="rounded-lg" />
        RupeeRisk<span className="text-brand">.</span>
      </Link>
      <p className="mb-6 font-display text-lg text-brand">risk hai toh ishq hai</p>
      <h1 className="font-display text-3xl">Create account</h1>
      <p className="mt-1 text-sm text-slate-soft">Then subscribe for ₹99/month to unlock the desk</p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <label className="block text-sm">
          <span className="text-slate-body">Email</span>
          <input
            type="email"
            className="field mt-1.5"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="block text-sm">
          <span className="text-slate-body">Username</span>
          <input
            className="field mt-1.5"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            minLength={3}
            pattern="[a-zA-Z0-9_]+"
          />
        </label>
        <label className="block text-sm">
          <span className="text-slate-body">Display name (optional)</span>
          <input className="field mt-1.5" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="block text-sm">
          <span className="text-slate-body">Password (8+ characters)</span>
          <input
            type="password"
            className="field mt-1.5"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
          />
        </label>
        <label className="flex items-start gap-2 text-xs text-slate-body">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            required
          />
          <span>
            I am 18+ and agree to the{" "}
            <Link href="/terms" className="text-brand underline" target="_blank">
              Terms &amp; Conditions
            </Link>
            ,{" "}
            <Link href="/privacy" className="text-brand underline" target="_blank">
              Privacy Policy
            </Link>
            , and{" "}
            <Link href="/disclaimer" className="text-brand underline" target="_blank">
              SEBI / Risk Disclaimer
            </Link>
            . I understand RupeeRisk is a <strong>SaaS software product</strong>,{" "}
            <strong>not SEBI-registered</strong>, and does not provide investment advice.
          </span>
        </label>
        {error && <p className="text-sm text-down">{error}</p>}
        <button type="submit" className="btn-primary w-full" disabled={busy || !accepted}>
          {busy ? "Creating…" : "Create account"}
        </button>
      </form>
      <p className="mt-4 text-sm text-slate-soft">
        Already have an account?{" "}
        <Link href="/login" className="text-brand underline">
          Log in
        </Link>
      </p>
    </div>
  );
}

"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ login, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Login failed");
      const next = params.get("next") || data.next || "/today";
      router.push(data.subscribed ? next : "/subscribe");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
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
      <h1 className="font-display text-3xl">Log in</h1>
      <p className="mt-1 text-sm text-slate-soft">Username or email</p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <label className="block text-sm">
          <span className="text-slate-body">Username or email</span>
          <input
            className="field mt-1.5"
            autoComplete="username"
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            required
          />
        </label>
        <label className="block text-sm">
          <span className="text-slate-body">Password</span>
          <input
            type="password"
            className="field mt-1.5"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
          />
        </label>
        <p className="text-right text-xs">
          <Link href="/forgot-password" className="text-brand underline">
            Forgot password?
          </Link>
        </p>
        {error && <p className="text-sm text-down">{error}</p>}
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? "Signing in…" : "Log in"}
        </button>
      </form>
      <p className="mt-4 text-sm text-slate-soft">
        New here?{" "}
        <Link href="/signup" className="text-brand underline">
          Create account
        </Link>
      </p>
    </div>
  );
}

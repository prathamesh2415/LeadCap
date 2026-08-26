"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Me = {
  authenticated: boolean;
  user?: { username: string };
  subscribed?: boolean;
  subscription?: { currentPeriodEnd?: string | null } | null;
};

export function AccountMenu() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : { authenticated: false }))
      .then(setMe)
      .catch(() => setMe({ authenticated: false }));
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  if (!me?.authenticated) {
    return (
      <Link href="/login" className="text-xs font-medium text-brand">
        Log in
      </Link>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-soft">
      <span>
        @{me.user?.username}
        {me.subscribed ? " · Pro" : " · unpaid"}
      </span>
      <Link href="/settings" className="hover:text-slate-ink">
        Account
      </Link>
      <button type="button" className="hover:text-slate-ink" onClick={logout}>
        Log out
      </button>
    </div>
  );
}

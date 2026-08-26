"use client";

import { useEffect, useState } from "react";

type NewsItem = {
  title: string;
  link: string;
  source: string;
  region?: "india" | "foreign";
  publishedAt: string | null;
};

function relativeTime(iso: string | null): string {
  if (!iso) return "";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const mins = Math.round((Date.now() - t) / 60_000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

function NewsList({ items }: { items: NewsItem[] }) {
  if (items.length === 0) {
    return <p className="px-4 py-4 text-sm text-slate-soft">No headlines in this section.</p>;
  }
  return (
    <ul className="divide-y divide-slate-line">
      {items.map((item) => (
        <li key={item.link}>
          <a
            href={item.link}
            target="_blank"
            rel="noopener noreferrer"
            className="block px-4 py-3 transition hover:bg-canvas-muted/60"
          >
            <p className="text-sm font-medium text-slate-ink">{item.title}</p>
            <p className="mt-1 text-xs text-slate-soft">
              {item.source}
              {item.publishedAt ? ` · ${relativeTime(item.publishedAt)}` : ""}
            </p>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function MarketNewsPanel() {
  const [india, setIndia] = useState<NewsItem[]>([]);
  const [foreign, setForeign] = useState<NewsItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/news/market")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "News unavailable");
        if (cancelled) return;
        if (Array.isArray(data.india) || Array.isArray(data.foreign)) {
          setIndia(data.india ?? []);
          setForeign(data.foreign ?? []);
        } else {
          const items = (data.items ?? []) as NewsItem[];
          setIndia(items.filter((i) => i.region !== "foreign"));
          setForeign(items.filter((i) => i.region === "foreign"));
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "News unavailable");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-display text-xl text-slate-ink">Market news</h2>
        <p className="mt-1 text-sm text-slate-soft">
          Public headlines — India first, then foreign markets. Context only, not trade signals.
        </p>
      </div>

      {loading && (
        <div className="panel px-4 py-6 text-sm text-slate-soft">Loading headlines…</div>
      )}
      {!loading && error && (
        <div className="panel px-4 py-6 text-sm text-slate-soft">{error}</div>
      )}

      {!loading && !error && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="panel overflow-hidden">
            <div className="border-b border-slate-line bg-brand-soft/40 px-4 py-2.5">
              <p className="text-sm font-semibold text-brand">India markets</p>
            </div>
            <NewsList items={india} />
          </div>
          <div className="panel overflow-hidden">
            <div className="border-b border-slate-line bg-canvas-muted px-4 py-2.5">
              <p className="text-sm font-semibold text-slate-ink">Foreign markets</p>
            </div>
            <NewsList items={foreign} />
          </div>
        </div>
      )}
    </section>
  );
}

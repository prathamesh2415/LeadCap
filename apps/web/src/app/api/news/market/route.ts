import { NextResponse } from "next/server";
import {
  clientKeyFromRequest,
  rateLimit,
  rateLimitHeaders,
} from "@/lib/saas/rate-limit";

export const dynamic = "force-dynamic";

type Region = "india" | "foreign";

type NewsItem = {
  title: string;
  link: string;
  source: string;
  region: Region;
  publishedAt: string | null;
};

type CacheEntry = { at: number; india: NewsItem[]; foreign: NewsItem[] };

const CACHE_MS = 10 * 60_000;
let cache: CacheEntry | null = null;

/** Public RSS — India first, then global. Google News is usually reachable without keys. */
const FEEDS: Array<{ source: string; region: Region; url: string }> = [
  {
    source: "Google News · India",
    region: "india",
    url: "https://news.google.com/rss/search?q=Nifty%20OR%20NSE%20OR%20Sensex%20OR%20%22Indian%20stock%20market%22&hl=en-IN&gl=IN&ceid=IN:en",
  },
  {
    source: "Google News · India markets",
    region: "india",
    url: "https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-IN&gl=IN&ceid=IN:en",
  },
  {
    source: "Economic Times",
    region: "india",
    url: "https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms",
  },
  {
    source: "Google News · US / global",
    region: "foreign",
    url: "https://news.google.com/rss/search?q=S%26P%20500%20OR%20Nasdaq%20OR%20%22US%20stock%20market%22%20OR%20Fed&hl=en-US&gl=US&ceid=US:en",
  },
  {
    source: "Google News · World markets",
    region: "foreign",
    url: "https://news.google.com/rss/search?q=oil%20OR%20gold%20OR%20%22global%20markets%22%20OR%20Europe%20stocks&hl=en-US&gl=US&ceid=US:en",
  },
];

function decodeXml(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .trim();
}

function tagValue(block: string, tag: string): string | null {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i");
  const m = block.match(re);
  return m ? decodeXml(m[1]) : null;
}

function parseRss(xml: string, source: string, region: Region): NewsItem[] {
  const items: NewsItem[] = [];
  const chunks = xml.split(/<item[\s>]/i).slice(1);
  for (const chunk of chunks) {
    const part = chunk.split(/<\/item>/i)[0] ?? "";
    const title = tagValue(part, "title");
    let link = tagValue(part, "link") ?? tagValue(part, "guid");
    if (!title || !link) continue;
    // Google News sometimes embeds the real URL in the query
    if (link.includes("news.google.com") && link.includes("url=")) {
      try {
        const u = new URL(link);
        const real = u.searchParams.get("url");
        if (real) link = real;
      } catch {
        /* keep google link */
      }
    }
    const pub =
      tagValue(part, "pubDate") ?? tagValue(part, "dc:date") ?? tagValue(part, "published");
    let publishedAt: string | null = null;
    if (pub) {
      const d = new Date(pub);
      publishedAt = Number.isNaN(d.getTime()) ? null : d.toISOString();
    }
    // Prefer publisher name from "Title - Publisher" Google format
    let displaySource = source;
    const dash = title.lastIndexOf(" - ");
    if (dash > 20 && source.startsWith("Google News")) {
      displaySource = title.slice(dash + 3).trim() || source;
    }
    items.push({
      title: dash > 20 && source.startsWith("Google News") ? title.slice(0, dash).trim() : title,
      link,
      source: displaySource,
      region,
      publishedAt,
    });
  }
  return items;
}

async function fetchFeed(
  source: string,
  region: Region,
  url: string,
): Promise<NewsItem[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "application/rss+xml, application/xml, text/xml, */*",
      },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return parseRss(xml, source, region);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function takeUnique(items: NewsItem[], limit: number): NewsItem[] {
  const seen = new Set<string>();
  const out: NewsItem[] = [];
  const sorted = [...items].sort((a, b) => {
    const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
    const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
    return tb - ta;
  });
  for (const item of sorted) {
    const key = item.title.toLowerCase().slice(0, 90);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}

export async function GET(req: Request) {
  const limited = rateLimit(clientKeyFromRequest(req, "news.market"), 60, 15 * 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many news requests. Try again later." },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }

  if (cache && Date.now() - cache.at < CACHE_MS) {
    return NextResponse.json({
      india: cache.india,
      foreign: cache.foreign,
      items: [...cache.india, ...cache.foreign],
      cached: true,
    });
  }

  const batches = await Promise.all(
    FEEDS.map((f) => fetchFeed(f.source, f.region, f.url)),
  );
  const indiaRaw: NewsItem[] = [];
  const foreignRaw: NewsItem[] = [];
  for (const batch of batches) {
    for (const item of batch) {
      if (item.region === "india") indiaRaw.push(item);
      else foreignRaw.push(item);
    }
  }

  const india = takeUnique(indiaRaw, 8);
  const foreign = takeUnique(foreignRaw, 6);
  cache = { at: Date.now(), india, foreign };

  return NextResponse.json({
    india,
    foreign,
    items: [...india, ...foreign],
    cached: false,
    note:
      india.length + foreign.length === 0
        ? "News feeds unreachable right now — refresh in a few minutes."
        : undefined,
  });
}

import { NextRequest, NextResponse } from "next/server";

const WORKER = process.env.WORKER_API_URL ?? "http://localhost:8000";

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ symbol: string }> },
) {
  const { symbol } = await ctx.params;
  const days = req.nextUrl.searchParams.get("days") ?? "252";
  try {
    const res = await fetch(
      `${WORKER}/index/${encodeURIComponent(symbol)}/ohlcv?days=${encodeURIComponent(days)}`,
      { cache: "no-store" },
    );
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ error: "Worker unreachable", bars: [] }, { status: 502 });
  }
}

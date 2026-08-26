import { NextResponse } from "next/server";

const WORKER = process.env.WORKER_API_URL ?? "http://localhost:8000";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ symbol: string }> },
) {
  const { symbol } = await ctx.params;
  try {
    const res = await fetch(`${WORKER}/fno/${encodeURIComponent(symbol)}`, {
      cache: "no-store",
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ error: "Worker unreachable" }, { status: 502 });
  }
}

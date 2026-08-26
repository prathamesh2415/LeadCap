import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const WORKER = process.env.WORKER_API_URL ?? "http://localhost:8000";

/** Public proxy — Mausam commodity climate (lazy-ingests GOLD/SILVER on worker). */
export async function GET() {
  try {
    const res = await fetch(`${WORKER}/commodities/climate`, { cache: "no-store" });
    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json(
        { error: data.detail ?? data.error ?? "Commodity data unavailable", items: [] },
        { status: res.status },
      );
    }
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: "Worker offline — start the market worker to load gold/silver", items: [] },
      { status: 503 },
    );
  }
}

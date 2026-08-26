import { NextResponse } from "next/server";

const WORKER = process.env.WORKER_API_URL ?? "http://localhost:8000";

export async function GET() {
  try {
    const res = await fetch(`${WORKER}/data/freshness`, { cache: "no-store" });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ error: "Worker unreachable", stale: true }, { status: 502 });
  }
}

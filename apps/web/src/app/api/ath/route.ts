import { NextRequest, NextResponse } from "next/server";

const WORKER = process.env.WORKER_API_URL ?? "http://localhost:8000";

export async function GET(req: NextRequest) {
  const qs = req.nextUrl.search || "?cap=ALL&near_pct=3";
  try {
    const res = await fetch(`${WORKER}/ath${qs.startsWith("?") ? qs : `?${qs}`}`, {
      cache: "no-store",
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json(
      { error: "Worker unreachable", rows: [], atAthCount: 0, nearAthCount: 0 },
      { status: 502 },
    );
  }
}

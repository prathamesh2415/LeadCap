import { NextResponse } from "next/server";

const WORKER = process.env.WORKER_API_URL ?? "http://localhost:8000";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const cap = searchParams.get("cap") ?? "ALL";
  try {
    const res = await fetch(
      `${WORKER}/sectors/heatmap?cap=${encodeURIComponent(cap)}`,
      { cache: "no-store" },
    );
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ error: "Worker unreachable", sectors: [] }, { status: 502 });
  }
}

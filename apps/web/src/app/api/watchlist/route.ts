import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireSession, authDisabled } from "@/lib/saas/auth-guard";
import { writeAudit, captureBackendError } from "@/lib/saas/audit";

export async function GET() {
  if (authDisabled()) {
    return NextResponse.json({ symbols: [], notes: {}, source: "auth_disabled" });
  }
  const gate = await requireSession();
  if (!gate.ok) return gate.response;

  try {
    const items = await prisma.watchlistItem.findMany({
      where: { userId: gate.session.sub },
      orderBy: { updatedAt: "desc" },
    });
    const notes: Record<string, { symbol: string; note: string; updatedAt: string }> = {};
    for (const it of items) {
      if (it.note) {
        notes[it.symbol] = {
          symbol: it.symbol,
          note: it.note,
          updatedAt: it.updatedAt.toISOString(),
        };
      }
    }
    return NextResponse.json({
      symbols: items.map((i) => i.symbol),
      notes,
      source: "postgres",
    });
  } catch (err) {
    await captureBackendError("watchlist.GET", err, { userId: gate.session.sub });
    return NextResponse.json({ error: "Could not load watchlist" }, { status: 500 });
  }
}

const toggleSchema = z.object({
  symbol: z.string().min(1).max(32),
  note: z.string().max(2000).optional(),
});

export async function POST(req: Request) {
  if (authDisabled()) {
    return NextResponse.json({ error: "Auth disabled" }, { status: 503 });
  }
  const gate = await requireSession();
  if (!gate.ok) return gate.response;

  try {
    const parsed = toggleSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid symbol" }, { status: 400 });
    }
    const symbol = parsed.data.symbol.toUpperCase();
    const existing = await prisma.watchlistItem.findUnique({
      where: { userId_symbol: { userId: gate.session.sub, symbol } },
    });

    if (existing) {
      await prisma.watchlistItem.delete({ where: { id: existing.id } });
      await writeAudit({
        userId: gate.session.sub,
        action: "WATCHLIST_REMOVE",
        meta: { symbol },
      });
    } else {
      await prisma.watchlistItem.create({
        data: {
          userId: gate.session.sub,
          symbol,
          note: parsed.data.note ?? null,
        },
      });
      await writeAudit({
        userId: gate.session.sub,
        action: "WATCHLIST_ADD",
        meta: { symbol },
      });
    }

    const items = await prisma.watchlistItem.findMany({
      where: { userId: gate.session.sub },
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json({ symbols: items.map((i) => i.symbol) });
  } catch (err) {
    await captureBackendError("watchlist.POST", err, { userId: gate.session.sub });
    return NextResponse.json({ error: "Could not update watchlist" }, { status: 500 });
  }
}

const noteSchema = z.object({
  symbol: z.string().min(1).max(32),
  note: z.string().max(2000),
});

export async function PUT(req: Request) {
  if (authDisabled()) {
    return NextResponse.json({ error: "Auth disabled" }, { status: 503 });
  }
  const gate = await requireSession();
  if (!gate.ok) return gate.response;

  try {
    const parsed = noteSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid note" }, { status: 400 });
    }
    const symbol = parsed.data.symbol.toUpperCase();
    const note = parsed.data.note.trim();

    if (!note) {
      await prisma.watchlistItem.updateMany({
        where: { userId: gate.session.sub, symbol },
        data: { note: null },
      });
    } else {
      await prisma.watchlistItem.upsert({
        where: { userId_symbol: { userId: gate.session.sub, symbol } },
        create: { userId: gate.session.sub, symbol, note },
        update: { note },
      });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    await captureBackendError("watchlist.PUT", err, { userId: gate.session.sub });
    return NextResponse.json({ error: "Could not save note" }, { status: 500 });
  }
}

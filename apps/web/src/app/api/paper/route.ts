import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/saas/auth-guard";
import { writeAudit, captureBackendError } from "@/lib/saas/audit";
import { toClientAccount } from "@/lib/saas/paper-mapper";
import { clientIpFromHeaders, maskIp } from "@/lib/saas/session";

export async function GET() {
  const gate = await requireSession();
  if (!gate.ok) return gate.response;

  try {
    const account = await prisma.paperAccount.findUnique({
      where: { userId: gate.session.sub },
      include: { trades: { orderBy: { openedAt: "desc" } } },
    });

    if (!account) {
      return NextResponse.json({
        startingCapital: 1_000_000,
        trades: [],
      });
    }

    return NextResponse.json(toClientAccount(account));
  } catch (err) {
    await captureBackendError("paper.GET", err, { userId: gate.session.sub });
    return NextResponse.json({ error: "Could not load paper account" }, { status: 500 });
  }
}

const openSchema = z.object({
  symbol: z.string().min(1).max(32),
  name: z.string().nullable().optional(),
  qty: z.number().int().positive().max(1_000_000),
  entry: z.number().positive(),
  stop: z.number().positive(),
  target: z.number().positive(),
  entryReason: z.string().min(1).max(2000),
  marketState: z.string().max(64).default("UNKNOWN"),
  startingCapital: z.number().positive().max(1_000_000_000).optional(),
});

export async function POST(req: Request) {
  const gate = await requireSession();
  if (!gate.ok) return gate.response;

  try {
    const parsed = openSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid trade payload" }, { status: 400 });
    }
    const body = parsed.data;
    const userId = gate.session.sub;

    const account = await prisma.paperAccount.upsert({
      where: { userId },
      create: {
        userId,
        startingCapital: body.startingCapital ?? 1_000_000,
      },
      update: {},
    });

    await prisma.paperTrade.create({
      data: {
        accountId: account.id,
        symbol: body.symbol.toUpperCase(),
        name: body.name ?? null,
        qty: body.qty,
        entry: body.entry,
        stop: body.stop,
        target: body.target,
        entryReason: body.entryReason,
        marketState: body.marketState,
        status: "OPEN",
      },
    });

    const ip = clientIpFromHeaders(req.headers);
    await writeAudit({
      userId,
      action: "PAPER_TRADE_OPEN",
      ipHint: maskIp(ip),
      meta: { symbol: body.symbol, qty: body.qty, entry: body.entry },
    });

    const refreshed = await prisma.paperAccount.findUniqueOrThrow({
      where: { userId },
      include: { trades: { orderBy: { openedAt: "desc" } } },
    });

    return NextResponse.json(toClientAccount(refreshed));
  } catch (err) {
    await captureBackendError("paper.POST", err, { userId: gate.session.sub });
    return NextResponse.json({ error: "Could not open paper trade" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/saas/auth-guard";
import { writeAudit, captureBackendError } from "@/lib/saas/audit";
import { asDbGrade, toClientAccount } from "@/lib/saas/paper-mapper";
import { clientIpFromHeaders, maskIp } from "@/lib/saas/session";

const closeSchema = z.object({
  exit: z.number().positive(),
  exitReason: z.string().min(1).max(2000),
  grade: z.enum(["A", "B", "C"]),
});

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const gate = await requireSession();
  if (!gate.ok) return gate.response;

  const { id } = await ctx.params;

  try {
    const parsed = closeSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid close payload" }, { status: 400 });
    }

    const account = await prisma.paperAccount.findUnique({
      where: { userId: gate.session.sub },
    });
    if (!account) {
      return NextResponse.json({ error: "Paper account not found" }, { status: 404 });
    }

    const trade = await prisma.paperTrade.findFirst({
      where: { id, accountId: account.id, status: "OPEN" },
    });
    if (!trade) {
      return NextResponse.json({ error: "Open trade not found" }, { status: 404 });
    }

    const pnl = (parsed.data.exit - trade.entry) * trade.qty;
    await prisma.paperTrade.update({
      where: { id: trade.id },
      data: {
        status: "CLOSED",
        exit: parsed.data.exit,
        pnl,
        exitReason: parsed.data.exitReason,
        grade: asDbGrade(parsed.data.grade),
        closedAt: new Date(),
      },
    });

    const ip = clientIpFromHeaders(req.headers);
    await writeAudit({
      userId: gate.session.sub,
      action: "PAPER_TRADE_CLOSE",
      ipHint: maskIp(ip),
      meta: {
        tradeId: trade.id,
        symbol: trade.symbol,
        exit: parsed.data.exit,
        pnl,
        grade: parsed.data.grade,
      },
    });

    const refreshed = await prisma.paperAccount.findUniqueOrThrow({
      where: { userId: gate.session.sub },
      include: { trades: { orderBy: { openedAt: "desc" } } },
    });

    return NextResponse.json(toClientAccount(refreshed));
  } catch (err) {
    await captureBackendError("paper.close", err, { userId: gate.session.sub });
    return NextResponse.json({ error: "Could not close paper trade" }, { status: 500 });
  }
}

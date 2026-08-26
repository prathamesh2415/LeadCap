import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { SystemEventLevel } from "@prisma/client";

/**
 * Public-ish health probe for start scripts and monitoring.
 * Does not leak secrets — only connectivity + counts.
 */
export async function GET() {
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const [users, paymentsPaid, activeSubs, openTrades, recentErrors] = await Promise.all([
      prisma.user.count(),
      prisma.payment.count({ where: { status: "PAID" } }),
      prisma.subscription.count({
        where: { status: "ACTIVE", currentPeriodEnd: { gt: new Date() } },
      }),
      prisma.paperTrade.count({ where: { status: "OPEN" } }),
      prisma.systemEvent.count({
        where: {
          level: SystemEventLevel.ERROR,
          createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        },
      }),
    ]);

    return NextResponse.json({
      ok: true,
      db: "postgresql",
      latencyMs: Date.now() - started,
      authDisabled: process.env.AUTH_DISABLED === "1",
      counts: {
        users,
        paymentsPaid,
        activeSubscriptions: activeSubs,
        openPaperTrades: openTrades,
        errorsLast24h: recentErrors,
      },
    });
  } catch (err) {
    console.error("[ops.health]", err);
    return NextResponse.json(
      {
        ok: false,
        db: "unreachable",
        latencyMs: Date.now() - started,
        error: err instanceof Error ? err.message : "Database error",
        hint: "Run setup-postgres.bat and check DATABASE_URL in apps/web/.env",
      },
      { status: 503 },
    );
  }
}

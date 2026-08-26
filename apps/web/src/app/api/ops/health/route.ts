import { NextResponse } from "next/server";
import { databaseUrlEnvFlags, isDatabaseUrlConfigured, prisma } from "@/lib/db";
import { SystemEventLevel } from "@prisma/client";

/**
 * Public-ish health probe for start scripts and monitoring.
 * Does not leak secrets — only connectivity + counts.
 */
export async function GET() {
  const started = Date.now();
  if (!isDatabaseUrlConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        db: "not_configured",
        latencyMs: Date.now() - started,
        error: "DATABASE_URL is empty on this host. apps/web/.env is local-only and never reaches Vercel.",
        hint: "Vercel → Project → Settings → Environment Variables → add DATABASE_URL (Neon connection string with sslmode=require). Tick Production + Preview. Redeploy. Then from your PC: set that same URL in apps/web/.env and run npm run db:deploy -w @sepa/web && npm run db:seed -w @sepa/web",
        envPresent: databaseUrlEnvFlags(),
      },
      { status: 503 },
    );
  }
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
      authSecretSet: Boolean(process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 32),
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
        hint:
          /does not exist|P2021/i.test(err instanceof Error ? err.message : "")
            ? "Neon is empty. On your PC double-click setup-neon.bat and paste the Neon connection string (real password). That creates tables + admin. Then refresh this URL — no Vercel redeploy needed."
            : "On Vercel: set DATABASE_URL to Neon (sslmode=require), AUTH_SECRET (32+ chars), AUTH_DISABLED=0. Then run setup-neon.bat against Neon.",
      },
      { status: 503 },
    );
  }
}

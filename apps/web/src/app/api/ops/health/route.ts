import { NextResponse } from "next/server";
import { databaseUrlEnvFlags, isDatabaseUrlConfigured, prisma, withDbRetry } from "@/lib/db";
import { SystemEventLevel } from "@prisma/client";

function workerBaseUrl(): string {
  return (process.env.WORKER_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
}

function workerHostLabel(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "invalid";
  }
}

function workerIsLocal(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return host === "localhost" || host === "127.0.0.1";
  } catch {
    return true;
  }
}

async function probeWorker(): Promise<{
  ok: boolean;
  host: string;
  isLocalhost: boolean;
  error?: string;
  hint?: string;
}> {
  const url = workerBaseUrl();
  const host = workerHostLabel(url);
  const isLocalhost = workerIsLocal(url);
  try {
    const res = await fetch(`${url}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) {
      return {
        ok: false,
        host,
        isLocalhost,
        error: `HTTP ${res.status}`,
        hint: "Worker is up but /health failed. Check the Python process logs.",
      };
    }
    return { ok: true, host, isLocalhost };
  } catch (err) {
    return {
      ok: false,
      host,
      isLocalhost,
      error: err instanceof Error ? err.message : "unreachable",
      hint: isLocalhost
        ? "Vercel cannot reach localhost:8000. Run start-leadcap.bat on your PC for local data, or host the worker (Railway/Render) and set WORKER_API_URL on Vercel to that public URL."
        : "WORKER_API_URL is set but Vercel cannot reach it. Confirm the worker is running and CORS_ORIGINS includes your Vercel domain.",
    };
  }
}

/**
 * Public-ish health probe for start scripts and monitoring.
 * Does not leak secrets — only connectivity + counts.
 */
export async function GET() {
  const started = Date.now();
  const worker = await probeWorker();

  if (!isDatabaseUrlConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        db: "not_configured",
        worker,
        latencyMs: Date.now() - started,
        error: "DATABASE_URL is empty on this host. apps/web/.env is local-only and never reaches Vercel.",
        hint: "Vercel → Project → Settings → Environment Variables → add DATABASE_URL (Neon connection string with sslmode=require). Tick Production + Preview. Redeploy. Then from your PC double-click setup-neon.bat.",
        envPresent: databaseUrlEnvFlags(),
      },
      { status: 503 },
    );
  }
  try {
    await withDbRetry(() => prisma.$queryRaw`SELECT 1`);
    const [users, paymentsPaid, activeSubs, openTrades, recentErrors] = await withDbRetry(() =>
      Promise.all([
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
      ]),
    );

    return NextResponse.json({
      ok: true,
      db: "postgresql",
      worker,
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
        worker,
        latencyMs: Date.now() - started,
        error: err instanceof Error ? err.message : "Database error",
        hint:
          /does not exist|P2021/i.test(err instanceof Error ? err.message : "")
            ? "Neon is empty. On your PC double-click setup-neon.bat and paste the Neon connection string (real password). That creates tables + admin. Then refresh this URL — no Vercel redeploy needed."
            : "Can't reach Neon. Open console.neon.tech and wait until the project is Active (free tier sleeps). Then in Vercel set DATABASE_URL with ?sslmode=require&pgbouncer=true&connect_timeout=15 (pooler host) OR use the non-pooler host (drop -pooler from the hostname).",
      },
      { status: 503 },
    );
  }
}

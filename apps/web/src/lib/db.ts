import { PrismaClient } from "@prisma/client";

/**
 * Prisma requires DATABASE_URL. Vercel Postgres / Neon integrations often
 * inject POSTGRES_URL instead — copy that in before the client starts.
 */
function resolveDatabaseUrl(): string {
  const candidates = [
    process.env.DATABASE_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.POSTGRES_URL,
    process.env.POSTGRES_URL_NON_POOLING,
    process.env.DATABASE_URL_UNPOOLED,
  ];
  for (const value of candidates) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return "";
}

/** Neon pooler + Prisma: ssl, pgbouncer, longer connect timeout (cold start). */
function prepareNeonPrismaUrl(raw: string): string {
  try {
    const u = new URL(raw);
    const host = u.hostname;
    if (!host.includes("neon.tech") && !host.includes("-pooler")) {
      return raw;
    }
    if (!u.searchParams.has("sslmode")) {
      u.searchParams.set("sslmode", "require");
    }
    if (host.includes("-pooler") && !u.searchParams.has("pgbouncer")) {
      u.searchParams.set("pgbouncer", "true");
    }
    if (!u.searchParams.has("connect_timeout")) {
      u.searchParams.set("connect_timeout", "15");
    }
    return u.toString();
  } catch {
    return raw;
  }
}

const databaseUrl = prepareNeonPrismaUrl(resolveDatabaseUrl());
if (databaseUrl) {
  process.env.DATABASE_URL = databaseUrl;
}

export function isDatabaseUrlConfigured(): boolean {
  return Boolean(resolveDatabaseUrl());
}

export function databaseUrlEnvFlags(): Record<string, boolean> {
  return {
    DATABASE_URL: Boolean(process.env.DATABASE_URL?.trim()),
    POSTGRES_PRISMA_URL: Boolean(process.env.POSTGRES_PRISMA_URL?.trim()),
    POSTGRES_URL: Boolean(process.env.POSTGRES_URL?.trim()),
    POSTGRES_URL_NON_POOLING: Boolean(process.env.POSTGRES_URL_NON_POOLING?.trim()),
  };
}

export async function withDbRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      last = err;
      const msg = err instanceof Error ? err.message : String(err);
      const retryable = /P1001|P1017|Can't reach|timed out|Connection terminated/i.test(msg);
      if (!retryable || i === attempts - 1) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 2500 * (i + 1)));
    }
  }
  throw last;
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? [
            { emit: "stdout", level: "warn" },
            { emit: "stdout", level: "error" },
          ]
        : [{ emit: "stdout", level: "error" }],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

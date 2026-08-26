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

const databaseUrl = resolveDatabaseUrl();
if (databaseUrl && process.env.DATABASE_URL?.trim() !== databaseUrl) {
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

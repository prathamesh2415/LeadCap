import { prisma } from "@/lib/db";
import { PLAN } from "./constants";
import { hashIp, maskIp } from "./session";

export type IpGateResult =
  | { ok: true; bound: number }
  | { ok: false; reason: "IP_LIMIT"; bound: number; max: number };

/**
 * Enforce max distinct device IPs per account (PLAN.maxIps).
 * Existing IPs refresh lastSeen; a 4th distinct IP is blocked.
 */
export async function enforceIpLimit(
  userId: string,
  ip: string,
  userAgent: string | null,
): Promise<IpGateResult> {
  const ipHash = hashIp(ip);
  const existing = await prisma.ipBinding.findUnique({
    where: { userId_ipHash: { userId, ipHash } },
  });

  if (existing) {
    await prisma.ipBinding.update({
      where: { id: existing.id },
      data: { lastSeenAt: new Date(), userAgent: userAgent?.slice(0, 255) ?? existing.userAgent },
    });
    const bound = await prisma.ipBinding.count({ where: { userId } });
    return { ok: true, bound };
  }

  const bound = await prisma.ipBinding.count({ where: { userId } });
  if (bound >= PLAN.maxIps) {
    return { ok: false, reason: "IP_LIMIT", bound, max: PLAN.maxIps };
  }

  await prisma.ipBinding.create({
    data: {
      userId,
      ipHash,
      ipHint: maskIp(ip),
      userAgent: userAgent?.slice(0, 255),
    },
  });

  await prisma.auditLog.create({
    data: {
      userId,
      action: "IP_BOUND",
      ipHint: maskIp(ip),
      meta: { bound: bound + 1 },
    },
  });

  return { ok: true, bound: bound + 1 };
}

export async function listIpBindings(userId: string) {
  return prisma.ipBinding.findMany({
    where: { userId },
    orderBy: { lastSeenAt: "desc" },
    select: {
      id: true,
      ipHint: true,
      firstSeenAt: true,
      lastSeenAt: true,
      userAgent: true,
    },
  });
}

export async function clearIpBindings(userId: string): Promise<number> {
  const res = await prisma.ipBinding.deleteMany({ where: { userId } });
  await prisma.auditLog.create({
    data: { userId, action: "IP_BINDINGS_CLEARED", meta: { count: res.count } },
  });
  return res.count;
}

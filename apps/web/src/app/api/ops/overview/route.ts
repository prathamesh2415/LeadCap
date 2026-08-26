import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/saas/auth-guard";
import { captureBackendError } from "@/lib/saas/audit";

/** Admin ops desk — who paid, audit trail, backend errors, paper activity. */
export async function GET(req: Request) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  try {
    const url = new URL(req.url);
    const limit = Math.min(Number(url.searchParams.get("limit") ?? 50), 200);

    const [
      paidUsers,
      recentPayments,
      recentAudit,
      recentErrors,
      recentLogins,
      paperSummary,
    ] = await Promise.all([
      prisma.user.findMany({
        where: {
          subscription: {
            status: "ACTIVE",
            currentPeriodEnd: { gt: new Date() },
          },
        },
        select: {
          id: true,
          email: true,
          username: true,
          createdAt: true,
          lastLoginAt: true,
          subscription: {
            select: {
              status: true,
              planCode: true,
              amountInr: true,
              currentPeriodStart: true,
              currentPeriodEnd: true,
              lastPaymentId: true,
            },
          },
          _count: { select: { payments: true, auditLogs: true } },
        },
        orderBy: { createdAt: "desc" },
        take: limit,
      }),
      prisma.payment.findMany({
        orderBy: { createdAt: "desc" },
        take: limit,
        include: {
          user: { select: { email: true, username: true } },
        },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: limit,
        include: { user: { select: { email: true, username: true } } },
      }),
      prisma.systemEvent.findMany({
        where: { level: { in: ["ERROR", "WARN"] } },
        orderBy: { createdAt: "desc" },
        take: limit,
      }),
      prisma.loginAttempt.findMany({
        orderBy: { createdAt: "desc" },
        take: limit,
      }),
      prisma.paperAccount.findMany({
        take: limit,
        include: {
          user: { select: { email: true, username: true } },
          _count: { select: { trades: true } },
        },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    return NextResponse.json({
      paidUsers,
      recentPayments,
      recentAudit,
      recentErrors,
      recentLogins,
      paperSummary,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    await captureBackendError("ops.overview", err, { userId: gate.session.sub });
    return NextResponse.json({ error: "Ops overview failed" }, { status: 500 });
  }
}

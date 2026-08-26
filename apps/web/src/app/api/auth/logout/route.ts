import { NextResponse } from "next/server";
import { clearSessionCookie, readSession } from "@/lib/saas/session";
import { prisma } from "@/lib/db";

export async function POST() {
  const session = await readSession();
  if (session) {
    await prisma.auditLog.create({
      data: { userId: session.sub, action: "LOGOUT" },
    });
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}

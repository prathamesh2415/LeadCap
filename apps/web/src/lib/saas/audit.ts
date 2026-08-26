import { Prisma, SystemEventLevel } from "@prisma/client";
import { prisma } from "@/lib/db";

type JsonMeta = Prisma.InputJsonValue;

export async function writeAudit(params: {
  userId?: string | null;
  action: string;
  meta?: JsonMeta;
  ipHint?: string | null;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId ?? undefined,
        action: params.action,
        meta: params.meta,
        ipHint: params.ipHint ?? undefined,
      },
    });
  } catch (err) {
    console.error("[audit] failed", err);
  }
}

export async function writeSystemEvent(params: {
  level?: SystemEventLevel;
  source: string;
  message: string;
  meta?: JsonMeta;
  userId?: string | null;
  requestId?: string | null;
}): Promise<void> {
  try {
    await prisma.systemEvent.create({
      data: {
        level: params.level ?? SystemEventLevel.INFO,
        source: params.source,
        message: params.message,
        meta: params.meta,
        userId: params.userId ?? undefined,
        requestId: params.requestId ?? undefined,
      },
    });
  } catch (err) {
    console.error("[system-event] failed", err);
  }
}

export async function writeLoginAttempt(params: {
  login: string;
  success: boolean;
  userId?: string | null;
  reason?: string | null;
  ipHint?: string | null;
  userAgent?: string | null;
}): Promise<void> {
  try {
    await prisma.loginAttempt.create({
      data: {
        login: params.login.slice(0, 255),
        success: params.success,
        userId: params.userId ?? undefined,
        reason: params.reason ?? undefined,
        ipHint: params.ipHint ?? undefined,
        userAgent: params.userAgent?.slice(0, 512) ?? undefined,
      },
    });
  } catch (err) {
    console.error("[login-attempt] failed", err);
  }
}

/** Log API/route failures into SystemEvent for later diagnosis. */
export async function captureBackendError(
  source: string,
  err: unknown,
  extras?: { userId?: string | null; meta?: JsonMeta; requestId?: string | null },
): Promise<void> {
  const message = err instanceof Error ? err.message : String(err);
  const stack = err instanceof Error ? err.stack : undefined;
  console.error(`[${source}]`, err);
  await writeSystemEvent({
    level: SystemEventLevel.ERROR,
    source,
    message: message.slice(0, 1000),
    userId: extras?.userId,
    requestId: extras?.requestId,
    meta: {
      ...(extras?.meta && typeof extras.meta === "object" ? (extras.meta as object) : {}),
      stack: stack?.slice(0, 4000),
    },
  });
}

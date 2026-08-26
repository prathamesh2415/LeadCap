import { EmailStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

type JsonMeta = Prisma.InputJsonValue;

/**
 * Queue an email. Without SMTP configured, marks SKIPPED but keeps a full audit trail.
 * Set SMTP_FROM + SMTP_URL later to actually send.
 */
export async function queueEmail(params: {
  toEmail: string;
  subject: string;
  bodyText: string;
  template: string;
  meta?: JsonMeta;
}): Promise<void> {
  const smtpReady = Boolean(process.env.SMTP_URL && process.env.SMTP_FROM);
  try {
    await prisma.emailOutbox.create({
      data: {
        toEmail: params.toEmail,
        subject: params.subject,
        bodyText: params.bodyText,
        template: params.template,
        meta: params.meta,
        status: smtpReady ? EmailStatus.PENDING : EmailStatus.SKIPPED,
        sentAt: smtpReady ? undefined : new Date(),
        error: smtpReady ? undefined : "SMTP not configured — logged only",
      },
    });
    if (!smtpReady) {
      console.info(`[email:${params.template}] → ${params.toEmail}: ${params.subject}`);
    }
  } catch (err) {
    console.error("[email-outbox]", err);
  }
}

export async function trackFunnelEvent(params: {
  event: string;
  userId?: string | null;
  path?: string | null;
  meta?: JsonMeta;
}): Promise<void> {
  try {
    await prisma.funnelEvent.create({
      data: {
        event: params.event,
        userId: params.userId ?? undefined,
        path: params.path ?? undefined,
        meta: params.meta,
      },
    });
  } catch (err) {
    console.error("[funnel]", err);
  }
}

import { prisma } from "./prisma";
import type { SessionAdmin } from "./auth";

export async function recordAuditLog(params: {
  actor: SessionAdmin | null;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  before?: unknown;
  after?: unknown;
}) {
  await prisma.auditLog.create({
    data: {
      actorId: params.actor?.id ?? null,
      actorName: params.actor?.name ?? "시스템",
      actorRole: params.actor?.role ?? "SYSTEM",
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      summary: params.summary,
      beforeJson: params.before !== undefined ? JSON.stringify(params.before) : null,
      afterJson: params.after !== undefined ? JSON.stringify(params.after) : null,
    },
  });
}

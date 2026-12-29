import prisma from "@/lib/db/prisma";
import { SessionPayload } from "@/lib/auth";

export interface AuditLogInput {
  session?: SessionPayload | null;
  userId?: string | null;
  userCode?: string | null;
  userName?: string;
  userRole?: string;
  shiftNumber?: number;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  amount?: number | null;
  paymentMethod?: string | null;
  details?: Record<string, unknown> | string | null;
}

export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  try {
    const shiftNumber =
      input.shiftNumber ??
      (await prisma.branch
        .findFirst({ where: { active: true }, select: { activeShiftNumber: true } })
        .then((b) => b?.activeShiftNumber ?? 1));

    await prisma.auditLog.create({
      data: {
        userId: input.userId ?? input.session?.userId ?? null,
        userCode: input.userCode ?? input.session?.userCode ?? "SYSTEM",
        userName: input.userName ?? input.session?.name ?? "System",
        userRole: input.userRole ?? input.session?.role ?? "SYSTEM",
        shiftNumber,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        summary: input.summary,
        amount: input.amount ?? null,
        paymentMethod: input.paymentMethod ?? null,
        details:
          typeof input.details === "string"
            ? input.details
            : input.details
            ? JSON.stringify(input.details)
            : null,
      },
    });
  } catch (err) {
    console.error("Failed to write audit log:", err);
  }
}

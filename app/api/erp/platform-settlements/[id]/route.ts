import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse || !session) return errorResponse!;

  const { id } = await params;
  try {
    const existing = await prisma.platformSettlement.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Record not found" }, { status: 404 });
    }
    await prisma.platformSettlement.delete({ where: { id } });

    await recordAuditLog({
      session,
      action: "DELETE",
      entityType: "PLATFORM_SETTLEMENT",
      entityId: id,
      summary: `Deleted ${existing.channel} settlement deduction record`,
      amount: Number(existing.deductionAmount),
      paymentMethod: existing.channel,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete platform settlement error:", err);
    return NextResponse.json({ error: "Failed to delete record" }, { status: 500 });
  }
}

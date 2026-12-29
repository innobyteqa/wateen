import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { getActiveBranch, requireApiSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const hhmmRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

const settingsSchema = z.object({
  name: z.string().min(1).max(120),
  code: z.string().min(2).max(20),
  currency: z.string().min(2).max(10),
  taxRate: z.coerce.number().min(0).max(50),
  address: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  breakfastStart: z.string().regex(hhmmRegex).optional(),
  breakfastEnd: z.string().regex(hhmmRegex).optional(),
  lunchStart: z.string().regex(hhmmRegex).optional(),
  lunchEnd: z.string().regex(hhmmRegex).optional(),
  eveningTeaStart: z.string().regex(hhmmRegex).optional(),
  eveningTeaEnd: z.string().regex(hhmmRegex).optional(),
  dinnerStart: z.string().regex(hhmmRegex).optional(),
  dinnerEnd: z.string().regex(hhmmRegex).optional(),
});

export async function GET() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse || !session) return errorResponse!;

  const branch = await getActiveBranch(session.branchId);
  if (!branch) {
    return NextResponse.json({ error: "No active branch found" }, { status: 404 });
  }

  return NextResponse.json({
    branch: {
      ...branch,
      taxRate: Number(branch.taxRate),
    },
  });
}

export async function PATCH(req: NextRequest) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const branch = await getActiveBranch(session.branchId);
    if (!branch) {
      return NextResponse.json({ error: "No active branch found" }, { status: 404 });
    }

    const body = await req.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid branch settings" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updated = await prisma.branch.update({
      where: { id: branch.id },
      data: {
        name: d.name.trim(),
        code: d.code.trim().toUpperCase(),
        currency: d.currency.trim().toUpperCase(),
        taxRate: d.taxRate,
        address: d.address?.trim() || null,
        phone: d.phone?.trim() || null,
        ...(d.breakfastStart ? { breakfastStart: d.breakfastStart } : {}),
        ...(d.breakfastEnd ? { breakfastEnd: d.breakfastEnd } : {}),
        ...(d.lunchStart ? { lunchStart: d.lunchStart } : {}),
        ...(d.lunchEnd ? { lunchEnd: d.lunchEnd } : {}),
        ...(d.eveningTeaStart ? { eveningTeaStart: d.eveningTeaStart } : {}),
        ...(d.eveningTeaEnd ? { eveningTeaEnd: d.eveningTeaEnd } : {}),
        ...(d.dinnerStart ? { dinnerStart: d.dinnerStart } : {}),
        ...(d.dinnerEnd ? { dinnerEnd: d.dinnerEnd } : {}),
      },
    });

    await recordAuditLog({
      session,
      action: "UPDATE",
      entityType: "SETTINGS",
      entityId: updated.id,
      summary: `Updated branch & daypart time settings (${updated.code})`,
    });

    return NextResponse.json({
      branch: {
        ...updated,
        taxRate: Number(updated.taxRate),
      },
    });
  } catch (err) {
    console.error("Update branch settings error:", err);
    return NextResponse.json(
      { error: "Failed to update branch settings" },
      { status: 500 }
    );
  }
}

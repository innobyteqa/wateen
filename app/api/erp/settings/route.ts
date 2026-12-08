import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { getActiveBranch, requireApiSession } from "@/lib/auth";

const settingsSchema = z.object({
  name: z.string().min(1).max(120),
  code: z.string().min(2).max(20),
  currency: z.string().min(2).max(10),
  taxRate: z.coerce.number().min(0).max(50),
  address: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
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

    const updated = await prisma.branch.update({
      where: { id: branch.id },
      data: {
        name: parsed.data.name.trim(),
        code: parsed.data.code.trim().toUpperCase(),
        currency: parsed.data.currency.trim().toUpperCase(),
        taxRate: parsed.data.taxRate,
        address: parsed.data.address?.trim() || null,
        phone: parsed.data.phone?.trim() || null,
      },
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

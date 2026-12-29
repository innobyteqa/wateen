import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ExpenseCategory, PaymentMethod } from "@prisma/client";
import prisma from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const updateSchema = z.object({
  title: z.string().min(1).max(140).optional(),
  category: z.nativeEnum(ExpenseCategory).optional(),
  amount: z.coerce.number().positive().optional(),
  expenseDate: z.string().optional(),
  paymentMethod: z.nativeEnum(PaymentMethod).optional(),
  referenceNo: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse || !session) return errorResponse!;

  const { id } = await params;
  try {
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid expense data" }, { status: 400 });
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.title !== undefined) data.title = parsed.data.title.trim();
    if (parsed.data.category !== undefined) data.category = parsed.data.category;
    if (parsed.data.amount !== undefined) data.amount = parsed.data.amount;
    if (parsed.data.expenseDate !== undefined) {
      data.expenseDate = new Date(parsed.data.expenseDate);
    }
    if (parsed.data.paymentMethod !== undefined) {
      data.paymentMethod = parsed.data.paymentMethod;
    }
    if (parsed.data.referenceNo !== undefined) {
      data.referenceNo = parsed.data.referenceNo?.trim() || null;
    }
    if (parsed.data.notes !== undefined) {
      data.notes = parsed.data.notes?.trim() || null;
    }

    const updated = await prisma.expense.update({ where: { id }, data });

    await recordAuditLog({
      session,
      action: "UPDATE",
      entityType: "EXPENSE",
      entityId: updated.id,
      summary: `Updated expense "${updated.title}"`,
      amount: Number(updated.amount),
      paymentMethod: updated.paymentMethod,
    });

    return NextResponse.json({
      expense: { ...updated, amount: Number(updated.amount) },
    });
  } catch (err) {
    console.error("Update expense error:", err);
    return NextResponse.json({ error: "Failed to update expense" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse || !session) return errorResponse!;

  const { id } = await params;
  try {
    const existing = await prisma.expense.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }
    await prisma.expense.delete({ where: { id } });

    await recordAuditLog({
      session,
      action: "DELETE",
      entityType: "EXPENSE",
      entityId: id,
      summary: `Deleted expense "${existing.title}"`,
      amount: Number(existing.amount),
      paymentMethod: existing.paymentMethod,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete expense error:", err);
    return NextResponse.json({ error: "Failed to delete expense" }, { status: 500 });
  }
}

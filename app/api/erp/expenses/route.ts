import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ExpenseCategory, PaymentMethod } from "@prisma/client";
import prisma from "@/lib/db/prisma";
import { getActiveBranch, requireApiSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const expenseSchema = z.object({
  title: z.string().min(1).max(140),
  category: z.nativeEnum(ExpenseCategory).default(ExpenseCategory.MISC),
  amount: z.coerce.number().positive(),
  expenseDate: z.string().optional(),
  paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.CASH),
  referenceNo: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const from = sp.get("from");
  const to = sp.get("to");
  const category = sp.get("category") as ExpenseCategory | null;
  const search = sp.get("search")?.trim();

  const dateFilter: { gte?: Date; lte?: Date } = {};
  if (from) dateFilter.gte = new Date(`${from}T00:00:00.000Z`);
  if (to) dateFilter.lte = new Date(`${to}T23:59:59.999Z`);

  const expenses = await prisma.expense.findMany({
    where: {
      ...(from || to ? { expenseDate: dateFilter } : {}),
      ...(category ? { category } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: "insensitive" } },
              { referenceNo: { contains: search, mode: "insensitive" } },
              { notes: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({
    expenses: expenses.map((e) => ({ ...e, amount: Number(e.amount) })),
  });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await req.json();
    const parsed = expenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid expense data" },
        { status: 400 }
      );
    }

    const branch = await getActiveBranch(session.branchId);
    const shiftNumber = branch?.activeShiftNumber ?? 1;
    const created = await prisma.expense.create({
      data: {
        title: parsed.data.title.trim(),
        category: parsed.data.category,
        amount: parsed.data.amount,
        expenseDate: parsed.data.expenseDate
          ? new Date(parsed.data.expenseDate)
          : new Date(),
        paymentMethod: parsed.data.paymentMethod,
        referenceNo: parsed.data.referenceNo?.trim() || null,
        notes: parsed.data.notes?.trim() || null,
        branchId: branch?.id ?? null,
        createdById: session.userId,
        createdByUserCode: session.userCode,
        shiftNumber,
      },
    });

    await recordAuditLog({
      session,
      shiftNumber,
      action: "CREATE",
      entityType: "EXPENSE",
      entityId: created.id,
      summary: `Recorded expense "${created.title}" (${created.category})`,
      amount: Number(created.amount),
      paymentMethod: created.paymentMethod,
    });

    return NextResponse.json(
      { expense: { ...created, amount: Number(created.amount) } },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create expense error:", err);
    return NextResponse.json({ error: "Failed to create expense" }, { status: 500 });
  }
}

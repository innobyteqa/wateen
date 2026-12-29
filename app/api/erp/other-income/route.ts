import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { OtherIncomeSource, PaymentMethod } from "@prisma/client";
import prisma from "@/lib/db/prisma";
import { getActiveBranch, requireApiSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const schema = z.object({
  title: z.string().min(1).max(140),
  source: z.nativeEnum(OtherIncomeSource).default(OtherIncomeSource.MISC),
  amount: z.coerce.number().positive(),
  incomeDate: z.string().optional(),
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
  const source = sp.get("source") as OtherIncomeSource | null;
  const search = sp.get("search")?.trim();

  const dateFilter: { gte?: Date; lte?: Date } = {};
  if (from) dateFilter.gte = new Date(`${from}T00:00:00.000Z`);
  if (to) dateFilter.lte = new Date(`${to}T23:59:59.999Z`);

  const incomes = await prisma.otherIncome.findMany({
    where: {
      ...(from || to ? { incomeDate: dateFilter } : {}),
      ...(source ? { source } : {}),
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
    orderBy: [{ incomeDate: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({
    incomes: incomes.map((i) => ({ ...i, amount: Number(i.amount) })),
  });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid other income data" },
        { status: 400 }
      );
    }

    const branch = await getActiveBranch(session.branchId);
    const shiftNumber = branch?.activeShiftNumber ?? 1;

    const created = await prisma.otherIncome.create({
      data: {
        title: parsed.data.title.trim(),
        source: parsed.data.source,
        amount: parsed.data.amount,
        incomeDate: parsed.data.incomeDate
          ? new Date(parsed.data.incomeDate)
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
      entityType: "OTHER_INCOME",
      entityId: created.id,
      summary: `Recorded Other Income "${created.title}" (${created.source})`,
      amount: Number(created.amount),
      paymentMethod: created.paymentMethod,
    });

    return NextResponse.json(
      { income: { ...created, amount: Number(created.amount) } },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create other income error:", err);
    return NextResponse.json(
      { error: "Failed to record other income" },
      { status: 500 }
    );
  }
}

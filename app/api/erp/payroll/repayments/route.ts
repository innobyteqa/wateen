import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { OtherIncomeSource, PaymentMethod } from "@prisma/client";
import prisma from "@/lib/db/prisma";
import { getActiveBranch, requireApiSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const repaymentSchema = z.object({
  staffId: z.string().min(1),
  amount: z.coerce.number().positive(),
  repaymentDate: z.string().optional(),
  paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.CASH),
  notes: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await req.json();
    const parsed = repaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid loan repayment data" },
        { status: 400 }
      );
    }

    const staff = await prisma.staffProfile.findUnique({
      where: { id: parsed.data.staffId },
    });
    if (!staff) {
      return NextResponse.json({ error: "Staff member not found" }, { status: 404 });
    }

    const branch = await getActiveBranch(session.branchId);
    const shiftNumber = branch?.activeShiftNumber ?? 1;
    const repaymentDate = parsed.data.repaymentDate
      ? new Date(parsed.data.repaymentDate)
      : new Date();

    const result = await prisma.$transaction(async (tx) => {
      const otherIncome = await tx.otherIncome.create({
        data: {
          title: `Loan Recovery - ${staff.name}`,
          source: OtherIncomeSource.LOAN_REPAYMENT,
          amount: parsed.data.amount,
          incomeDate: repaymentDate,
          paymentMethod: parsed.data.paymentMethod,
          notes: parsed.data.notes?.trim() || `Staff loan repayment from ${staff.name}`,
          branchId: branch?.id ?? null,
          createdById: session.userId,
          createdByUserCode: session.userCode,
          shiftNumber,
        },
      });

      const repayment = await tx.loanRepayment.create({
        data: {
          staffId: staff.id,
          amount: parsed.data.amount,
          repaymentDate,
          paymentMethod: parsed.data.paymentMethod,
          notes: parsed.data.notes?.trim() || null,
          otherIncomeId: otherIncome.id,
          branchId: branch?.id ?? null,
          createdById: session.userId,
          createdByUserCode: session.userCode,
          shiftNumber,
        },
      });

      return { otherIncome, repayment };
    });

    await recordAuditLog({
      session,
      shiftNumber,
      action: "CREATE",
      entityType: "LOAN_REPAYMENT",
      entityId: result.repayment.id,
      summary: `Recorded loan repayment from ${staff.name} (reflected in Other Income)`,
      amount: parsed.data.amount,
      paymentMethod: parsed.data.paymentMethod,
      details: {
        staffId: staff.id,
        staffName: staff.name,
        otherIncomeId: result.otherIncome.id,
      },
    });

    return NextResponse.json(
      {
        repayment: {
          ...result.repayment,
          amount: Number(result.repayment.amount),
        },
        otherIncome: {
          ...result.otherIncome,
          amount: Number(result.otherIncome.amount),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Loan repayment error:", err);
    return NextResponse.json(
      { error: "Failed to record loan repayment" },
      { status: 500 }
    );
  }
}

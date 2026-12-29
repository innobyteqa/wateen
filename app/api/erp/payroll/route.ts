import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { PaymentMethod, SalaryType } from "@prisma/client";
import prisma from "@/lib/db/prisma";
import { getActiveBranch, requireApiSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createProfileSchema = z.object({
  mode: z.literal("PROFILE"),
  name: z.string().min(1).max(100),
  phone: z.string().optional().nullable(),
  designation: z.string().optional().nullable(),
  monthlySalary: z.coerce.number().min(0).default(0),
});

const createPayoutSchema = z.object({
  mode: z.literal("PAYOUT").optional().default("PAYOUT"),
  staffId: z.string().min(1),
  salaryType: z.nativeEnum(SalaryType).default(SalaryType.NORMAL_SALARY),
  amount: z.coerce.number().positive(),
  payoutDate: z.string().optional(),
  paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.CASH),
  notes: z.string().optional().nullable(),
});

export async function GET() {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const [profiles, payouts, repayments] = await Promise.all([
    prisma.staffProfile.findMany({
      orderBy: [{ active: "desc" }, { name: "asc" }],
      include: {
        payouts: true,
        repayments: true,
      },
    }),
    prisma.staffPayout.findMany({
      orderBy: [{ payoutDate: "desc" }, { createdAt: "desc" }],
      take: 200,
    }),
    prisma.loanRepayment.findMany({
      include: { staff: { select: { id: true, name: true } } },
      orderBy: [{ repaymentDate: "desc" }, { createdAt: "desc" }],
      take: 200,
    }),
  ]);

  const enrichedProfiles = profiles.map((p) => {
    const totalLoans = p.payouts
      .filter((x) => x.salaryType === "LOAN")
      .reduce((s, x) => s + Number(x.amount), 0);
    const totalAdvances = p.payouts
      .filter((x) => x.salaryType === "ADVANCE")
      .reduce((s, x) => s + Number(x.amount), 0);
    const totalSalaries = p.payouts
      .filter((x) => x.salaryType === "NORMAL_SALARY")
      .reduce((s, x) => s + Number(x.amount), 0);
    const totalRepaid = p.repayments.reduce((s, r) => s + Number(r.amount), 0);
    const remainingLoanBalance = Number(
      Math.max(0, totalLoans - totalRepaid).toFixed(2)
    );
    return {
      id: p.id,
      name: p.name,
      phone: p.phone,
      designation: p.designation,
      monthlySalary: Number(p.monthlySalary),
      active: p.active,
      totalLoans: Number(totalLoans.toFixed(2)),
      totalAdvances: Number(totalAdvances.toFixed(2)),
      totalSalaries: Number(totalSalaries.toFixed(2)),
      totalRepaid: Number(totalRepaid.toFixed(2)),
      remainingLoanBalance,
    };
  });

  return NextResponse.json({
    profiles: enrichedProfiles,
    payouts: payouts.map((p) => ({ ...p, amount: Number(p.amount) })),
    repayments: repayments.map((r) => ({ ...r, amount: Number(r.amount) })),
  });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await req.json();
    const branch = await getActiveBranch(session.branchId);
    const shiftNumber = branch?.activeShiftNumber ?? 1;

    if (body?.mode === "PROFILE") {
      const parsed = createProfileSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid employee profile" },
          { status: 400 }
        );
      }

      const created = await prisma.staffProfile.create({
        data: {
          name: parsed.data.name.trim(),
          phone: parsed.data.phone?.trim() || null,
          designation: parsed.data.designation?.trim() || null,
          monthlySalary: parsed.data.monthlySalary,
          branchId: branch?.id ?? null,
        },
      });

      await recordAuditLog({
        session,
        shiftNumber,
        action: "CREATE",
        entityType: "STAFF_PROFILE",
        entityId: created.id,
        summary: `Added staff payroll profile "${created.name}"`,
        amount: Number(created.monthlySalary),
      });

      return NextResponse.json(
        { profile: { ...created, monthlySalary: Number(created.monthlySalary) } },
        { status: 201 }
      );
    }

    const parsed = createPayoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid salary payout data" },
        { status: 400 }
      );
    }

    const staff = await prisma.staffProfile.findUnique({
      where: { id: parsed.data.staffId },
    });
    if (!staff) {
      return NextResponse.json({ error: "Staff member not found" }, { status: 404 });
    }

    const created = await prisma.staffPayout.create({
      data: {
        staffId: staff.id,
        staffName: staff.name,
        salaryType: parsed.data.salaryType,
        amount: parsed.data.amount,
        payoutDate: parsed.data.payoutDate
          ? new Date(parsed.data.payoutDate)
          : new Date(),
        paymentMethod: parsed.data.paymentMethod,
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
      entityType: "SALARY",
      entityId: created.id,
      summary: `Recorded ${parsed.data.salaryType} for ${staff.name}`,
      amount: Number(created.amount),
      paymentMethod: created.paymentMethod,
      details: {
        staffId: staff.id,
        staffName: staff.name,
        salaryType: parsed.data.salaryType,
      },
    });

    return NextResponse.json(
      { payout: { ...created, amount: Number(created.amount) } },
      { status: 201 }
    );
  } catch (err) {
    console.error("Payroll POST error:", err);
    return NextResponse.json({ error: "Failed to save payroll record" }, { status: 500 });
  }
}

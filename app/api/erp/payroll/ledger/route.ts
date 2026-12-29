import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const staffId = sp.get("staffId");
  const asOf = sp.get("asOf"); // YYYY-MM-DD (inclusive end date)

  if (!staffId) {
    return NextResponse.json({ error: "staffId is required" }, { status: 400 });
  }

  const staff = await prisma.staffProfile.findUnique({ where: { id: staffId } });
  if (!staff) {
    return NextResponse.json({ error: "Staff member not found" }, { status: 404 });
  }

  const cutoffDate = asOf ? new Date(`${asOf}T23:59:59.999Z`) : new Date();

  const [payouts, repayments] = await Promise.all([
    prisma.staffPayout.findMany({
      where: { staffId, payoutDate: { lte: cutoffDate } },
      orderBy: { payoutDate: "asc" },
    }),
    prisma.loanRepayment.findMany({
      where: { staffId, repaymentDate: { lte: cutoffDate } },
      orderBy: { repaymentDate: "asc" },
    }),
  ]);

  type LedgerEntry = {
    id: string;
    date: string;
    entryType: "LOAN_GIVEN" | "LOAN_REPAYMENT" | "ADVANCE" | "NORMAL_SALARY";
    label: string;
    loanDebit: number;
    loanCredit: number;
    payoutAmount: number;
    runningLoanBalance: number;
    paymentMethod: string;
    notes: string | null;
    createdByUserCode: string | null;
  };

  const combined: Array<{
    sortTime: number;
    id: string;
    date: string;
    entryType: LedgerEntry["entryType"];
    label: string;
    loanDebit: number;
    loanCredit: number;
    payoutAmount: number;
    paymentMethod: string;
    notes: string | null;
    createdByUserCode: string | null;
  }> = [];

  for (const p of payouts) {
    const amt = Number(p.amount);
    const isLoan = p.salaryType === "LOAN";
    combined.push({
      sortTime: p.payoutDate.getTime(),
      id: p.id,
      date: p.payoutDate.toISOString(),
      entryType:
        p.salaryType === "LOAN"
          ? "LOAN_GIVEN"
          : p.salaryType === "ADVANCE"
          ? "ADVANCE"
          : "NORMAL_SALARY",
      label:
        p.salaryType === "LOAN"
          ? "Loan Issued"
          : p.salaryType === "ADVANCE"
          ? "Salary Advance"
          : "Normal Salary",
      loanDebit: isLoan ? amt : 0,
      loanCredit: 0,
      payoutAmount: amt,
      paymentMethod: p.paymentMethod,
      notes: p.notes,
      createdByUserCode: p.createdByUserCode,
    });
  }

  for (const r of repayments) {
    const amt = Number(r.amount);
    combined.push({
      sortTime: r.repaymentDate.getTime(),
      id: r.id,
      date: r.repaymentDate.toISOString(),
      entryType: "LOAN_REPAYMENT",
      label: "Loan Repayment (to Other Income)",
      loanDebit: 0,
      loanCredit: amt,
      payoutAmount: 0,
      paymentMethod: r.paymentMethod,
      notes: r.notes,
      createdByUserCode: r.createdByUserCode,
    });
  }

  combined.sort((a, b) => a.sortTime - b.sortTime);

  let runningBalance = 0;
  let totalLoanGiven = 0;
  let totalLoanRepaid = 0;
  let totalAdvances = 0;
  let totalNormalSalaries = 0;

  const entries: LedgerEntry[] = combined.map((c) => {
    runningBalance = runningBalance + c.loanDebit - c.loanCredit;
    totalLoanGiven += c.loanDebit;
    totalLoanRepaid += c.loanCredit;
    if (c.entryType === "ADVANCE") totalAdvances += c.payoutAmount;
    if (c.entryType === "NORMAL_SALARY") totalNormalSalaries += c.payoutAmount;

    return {
      id: c.id,
      date: c.date,
      entryType: c.entryType,
      label: c.label,
      loanDebit: Number(c.loanDebit.toFixed(2)),
      loanCredit: Number(c.loanCredit.toFixed(2)),
      payoutAmount: Number(c.payoutAmount.toFixed(2)),
      runningLoanBalance: Number(runningBalance.toFixed(2)),
      paymentMethod: c.paymentMethod,
      notes: c.notes,
      createdByUserCode: c.createdByUserCode,
    };
  });

  return NextResponse.json({
    staff: {
      id: staff.id,
      name: staff.name,
      designation: staff.designation,
      phone: staff.phone,
    },
    asOf: cutoffDate.toISOString(),
    summary: {
      totalLoanGiven: Number(totalLoanGiven.toFixed(2)),
      totalLoanRepaid: Number(totalLoanRepaid.toFixed(2)),
      remainingLoanBalance: Number(runningBalance.toFixed(2)),
      totalAdvances: Number(totalAdvances.toFixed(2)),
      totalNormalSalaries: Number(totalNormalSalaries.toFixed(2)),
    },
    entries,
  });
}

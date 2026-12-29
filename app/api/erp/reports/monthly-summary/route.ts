import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { requireApiSession } from "@/lib/auth";
import { generateMonthlySummary } from "@/lib/reports";

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const month = sp.get("month");
  const format = sp.get("format") || "json";

  const summary = await generateMonthlySummary(month);

  if (format === "xlsx") {
    const sheetRows = [
      [summary.title],
      [`Period: ${summary.periodLabel}`],
      [],
      [
        "Date",
        "Cash Sale",
        "Card Sale",
        "Fawran Sale",
        "Keeta Sale",
        "Total Sale",
        "Breakfast",
        "Lunch",
        "Evening Tea",
        "Dinner",
        "Other Income",
        "Daily Purchase",
        "Extra Expense",
        "Monthly Expense",
        "Salary",
        "Card Deduction",
        "Keeta Deduction",
        "Total Income",
        "Total Expense",
        "Net Profit / Loss",
        "Cash Balance",
      ],
      ...summary.rows.map((r) => [
        r.date,
        r.cashSale,
        r.cardSale,
        r.fawranSale,
        r.keetaSale,
        r.totalSale,
        r.breakfastSale,
        r.lunchSale,
        r.eveningTeaSale,
        r.dinnerSale,
        r.otherIncome,
        r.dailyPurchase,
        r.extraExpense,
        r.monthlyExpense,
        r.salary,
        r.cardDeduction,
        r.keetaDeduction,
        r.totalIncome,
        r.totalExpense,
        r.netProfit,
        r.cashBalance,
      ]),
      [
        "MONTH TOTAL",
        summary.totals.cashSale,
        summary.totals.cardSale,
        summary.totals.fawranSale,
        summary.totals.keetaSale,
        summary.totals.totalSale,
        summary.totals.breakfastSale,
        summary.totals.lunchSale,
        summary.totals.eveningTeaSale,
        summary.totals.dinnerSale,
        summary.totals.otherIncome,
        summary.totals.dailyPurchase,
        summary.totals.extraExpense,
        summary.totals.monthlyExpense,
        summary.totals.salary,
        summary.totals.cardDeduction,
        summary.totals.keetaDeduction,
        summary.totals.totalIncome,
        summary.totals.totalExpense,
        summary.totals.netProfit,
        summary.totals.cashBalance,
      ],
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(sheetRows);
    XLSX.utils.book_append_sheet(wb, ws, "Monthly Summary");
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="wateen-monthly-summary-${summary.month}.xlsx"`,
      },
    });
  }

  return NextResponse.json(summary);
}

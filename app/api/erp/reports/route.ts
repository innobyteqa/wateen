import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth";
import { generateFinancialReport, resolveReportBounds } from "@/lib/reports";

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const bounds = resolveReportBounds({
    range: sp.get("range"),
    date: sp.get("date"),
    month: sp.get("month"),
    from: sp.get("from"),
    to: sp.get("to"),
  });

  const report = await generateFinancialReport(bounds);
  return NextResponse.json(report);
}

import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import prisma from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const from = sp.get("from");
  const to = sp.get("to");
  const userCode = sp.get("userCode")?.trim();
  const entityType = sp.get("entityType")?.trim();
  const action = sp.get("action")?.trim();
  const shiftNumber = sp.get("shiftNumber");
  const format = sp.get("format") || "json";

  const dateFilter: { gte?: Date; lte?: Date } = {};
  if (from) dateFilter.gte = new Date(`${from}T00:00:00.000Z`);
  if (to) dateFilter.lte = new Date(`${to}T23:59:59.999Z`);

  const logs = await prisma.auditLog.findMany({
    where: {
      ...(from || to ? { createdAt: dateFilter } : {}),
      ...(userCode ? { userCode: { contains: userCode, mode: "insensitive" } } : {}),
      ...(entityType ? { entityType } : {}),
      ...(action ? { action } : {}),
      ...(shiftNumber ? { shiftNumber: Number(shiftNumber) } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: format === "json" ? 300 : 5000,
  });

  const serialized = logs.map((l) => ({
    ...l,
    amount: l.amount !== null ? Number(l.amount) : null,
    createdAt: l.createdAt.toISOString(),
  }));

  if (format === "xlsx" || format === "csv") {
    const rows = [
      [
        "Timestamp",
        "User ID",
        "Staff Name",
        "Role",
        "Shift",
        "Action",
        "Module",
        "Summary",
        "Amount (QAR)",
        "Payment Mode",
      ],
      ...serialized.map((l) => [
        l.createdAt,
        l.userCode || "",
        l.userName,
        l.userRole,
        `Shift ${l.shiftNumber}`,
        l.action,
        l.entityType,
        l.summary,
        l.amount ?? "",
        l.paymentMethod || "",
      ]),
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Audit Log");

    if (format === "csv") {
      const csv = XLSX.utils.sheet_to_csv(ws);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="wateen-audit-log.csv"`,
        },
      });
    }

    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="wateen-audit-log.xlsx"`,
      },
    });
  }

  return NextResponse.json({ logs: serialized });
}

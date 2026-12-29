import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/auth";
import { resolveReportBounds } from "@/lib/reports";
import { recordAuditLog } from "@/lib/audit";

const clearSchema = z.object({
  period: z.enum(["weekly", "monthly", "custom", "all"]).default("monthly"),
  date: z.string().optional().nullable(),
  month: z.string().optional().nullable(),
  from: z.string().optional().nullable(),
  to: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await req.json();
    const parsed = clearSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid clear request" }, { status: 400 });
    }

    const { period, date, month, from, to } = parsed.data;
    let whereBillDate: { gte?: Date; lte?: Date } | undefined;

    if (period !== "all") {
      const bounds = resolveReportBounds({
        range: period === "weekly" ? "weekly" : period === "custom" ? "custom" : "monthly",
        date,
        month,
        from,
        to,
      });
      whereBillDate = { gte: bounds.start, lte: bounds.end };
    }

    const deleted = await prisma.purchaseBillImage.deleteMany({
      where: whereBillDate ? { purchaseBill: { billDate: whereBillDate } } : undefined,
    });

    await recordAuditLog({
      session,
      action: "CLEAR_IMAGES",
      entityType: "PURCHASE_IMAGE",
      summary: `Cleared ${deleted.count} purchase bill image(s) for ${period} period (all billing & sales records preserved)`,
      details: { period, date, month, from, to, deletedCount: deleted.count },
    });

    return NextResponse.json({ deletedCount: deleted.count });
  } catch (err) {
    console.error("Clear bill images error:", err);
    return NextResponse.json(
      { error: "Failed to clear bill images" },
      { status: 500 }
    );
  }
}

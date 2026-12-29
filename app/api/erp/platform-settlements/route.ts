import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { PlatformChannel } from "@prisma/client";
import prisma from "@/lib/db/prisma";
import { getActiveBranch, requireApiSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const schema = z.object({
  settlementDate: z.string().optional(),
  channel: z.nativeEnum(PlatformChannel),
  grossSales: z.coerce.number().positive(),
  settledAmount: z.coerce.number().min(0),
  notes: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const from = sp.get("from");
  const to = sp.get("to");
  const channel = sp.get("channel") as PlatformChannel | null;

  const dateFilter: { gte?: Date; lte?: Date } = {};
  if (from) dateFilter.gte = new Date(`${from}T00:00:00.000Z`);
  if (to) dateFilter.lte = new Date(`${to}T23:59:59.999Z`);

  const settlements = await prisma.platformSettlement.findMany({
    where: {
      ...(from || to ? { settlementDate: dateFilter } : {}),
      ...(channel ? { channel } : {}),
    },
    orderBy: [{ settlementDate: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({
    settlements: settlements.map((s) => ({
      ...s,
      grossSales: Number(s.grossSales),
      settledAmount: Number(s.settledAmount),
      deductionAmount: Number(s.deductionAmount),
      deductionPct: Number(s.deductionPct),
    })),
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
        { error: parsed.error.issues[0]?.message || "Invalid settlement data" },
        { status: 400 }
      );
    }

    const { grossSales, settledAmount, channel, notes } = parsed.data;
    if (settledAmount > grossSales) {
      return NextResponse.json(
        { error: "Settled payout amount cannot exceed gross sales." },
        { status: 400 }
      );
    }

    const deductionAmount = Number((grossSales - settledAmount).toFixed(2));
    const deductionPct =
      grossSales > 0
        ? Number(((deductionAmount / grossSales) * 100).toFixed(2))
        : 0;

    const branch = await getActiveBranch(session.branchId);
    const shiftNumber = branch?.activeShiftNumber ?? 1;

    const created = await prisma.platformSettlement.create({
      data: {
        settlementDate: parsed.data.settlementDate
          ? new Date(parsed.data.settlementDate)
          : new Date(),
        channel,
        grossSales,
        settledAmount,
        deductionAmount,
        deductionPct,
        notes: notes?.trim() || null,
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
      entityType: "PLATFORM_SETTLEMENT",
      entityId: created.id,
      summary: `Recorded ${channel} settlement: Gross ${grossSales.toFixed(
        2
      )}, Payout ${settledAmount.toFixed(2)}, Deduction ${deductionAmount.toFixed(2)}`,
      amount: deductionAmount,
      paymentMethod: channel,
    });

    return NextResponse.json(
      {
        settlement: {
          ...created,
          grossSales: Number(created.grossSales),
          settledAmount: Number(created.settledAmount),
          deductionAmount: Number(created.deductionAmount),
          deductionPct: Number(created.deductionPct),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create platform settlement error:", err);
    return NextResponse.json(
      { error: "Failed to record platform settlement" },
      { status: 500 }
    );
  }
}

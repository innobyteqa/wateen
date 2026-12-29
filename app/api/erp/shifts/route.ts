import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { getActiveBranch, requireApiSession } from "@/lib/auth";
import { computeLiveBalances } from "@/lib/balances";
import { recordAuditLog } from "@/lib/audit";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("SWITCH_SHIFT"),
    nextShiftNumber: z.coerce.number().int().min(1).max(3),
    openingCash: z.coerce.number().min(0).default(0),
    closingCash: z.coerce.number().min(0).optional(),
    notes: z.string().optional().nullable(),
  }),
  z.object({
    action: z.literal("SETTLE_PERIOD"),
    notes: z.string().optional().nullable(),
  }),
]);

export async function GET() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse || !session) return errorResponse!;

  const [live, shifts, settlements] = await Promise.all([
    computeLiveBalances(session.branchId),
    prisma.shiftSession.findMany({
      orderBy: { openedAt: "desc" },
      take: 25,
    }),
    prisma.settlementPeriod.findMany({
      orderBy: { settledAt: "desc" },
      take: 20,
    }),
  ]);

  return NextResponse.json({
    live,
    shifts: shifts.map((s) => ({
      ...s,
      openingCash: Number(s.openingCash),
      closingCash: s.closingCash !== null ? Number(s.closingCash) : null,
    })),
    settlements: settlements.map((st) => ({
      ...st,
      cashBalance: Number(st.cashBalance),
      cardBalance: Number(st.cardBalance),
      fawranBalance: Number(st.fawranBalance),
      keetaBalance: Number(st.keetaBalance),
      otherIncomeTotal: Number(st.otherIncomeTotal),
      cashOutflowTotal: Number(st.cashOutflowTotal),
    })),
  });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await req.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid shift action" },
        { status: 400 }
      );
    }

    const branch = await getActiveBranch(session.branchId);
    if (!branch) {
      return NextResponse.json({ error: "No active branch found" }, { status: 404 });
    }

    if (parsed.data.action === "SWITCH_SHIFT") {
      const { nextShiftNumber, openingCash, closingCash, notes } = parsed.data;
      const live = await computeLiveBalances(branch.id);
      const now = new Date();

      const newShift = await prisma.$transaction(async (tx) => {
        await tx.shiftSession.updateMany({
          where: { branchId: branch.id, status: "OPEN" },
          data: {
            status: "CLOSED",
            closedAt: now,
            closingCash: closingCash ?? live.drawerCash,
            closedById: session.userId,
            closedByUserCode: session.userCode,
          },
        });

        await tx.branch.update({
          where: { id: branch.id },
          data: { activeShiftNumber: nextShiftNumber },
        });

        return tx.shiftSession.create({
          data: {
            shiftNumber: nextShiftNumber,
            status: "OPEN",
            openingCash,
            openedById: session.userId,
            openedByUserCode: session.userCode,
            notes: notes?.trim() || null,
            branchId: branch.id,
          },
        });
      });

      await recordAuditLog({
        session,
        shiftNumber: nextShiftNumber,
        action: "SHIFT_SWITCH",
        entityType: "SHIFT",
        entityId: newShift.id,
        summary: `Switched active shift to Shift ${nextShiftNumber} (prev drawer cash: ${live.drawerCash.toFixed(
          2
        )}, new opening cash: ${openingCash.toFixed(2)})`,
        amount: openingCash,
      });

      return NextResponse.json({ ok: true, shift: newShift });
    }

    // SETTLE_PERIOD
    const live = await computeLiveBalances(branch.id);
    const now = new Date();
    const periodStart = branch.lastSettledAt ?? branch.createdAt;

    const settlement = await prisma.$transaction(async (tx) => {
      const created = await tx.settlementPeriod.create({
        data: {
          settledAt: now,
          settledById: session.userId,
          settledByUserCode: session.userCode,
          periodStart,
          periodEnd: now,
          cashBalance: live.balances.cashBalance,
          cardBalance: live.balances.cardBalance,
          fawranBalance: live.balances.fawranBalance,
          keetaBalance: live.balances.keetaBalance,
          otherIncomeTotal: live.balances.otherIncomeTotal,
          cashOutflowTotal: live.balances.cashOutflowTotal,
          notes: parsed.data.notes?.trim() || null,
          branchId: branch.id,
        },
      });

      await tx.branch.update({
        where: { id: branch.id },
        data: { lastSettledAt: now },
      });

      return created;
    });

    await recordAuditLog({
      session,
      action: "SETTLE",
      entityType: "SETTLEMENT",
      entityId: settlement.id,
      summary: `Settled period & reset live balances (Cash: ${live.balances.cashBalance.toFixed(
        2
      )}, Card: ${live.balances.cardBalance.toFixed(
        2
      )}, Fawran: ${live.balances.fawranBalance.toFixed(
        2
      )}, Keeta: ${live.balances.keetaBalance.toFixed(2)})`,
      amount:
        live.balances.cashBalance +
        live.balances.cardBalance +
        live.balances.fawranBalance +
        live.balances.keetaBalance,
    });

    return NextResponse.json({ ok: true, settlement });
  } catch (err) {
    console.error("Shift/Settle error:", err);
    return NextResponse.json(
      { error: "Failed to process shift or settlement action" },
      { status: 500 }
    );
  }
}

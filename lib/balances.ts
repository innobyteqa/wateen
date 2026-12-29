import prisma from "@/lib/db/prisma";
import { getActiveBranch } from "@/lib/auth";

export async function computeLiveBalances(branchId?: string | null) {
  const branch = await getActiveBranch(branchId);
  const since = branch?.lastSettledAt ?? new Date(0);

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  const [
    periodOrders,
    periodPurchases,
    periodExpenses,
    periodOtherIncomes,
    periodPayouts,
    periodSettlements,
    todayOrders,
    openShift,
  ] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { gt: since }, status: { not: "CANCELLED" } },
    }),
    prisma.purchaseBill.findMany({
      where: { createdAt: { gt: since }, paymentStatus: "PAID" },
    }),
    prisma.expense.findMany({
      where: { createdAt: { gt: since } },
    }),
    prisma.otherIncome.findMany({
      where: { createdAt: { gt: since } },
    }),
    prisma.staffPayout.findMany({
      where: { createdAt: { gt: since } },
    }),
    prisma.platformSettlement.findMany({
      where: { createdAt: { gt: since } },
    }),
    prisma.order.findMany({
      where: {
        createdAt: { gte: todayStart, lte: todayEnd },
        status: { not: "CANCELLED" },
      },
    }),
    prisma.shiftSession.findFirst({
      where: { status: "OPEN" },
      orderBy: { openedAt: "desc" },
    }),
  ]);

  let cashSales = 0;
  let cardSales = 0;
  let fawranSales = 0;
  let keetaSales = 0;

  for (const o of periodOrders) {
    const total = Number(o.total);
    if (o.paymentMethod === "CASH") cashSales += total;
    else if (o.paymentMethod === "CARD") cardSales += total;
    else if (o.paymentMethod === "FAWRAN") fawranSales += total;
    else if (o.paymentMethod === "KEETA") keetaSales += total;
    else if (o.paymentMethod === "SPLIT") {
      cashSales += Number(o.cashAmount);
      cardSales += Number(o.cardAmount);
    }
  }

  let cashOtherIncome = 0;
  let fawranOtherIncome = 0;
  let cardOtherIncome = 0;
  let otherIncomeTotal = 0;

  for (const inc of periodOtherIncomes) {
    const amt = Number(inc.amount);
    otherIncomeTotal += amt;
    if (inc.paymentMethod === "CASH") cashOtherIncome += amt;
    else if (inc.paymentMethod === "FAWRAN") fawranOtherIncome += amt;
    else if (inc.paymentMethod === "CARD") cardOtherIncome += amt;
  }

  let cashOutflow = 0;
  for (const p of periodPurchases) {
    if (p.paymentMethod === "CASH") cashOutflow += Number(p.totalAmount);
  }
  for (const e of periodExpenses) {
    if (e.paymentMethod === "CASH") cashOutflow += Number(e.amount);
  }
  for (const sp of periodPayouts) {
    if (sp.paymentMethod === "CASH") cashOutflow += Number(sp.amount);
  }

  let cardDeductions = 0;
  let keetaDeductions = 0;
  for (const ps of periodSettlements) {
    if (ps.channel === "CARD") cardDeductions += Number(ps.deductionAmount);
    if (ps.channel === "KEETA") keetaDeductions += Number(ps.deductionAmount);
  }

  const cashBalance = Number((cashSales + cashOtherIncome - cashOutflow).toFixed(2));
  const cardGross = Number((cardSales + cardOtherIncome).toFixed(2));
  const cardBalance = Number((cardGross - cardDeductions).toFixed(2));
  const fawranBalance = Number((fawranSales + fawranOtherIncome).toFixed(2));
  const keetaGross = Number(keetaSales.toFixed(2));
  const keetaBalance = Number((keetaGross - keetaDeductions).toFixed(2));

  // Drawer / Current Shift Cash
  const shiftStart = openShift?.openedAt ?? todayStart;
  const shiftSince = shiftStart > since ? shiftStart : since;
  const shiftOrders = periodOrders.filter((o) => o.createdAt >= shiftSince);
  let shiftCashSales = 0;
  const shiftByDaypart: Record<string, number> = {
    BREAKFAST: 0,
    LUNCH: 0,
    EVENING_TEA: 0,
    DINNER: 0,
  };
  for (const o of shiftOrders) {
    const t = Number(o.total);
    if (o.paymentMethod === "CASH") shiftCashSales += t;
    else if (o.paymentMethod === "SPLIT") shiftCashSales += Number(o.cashAmount);
    shiftByDaypart[o.daypart] = (shiftByDaypart[o.daypart] || 0) + t;
  }
  const shiftOpeningCash = openShift ? Number(openShift.openingCash) : 0;
  const drawerCash = Number((shiftOpeningCash + shiftCashSales).toFixed(2));

  // Today's live stats
  let todayTotal = 0;
  const todayByPayment: Record<string, number> = {
    CASH: 0,
    CARD: 0,
    FAWRAN: 0,
    KEETA: 0,
  };
  const todayByDaypart: Record<string, number> = {
    BREAKFAST: 0,
    LUNCH: 0,
    EVENING_TEA: 0,
    DINNER: 0,
  };
  const todayByShift: Record<string, number> = {
    "1": 0,
    "2": 0,
    "3": 0,
  };

  for (const o of todayOrders) {
    const t = Number(o.total);
    todayTotal += t;
    if (o.paymentMethod === "SPLIT") {
      todayByPayment.CASH += Number(o.cashAmount);
      todayByPayment.CARD += Number(o.cardAmount);
    } else {
      todayByPayment[o.paymentMethod] = (todayByPayment[o.paymentMethod] || 0) + t;
    }
    todayByDaypart[o.daypart] = (todayByDaypart[o.daypart] || 0) + t;
    const sk = String(o.shiftNumber || 1);
    todayByShift[sk] = (todayByShift[sk] || 0) + t;
  }

  return {
    currency: branch?.currency ?? "QAR",
    activeShiftNumber: openShift?.shiftNumber ?? branch?.activeShiftNumber ?? 1,
    activeShiftId: openShift?.id ?? null,
    shiftOpenedAt: openShift?.openedAt ?? null,
    shiftOpeningCash,
    drawerCash,
    shiftByDaypart,
    lastSettledAt: branch?.lastSettledAt ?? null,
    balances: {
      cashBalance,
      cardGross,
      cardDeductions: Number(cardDeductions.toFixed(2)),
      cardBalance,
      fawranBalance,
      keetaGross,
      keetaDeductions: Number(keetaDeductions.toFixed(2)),
      keetaBalance,
      otherIncomeTotal: Number(otherIncomeTotal.toFixed(2)),
      cashOutflowTotal: Number(cashOutflow.toFixed(2)),
    },
    today: {
      totalSales: Number(todayTotal.toFixed(2)),
      orderCount: todayOrders.length,
      byPayment: todayByPayment,
      byDaypart: todayByDaypart,
      byShift: todayByShift,
      updatedAt: now.toISOString(),
    },
  };
}

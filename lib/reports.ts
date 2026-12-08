import prisma from "@/lib/db/prisma";

export type ReportRange = "daily" | "weekly" | "monthly" | "custom";

export interface DateBounds {
  start: Date;
  end: Date;
  label: string;
}

export function resolveReportBounds(params: {
  range?: string | null;
  date?: string | null;
  month?: string | null;
  from?: string | null;
  to?: string | null;
}): DateBounds {
  const range = (params.range as ReportRange) || "daily";
  const now = new Date();

  if (range === "weekly") {
    const endDate = params.date ? new Date(`${params.date}T23:59:59.999`) : new Date(now);
    endDate.setHours(23, 59, 59, 999);
    const startDate = new Date(endDate);
    startDate.setDate(startDate.getDate() - 6);
    startDate.setHours(0, 0, 0, 0);
    return {
      start: startDate,
      end: endDate,
      label: `Weekly (${startDate.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
      })} – ${endDate.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })})`,
    };
  }

  if (range === "monthly") {
    const monthStr =
      params.month && /^\d{4}-\d{2}$/.test(params.month)
        ? params.month
        : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const [y, m] = monthStr.split("-").map(Number);
    const startDate = new Date(y, m - 1, 1, 0, 0, 0, 0);
    const endDate = new Date(y, m, 0, 23, 59, 59, 999);
    return {
      start: startDate,
      end: endDate,
      label: startDate.toLocaleDateString("en-GB", {
        month: "long",
        year: "numeric",
      }),
    };
  }

  if (range === "custom" && params.from && params.to) {
    const startDate = new Date(`${params.from}T00:00:00.000`);
    const endDate = new Date(`${params.to}T23:59:59.999`);
    return {
      start: startDate,
      end: endDate,
      label: `${params.from} to ${params.to}`,
    };
  }

  // Default: daily
  const target = params.date
    ? new Date(`${params.date}T00:00:00.000`)
    : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const startDate = new Date(target);
  startDate.setHours(0, 0, 0, 0);
  const endDate = new Date(target);
  endDate.setHours(23, 59, 59, 999);

  return {
    start: startDate,
    end: endDate,
    label: startDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
  };
}

function toDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function generateFinancialReport(bounds: DateBounds) {
  const [orders, purchases, expenses] = await Promise.all([
    prisma.order.findMany({
      where: {
        createdAt: { gte: bounds.start, lte: bounds.end },
        status: { not: "CANCELLED" },
      },
      include: {
        items: {
          include: {
            menuItem: {
              include: { category: { select: { id: true, name: true } } },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.purchaseBill.findMany({
      where: {
        billDate: { gte: bounds.start, lte: bounds.end },
      },
      orderBy: { billDate: "desc" },
    }),
    prisma.expense.findMany({
      where: {
        expenseDate: { gte: bounds.start, lte: bounds.end },
      },
      orderBy: { expenseDate: "desc" },
    }),
  ]);

  let totalSales = 0;
  let totalDiscount = 0;
  let totalTax = 0;
  const salesByOrderType: Record<string, { count: number; total: number }> = {
    DINE_IN: { count: 0, total: 0 },
    TAKEAWAY: { count: 0, total: 0 },
    DELIVERY: { count: 0, total: 0 },
  };
  const salesByPaymentMethod: Record<string, { count: number; total: number }> = {};

  const dishStats = new Map<
    string,
    { name: string; category: string; quantity: number; revenue: number; estCost: number }
  >();
  const categorySalesMap = new Map<
    string,
    { category: string; quantity: number; revenue: number }
  >();

  const dailyMap = new Map<
    string,
    { date: string; sales: number; purchases: number; expenses: number; netProfit: number }
  >();

  const ensureDay = (key: string) => {
    if (!dailyMap.has(key)) {
      dailyMap.set(key, {
        date: key,
        sales: 0,
        purchases: 0,
        expenses: 0,
        netProfit: 0,
      });
    }
    return dailyMap.get(key)!;
  };

  for (const order of orders) {
    const amt = Number(order.total);
    totalSales += amt;
    totalDiscount += Number(order.discount);
    totalTax += Number(order.tax);

    const ot = order.orderType;
    if (!salesByOrderType[ot]) salesByOrderType[ot] = { count: 0, total: 0 };
    salesByOrderType[ot].count += 1;
    salesByOrderType[ot].total += amt;

    if (order.paymentMethod === "SPLIT") {
      const cashAmt = Number(order.cashAmount);
      const cardAmt = Number(order.cardAmount);
      if (!salesByPaymentMethod.CASH) salesByPaymentMethod.CASH = { count: 0, total: 0 };
      if (!salesByPaymentMethod.CARD) salesByPaymentMethod.CARD = { count: 0, total: 0 };
      salesByPaymentMethod.CASH.count += 1;
      salesByPaymentMethod.CASH.total += cashAmt;
      salesByPaymentMethod.CARD.count += 1;
      salesByPaymentMethod.CARD.total += cardAmt;
    } else {
      const pm = order.paymentMethod;
      if (!salesByPaymentMethod[pm]) salesByPaymentMethod[pm] = { count: 0, total: 0 };
      salesByPaymentMethod[pm].count += 1;
      salesByPaymentMethod[pm].total += amt;
    }

    const day = ensureDay(toDayKey(order.createdAt));
    day.sales += amt;

    for (const item of order.items) {
      const rev = Number(item.total);
      const catName = item.menuItem?.category?.name || "Uncategorized";
      const unitCost = item.menuItem ? Number(item.menuItem.costPrice) : 0;

      const existingDish = dishStats.get(item.itemName) ?? {
        name: item.itemName,
        category: catName,
        quantity: 0,
        revenue: 0,
        estCost: 0,
      };
      existingDish.quantity += item.quantity;
      existingDish.revenue += rev;
      existingDish.estCost += unitCost * item.quantity;
      dishStats.set(item.itemName, existingDish);

      const existingCat = categorySalesMap.get(catName) ?? {
        category: catName,
        quantity: 0,
        revenue: 0,
      };
      existingCat.quantity += item.quantity;
      existingCat.revenue += rev;
      categorySalesMap.set(catName, existingCat);
    }
  }

  let totalPurchases = 0;
  let paidPurchases = 0;
  let unpaidPurchases = 0;
  const purchasesByCategory: Record<string, { count: number; total: number }> = {};

  for (const bill of purchases) {
    const amt = Number(bill.totalAmount);
    totalPurchases += amt;
    if (bill.paymentStatus === "PAID") {
      paidPurchases += amt;
    } else {
      unpaidPurchases += amt;
    }

    if (!purchasesByCategory[bill.category]) {
      purchasesByCategory[bill.category] = { count: 0, total: 0 };
    }
    purchasesByCategory[bill.category].count += 1;
    purchasesByCategory[bill.category].total += amt;

    const day = ensureDay(toDayKey(bill.billDate));
    day.purchases += amt;
  }

  let totalExpenses = 0;
  const expensesByCategory: Record<string, { count: number; total: number }> = {};

  for (const exp of expenses) {
    const amt = Number(exp.amount);
    totalExpenses += amt;

    if (!expensesByCategory[exp.category]) {
      expensesByCategory[exp.category] = { count: 0, total: 0 };
    }
    expensesByCategory[exp.category].count += 1;
    expensesByCategory[exp.category].total += amt;

    const day = ensureDay(toDayKey(exp.expenseDate));
    day.expenses += amt;
  }

  const totalOutflow = totalPurchases + totalExpenses;
  const netProfit = totalSales - totalOutflow;
  const profitMarginPct = totalSales > 0 ? (netProfit / totalSales) * 100 : 0;

  const dailySummary = Array.from(dailyMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      ...d,
      sales: Number(d.sales.toFixed(2)),
      purchases: Number(d.purchases.toFixed(2)),
      expenses: Number(d.expenses.toFixed(2)),
      netProfit: Number((d.sales - (d.purchases + d.expenses)).toFixed(2)),
    }));

  const topDishes = Array.from(dishStats.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 12);

  const categorySales = Array.from(categorySalesMap.values()).sort(
    (a, b) => b.revenue - a.revenue
  );

  return {
    periodLabel: bounds.label,
    startDate: bounds.start.toISOString(),
    endDate: bounds.end.toISOString(),
    summary: {
      totalSales: Number(totalSales.toFixed(2)),
      totalDiscount: Number(totalDiscount.toFixed(2)),
      totalTax: Number(totalTax.toFixed(2)),
      orderCount: orders.length,
      totalPurchases: Number(totalPurchases.toFixed(2)),
      paidPurchases: Number(paidPurchases.toFixed(2)),
      unpaidPurchases: Number(unpaidPurchases.toFixed(2)),
      purchaseCount: purchases.length,
      totalExpenses: Number(totalExpenses.toFixed(2)),
      expenseCount: expenses.length,
      totalOutflow: Number(totalOutflow.toFixed(2)),
      netProfit: Number(netProfit.toFixed(2)),
      profitMarginPct: Number(profitMarginPct.toFixed(1)),
    },
    salesByOrderType,
    salesByPaymentMethod,
    purchasesByCategory,
    expensesByCategory,
    dailySummary,
    topDishes,
    categorySales,
  };
}

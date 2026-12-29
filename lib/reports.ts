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
    const endDate = params.date
      ? new Date(`${params.date}T23:59:59.999`)
      : new Date(now);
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
  const [orders, purchases, expenses, otherIncomes, payouts, settlements] =
    await Promise.all([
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
        where: { billDate: { gte: bounds.start, lte: bounds.end } },
        orderBy: { billDate: "desc" },
      }),
      prisma.expense.findMany({
        where: { expenseDate: { gte: bounds.start, lte: bounds.end } },
        orderBy: { expenseDate: "desc" },
      }),
      prisma.otherIncome.findMany({
        where: { incomeDate: { gte: bounds.start, lte: bounds.end } },
        orderBy: { incomeDate: "desc" },
      }),
      prisma.staffPayout.findMany({
        where: { payoutDate: { gte: bounds.start, lte: bounds.end } },
        orderBy: { payoutDate: "desc" },
      }),
      prisma.platformSettlement.findMany({
        where: { settlementDate: { gte: bounds.start, lte: bounds.end } },
        orderBy: { settlementDate: "desc" },
      }),
    ]);

  let totalSales = 0;
  let totalDiscount = 0;
  let totalTax = 0;
  let totalDeliveryCharge = 0;

  const salesByOrderType: Record<string, { count: number; total: number }> = {
    DINE_IN: { count: 0, total: 0 },
    TAKEAWAY: { count: 0, total: 0 },
    DELIVERY: { count: 0, total: 0 },
  };
  const salesByPaymentMethod: Record<string, { count: number; total: number }> = {};
  const salesByDaypart: Record<string, { count: number; total: number }> = {
    BREAKFAST: { count: 0, total: 0 },
    LUNCH: { count: 0, total: 0 },
    EVENING_TEA: { count: 0, total: 0 },
    DINNER: { count: 0, total: 0 },
  };
  const salesByShift: Record<string, { count: number; total: number }> = {
    "1": { count: 0, total: 0 },
    "2": { count: 0, total: 0 },
    "3": { count: 0, total: 0 },
  };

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
    {
      date: string;
      sales: number;
      otherIncome: number;
      purchases: number;
      expenses: number;
      deductions: number;
      netProfit: number;
    }
  >();

  const ensureDay = (key: string) => {
    if (!dailyMap.has(key)) {
      dailyMap.set(key, {
        date: key,
        sales: 0,
        otherIncome: 0,
        purchases: 0,
        expenses: 0,
        deductions: 0,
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
    totalDeliveryCharge += Number(order.deliveryCharge);

    const ot = order.orderType;
    if (!salesByOrderType[ot]) salesByOrderType[ot] = { count: 0, total: 0 };
    salesByOrderType[ot].count += 1;
    salesByOrderType[ot].total += amt;

    const dp = order.daypart || "LUNCH";
    if (!salesByDaypart[dp]) salesByDaypart[dp] = { count: 0, total: 0 };
    salesByDaypart[dp].count += 1;
    salesByDaypart[dp].total += amt;

    const sh = String(order.shiftNumber || 1);
    if (!salesByShift[sh]) salesByShift[sh] = { count: 0, total: 0 };
    salesByShift[sh].count += 1;
    salesByShift[sh].total += amt;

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

  let totalOtherIncome = 0;
  for (const inc of otherIncomes) {
    const amt = Number(inc.amount);
    totalOtherIncome += amt;
    ensureDay(toDayKey(inc.incomeDate)).otherIncome += amt;
  }

  let totalPurchases = 0;
  let paidPurchases = 0;
  let unpaidPurchases = 0;
  const purchasesByCategory: Record<string, { count: number; total: number }> = {};
  const purchasesByExpenseType: Record<string, { count: number; total: number }> = {};

  for (const bill of purchases) {
    const amt = Number(bill.totalAmount);
    totalPurchases += amt;
    if (bill.paymentStatus === "PAID") paidPurchases += amt;
    else unpaidPurchases += amt;

    if (!purchasesByCategory[bill.category]) {
      purchasesByCategory[bill.category] = { count: 0, total: 0 };
    }
    purchasesByCategory[bill.category].count += 1;
    purchasesByCategory[bill.category].total += amt;

    const et = bill.expenseType || "DAILY_PURCHASE";
    if (!purchasesByExpenseType[et]) {
      purchasesByExpenseType[et] = { count: 0, total: 0 };
    }
    purchasesByExpenseType[et].count += 1;
    purchasesByExpenseType[et].total += amt;

    ensureDay(toDayKey(bill.billDate)).purchases += amt;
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
    ensureDay(toDayKey(exp.expenseDate)).expenses += amt;
  }

  let totalSalaries = 0;
  for (const p of payouts) {
    const amt = Number(p.amount);
    totalSalaries += amt;
    ensureDay(toDayKey(p.payoutDate)).expenses += amt;
  }

  let cardSaleDeduction = 0;
  let keetaDeduction = 0;
  const deductionBreakdown: Array<{
    id: string;
    date: string;
    channel: string;
    grossSales: number;
    settledAmount: number;
    deductionAmount: number;
    deductionPct: number;
  }> = [];

  for (const s of settlements) {
    const ded = Number(s.deductionAmount);
    if (s.channel === "CARD") cardSaleDeduction += ded;
    if (s.channel === "KEETA") keetaDeduction += ded;
    ensureDay(toDayKey(s.settlementDate)).deductions += ded;
    deductionBreakdown.push({
      id: s.id,
      date: toDayKey(s.settlementDate),
      channel: s.channel,
      grossSales: Number(s.grossSales),
      settledAmount: Number(s.settledAmount),
      deductionAmount: ded,
      deductionPct: Number(s.deductionPct),
    });
  }

  const totalDeductions = cardSaleDeduction + keetaDeduction;
  const totalOutflow = totalPurchases + totalExpenses + totalSalaries + totalDeductions;
  const totalIncome = totalSales + totalOtherIncome;
  const netProfit = totalIncome - totalOutflow;
  const profitMarginPct = totalIncome > 0 ? (netProfit / totalIncome) * 100 : 0;

  const dailySummary = Array.from(dailyMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      ...d,
      sales: Number(d.sales.toFixed(2)),
      otherIncome: Number(d.otherIncome.toFixed(2)),
      purchases: Number(d.purchases.toFixed(2)),
      expenses: Number(d.expenses.toFixed(2)),
      deductions: Number(d.deductions.toFixed(2)),
      netProfit: Number(
        (d.sales + d.otherIncome - (d.purchases + d.expenses + d.deductions)).toFixed(2)
      ),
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
      totalOtherIncome: Number(totalOtherIncome.toFixed(2)),
      totalIncome: Number(totalIncome.toFixed(2)),
      totalDiscount: Number(totalDiscount.toFixed(2)),
      totalTax: Number(totalTax.toFixed(2)),
      totalDeliveryCharge: Number(totalDeliveryCharge.toFixed(2)),
      orderCount: orders.length,
      totalPurchases: Number(totalPurchases.toFixed(2)),
      paidPurchases: Number(paidPurchases.toFixed(2)),
      unpaidPurchases: Number(unpaidPurchases.toFixed(2)),
      purchaseCount: purchases.length,
      totalExpenses: Number(totalExpenses.toFixed(2)),
      expenseCount: expenses.length,
      totalSalaries: Number(totalSalaries.toFixed(2)),
      cardSaleDeduction: Number(cardSaleDeduction.toFixed(2)),
      keetaDeduction: Number(keetaDeduction.toFixed(2)),
      totalDeductions: Number(totalDeductions.toFixed(2)),
      totalOutflow: Number(totalOutflow.toFixed(2)),
      netProfit: Number(netProfit.toFixed(2)),
      profitMarginPct: Number(profitMarginPct.toFixed(1)),
    },
    salesByOrderType,
    salesByPaymentMethod,
    salesByDaypart,
    salesByShift,
    purchasesByCategory,
    purchasesByExpenseType,
    expensesByCategory,
    deductionBreakdown,
    dailySummary,
    topDishes,
    categorySales,
  };
}

export interface MonthlySummaryRow {
  date: string;
  dayLabel: string;
  cashSale: number;
  cardSale: number;
  fawranSale: number;
  keetaSale: number;
  totalSale: number;
  breakfastSale: number;
  lunchSale: number;
  eveningTeaSale: number;
  dinnerSale: number;
  otherIncome: number;
  dailyPurchase: number;
  extraExpense: number;
  monthlyExpense: number;
  salary: number;
  cardDeduction: number;
  keetaDeduction: number;
  totalIncome: number;
  totalExpense: number;
  netProfit: number;
  cashBalance: number;
}

export async function generateMonthlySummary(monthStr?: string | null) {
  const now = new Date();
  const targetMonth =
    monthStr && /^\d{4}-\d{2}$/.test(monthStr)
      ? monthStr
      : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const [year, month] = targetMonth.split("-").map(Number);
  const start = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const lastDayOfMonth = new Date(year, month, 0).getDate();

  const isCurrentMonth =
    now.getFullYear() === year && now.getMonth() + 1 === month;
  const maxDay = isCurrentMonth ? now.getDate() : lastDayOfMonth;
  const end = new Date(year, month - 1, maxDay, 23, 59, 59, 999);

  const [orders, purchases, expenses, otherIncomes, payouts, settlements] =
    await Promise.all([
      prisma.order.findMany({
        where: { createdAt: { gte: start, lte: end }, status: { not: "CANCELLED" } },
      }),
      prisma.purchaseBill.findMany({
        where: { billDate: { gte: start, lte: end } },
      }),
      prisma.expense.findMany({
        where: { expenseDate: { gte: start, lte: end } },
      }),
      prisma.otherIncome.findMany({
        where: { incomeDate: { gte: start, lte: end } },
      }),
      prisma.staffPayout.findMany({
        where: { payoutDate: { gte: start, lte: end } },
      }),
      prisma.platformSettlement.findMany({
        where: { settlementDate: { gte: start, lte: end } },
      }),
    ]);

  const rowsMap = new Map<string, MonthlySummaryRow>();
  const cashFlowMap = new Map<string, { cashIn: number; cashOut: number }>();

  for (let d = 1; d <= maxDay; d++) {
    const dt = new Date(year, month - 1, d);
    const key = toDayKey(dt);
    rowsMap.set(key, {
      date: key,
      dayLabel: dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
      cashSale: 0,
      cardSale: 0,
      fawranSale: 0,
      keetaSale: 0,
      totalSale: 0,
      breakfastSale: 0,
      lunchSale: 0,
      eveningTeaSale: 0,
      dinnerSale: 0,
      otherIncome: 0,
      dailyPurchase: 0,
      extraExpense: 0,
      monthlyExpense: 0,
      salary: 0,
      cardDeduction: 0,
      keetaDeduction: 0,
      totalIncome: 0,
      totalExpense: 0,
      netProfit: 0,
      cashBalance: 0,
    });
    cashFlowMap.set(key, { cashIn: 0, cashOut: 0 });
  }

  for (const o of orders) {
    const row = rowsMap.get(toDayKey(o.createdAt));
    const cf = cashFlowMap.get(toDayKey(o.createdAt));
    if (!row || !cf) continue;
    const total = Number(o.total);
    row.totalSale += total;

    if (o.paymentMethod === "CASH") {
      row.cashSale += total;
      cf.cashIn += total;
    } else if (o.paymentMethod === "CARD") {
      row.cardSale += total;
    } else if (o.paymentMethod === "FAWRAN") {
      row.fawranSale += total;
    } else if (o.paymentMethod === "KEETA") {
      row.keetaSale += total;
    } else if (o.paymentMethod === "SPLIT") {
      row.cashSale += Number(o.cashAmount);
      row.cardSale += Number(o.cardAmount);
      cf.cashIn += Number(o.cashAmount);
    }

    if (o.daypart === "BREAKFAST") row.breakfastSale += total;
    else if (o.daypart === "LUNCH") row.lunchSale += total;
    else if (o.daypart === "EVENING_TEA") row.eveningTeaSale += total;
    else row.dinnerSale += total;
  }

  for (const inc of otherIncomes) {
    const row = rowsMap.get(toDayKey(inc.incomeDate));
    const cf = cashFlowMap.get(toDayKey(inc.incomeDate));
    if (!row || !cf) continue;
    const amt = Number(inc.amount);
    row.otherIncome += amt;
    if (inc.paymentMethod === "CASH") cf.cashIn += amt;
  }

  for (const bill of purchases) {
    const row = rowsMap.get(toDayKey(bill.billDate));
    const cf = cashFlowMap.get(toDayKey(bill.billDate));
    if (!row || !cf) continue;
    const amt = Number(bill.totalAmount);
    if (bill.expenseType === "DAILY_PURCHASE") row.dailyPurchase += amt;
    else if (bill.expenseType === "EXTRA_EXPENSE") row.extraExpense += amt;
    else if (bill.expenseType === "MONTHLY_EXPENSE") row.monthlyExpense += amt;
    else if (bill.expenseType === "SALARY") row.salary += amt;

    if (bill.paymentMethod === "CASH" && bill.paymentStatus === "PAID") {
      cf.cashOut += amt;
    }
  }

  for (const exp of expenses) {
    const row = rowsMap.get(toDayKey(exp.expenseDate));
    const cf = cashFlowMap.get(toDayKey(exp.expenseDate));
    if (!row || !cf) continue;
    const amt = Number(exp.amount);
    if (exp.category === "SALARIES") row.salary += amt;
    else if (exp.category === "RENT" || exp.category === "UTILITIES") {
      row.monthlyExpense += amt;
    } else {
      row.extraExpense += amt;
    }
    if (exp.paymentMethod === "CASH") cf.cashOut += amt;
  }

  for (const sp of payouts) {
    const row = rowsMap.get(toDayKey(sp.payoutDate));
    const cf = cashFlowMap.get(toDayKey(sp.payoutDate));
    if (!row || !cf) continue;
    const amt = Number(sp.amount);
    row.salary += amt;
    if (sp.paymentMethod === "CASH") cf.cashOut += amt;
  }

  for (const ps of settlements) {
    const row = rowsMap.get(toDayKey(ps.settlementDate));
    if (!row) continue;
    const ded = Number(ps.deductionAmount);
    if (ps.channel === "CARD") row.cardDeduction += ded;
    if (ps.channel === "KEETA") row.keetaDeduction += ded;
    row.monthlyExpense += ded;
  }

  let runningCash = 0;
  const rows: MonthlySummaryRow[] = [];
  const totals: MonthlySummaryRow = {
    date: "TOTAL",
    dayLabel: "MONTH TOTAL",
    cashSale: 0,
    cardSale: 0,
    fawranSale: 0,
    keetaSale: 0,
    totalSale: 0,
    breakfastSale: 0,
    lunchSale: 0,
    eveningTeaSale: 0,
    dinnerSale: 0,
    otherIncome: 0,
    dailyPurchase: 0,
    extraExpense: 0,
    monthlyExpense: 0,
    salary: 0,
    cardDeduction: 0,
    keetaDeduction: 0,
    totalIncome: 0,
    totalExpense: 0,
    netProfit: 0,
    cashBalance: 0,
  };

  for (const row of rowsMap.values()) {
    const cf = cashFlowMap.get(row.date)!;
    runningCash += cf.cashIn - cf.cashOut;
    row.totalIncome = row.totalSale + row.otherIncome;
    row.totalExpense =
      row.dailyPurchase + row.extraExpense + row.monthlyExpense + row.salary;
    row.netProfit = row.totalIncome - row.totalExpense;
    row.cashBalance = Number(runningCash.toFixed(2));

    // Round row numbers
    const rounded: MonthlySummaryRow = {
      ...row,
      cashSale: Number(row.cashSale.toFixed(2)),
      cardSale: Number(row.cardSale.toFixed(2)),
      fawranSale: Number(row.fawranSale.toFixed(2)),
      keetaSale: Number(row.keetaSale.toFixed(2)),
      totalSale: Number(row.totalSale.toFixed(2)),
      breakfastSale: Number(row.breakfastSale.toFixed(2)),
      lunchSale: Number(row.lunchSale.toFixed(2)),
      eveningTeaSale: Number(row.eveningTeaSale.toFixed(2)),
      dinnerSale: Number(row.dinnerSale.toFixed(2)),
      otherIncome: Number(row.otherIncome.toFixed(2)),
      dailyPurchase: Number(row.dailyPurchase.toFixed(2)),
      extraExpense: Number(row.extraExpense.toFixed(2)),
      monthlyExpense: Number(row.monthlyExpense.toFixed(2)),
      salary: Number(row.salary.toFixed(2)),
      cardDeduction: Number(row.cardDeduction.toFixed(2)),
      keetaDeduction: Number(row.keetaDeduction.toFixed(2)),
      totalIncome: Number(row.totalIncome.toFixed(2)),
      totalExpense: Number(row.totalExpense.toFixed(2)),
      netProfit: Number(row.netProfit.toFixed(2)),
      cashBalance: Number(row.cashBalance.toFixed(2)),
    };
    rows.push(rounded);

    totals.cashSale += rounded.cashSale;
    totals.cardSale += rounded.cardSale;
    totals.fawranSale += rounded.fawranSale;
    totals.keetaSale += rounded.keetaSale;
    totals.totalSale += rounded.totalSale;
    totals.breakfastSale += rounded.breakfastSale;
    totals.lunchSale += rounded.lunchSale;
    totals.eveningTeaSale += rounded.eveningTeaSale;
    totals.dinnerSale += rounded.dinnerSale;
    totals.otherIncome += rounded.otherIncome;
    totals.dailyPurchase += rounded.dailyPurchase;
    totals.extraExpense += rounded.extraExpense;
    totals.monthlyExpense += rounded.monthlyExpense;
    totals.salary += rounded.salary;
    totals.cardDeduction += rounded.cardDeduction;
    totals.keetaDeduction += rounded.keetaDeduction;
    totals.totalIncome += rounded.totalIncome;
    totals.totalExpense += rounded.totalExpense;
    totals.netProfit += rounded.netProfit;
    totals.cashBalance = rounded.cashBalance;
  }

  for (const k of Object.keys(totals) as Array<keyof MonthlySummaryRow>) {
    if (typeof totals[k] === "number") {
      (totals[k] as number) = Number((totals[k] as number).toFixed(2));
    }
  }

  return {
    month: targetMonth,
    title: `WATEEN RESTAURANT - MONTHLY SUMMARY`,
    periodLabel: `${start.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })} – ${end.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })}`,
    rows,
    totals,
  };
}

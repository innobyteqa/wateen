"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BarChart3, Printer, TrendingUp, Truck, Wallet } from "lucide-react";
import {
  EXPENSE_CATEGORY_LABELS,
  formatCurrency,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PURCHASE_CATEGORY_LABELS,
  toInputDate,
} from "@/lib/format";

interface ReportData {
  periodLabel: string;
  summary: {
    totalSales: number;
    totalDiscount: number;
    totalTax: number;
    orderCount: number;
    totalPurchases: number;
    paidPurchases: number;
    unpaidPurchases: number;
    purchaseCount: number;
    totalExpenses: number;
    expenseCount: number;
    totalOutflow: number;
    netProfit: number;
    profitMarginPct: number;
  };
  salesByOrderType: Record<string, { count: number; total: number }>;
  salesByPaymentMethod: Record<string, { count: number; total: number }>;
  purchasesByCategory: Record<string, { count: number; total: number }>;
  expensesByCategory: Record<string, { count: number; total: number }>;
  dailySummary: Array<{
    date: string;
    sales: number;
    purchases: number;
    expenses: number;
    netProfit: number;
  }>;
  topDishes: Array<{
    name: string;
    category: string;
    quantity: number;
    revenue: number;
    estCost: number;
  }>;
  categorySales: Array<{
    category: string;
    quantity: number;
    revenue: number;
  }>;
}

export default function ReportsPage() {
  const [range, setRange] = useState<"daily" | "weekly" | "monthly" | "custom">(
    "weekly"
  );
  const [date, setDate] = useState(toInputDate());
  const [month, setMonth] = useState(toInputDate().slice(0, 7));
  const [from, setFrom] = useState(toInputDate());
  const [to, setTo] = useState(toInputDate());
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ range });
      if (range === "daily" || range === "weekly") qs.set("date", date);
      if (range === "monthly") qs.set("month", month);
      if (range === "custom") {
        qs.set("from", from);
        qs.set("to", to);
      }
      const res = await fetch(`/api/erp/reports?${qs.toString()}`);
      const data = await res.json();
      if (res.ok) setReport(data);
    } finally {
      setLoading(false);
    }
  }, [range, date, month, from, to]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  return (
    <div className="space-y-5 print:text-black print:bg-white">
      {/* Header */}
      <div className="border-b border-[#2a2a2a] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:border-neutral-300">
        <div>
          <h1 className="text-xl font-black text-white print:text-black tracking-tight flex items-center gap-2">
            <BarChart3 size={20} className="text-[#faedcd] print:text-black" />
            <span>Financial &amp; Operations Reports</span>
          </h1>
          <p className="text-xs text-neutral-400 print:text-neutral-600 mt-0.5">
            {report ? `Period: ${report.periodLabel}` : "Daily, Weekly, Monthly & Custom Date Analytics"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="px-4 py-2 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] font-black text-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer print:hidden"
        >
          <Printer size={14} />
          <span>Print Financial Report</span>
        </button>
      </div>

      {/* Range Tabs & Pickers */}
      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "daily", label: "Daily" },
              { id: "weekly", label: "Weekly (7 Days)" },
              { id: "monthly", label: "Monthly" },
              { id: "custom", label: "Custom Range" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setRange(t.id)}
              className={`px-3.5 py-1.5 rounded-[6px] text-xs font-extrabold cursor-pointer ${
                range === t.id
                  ? "bg-[#faedcd] text-[#1c1c1c]"
                  : "bg-[#242424] text-neutral-300 hover:bg-[#2f2f2f]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {(range === "daily" || range === "weekly") && (
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="px-3 py-1.5 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
            />
          )}
          {range === "monthly" && (
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="px-3 py-1.5 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
            />
          )}
          {range === "custom" && (
            <>
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="px-3 py-1.5 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
              />
              <span className="text-xs text-neutral-500">to</span>
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="px-3 py-1.5 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
              />
            </>
          )}
        </div>
      </div>

      {loading || !report ? (
        <div className="py-16 text-center text-xs text-neutral-500">
          Calculating financial report...
        </div>
      ) : (
        <>
          {/* KPI Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
            <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 print:bg-white print:border-neutral-300">
              <span className="text-[10px] font-bold uppercase text-neutral-400 flex items-center gap-1">
                <TrendingUp size={12} className="text-emerald-400" />
                Total Sales
              </span>
              <div className="text-lg font-black font-mono text-emerald-400 print:text-black mt-1">
                {formatCurrency(report.summary.totalSales)}
              </div>
              <div className="text-[10px] text-neutral-500 mt-0.5">
                {report.summary.orderCount} orders
              </div>
            </div>

            <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 print:bg-white print:border-neutral-300">
              <span className="text-[10px] font-bold uppercase text-neutral-400 flex items-center gap-1">
                <Truck size={12} className="text-amber-400" />
                Shop Purchases
              </span>
              <div className="text-lg font-black font-mono text-amber-400 print:text-black mt-1">
                {formatCurrency(report.summary.totalPurchases)}
              </div>
              <div className="text-[10px] text-neutral-500 mt-0.5">
                {report.summary.purchaseCount} bills
              </div>
            </div>

            <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 print:bg-white print:border-neutral-300">
              <span className="text-[10px] font-bold uppercase text-neutral-400 flex items-center gap-1">
                <Wallet size={12} className="text-red-400" />
                Op. Expenses
              </span>
              <div className="text-lg font-black font-mono text-red-400 print:text-black mt-1">
                {formatCurrency(report.summary.totalExpenses)}
              </div>
              <div className="text-[10px] text-neutral-500 mt-0.5">
                {report.summary.expenseCount} entries
              </div>
            </div>

            <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 print:bg-white print:border-neutral-300">
              <span className="text-[10px] font-bold uppercase text-neutral-400 block">
                Total Outflow
              </span>
              <div className="text-lg font-black font-mono text-white print:text-black mt-1">
                {formatCurrency(report.summary.totalOutflow)}
              </div>
              <div className="text-[10px] text-neutral-500 mt-0.5">
                Purchases + Expenses
              </div>
            </div>

            <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 col-span-2 lg:col-span-1 print:bg-white print:border-neutral-300">
              <span className="text-[10px] font-bold uppercase text-neutral-400 block">
                Net Profit / Loss
              </span>
              <div
                className={`text-lg font-black font-mono mt-1 ${
                  report.summary.netProfit >= 0
                    ? "text-[#faedcd] print:text-black"
                    : "text-red-400"
                }`}
              >
                {formatCurrency(report.summary.netProfit)}
              </div>
              <div className="text-[10px] text-neutral-500 mt-0.5">
                Margin: {report.summary.profitMarginPct}%
              </div>
            </div>
          </div>

          {/* Day-by-day summary */}
          {report.dailySummary.length > 0 && (
            <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] overflow-hidden print:bg-white print:border-neutral-300">
              <div className="px-4 py-3 border-b border-[#2a2a2a] print:border-neutral-300">
                <h2 className="text-sm font-bold text-white print:text-black">
                  Day-by-Day Financial Summary
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#161616] border-b border-[#2a2a2a] text-[10px] font-mono uppercase text-neutral-400 print:bg-neutral-100 print:text-black">
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-4 text-right">Sales</th>
                      <th className="py-2.5 px-4 text-right">Purchases</th>
                      <th className="py-2.5 px-4 text-right">Expenses</th>
                      <th className="py-2.5 px-4 text-right">Net Profit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#242424] font-mono">
                    {report.dailySummary.map((d) => (
                      <tr key={d.date}>
                        <td className="py-2.5 px-4 text-white print:text-black">
                          {d.date}
                        </td>
                        <td className="py-2.5 px-4 text-right text-emerald-400 print:text-black">
                          {formatCurrency(d.sales)}
                        </td>
                        <td className="py-2.5 px-4 text-right text-amber-400 print:text-black">
                          {formatCurrency(d.purchases)}
                        </td>
                        <td className="py-2.5 px-4 text-right text-red-400 print:text-black">
                          {formatCurrency(d.expenses)}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-bold ${
                            d.netProfit >= 0
                              ? "text-[#faedcd] print:text-black"
                              : "text-red-400"
                          }`}
                        >
                          {formatCurrency(d.netProfit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Breakdowns Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Sales by Type & Payment */}
            <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 space-y-4 print:bg-white print:border-neutral-300">
              <h2 className="text-sm font-bold text-white print:text-black border-b border-[#2a2a2a] pb-2">
                Sales Breakdown
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-2">
                  <span className="text-[10px] font-mono uppercase text-neutral-400 block">
                    By Order Type
                  </span>
                  {Object.entries(report.salesByOrderType).map(([k, v]) => (
                    <div
                      key={k}
                      className="flex justify-between p-2 rounded bg-[#161616] print:bg-neutral-100"
                    >
                      <span>
                        {ORDER_TYPE_LABELS[k] || k} ({v.count})
                      </span>
                      <span className="font-mono font-bold text-emerald-400 print:text-black">
                        {formatCurrency(v.total)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  <span className="text-[10px] font-mono uppercase text-neutral-400 block">
                    By Payment Method
                  </span>
                  {Object.entries(report.salesByPaymentMethod).length === 0 ? (
                    <span className="text-neutral-500">No sales recorded.</span>
                  ) : (
                    Object.entries(report.salesByPaymentMethod).map(([k, v]) => (
                      <div
                        key={k}
                        className="flex justify-between p-2 rounded bg-[#161616] print:bg-neutral-100"
                      >
                        <span>{PAYMENT_METHOD_LABELS[k] || k}</span>
                        <span className="font-mono font-bold text-white print:text-black">
                          {formatCurrency(v.total)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Purchases & Expenses Breakdown */}
            <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 space-y-4 print:bg-white print:border-neutral-300">
              <h2 className="text-sm font-bold text-white print:text-black border-b border-[#2a2a2a] pb-2">
                Purchases &amp; Expenses Breakdown
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-2">
                  <div className="flex justify-between text-[10px] font-mono uppercase text-neutral-400">
                    <span>Purchases by Category</span>
                    <span>
                      Paid: {formatCurrency(report.summary.paidPurchases)}
                    </span>
                  </div>
                  {Object.entries(report.purchasesByCategory).length === 0 ? (
                    <span className="text-neutral-500">No purchases.</span>
                  ) : (
                    Object.entries(report.purchasesByCategory).map(([k, v]) => (
                      <div
                        key={k}
                        className="flex justify-between p-2 rounded bg-[#161616] print:bg-neutral-100"
                      >
                        <span>
                          {PURCHASE_CATEGORY_LABELS[k] || k} ({v.count})
                        </span>
                        <span className="font-mono font-bold text-amber-400 print:text-black">
                          {formatCurrency(v.total)}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-2">
                  <span className="text-[10px] font-mono uppercase text-neutral-400 block">
                    Expenses by Category
                  </span>
                  {Object.entries(report.expensesByCategory).length === 0 ? (
                    <span className="text-neutral-500">No expenses.</span>
                  ) : (
                    Object.entries(report.expensesByCategory).map(([k, v]) => (
                      <div
                        key={k}
                        className="flex justify-between p-2 rounded bg-[#161616] print:bg-neutral-100"
                      >
                        <span>
                          {EXPENSE_CATEGORY_LABELS[k] || k} ({v.count})
                        </span>
                        <span className="font-mono font-bold text-red-400 print:text-black">
                          {formatCurrency(v.total)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Top Selling Menu Items */}
            <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 space-y-3 print:bg-white print:border-neutral-300">
              <h2 className="text-sm font-bold text-white print:text-black border-b border-[#2a2a2a] pb-2">
                Top-Selling Menu Items
              </h2>
              {report.topDishes.length === 0 ? (
                <div className="text-xs text-neutral-500 py-4">
                  No dish sales in this period.
                </div>
              ) : (
                <div className="space-y-1.5 text-xs">
                  {report.topDishes.map((d) => (
                    <div
                      key={d.name}
                      className="flex items-center justify-between p-2 rounded bg-[#161616] print:bg-neutral-100"
                    >
                      <div>
                        <span className="font-bold text-white print:text-black">
                          {d.name}
                        </span>
                        <span className="text-[10px] text-neutral-400 ml-2">
                          {d.category} • {d.quantity} qty
                        </span>
                      </div>
                      <span className="font-mono font-bold text-emerald-400 print:text-black">
                        {formatCurrency(d.revenue)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Category-wise Sales */}
            <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 space-y-3 print:bg-white print:border-neutral-300">
              <h2 className="text-sm font-bold text-white print:text-black border-b border-[#2a2a2a] pb-2">
                Category-Wise Sales (Bread, Soup, Starters, Curry...)
              </h2>
              {report.categorySales.length === 0 ? (
                <div className="text-xs text-neutral-500 py-4">
                  No category sales in this period.
                </div>
              ) : (
                <div className="space-y-2 text-xs">
                  {report.categorySales.map((c) => {
                    const pct =
                      report.summary.totalSales > 0
                        ? (c.revenue / report.summary.totalSales) * 100
                        : 0;
                    return (
                      <div key={c.category} className="space-y-1">
                        <div className="flex justify-between">
                          <span className="font-semibold text-white print:text-black">
                            {c.category} ({c.quantity} items)
                          </span>
                          <span className="font-mono font-bold text-[#faedcd] print:text-black">
                            {formatCurrency(c.revenue)} ({pct.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#141414] overflow-hidden">
                          <div
                            className="h-full bg-[#faedcd]"
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

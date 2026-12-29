"use client";

import React, { useCallback, useEffect, useState } from "react";
import { TrendingUp, Printer } from "lucide-react";
import {
  EXPENSE_CATEGORY_LABELS,
  formatCurrency,
  PURCHASE_CATEGORY_LABELS,
  toInputDate,
} from "@/lib/format";

interface ReportData {
  periodLabel: string;
  summary: {
    totalSales: number;
    totalOtherIncome: number;
    totalIncome: number;
    totalDiscount: number;
    totalTax: number;
    totalPurchases: number;
    paidPurchases: number;
    unpaidPurchases: number;
    totalExpenses: number;
    totalSalaries: number;
    cardSaleDeduction: number;
    keetaDeduction: number;
    totalDeductions: number;
    totalOutflow: number;
    netProfit: number;
    profitMarginPct: number;
  };
  purchasesByCategory: Record<string, { count: number; total: number }>;
  expensesByCategory: Record<string, { count: number; total: number }>;
}

export default function ProfitLossPage() {
  const [range, setRange] = useState<"daily" | "weekly" | "monthly">("monthly");
  const [date, setDate] = useState(toInputDate());
  const [month, setMonth] = useState(toInputDate().slice(0, 7));
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadStatement = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ range });
      if (range === "monthly") qs.set("month", month);
      else qs.set("date", date);
      const res = await fetch(`/api/erp/reports?${qs.toString()}`);
      const data = await res.json();
      if (res.ok) setReport(data);
    } finally {
      setLoading(false);
    }
  }, [range, date, month]);

  useEffect(() => {
    loadStatement();
  }, [loadStatement]);

  const grossProfit = report
    ? report.summary.totalIncome - report.summary.totalPurchases
    : 0;

  return (
    <div className="space-y-5 print:text-black print:bg-white">
      <div className="border-b border-[#2a2a2a] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:border-neutral-300">
        <div>
          <h1 className="text-xl font-black text-white print:text-black tracking-tight flex items-center gap-2">
            <TrendingUp size={20} className="text-emerald-400 print:text-black" />
            <span>Profit &amp; Loss Statement</span>
          </h1>
          <p className="text-xs text-neutral-400 print:text-neutral-600 mt-0.5">
            Income statement including POS sales, Other Income, purchases, salaries, operational expenses, and Card/Keeta deductions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="px-4 py-2 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] font-black text-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer print:hidden"
        >
          <Printer size={14} />
          <span>Print P&amp;L Statement</span>
        </button>
      </div>

      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex gap-1.5">
          {(["daily", "weekly", "monthly"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`px-3.5 py-1.5 rounded-[6px] text-xs font-extrabold capitalize cursor-pointer ${
                range === r
                  ? "bg-[#faedcd] text-[#1c1c1c]"
                  : "bg-[#242424] text-neutral-300"
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        {range === "monthly" ? (
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="px-3 py-1.5 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
          />
        ) : (
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-3 py-1.5 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
          />
        )}
      </div>

      {loading || !report ? (
        <div className="py-12 text-center text-xs text-neutral-500">
          Loading Profit &amp; Loss statement...
        </div>
      ) : (
        <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[10px] p-6 space-y-6 print:bg-white print:border-neutral-300">
          <div className="flex items-center justify-between border-b border-[#2a2a2a] pb-4 print:border-neutral-300">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#faedcd] print:text-neutral-600">
                Wateen Restaurant ERP • Income Statement
              </div>
              <h2 className="text-lg font-black text-white print:text-black">
                {report.periodLabel}
              </h2>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-mono uppercase text-neutral-400 block">
                Net Profit Margin
              </span>
              <span
                className={`text-xl font-black font-mono ${
                  report.summary.netProfit >= 0
                    ? "text-emerald-400 print:text-black"
                    : "text-red-400"
                }`}
              >
                {report.summary.profitMarginPct}%
              </span>
            </div>
          </div>

          {/* 1. Revenue & Other Income */}
          <div className="space-y-2 text-xs">
            <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-400 print:text-black">
              1. Operating Revenue &amp; Other Income
            </div>
            <div className="flex justify-between py-2 px-3 rounded bg-[#161616] print:bg-neutral-100">
              <span>POS Food &amp; Beverage Sales (Net of Discounts)</span>
              <span className="font-mono font-bold text-emerald-400 print:text-black">
                {formatCurrency(report.summary.totalSales)}
              </span>
            </div>
            <div className="flex justify-between py-2 px-3 rounded bg-[#161616] print:bg-neutral-100">
              <span>Other Income (incl. Staff Loan Recoveries)</span>
              <span className="font-mono font-bold text-emerald-300 print:text-black">
                {formatCurrency(report.summary.totalOtherIncome)}
              </span>
            </div>
            <div className="flex justify-between py-2 px-3 rounded bg-[#222222] font-black text-white print:bg-neutral-200 print:text-black">
              <span>Total Income</span>
              <span className="font-mono">
                {formatCurrency(report.summary.totalIncome)}
              </span>
            </div>
          </div>

          {/* 2. Shop Purchases */}
          <div className="space-y-2 text-xs">
            <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-amber-400 print:text-black">
              2. Shop Purchases &amp; Direct Stock Costs
            </div>
            {Object.entries(report.purchasesByCategory).map(([cat, val]) => (
              <div
                key={cat}
                className="flex justify-between py-1.5 px-3 border-b border-[#242424] print:border-neutral-200"
              >
                <span className="text-neutral-300 print:text-black">
                  {PURCHASE_CATEGORY_LABELS[cat] || cat} ({val.count} bills)
                </span>
                <span className="font-mono text-amber-400 print:text-black">
                  {formatCurrency(val.total)}
                </span>
              </div>
            ))}
            <div className="flex justify-between py-2 px-3 rounded bg-[#161616] font-bold print:bg-neutral-100">
              <span>Total Shop Purchases</span>
              <span className="font-mono text-amber-400 print:text-black">
                ({formatCurrency(report.summary.totalPurchases)})
              </span>
            </div>
            <div className="flex justify-between py-2 px-3 rounded bg-[#222222] font-black text-white print:bg-neutral-200 print:text-black">
              <span>Gross Profit (Total Income − Purchases)</span>
              <span className="font-mono">{formatCurrency(grossProfit)}</span>
            </div>
          </div>

          {/* 3. Operational Expenses, Payroll & Deductions */}
          <div className="space-y-2 text-xs">
            <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-red-400 print:text-black">
              3. Operational Expenses, Payroll &amp; Platform Deductions
            </div>
            {Object.entries(report.expensesByCategory).map(([cat, val]) => (
              <div
                key={cat}
                className="flex justify-between py-1.5 px-3 border-b border-[#242424] print:border-neutral-200"
              >
                <span className="text-neutral-300 print:text-black">
                  {EXPENSE_CATEGORY_LABELS[cat] || cat} ({val.count} entries)
                </span>
                <span className="font-mono text-red-400 print:text-black">
                  {formatCurrency(val.total)}
                </span>
              </div>
            ))}
            <div className="flex justify-between py-1.5 px-3 border-b border-[#242424] print:border-neutral-200">
              <span className="text-neutral-300 print:text-black">
                Staff Salaries, Advances &amp; Loans Issued
              </span>
              <span className="font-mono text-red-400 print:text-black">
                {formatCurrency(report.summary.totalSalaries)}
              </span>
            </div>
            <div className="flex justify-between py-1.5 px-3 border-b border-[#242424] print:border-neutral-200">
              <span className="text-neutral-300 print:text-black">
                Card Sale Deduction (Monthly Expense)
              </span>
              <span className="font-mono text-amber-300 print:text-black">
                {formatCurrency(report.summary.cardSaleDeduction)}
              </span>
            </div>
            <div className="flex justify-between py-1.5 px-3 border-b border-[#242424] print:border-neutral-200">
              <span className="text-neutral-300 print:text-black">
                Keeta Deduction (Monthly Expense)
              </span>
              <span className="font-mono text-amber-300 print:text-black">
                {formatCurrency(report.summary.keetaDeduction)}
              </span>
            </div>
            <div className="flex justify-between py-2 px-3 rounded bg-[#161616] font-bold print:bg-neutral-100">
              <span>Total Operating Expenses &amp; Deductions</span>
              <span className="font-mono text-red-400 print:text-black">
                (
                {formatCurrency(
                  report.summary.totalExpenses +
                    report.summary.totalSalaries +
                    report.summary.totalDeductions
                )}
                )
              </span>
            </div>
          </div>

          {/* Net Profit */}
          <div className="pt-4 border-t-2 border-[#333333] print:border-black flex items-center justify-between">
            <div>
              <div className="text-sm font-black text-white print:text-black">
                NET OPERATING PROFIT / LOSS
              </div>
              <div className="text-[11px] text-neutral-400 print:text-neutral-600">
                Total Income ({formatCurrency(report.summary.totalIncome)}) − Total
                Outflow ({formatCurrency(report.summary.totalOutflow)})
              </div>
            </div>
            <div
              className={`text-2xl font-black font-mono ${
                report.summary.netProfit >= 0
                  ? "text-[#faedcd] print:text-black"
                  : "text-red-400"
              }`}
            >
              {formatCurrency(report.summary.netProfit)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

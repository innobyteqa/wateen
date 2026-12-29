"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FileSpreadsheet, Download, Printer } from "lucide-react";
import { formatCurrency, toInputDate } from "@/lib/format";

interface SummaryRow {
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

interface MonthlySummaryResponse {
  month: string;
  title: string;
  periodLabel: string;
  rows: SummaryRow[];
  totals: SummaryRow;
}

export default function MonthlySummaryPage() {
  const [month, setMonth] = useState(toInputDate().slice(0, 7));
  const [data, setData] = useState<MonthlySummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSummary = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/erp/reports/monthly-summary?month=${encodeURIComponent(month)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  function downloadExcel() {
    const a = document.createElement("a");
    a.href = `/api/erp/reports/monthly-summary?month=${encodeURIComponent(
      month
    )}&format=xlsx`;
    a.download = "";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  return (
    <div className="space-y-5 print:text-black print:bg-white">
      <div className="border-b border-[#2a2a2a] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:border-neutral-300">
        <div>
          <h1 className="text-xl font-black text-white print:text-black tracking-tight flex items-center gap-2">
            <FileSpreadsheet size={20} className="text-[#faedcd] print:text-black" />
            <span>WATEEN RESTAURANT - MONTHLY SUMMARY</span>
          </h1>
          <p className="text-xs text-neutral-400 print:text-neutral-600 mt-0.5">
            {data
              ? `Auto-updating daily sheet (${data.periodLabel}) • Cash, Card, Fawran, Keeta, 4 Dayparts, Other Income, Expenses & Deductions`
              : "Loading monthly summary..."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="px-3 py-1.5 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
          />
          <button
            type="button"
            onClick={downloadExcel}
            className="px-3.5 py-2 rounded-[6px] bg-emerald-400 hover:bg-emerald-300 text-[#1c1c1c] text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            <Download size={14} />
            <span>Download Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            <Printer size={14} />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      {loading || !data ? (
        <div className="py-12 text-center text-xs text-neutral-500">
          Generating monthly summary sheet...
        </div>
      ) : (
        <>
          {/* Top Equations & Month-End Deduction Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-3.5 print:bg-white print:border-neutral-300">
              <span className="text-[10px] font-bold uppercase text-neutral-400 block">
                Total Sale
              </span>
              <span className="text-base font-black font-mono text-emerald-400 print:text-black">
                {formatCurrency(data.totals.totalSale)}
              </span>
            </div>
            <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-3.5 print:bg-white print:border-neutral-300">
              <span className="text-[10px] font-bold uppercase text-neutral-400 block">
                Other Income
              </span>
              <span className="text-base font-black font-mono text-emerald-300 print:text-black">
                {formatCurrency(data.totals.otherIncome)}
              </span>
            </div>
            <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-3.5 print:bg-white print:border-neutral-300">
              <span className="text-[10px] font-bold uppercase text-neutral-400 block">
                Total Expense
              </span>
              <span className="text-base font-black font-mono text-red-400 print:text-black">
                {formatCurrency(data.totals.totalExpense)}
              </span>
            </div>
            <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-3.5 print:bg-white print:border-neutral-300">
              <span className="text-[10px] font-bold uppercase text-neutral-400 block">
                Card Sale Deduction
              </span>
              <span className="text-base font-black font-mono text-amber-400 print:text-black">
                {formatCurrency(data.totals.cardDeduction)}
              </span>
            </div>
            <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-3.5 print:bg-white print:border-neutral-300">
              <span className="text-[10px] font-bold uppercase text-neutral-400 block">
                Keeta Deduction
              </span>
              <span className="text-base font-black font-mono text-amber-400 print:text-black">
                {formatCurrency(data.totals.keetaDeduction)}
              </span>
            </div>
            <div className="bg-[#1c1c1c] border border-[#faedcd]/40 rounded-[8px] p-3.5 print:bg-white print:border-neutral-300">
              <span className="text-[10px] font-bold uppercase text-neutral-400 block">
                Net Profit / Loss
              </span>
              <span
                className={`text-base font-black font-mono ${
                  data.totals.netProfit >= 0
                    ? "text-[#faedcd] print:text-black"
                    : "text-red-400"
                }`}
              >
                {formatCurrency(data.totals.netProfit)}
              </span>
            </div>
          </div>

          {/* Monthly Summary Sheet Table */}
          <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] overflow-hidden print:bg-white print:border-neutral-400">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-[11px] border-collapse font-mono whitespace-nowrap">
                <thead>
                  <tr className="bg-[#161616] border-b border-[#2a2a2a] text-[10px] uppercase text-neutral-400 print:bg-neutral-200 print:text-black">
                    <th className="py-2.5 px-2.5 text-left sticky left-0 bg-[#161616] print:bg-neutral-200">
                      Date
                    </th>
                    <th className="py-2.5 px-2">Cash</th>
                    <th className="py-2.5 px-2">Card</th>
                    <th className="py-2.5 px-2">Fawran</th>
                    <th className="py-2.5 px-2">Keeta</th>
                    <th className="py-2.5 px-2 text-emerald-400 print:text-black">
                      Total Sale
                    </th>
                    <th className="py-2.5 px-2">Brkfst</th>
                    <th className="py-2.5 px-2">Lunch</th>
                    <th className="py-2.5 px-2">Eve Tea</th>
                    <th className="py-2.5 px-2">Dinner</th>
                    <th className="py-2.5 px-2 text-emerald-300 print:text-black">
                      Other Inc
                    </th>
                    <th className="py-2.5 px-2">Daily Pur</th>
                    <th className="py-2.5 px-2">Extra Exp</th>
                    <th className="py-2.5 px-2">Monthly Exp</th>
                    <th className="py-2.5 px-2">Salary</th>
                    <th className="py-2.5 px-2 text-white print:text-black">
                      Tot Income
                    </th>
                    <th className="py-2.5 px-2 text-red-400 print:text-black">
                      Tot Expense
                    </th>
                    <th className="py-2.5 px-2 text-[#faedcd] print:text-black">
                      Net P/L
                    </th>
                    <th className="py-2.5 px-2.5">Cash Bal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#242424] print:divide-neutral-300">
                  {data.rows.map((r) => (
                    <tr
                      key={r.date}
                      className="hover:bg-[#222222]/60 print:hover:bg-transparent"
                    >
                      <td className="py-2 px-2.5 text-left font-bold text-white sticky left-0 bg-[#1c1c1c] print:bg-white print:text-black">
                        {r.dayLabel}
                      </td>
                      <td className="py-2 px-2 text-neutral-300 print:text-black">
                        {r.cashSale.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-neutral-300 print:text-black">
                        {r.cardSale.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-neutral-300 print:text-black">
                        {r.fawranSale.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-neutral-300 print:text-black">
                        {r.keetaSale.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 font-bold text-emerald-400 print:text-black">
                        {r.totalSale.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-neutral-400 print:text-black">
                        {r.breakfastSale.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-neutral-400 print:text-black">
                        {r.lunchSale.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-neutral-400 print:text-black">
                        {r.eveningTeaSale.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-neutral-400 print:text-black">
                        {r.dinnerSale.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-emerald-300 print:text-black">
                        {r.otherIncome.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-amber-300 print:text-black">
                        {r.dailyPurchase.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-amber-300 print:text-black">
                        {r.extraExpense.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-blue-300 print:text-black">
                        {r.monthlyExpense.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-purple-300 print:text-black">
                        {r.salary.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 font-bold text-white print:text-black">
                        {r.totalIncome.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 font-bold text-red-400 print:text-black">
                        {r.totalExpense.toFixed(2)}
                      </td>
                      <td
                        className={`py-2 px-2 font-bold ${
                          r.netProfit >= 0
                            ? "text-[#faedcd] print:text-black"
                            : "text-red-400"
                        }`}
                      >
                        {r.netProfit.toFixed(2)}
                      </td>
                      <td className="py-2 px-2.5 text-neutral-300 print:text-black">
                        {r.cashBalance.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-[#151515] border-t-2 border-[#383838] font-black text-white print:bg-neutral-200 print:text-black print:border-black">
                    <td className="py-2.5 px-2.5 text-left sticky left-0 bg-[#151515] print:bg-neutral-200">
                      TOTAL
                    </td>
                    <td className="py-2.5 px-2">
                      {data.totals.cashSale.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2">
                      {data.totals.cardSale.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2">
                      {data.totals.fawranSale.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2">
                      {data.totals.keetaSale.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2 text-emerald-400 print:text-black">
                      {data.totals.totalSale.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2">
                      {data.totals.breakfastSale.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2">
                      {data.totals.lunchSale.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2">
                      {data.totals.eveningTeaSale.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2">
                      {data.totals.dinnerSale.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2 text-emerald-300 print:text-black">
                      {data.totals.otherIncome.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2">
                      {data.totals.dailyPurchase.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2">
                      {data.totals.extraExpense.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2">
                      {data.totals.monthlyExpense.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2">
                      {data.totals.salary.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2">
                      {data.totals.totalIncome.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2 text-red-400 print:text-black">
                      {data.totals.totalExpense.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2 text-[#faedcd] print:text-black">
                      {data.totals.netProfit.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2.5">
                      {data.totals.cashBalance.toFixed(2)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

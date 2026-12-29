import React from "react";
import Link from "next/link";
import {
  TrendingUp,
  ShoppingCart,
  Truck,
  Wallet,
  Utensils,
  BarChart3,
  ArrowRight,
  PlusCircle,
  FileSpreadsheet,
} from "lucide-react";
import prisma from "@/lib/db/prisma";
import { getActiveBranch, getSessionUser } from "@/lib/auth";
import { computeLiveBalances } from "@/lib/balances";
import { generateFinancialReport, resolveReportBounds } from "@/lib/reports";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  ORDER_TYPE_LABELS,
  PURCHASE_CATEGORY_LABELS,
} from "@/lib/format";
import { LiveTodaySaleTile } from "@/components/erp/LiveTodaySaleTile";

export const dynamic = "force-dynamic";

export default async function ErpDashboardPage() {
  const session = await getSessionUser();
  const branch = await getActiveBranch(session?.branchId);
  const currency = branch?.currency ?? "QAR";

  const todayBounds = resolveReportBounds({ range: "daily" });
  const weekBounds = resolveReportBounds({ range: "weekly" });

  const [liveStats, todayReport, weekReport, recentOrders, recentPurchases] =
    await Promise.all([
      computeLiveBalances(branch?.id),
      generateFinancialReport(todayBounds),
      generateFinancialReport(weekBounds),
      prisma.order.findMany({
        take: 6,
        orderBy: { createdAt: "desc" },
        include: { items: true },
      }),
      prisma.purchaseBill.findMany({
        take: 5,
        orderBy: [{ billDate: "desc" }, { createdAt: "desc" }],
      }),
    ]);

  const { summary } = todayReport;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-[#202020] via-[#242424] to-[#1c1c1c] border border-[#333333] rounded-[10px] p-5 md:p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-mono font-bold text-[#faedcd] uppercase tracking-wider">
              {branch?.name ?? "Wateen Restaurant"}
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#faedcd]/15 text-[#faedcd] border border-[#faedcd]/30 font-bold">
              {branch?.code ?? "WTN-01"}
            </span>
          </div>
          <h1 className="text-xl md:text-2xl font-black text-white tracking-tight">
            Wateen Restaurant ERP
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Live POS sales, 4-daypart tracking, purchases with camera bill scan, staff loans, and monthly summary.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/erp/pos"
            className="px-4 py-2 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] font-black text-xs flex items-center gap-2 shadow-sm transition-all"
          >
            <ShoppingCart size={15} />
            <span>Launch POS Billing</span>
            <span className="text-[10px] font-mono px-1 py-0.2 bg-[#1c1c1c]/15 rounded">
              F2
            </span>
          </Link>

          <Link
            href="/erp/purchases"
            className="px-4 py-2 rounded-[6px] bg-[#2d2d2d] hover:bg-[#383838] text-white border border-[#444444] font-bold text-xs flex items-center gap-2 transition-all"
          >
            <PlusCircle size={15} className="text-[#faedcd]" />
            <span>Add Purchase Bill</span>
          </Link>
        </div>
      </div>

      {/* Real-Time Today's Sale & Live Balances Tile (#15) */}
      <LiveTodaySaleTile
        initialData={{
          ...liveStats,
          today: {
            ...liveStats.today,
            updatedAt: liveStats.today.updatedAt,
          },
        }}
      />

      {/* Primary KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 md:gap-4">
        <div className="bg-[#1c1c1c] border border-[#2c2c2c] rounded-[8px] p-4 shadow-sm hover:border-[#3d3d3d] transition-colors">
          <div className="flex items-center justify-between text-neutral-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">
              Today&apos;s Income
            </span>
            <TrendingUp size={16} className="text-emerald-400" />
          </div>
          <div className="text-xl md:text-2xl font-black text-emerald-400 font-mono">
            {formatCurrency(summary.totalIncome, currency)}
          </div>
          <div className="text-[10px] text-neutral-500 mt-1">
            Sales + Other Income ({summary.orderCount} bills)
          </div>
        </div>

        <div className="bg-[#1c1c1c] border border-[#2c2c2c] rounded-[8px] p-4 shadow-sm hover:border-[#3d3d3d] transition-colors">
          <div className="flex items-center justify-between text-neutral-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">
              Today&apos;s Purchases
            </span>
            <Truck size={16} className="text-amber-400" />
          </div>
          <div className="text-xl md:text-2xl font-black text-amber-400 font-mono">
            {formatCurrency(summary.totalPurchases, currency)}
          </div>
          <div className="text-[10px] text-neutral-500 mt-1">
            {summary.purchaseCount} purchase bill(s) logged
          </div>
        </div>

        <div className="bg-[#1c1c1c] border border-[#2c2c2c] rounded-[8px] p-4 shadow-sm hover:border-[#3d3d3d] transition-colors">
          <div className="flex items-center justify-between text-neutral-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">
              Expenses &amp; Salaries
            </span>
            <Wallet size={16} className="text-red-400" />
          </div>
          <div className="text-xl md:text-2xl font-black text-red-400 font-mono">
            {formatCurrency(
              summary.totalExpenses + summary.totalSalaries + summary.totalDeductions,
              currency
            )}
          </div>
          <div className="text-[10px] text-neutral-500 mt-1">
            Expenses, payroll &amp; deductions
          </div>
        </div>

        <div className="bg-[#1c1c1c] border border-[#2c2c2c] rounded-[8px] p-4 shadow-sm hover:border-[#3d3d3d] transition-colors">
          <div className="flex items-center justify-between text-neutral-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">
              Net Profit (Today)
            </span>
            <BarChart3 size={16} className="text-[#faedcd]" />
          </div>
          <div
            className={`text-xl md:text-2xl font-black font-mono ${
              summary.netProfit >= 0 ? "text-[#faedcd]" : "text-red-400"
            }`}
          >
            {formatCurrency(summary.netProfit, currency)}
          </div>
          <div className="text-[10px] text-neutral-500 mt-1">
            Margin: {summary.profitMarginPct}% • Income − Outflow
          </div>
        </div>
      </div>

      {/* Fast Action Shortcuts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Link
          href="/erp/reports/monthly-summary"
          className="p-3.5 rounded-[8px] bg-[#202020] border border-[#2e2e2e] hover:border-[#faedcd] hover:bg-[#252525] transition-all flex items-center gap-3 group"
        >
          <div className="w-9 h-9 rounded-full bg-[#faedcd]/10 text-[#faedcd] flex items-center justify-center shrink-0 group-hover:bg-[#faedcd] group-hover:text-[#1c1c1c] transition-colors">
            <FileSpreadsheet size={17} />
          </div>
          <div>
            <span className="text-xs font-bold text-white block">
              Monthly Summary
            </span>
            <span className="text-[10px] text-neutral-400">
              Wateen daily sheet &amp; Excel
            </span>
          </div>
        </Link>

        <Link
          href="/erp/menu/items"
          className="p-3.5 rounded-[8px] bg-[#202020] border border-[#2e2e2e] hover:border-[#faedcd] hover:bg-[#252525] transition-all flex items-center gap-3 group"
        >
          <div className="w-9 h-9 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0 group-hover:bg-emerald-500 group-hover:text-white transition-colors">
            <Utensils size={17} />
          </div>
          <div>
            <span className="text-xs font-bold text-white block">
              Menu Items (308)
            </span>
            <span className="text-[10px] text-neutral-400">
              Dishes, photos &amp; pricing
            </span>
          </div>
        </Link>

        <Link
          href="/erp/purchases"
          className="p-3.5 rounded-[8px] bg-[#202020] border border-[#2e2e2e] hover:border-[#faedcd] hover:bg-[#252525] transition-all flex items-center gap-3 group"
        >
          <div className="w-9 h-9 rounded-full bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0 group-hover:bg-amber-500 group-hover:text-white transition-colors">
            <Truck size={17} />
          </div>
          <div>
            <span className="text-xs font-bold text-white block">
              Purchases &amp; Scan
            </span>
            <span className="text-[10px] text-neutral-400">
              Camera bills &amp; ZIP export
            </span>
          </div>
        </Link>

        <Link
          href="/erp/payroll"
          className="p-3.5 rounded-[8px] bg-[#202020] border border-[#2e2e2e] hover:border-[#faedcd] hover:bg-[#252525] transition-all flex items-center gap-3 group"
        >
          <div className="w-9 h-9 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center shrink-0 group-hover:bg-blue-500 group-hover:text-white transition-colors">
            <BarChart3 size={17} />
          </div>
          <div>
            <span className="text-xs font-bold text-white block">
              Payroll &amp; Loans
            </span>
            <span className="text-[10px] text-neutral-400">
              Salary, advances &amp; ledger
            </span>
          </div>
        </Link>
      </div>

      {/* Live Overview Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#2a2a2a]">
            <div>
              <h2 className="text-sm font-bold text-white">
                Recent POS Orders &amp; Bills
              </h2>
              <p className="text-[11px] text-neutral-400">
                Latest Dining, Takeaway, and Delivery bills
              </p>
            </div>
            <Link
              href="/erp/orders"
              className="text-xs font-bold text-[#faedcd] hover:underline flex items-center gap-1"
            >
              <span>All Orders</span>
              <ArrowRight size={12} />
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <div className="py-8 text-center text-xs text-neutral-500">
              No orders recorded yet. Launch POS Billing to create the first order.
            </div>
          ) : (
            <div className="divide-y divide-[#242424]">
              {recentOrders.map((order) => (
                <div
                  key={order.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#faedcd]">
                        {order.orderNumber}
                      </span>
                      <span className="px-1.5 py-0.2 rounded bg-[#242424] text-[10px] text-neutral-300">
                        {ORDER_TYPE_LABELS[order.orderType] || order.orderType}
                      </span>
                      <span className="px-1.5 py-0.2 rounded bg-[#181818] border border-[#2e2e2e] text-[10px] font-mono text-neutral-400">
                        {order.paymentMethod}
                      </span>
                    </div>
                    <div className="text-[11px] text-neutral-400 truncate mt-0.5">
                      {order.items
                        .map((it) => `${it.quantity}x ${it.itemName}`)
                        .join(", ")}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono font-bold text-emerald-400">
                      {formatCurrency(Number(order.total), currency)}
                    </div>
                    <div className="text-[10px] font-mono text-neutral-500">
                      {formatDateTime(order.createdAt)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-5 shadow-sm space-y-3">
          <div className="border-b border-[#2a2a2a] pb-2 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#faedcd] block">
                7-Day Performance
              </span>
              <span className="font-bold text-white text-sm">
                Top Selling Dishes
              </span>
            </div>
            <Link
              href="/erp/reports"
              className="text-[11px] font-bold text-[#faedcd] hover:underline"
            >
              Details
            </Link>
          </div>

          {weekReport.topDishes.length === 0 ? (
            <div className="py-6 text-center text-xs text-neutral-500">
              No dish sales in the last 7 days.
            </div>
          ) : (
            <div className="space-y-2">
              {weekReport.topDishes.slice(0, 6).map((dish, idx) => (
                <div
                  key={dish.name}
                  className="p-2.5 rounded-[6px] bg-[#171717] border border-[#262626] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">
                      <span className="font-mono text-[#faedcd] mr-1.5">
                        #{idx + 1}
                      </span>
                      {dish.name}
                    </div>
                    <div className="text-[10px] text-neutral-400">
                      {dish.category} • {dish.quantity} sold
                    </div>
                  </div>
                  <span className="font-mono font-bold text-emerald-400 shrink-0">
                    {formatCurrency(dish.revenue, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Shop Purchase Bills */}
      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between pb-3 border-b border-[#2a2a2a]">
          <div>
            <h2 className="text-sm font-bold text-white">
              Recent Shop Purchase Bills
            </h2>
            <p className="text-[11px] text-neutral-400">
              Latest kitchen stock, vegetables, meat, and dry store invoices
            </p>
          </div>
          <Link
            href="/erp/purchases"
            className="text-xs font-bold text-[#faedcd] hover:underline flex items-center gap-1"
          >
            <span>Manage Purchases</span>
            <ArrowRight size={12} />
          </Link>
        </div>

        {recentPurchases.length === 0 ? (
          <div className="py-6 text-center text-xs text-neutral-500">
            No purchase bills logged yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentPurchases.map((bill) => (
              <div
                key={bill.id}
                className="p-3 rounded-[6px] bg-[#171717] border border-[#262626] flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-mono font-bold text-[#faedcd]">
                    {bill.billNumber}
                  </div>
                  <div className="font-semibold text-white truncate">
                    {bill.supplierName || "Walk-in Vendor"}
                  </div>
                  <div className="text-[10px] text-neutral-500">
                    {PURCHASE_CATEGORY_LABELS[bill.category] || bill.category} •{" "}
                    {formatDate(bill.billDate)}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono font-bold text-amber-400">
                    {formatCurrency(Number(bill.totalAmount), currency)}
                  </div>
                  <span
                    className={`text-[9px] font-mono font-bold px-1.5 py-0.2 rounded ${
                      bill.paymentStatus === "PAID"
                        ? "bg-emerald-500/10 text-emerald-400"
                        : "bg-red-500/10 text-red-400"
                    }`}
                  >
                    {bill.paymentStatus}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

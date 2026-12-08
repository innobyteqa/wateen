"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Receipt, Search, Printer, Trash2 } from "lucide-react";
import {
  formatCurrency,
  formatDateTime,
  ORDER_STATUS_LABELS,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/format";
import { PrintableOrder, ReceiptModal } from "@/components/erp/ReceiptModal";

export default function OrdersPage() {
  const [orders, setOrders] = useState<PrintableOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [orderType, setOrderType] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<PrintableOrder | null>(
    null
  );

  const loadOrders = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (orderType) qs.set("orderType", orderType);
      if (statusFilter) qs.set("status", statusFilter);
      if (fromDate) qs.set("from", fromDate);
      if (toDate) qs.set("to", toDate);

      const res = await fetch(`/api/erp/orders?${qs.toString()}`);
      const data = await res.json();
      setOrders(data.orders || []);
    } finally {
      setLoading(false);
    }
  }, [search, orderType, statusFilter, fromDate, toDate]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const totalRevenue = useMemo(
    () =>
      orders
        .filter((o) => o.status !== "CANCELLED")
        .reduce((sum, o) => sum + o.total, 0),
    [orders]
  );

  async function updateOrderStatus(orderId: string, newStatus: string) {
    await fetch(`/api/erp/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    await loadOrders();
  }

  async function deleteOrder(order: PrintableOrder) {
    if (!confirm(`Delete order ${order.orderNumber}?`)) return;
    await fetch(`/api/erp/orders/${order.id}`, { method: "DELETE" });
    await loadOrders();
  }

  return (
    <div className="space-y-5">
      <div className="border-b border-[#2a2a2a] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
            <Receipt size={20} className="text-emerald-400" />
            <span>Orders &amp; Bills History</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-0.5">
            Search POS orders, update kitchen/bill status, and reprint thermal/A4 receipts.
          </p>
        </div>
        <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[6px] px-4 py-2 text-right">
          <span className="text-[10px] font-mono uppercase text-neutral-400 block">
            Filtered Revenue ({orders.length} orders)
          </span>
          <span className="text-base font-mono font-black text-emerald-400">
            {formatCurrency(totalRevenue)}
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 print:hidden">
        <div className="relative lg:col-span-2">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, table, customer..."
            className="w-full pl-9 pr-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] focus:border-[#faedcd] focus:outline-none text-xs text-white"
          />
        </div>
        <select
          value={orderType}
          onChange={(e) => setOrderType(e.target.value)}
          className="px-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-xs text-white"
        >
          <option value="">All Order Types</option>
          {Object.entries(ORDER_TYPE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-xs text-white"
        >
          <option value="">All Statuses</option>
          {Object.entries(ORDER_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full px-2 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-[11px] font-mono text-white"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full px-2 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-[11px] font-mono text-white"
          />
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] overflow-hidden print:hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#161616] border-b border-[#2a2a2a] text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                <th className="py-3 px-4">Order # / Time</th>
                <th className="py-3 px-4">Type &amp; Customer</th>
                <th className="py-3 px-4">Items</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242424] text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-500">
                    Loading orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-500">
                    No orders found.
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr
                    key={order.id}
                    className="hover:bg-[#222222]/60 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-mono font-bold text-[#faedcd]">
                        {order.orderNumber}
                      </div>
                      <div className="text-[11px] font-mono text-neutral-400">
                        {formatDateTime(order.createdAt)}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-white">
                        {ORDER_TYPE_LABELS[order.orderType] || order.orderType}
                        {order.tableNumber ? ` • ${order.tableNumber}` : ""}
                      </div>
                      {order.customerName && (
                        <div className="text-[11px] text-neutral-400">
                          {order.customerName}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-neutral-300">
                      <div className="max-w-xs truncate">
                        {order.items
                          .map((it) => `${it.quantity}x ${it.itemName}`)
                          .join(", ")}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-neutral-300">
                      {PAYMENT_METHOD_LABELS[order.paymentMethod] ||
                        order.paymentMethod}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={order.status}
                        onChange={(e) =>
                          updateOrderStatus(order.id, e.target.value)
                        }
                        className={`px-2 py-1 rounded text-[10px] font-mono font-bold border bg-[#141414] cursor-pointer ${
                          order.status === "COMPLETED"
                            ? "text-emerald-400 border-emerald-500/30"
                            : order.status === "CANCELLED"
                            ? "text-red-400 border-red-500/30"
                            : "text-amber-400 border-amber-500/30"
                        }`}
                      >
                        {Object.entries(ORDER_STATUS_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-emerald-400">
                      {formatCurrency(order.total)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="px-2.5 py-1 rounded bg-[#242424] hover:bg-[#303030] text-[#faedcd] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Printer size={12} />
                          <span>Receipt</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteOrder(order)}
                          className="p-1.5 rounded bg-[#242424] hover:bg-red-500/15 hover:text-red-400 text-neutral-400 cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ReceiptModal
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
      />
    </div>
  );
}

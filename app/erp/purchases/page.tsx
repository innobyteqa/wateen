"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Truck,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
} from "lucide-react";
import {
  formatCurrency,
  formatDate,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PURCHASE_CATEGORY_LABELS,
  toInputDate,
} from "@/lib/format";

interface Supplier {
  id: string;
  name: string;
}

interface BillItem {
  id?: string;
  itemName: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalPrice?: number;
}

interface PurchaseBill {
  id: string;
  billNumber: string;
  billDate: string;
  category: string;
  supplierId: string | null;
  supplierName: string | null;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paymentStatus: string;
  paymentMethod: string;
  receiptUrl: string | null;
  notes: string | null;
  items: BillItem[];
}

const UNITS = ["kg", "g", "ltr", "ml", "pcs", "box", "bag", "tray"];

export default function PurchasesPage() {
  const [bills, setBills] = useState<PurchaseBill[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PurchaseBill | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [entryMode, setEntryMode] = useState<"ITEMIZED" | "QUICK">("ITEMIZED");
  const [quickSupplierMode, setQuickSupplierMode] = useState(false);

  const [form, setForm] = useState({
    billNumber: "",
    billDate: toInputDate(),
    category: "VEGETABLES",
    supplierId: "",
    supplierName: "",
    subtotal: "",
    taxAmount: "0",
    paymentStatus: "PAID",
    paymentMethod: "CASH",
    receiptUrl: "",
    notes: "",
  });

  const [lineItems, setLineItems] = useState<
    Array<{ itemName: string; quantity: string; unit: string; unitPrice: string }>
  >([{ itemName: "", quantity: "1", unit: "kg", unitPrice: "" }]);

  const loadData = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (fromDate) qs.set("from", fromDate);
      if (toDate) qs.set("to", toDate);
      if (categoryFilter) qs.set("category", categoryFilter);
      if (supplierFilter) qs.set("supplierId", supplierFilter);
      if (statusFilter) qs.set("paymentStatus", statusFilter);
      if (search.trim()) qs.set("search", search.trim());

      const [billRes, supRes] = await Promise.all([
        fetch(`/api/erp/purchases?${qs.toString()}`),
        fetch("/api/erp/suppliers"),
      ]);
      const [billData, supData] = await Promise.all([
        billRes.json(),
        supRes.json(),
      ]);
      setBills(billData.bills || []);
      setSuppliers(supData.suppliers || []);
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, categoryFilter, supplierFilter, statusFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const summary = useMemo(() => {
    let total = 0;
    let paid = 0;
    let unpaid = 0;
    for (const b of bills) {
      total += b.totalAmount;
      if (b.paymentStatus === "PAID") paid += b.totalAmount;
      else unpaid += b.totalAmount;
    }
    return { total, paid, unpaid, count: bills.length };
  }, [bills]);

  const itemizedSubtotal = useMemo(() => {
    return lineItems.reduce((sum, line) => {
      const q = Number(line.quantity || 0);
      const p = Number(line.unitPrice || 0);
      return sum + q * p;
    }, 0);
  }, [lineItems]);

  const computedTotal = useMemo(() => {
    const sub =
      entryMode === "ITEMIZED" ? itemizedSubtotal : Number(form.subtotal || 0);
    const tax = Number(form.taxAmount || 0);
    return sub + tax;
  }, [entryMode, itemizedSubtotal, form.subtotal, form.taxAmount]);

  function openNewModal() {
    setEditing(null);
    setEntryMode("ITEMIZED");
    setQuickSupplierMode(false);
    setForm({
      billNumber: "",
      billDate: toInputDate(),
      category: "VEGETABLES",
      supplierId: suppliers[0]?.id || "",
      supplierName: "",
      subtotal: "",
      taxAmount: "0",
      paymentStatus: "PAID",
      paymentMethod: "CASH",
      receiptUrl: "",
      notes: "",
    });
    setLineItems([{ itemName: "", quantity: "1", unit: "kg", unitPrice: "" }]);
    setError("");
    setModalOpen(true);
  }

  function openEditModal(bill: PurchaseBill) {
    setEditing(bill);
    const hasItems = bill.items && bill.items.length > 0;
    setEntryMode(hasItems ? "ITEMIZED" : "QUICK");
    setQuickSupplierMode(!bill.supplierId && Boolean(bill.supplierName));
    setForm({
      billNumber: bill.billNumber,
      billDate: toInputDate(new Date(bill.billDate)),
      category: bill.category,
      supplierId: bill.supplierId || "",
      supplierName: bill.supplierName || "",
      subtotal: String(bill.subtotal),
      taxAmount: String(bill.taxAmount),
      paymentStatus: bill.paymentStatus,
      paymentMethod: bill.paymentMethod,
      receiptUrl: bill.receiptUrl || "",
      notes: bill.notes || "",
    });
    setLineItems(
      hasItems
        ? bill.items.map((it) => ({
            itemName: it.itemName,
            quantity: String(it.quantity),
            unit: it.unit,
            unitPrice: String(it.unitPrice),
          }))
        : [{ itemName: "", quantity: "1", unit: "kg", unitPrice: "" }]
    );
    setError("");
    setModalOpen(true);
  }

  async function saveBill(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const cleanedItems =
        entryMode === "ITEMIZED"
          ? lineItems
              .filter((l) => l.itemName.trim() !== "")
              .map((l) => ({
                itemName: l.itemName.trim(),
                quantity: Number(l.quantity || 1),
                unit: l.unit || "kg",
                unitPrice: Number(l.unitPrice || 0),
              }))
          : [];

      if (entryMode === "ITEMIZED" && cleanedItems.length === 0) {
        setError("Add at least one purchase item or switch to Quick Single-Total mode.");
        setSaving(false);
        return;
      }

      const payload = {
        billNumber: form.billNumber.trim() || null,
        billDate: form.billDate,
        category: form.category,
        supplierId: quickSupplierMode ? null : form.supplierId || null,
        supplierName: quickSupplierMode ? form.supplierName : null,
        quickAddSupplier: quickSupplierMode && !editing,
        subtotal:
          entryMode === "QUICK" ? Number(form.subtotal || 0) : itemizedSubtotal,
        taxAmount: Number(form.taxAmount || 0),
        paymentStatus: form.paymentStatus,
        paymentMethod: form.paymentMethod,
        receiptUrl: form.receiptUrl || null,
        notes: form.notes || null,
        items: cleanedItems,
      };

      const url = editing
        ? `/api/erp/purchases/${editing.id}`
        : "/api/erp/purchases";
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save purchase bill");
        return;
      }
      setModalOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  async function markAsPaid(bill: PurchaseBill) {
    await fetch(`/api/erp/purchases/${bill.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentStatus: "PAID" }),
    });
    await loadData();
  }

  async function deleteBill(bill: PurchaseBill) {
    if (!confirm(`Delete purchase bill "${bill.billNumber}"?`)) return;
    await fetch(`/api/erp/purchases/${bill.id}`, { method: "DELETE" });
    await loadData();
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="border-b border-[#2a2a2a] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
            <Truck size={20} className="text-amber-400" />
            <span>Shop Purchases &amp; Bills</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-0.5">
            Record vegetable, meat, spice, dairy, and packaging invoices with itemized lines or single-total entry.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="px-4 py-2 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] font-black text-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
        >
          <Plus size={14} />
          <span>New Purchase Bill</span>
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
            Filtered Bills
          </span>
          <span className="text-xl font-black font-mono text-white mt-1 block">
            {summary.count}
          </span>
        </div>
        <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
            Total Purchases
          </span>
          <span className="text-xl font-black font-mono text-amber-400 mt-1 block">
            {formatCurrency(summary.total)}
          </span>
        </div>
        <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
            Paid Bills
          </span>
          <span className="text-xl font-black font-mono text-emerald-400 mt-1 block">
            {formatCurrency(summary.paid)}
          </span>
        </div>
        <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
            Unpaid / Due
          </span>
          <span className="text-xl font-black font-mono text-red-400 mt-1 block">
            {formatCurrency(summary.unpaid)}
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative lg:col-span-2">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search bill #, supplier, notes..."
            className="w-full pl-9 pr-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] focus:border-[#faedcd] focus:outline-none text-xs text-white"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-xs text-white"
        >
          <option value="">All Categories</option>
          {Object.entries(PURCHASE_CATEGORY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          value={supplierFilter}
          onChange={(e) => setSupplierFilter(e.target.value)}
          className="px-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-xs text-white"
        >
          <option value="">All Suppliers</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-xs text-white"
        >
          <option value="">All Statuses</option>
          {Object.entries(PAYMENT_STATUS_LABELS).map(([k, v]) => (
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
            title="From Date"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full px-2 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-[11px] font-mono text-white"
            title="To Date"
          />
        </div>
      </div>

      {/* Purchase Bills Table */}
      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#161616] border-b border-[#2a2a2a] text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                <th className="py-3 px-4">Bill # / Date</th>
                <th className="py-3 px-4">Supplier</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Items</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242424] text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-500">
                    Loading purchase bills...
                  </td>
                </tr>
              ) : bills.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-500">
                    No purchase bills recorded for these filters.
                  </td>
                </tr>
              ) : (
                bills.map((bill) => {
                  const expanded = expandedId === bill.id;
                  return (
                    <React.Fragment key={bill.id}>
                      <tr className="hover:bg-[#222222]/60 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-mono font-bold text-[#faedcd]">
                            {bill.billNumber}
                          </div>
                          <div className="text-[11px] font-mono text-neutral-400">
                            {formatDate(bill.billDate)}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-white">
                            {bill.supplierName || "Walk-in / Market Vendor"}
                          </div>
                          {bill.notes && (
                            <div className="text-[11px] text-neutral-500 truncate max-w-[200px]">
                              {bill.notes}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded bg-[#242424] border border-[#333333] text-[11px] text-neutral-200">
                            {PURCHASE_CATEGORY_LABELS[bill.category] || bill.category}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {bill.items.length > 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedId(expanded ? null : bill.id)
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-mono text-[#faedcd] hover:underline cursor-pointer"
                            >
                              <span>{bill.items.length} line(s)</span>
                              {expanded ? (
                                <ChevronUp size={12} />
                              ) : (
                                <ChevronDown size={12} />
                              )}
                            </button>
                          ) : (
                            <span className="text-[11px] text-neutral-500">
                              Single Total
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                                bill.paymentStatus === "PAID"
                                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                                  : bill.paymentStatus === "UNPAID"
                                  ? "bg-red-500/10 text-red-400 border-red-500/30"
                                  : "bg-amber-500/10 text-amber-400 border-amber-500/30"
                              }`}
                            >
                              {bill.paymentStatus}
                            </span>
                            <span className="text-[10px] text-neutral-400">
                              {PAYMENT_METHOD_LABELS[bill.paymentMethod] ||
                                bill.paymentMethod}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-amber-400">
                          {formatCurrency(bill.totalAmount)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            {bill.receiptUrl && (
                              <a
                                href={bill.receiptUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 rounded bg-[#242424] hover:bg-[#303030] text-neutral-300"
                                title="View Receipt"
                              >
                                <ExternalLink size={12} />
                              </a>
                            )}
                            {bill.paymentStatus !== "PAID" && (
                              <button
                                type="button"
                                onClick={() => markAsPaid(bill)}
                                className="px-2 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                                title="Mark as Paid"
                              >
                                <CheckCircle2 size={11} />
                                <span>Mark Paid</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditModal(bill)}
                              className="p-1.5 rounded bg-[#242424] hover:bg-[#303030] text-neutral-300 cursor-pointer"
                              title="Edit Bill"
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteBill(bill)}
                              className="p-1.5 rounded bg-[#242424] hover:bg-red-500/15 hover:text-red-400 text-neutral-400 cursor-pointer"
                              title="Delete Bill"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {expanded && bill.items.length > 0 && (
                        <tr className="bg-[#151515]">
                          <td colSpan={7} className="px-6 py-3">
                            <div className="border border-[#2a2a2a] rounded-[6px] overflow-hidden">
                              <table className="w-full text-[11px]">
                                <thead>
                                  <tr className="bg-[#1b1b1b] text-neutral-400 font-mono uppercase">
                                    <th className="py-2 px-3 text-left">Item</th>
                                    <th className="py-2 px-3 text-right">Qty</th>
                                    <th className="py-2 px-3 text-right">Unit Price</th>
                                    <th className="py-2 px-3 text-right">Line Total</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#242424]">
                                  {bill.items.map((it, idx) => (
                                    <tr key={it.id || idx}>
                                      <td className="py-1.5 px-3 text-neutral-200">
                                        {it.itemName}
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono text-neutral-300">
                                        {it.quantity} {it.unit}
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono text-neutral-400">
                                        {formatCurrency(it.unitPrice)}
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono font-bold text-white">
                                        {formatCurrency(
                                          it.totalPrice ?? it.quantity * it.unitPrice
                                        )}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Purchase Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-[#202020] border border-[#333333] rounded-[10px] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-3.5 border-b border-[#2e2e2e] flex items-center justify-between shrink-0">
              <h3 className="text-sm font-black text-white">
                {editing ? "Edit Purchase Bill" : "New Shop Purchase & Bill"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded hover:bg-[#2c2c2c] text-neutral-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form
              onSubmit={saveBill}
              className="p-5 space-y-4 overflow-y-auto flex-1"
            >
              {error && (
                <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Bill Number (optional)
                  </label>
                  <input
                    type="text"
                    value={form.billNumber}
                    onChange={(e) =>
                      setForm({ ...form, billNumber: e.target.value })
                    }
                    placeholder="Auto-generated if blank"
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Bill Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.billDate}
                    onChange={(e) =>
                      setForm({ ...form, billDate: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Purchase Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                  >
                    {Object.entries(PURCHASE_CATEGORY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Supplier Selector / Quick Add */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                    Supplier / Vendor
                  </label>
                  <button
                    type="button"
                    onClick={() => setQuickSupplierMode(!quickSupplierMode)}
                    className="text-[11px] font-bold text-[#faedcd] hover:underline cursor-pointer"
                  >
                    {quickSupplierMode
                      ? "Select Existing Supplier"
                      : "+ Quick Add New Supplier"}
                  </button>
                </div>
                {quickSupplierMode ? (
                  <input
                    type="text"
                    value={form.supplierName}
                    onChange={(e) =>
                      setForm({ ...form, supplierName: e.target.value })
                    }
                    placeholder="Enter new vendor / supplier name"
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs text-white"
                  />
                ) : (
                  <select
                    value={form.supplierId}
                    onChange={(e) =>
                      setForm({ ...form, supplierId: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                  >
                    <option value="">Walk-in / Unlisted Vendor</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Entry Mode Toggle */}
              <div className="flex items-center justify-between pt-2 border-t border-[#2e2e2e]">
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                  Bill Items
                </span>
                <div className="inline-flex rounded-[6px] bg-[#141414] p-0.5 border border-[#2e2e2e]">
                  <button
                    type="button"
                    onClick={() => setEntryMode("ITEMIZED")}
                    className={`px-3 py-1 rounded-[5px] text-[11px] font-bold cursor-pointer ${
                      entryMode === "ITEMIZED"
                        ? "bg-[#faedcd] text-[#1c1c1c]"
                        : "text-neutral-400"
                    }`}
                  >
                    Itemized Lines
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryMode("QUICK")}
                    className={`px-3 py-1 rounded-[5px] text-[11px] font-bold cursor-pointer ${
                      entryMode === "QUICK"
                        ? "bg-[#faedcd] text-[#1c1c1c]"
                        : "text-neutral-400"
                    }`}
                  >
                    Quick Single Total
                  </button>
                </div>
              </div>

              {entryMode === "ITEMIZED" ? (
                <div className="space-y-2">
                  {lineItems.map((line, idx) => {
                    const lineTotal =
                      Number(line.quantity || 0) * Number(line.unitPrice || 0);
                    return (
                      <div
                        key={idx}
                        className="grid grid-cols-12 gap-2 items-center bg-[#161616] p-2 rounded-[6px] border border-[#282828]"
                      >
                        <input
                          type="text"
                          placeholder="Item (e.g. Tomatoes)"
                          value={line.itemName}
                          onChange={(e) => {
                            const next = [...lineItems];
                            next[idx].itemName = e.target.value;
                            setLineItems(next);
                          }}
                          className="col-span-4 px-2.5 py-1.5 rounded bg-[#111111] border border-[#2e2e2e] text-xs text-white"
                        />
                        <input
                          type="number"
                          step="0.001"
                          min="0"
                          placeholder="Qty"
                          value={line.quantity}
                          onChange={(e) => {
                            const next = [...lineItems];
                            next[idx].quantity = e.target.value;
                            setLineItems(next);
                          }}
                          className="col-span-2 px-2 py-1.5 rounded bg-[#111111] border border-[#2e2e2e] text-xs font-mono text-white"
                        />
                        <select
                          value={line.unit}
                          onChange={(e) => {
                            const next = [...lineItems];
                            next[idx].unit = e.target.value;
                            setLineItems(next);
                          }}
                          className="col-span-2 px-2 py-1.5 rounded bg-[#111111] border border-[#2e2e2e] text-xs text-white"
                        >
                          {UNITS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Unit Price"
                          value={line.unitPrice}
                          onChange={(e) => {
                            const next = [...lineItems];
                            next[idx].unitPrice = e.target.value;
                            setLineItems(next);
                          }}
                          className="col-span-2 px-2 py-1.5 rounded bg-[#111111] border border-[#2e2e2e] text-xs font-mono text-white"
                        />
                        <div className="col-span-2 flex items-center justify-end gap-1.5">
                          <span className="text-[11px] font-mono font-bold text-[#faedcd]">
                            {lineTotal.toFixed(2)}
                          </span>
                          {lineItems.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setLineItems(lineItems.filter((_, i) => i !== idx))
                              }
                              className="p-1 text-neutral-500 hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() =>
                      setLineItems([
                        ...lineItems,
                        { itemName: "", quantity: "1", unit: "kg", unitPrice: "" },
                      ])
                    }
                    className="text-xs font-bold text-[#faedcd] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>Add Line Item</span>
                  </button>
                </div>
              ) : (
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Bill Subtotal (QAR) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={form.subtotal}
                    onChange={(e) =>
                      setForm({ ...form, subtotal: e.target.value })
                    }
                    placeholder="0.00"
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs font-mono text-white"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#2e2e2e]">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Tax Amount (QAR)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.taxAmount}
                    onChange={(e) =>
                      setForm({ ...form, taxAmount: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Payment Method
                  </label>
                  <select
                    value={form.paymentMethod}
                    onChange={(e) =>
                      setForm({ ...form, paymentMethod: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                  >
                    <option value="CASH">Cash</option>
                    <option value="CARD">Card</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="ONLINE">Online</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Payment Status
                  </label>
                  <select
                    value={form.paymentStatus}
                    onChange={(e) =>
                      setForm({ ...form, paymentStatus: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                  >
                    <option value="PAID">Paid</option>
                    <option value="UNPAID">Unpaid</option>
                    <option value="PARTIAL">Partial</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Receipt / Attachment URL
                  </label>
                  <input
                    type="text"
                    value={form.receiptUrl}
                    onChange={(e) =>
                      setForm({ ...form, receiptUrl: e.target.value })
                    }
                    placeholder="https://... (optional)"
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Notes
                  </label>
                  <input
                    type="text"
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Delivery / bill remarks..."
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#2e2e2e]">
                <div>
                  <span className="text-[10px] font-mono uppercase text-neutral-400 block">
                    Total Bill Amount
                  </span>
                  <span className="text-lg font-black font-mono text-[#faedcd]">
                    {formatCurrency(computedTotal)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-[6px] bg-[#2a2a2a] text-xs font-bold text-neutral-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check size={14} />
                    <span>{saving ? "Saving..." : "Save Purchase Bill"}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

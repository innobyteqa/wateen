"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Wallet,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Check,
} from "lucide-react";
import {
  EXPENSE_CATEGORY_LABELS,
  formatCurrency,
  formatDate,
  PAYMENT_METHOD_LABELS,
  toInputDate,
} from "@/lib/format";

interface Expense {
  id: string;
  title: string;
  category: string;
  amount: number;
  expenseDate: string;
  paymentMethod: string;
  referenceNo: string | null;
  notes: string | null;
}

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    title: "",
    category: "GAS_FUEL",
    amount: "",
    expenseDate: toInputDate(),
    paymentMethod: "CASH",
    referenceNo: "",
    notes: "",
  });

  const loadExpenses = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (fromDate) qs.set("from", fromDate);
      if (toDate) qs.set("to", toDate);
      if (categoryFilter) qs.set("category", categoryFilter);
      if (search.trim()) qs.set("search", search.trim());

      const res = await fetch(`/api/erp/expenses?${qs.toString()}`);
      const data = await res.json();
      setExpenses(data.expenses || []);
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, categoryFilter, search]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const totalAmount = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amount, 0),
    [expenses]
  );

  const byCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of expenses) {
      map[e.category] = (map[e.category] || 0) + e.amount;
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  function openNew() {
    setEditing(null);
    setForm({
      title: "",
      category: "GAS_FUEL",
      amount: "",
      expenseDate: toInputDate(),
      paymentMethod: "CASH",
      referenceNo: "",
      notes: "",
    });
    setError("");
    setModalOpen(true);
  }

  function openEdit(exp: Expense) {
    setEditing(exp);
    setForm({
      title: exp.title,
      category: exp.category,
      amount: String(exp.amount),
      expenseDate: toInputDate(new Date(exp.expenseDate)),
      paymentMethod: exp.paymentMethod,
      referenceNo: exp.referenceNo || "",
      notes: exp.notes || "",
    });
    setError("");
    setModalOpen(true);
  }

  async function saveExpense(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const url = editing
        ? `/api/erp/expenses/${editing.id}`
        : "/api/erp/expenses";
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          category: form.category,
          amount: Number(form.amount),
          expenseDate: form.expenseDate,
          paymentMethod: form.paymentMethod,
          referenceNo: form.referenceNo || null,
          notes: form.notes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save expense");
        return;
      }
      setModalOpen(false);
      await loadExpenses();
    } finally {
      setSaving(false);
    }
  }

  async function deleteExpense(exp: Expense) {
    if (!confirm(`Delete expense "${exp.title}"?`)) return;
    await fetch(`/api/erp/expenses/${exp.id}`, { method: "DELETE" });
    await loadExpenses();
  }

  return (
    <div className="space-y-5">
      <div className="border-b border-[#2a2a2a] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
            <Wallet size={20} className="text-red-400" />
            <span>Daily Operational Expenses</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-0.5">
            Track rent, utilities, LPG cooking gas, staff salaries, maintenance, and delivery overheads.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="px-4 py-2 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] font-black text-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
        >
          <Plus size={14} />
          <span>Add Expense</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
            Total Operational Expenses
          </span>
          <span className="text-2xl font-black font-mono text-red-400 mt-1 block">
            {formatCurrency(totalAmount)}
          </span>
          <span className="text-[11px] text-neutral-500 mt-1 block">
            Across {expenses.length} recorded entries
          </span>
        </div>

        <div className="lg:col-span-2 bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block mb-2">
            Category Breakdown
          </span>
          {byCategory.length === 0 ? (
            <span className="text-xs text-neutral-500">No expenses in current filter.</span>
          ) : (
            <div className="flex flex-wrap gap-2">
              {byCategory.map(([cat, amt]) => (
                <div
                  key={cat}
                  className="px-3 py-1.5 rounded-[6px] bg-[#151515] border border-[#282828] text-xs"
                >
                  <span className="text-neutral-400 mr-2">
                    {EXPENSE_CATEGORY_LABELS[cat] || cat}:
                  </span>
                  <span className="font-mono font-bold text-white">
                    {formatCurrency(amt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, reference #..."
            className="w-full pl-9 pr-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] focus:border-[#faedcd] focus:outline-none text-xs text-white"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-xs text-white"
        >
          <option value="">All Expense Categories</option>
          {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="px-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-xs font-mono text-white"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="px-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-xs font-mono text-white"
        />
      </div>

      {/* Table */}
      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#161616] border-b border-[#2a2a2a] text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Expense Title</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242424] text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-500">
                    Loading expenses...
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-500">
                    No operational expenses found.
                  </td>
                </tr>
              ) : (
                expenses.map((exp) => (
                  <tr
                    key={exp.id}
                    className="hover:bg-[#222222]/60 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-neutral-300">
                      {formatDate(exp.expenseDate)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-white">{exp.title}</div>
                      {exp.notes && (
                        <div className="text-[11px] text-neutral-500">
                          {exp.notes}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-[#242424] border border-[#333333] text-[11px] text-neutral-200">
                        {EXPENSE_CATEGORY_LABELS[exp.category] || exp.category}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-neutral-300">
                      {PAYMENT_METHOD_LABELS[exp.paymentMethod] ||
                        exp.paymentMethod}
                    </td>
                    <td className="py-3 px-4 font-mono text-neutral-400">
                      {exp.referenceNo || "—"}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-red-400">
                      {formatCurrency(exp.amount)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(exp)}
                          className="p-1.5 rounded bg-[#242424] hover:bg-[#303030] text-neutral-300 cursor-pointer"
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteExpense(exp)}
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

      {/* Expense Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#202020] border border-[#333333] rounded-[10px] shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#2e2e2e] flex items-center justify-between">
              <h3 className="text-sm font-black text-white">
                {editing ? "Edit Expense" : "Record Daily Expense"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded hover:bg-[#2c2c2c] text-neutral-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={saveExpense} className="p-5 space-y-3.5">
              {error && (
                <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                  {error}
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                  Expense Title *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. LPG Gas Cylinders, Electricity Bill"
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                  >
                    {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Amount (QAR) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={form.amount}
                    onChange={(e) =>
                      setForm({ ...form, amount: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.expenseDate}
                    onChange={(e) =>
                      setForm({ ...form, expenseDate: e.target.value })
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
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                  Reference Number
                </label>
                <input
                  type="text"
                  value={form.referenceNo}
                  onChange={(e) =>
                    setForm({ ...form, referenceNo: e.target.value })
                  }
                  placeholder="Receipt / voucher ref"
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#2e2e2e]">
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
                  <span>{saving ? "Saving..." : "Save Expense"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

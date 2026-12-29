"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Coins, Plus, Search, Pencil, Trash2, X, Check } from "lucide-react";
import {
  formatCurrency,
  formatDate,
  OTHER_INCOME_SOURCE_LABELS,
  PAYMENT_METHOD_LABELS,
  toInputDate,
} from "@/lib/format";

interface OtherIncome {
  id: string;
  title: string;
  source: string;
  amount: number;
  incomeDate: string;
  paymentMethod: string;
  referenceNo: string | null;
  notes: string | null;
  createdByUserCode?: string | null;
}

export default function OtherIncomePage() {
  const [incomes, setIncomes] = useState<OtherIncome[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OtherIncome | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    title: "",
    source: "MISC",
    amount: "",
    incomeDate: toInputDate(),
    paymentMethod: "CASH",
    referenceNo: "",
    notes: "",
  });

  const loadIncomes = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (fromDate) qs.set("from", fromDate);
      if (toDate) qs.set("to", toDate);
      if (sourceFilter) qs.set("source", sourceFilter);
      if (search.trim()) qs.set("search", search.trim());
      const res = await fetch(`/api/erp/other-income?${qs.toString()}`);
      const data = await res.json();
      setIncomes(data.incomes || []);
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, sourceFilter, search]);

  useEffect(() => {
    loadIncomes();
  }, [loadIncomes]);

  const totalAmount = useMemo(
    () => incomes.reduce((sum, i) => sum + i.amount, 0),
    [incomes]
  );

  function openNew() {
    setEditing(null);
    setForm({
      title: "",
      source: "MISC",
      amount: "",
      incomeDate: toInputDate(),
      paymentMethod: "CASH",
      referenceNo: "",
      notes: "",
    });
    setError("");
    setModalOpen(true);
  }

  function openEdit(inc: OtherIncome) {
    setEditing(inc);
    setForm({
      title: inc.title,
      source: inc.source,
      amount: String(inc.amount),
      incomeDate: toInputDate(new Date(inc.incomeDate)),
      paymentMethod: inc.paymentMethod,
      referenceNo: inc.referenceNo || "",
      notes: inc.notes || "",
    });
    setError("");
    setModalOpen(true);
  }

  async function saveIncome(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const url = editing
        ? `/api/erp/other-income/${editing.id}`
        : "/api/erp/other-income";
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          source: form.source,
          amount: Number(form.amount),
          incomeDate: form.incomeDate,
          paymentMethod: form.paymentMethod,
          referenceNo: form.referenceNo || null,
          notes: form.notes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save other income");
        return;
      }
      setModalOpen(false);
      await loadIncomes();
    } finally {
      setSaving(false);
    }
  }

  async function deleteIncome(inc: OtherIncome) {
    if (!confirm(`Delete other income "${inc.title}"?`)) return;
    await fetch(`/api/erp/other-income/${inc.id}`, { method: "DELETE" });
    await loadIncomes();
  }

  return (
    <div className="space-y-5">
      <div className="border-b border-[#2a2a2a] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
            <Coins size={20} className="text-emerald-400" />
            <span>Other Income</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-0.5">
            Record non-POS income separately (loan recoveries, catering deposits, scrap sales, rebates).
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="px-4 py-2 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] font-black text-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
        >
          <Plus size={14} />
          <span>Add Other Income</span>
        </button>
      </div>

      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 flex items-center justify-between">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
            Total Other Income (Filtered)
          </span>
          <span className="text-2xl font-black font-mono text-emerald-400">
            {formatCurrency(totalAmount)}
          </span>
        </div>
        <span className="text-xs font-mono text-neutral-400">
          {incomes.length} record(s)
        </span>
      </div>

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
            placeholder="Search title, reference..."
            className="w-full pl-9 pr-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-xs text-white"
          />
        </div>
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="px-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-xs text-white"
        >
          <option value="">All Income Sources</option>
          {Object.entries(OTHER_INCOME_SOURCE_LABELS).map(([k, v]) => (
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

      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#161616] border-b border-[#2a2a2a] text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Title</th>
                <th className="py-3 px-4">Source</th>
                <th className="py-3 px-4">Payment Mode</th>
                <th className="py-3 px-4">User ID</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242424] text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-500">
                    Loading other income records...
                  </td>
                </tr>
              ) : incomes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-500">
                    No other income recorded yet.
                  </td>
                </tr>
              ) : (
                incomes.map((inc) => (
                  <tr key={inc.id} className="hover:bg-[#222222]/60">
                    <td className="py-3 px-4 font-mono text-neutral-300">
                      {formatDate(inc.incomeDate)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-white">{inc.title}</div>
                      {inc.notes && (
                        <div className="text-[11px] text-neutral-500">
                          {inc.notes}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-[#242424] border border-[#333333] text-[11px] text-[#faedcd]">
                        {OTHER_INCOME_SOURCE_LABELS[inc.source] || inc.source}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-neutral-300">
                      {PAYMENT_METHOD_LABELS[inc.paymentMethod] ||
                        inc.paymentMethod}
                    </td>
                    <td className="py-3 px-4 font-mono text-neutral-400">
                      {inc.createdByUserCode || "—"}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-emerald-400">
                      {formatCurrency(inc.amount)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(inc)}
                          className="p-1.5 rounded bg-[#242424] hover:bg-[#303030] text-neutral-300 cursor-pointer"
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteIncome(inc)}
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#202020] border border-[#333333] rounded-[10px] shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#2e2e2e] flex items-center justify-between">
              <h3 className="text-sm font-black text-white">
                {editing ? "Edit Other Income" : "Record Other Income"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded hover:bg-[#2c2c2c] text-neutral-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={saveIncome} className="p-5 space-y-3.5">
              {error && (
                <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                  {error}
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                  Income Title *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Empty Oil Drum Sale, Catering Deposit"
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Source
                  </label>
                  <select
                    value={form.source}
                    onChange={(e) => setForm({ ...form, source: e.target.value })}
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                  >
                    {Object.entries(OTHER_INCOME_SOURCE_LABELS).map(([k, v]) => (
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
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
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
                    value={form.incomeDate}
                    onChange={(e) =>
                      setForm({ ...form, incomeDate: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Payment Mode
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
                    <option value="FAWRAN">Fawran</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                  </select>
                </div>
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
                  <span>{saving ? "Saving..." : "Save Other Income"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

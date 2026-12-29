"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Landmark, Plus, Trash2, X, Check } from "lucide-react";
import { formatCurrency, formatDate, toInputDate } from "@/lib/format";

interface Settlement {
  id: string;
  settlementDate: string;
  channel: "CARD" | "KEETA";
  grossSales: number;
  settledAmount: number;
  deductionAmount: number;
  deductionPct: number;
  notes: string | null;
  createdByUserCode: string | null;
}

export default function PlatformSettlementsPage() {
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [channelFilter, setChannelFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [form, setForm] = useState({
    settlementDate: toInputDate(),
    channel: "CARD" as "CARD" | "KEETA",
    grossSales: "",
    settledAmount: "",
    notes: "",
  });

  const loadData = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (channelFilter) qs.set("channel", channelFilter);
      if (fromDate) qs.set("from", fromDate);
      if (toDate) qs.set("to", toDate);
      const res = await fetch(`/api/erp/platform-settlements?${qs.toString()}`);
      const data = await res.json();
      setSettlements(data.settlements || []);
    } finally {
      setLoading(false);
    }
  }, [channelFilter, fromDate, toDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totals = useMemo(() => {
    let cardDeduction = 0;
    let keetaDeduction = 0;
    let cardSettled = 0;
    let keetaSettled = 0;
    for (const s of settlements) {
      if (s.channel === "CARD") {
        cardDeduction += s.deductionAmount;
        cardSettled += s.settledAmount;
      } else {
        keetaDeduction += s.deductionAmount;
        keetaSettled += s.settledAmount;
      }
    }
    return { cardDeduction, keetaDeduction, cardSettled, keetaSettled };
  }, [settlements]);

  const previewDeduction = Math.max(
    0,
    Number(form.grossSales || 0) - Number(form.settledAmount || 0)
  );
  const previewPct =
    Number(form.grossSales || 0) > 0
      ? (previewDeduction / Number(form.grossSales || 0)) * 100
      : 0;

  async function saveRecord(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/erp/platform-settlements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settlementDate: form.settlementDate,
          channel: form.channel,
          grossSales: Number(form.grossSales),
          settledAmount: Number(form.settledAmount),
          notes: form.notes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save deduction");
        return;
      }
      setModalOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  async function deleteRecord(id: string) {
    if (!confirm("Delete this settlement deduction entry?")) return;
    await fetch(`/api/erp/platform-settlements/${id}`, { method: "DELETE" });
    await loadData();
  }

  return (
    <div className="space-y-5">
      <div className="border-b border-[#2a2a2a] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
            <Landmark size={20} className="text-[#faedcd]" />
            <span>Card &amp; Keeta Settlement Deductions</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-0.5">
            Track gross swipe-machine Card / Keeta sales vs actual bank payout received. Daily deducted fees automatically flow into Monthly Expense as Card Sale Deduction and Keeta Deduction.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm({
              settlementDate: toInputDate(),
              channel: "CARD",
              grossSales: "",
              settledAmount: "",
              notes: "",
            });
            setError("");
            setModalOpen(true);
          }}
          className="px-4 py-2 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] font-black text-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
        >
          <Plus size={14} />
          <span>Record Daily Settlement</span>
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4">
          <span className="text-[10px] font-bold uppercase text-neutral-400 block">
            Card Bank Payouts
          </span>
          <span className="text-lg font-black font-mono text-emerald-400 mt-1 block">
            {formatCurrency(totals.cardSettled)}
          </span>
        </div>
        <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4">
          <span className="text-[10px] font-bold uppercase text-neutral-400 block">
            Card Sale Deduction (Monthly Exp)
          </span>
          <span className="text-lg font-black font-mono text-red-400 mt-1 block">
            {formatCurrency(totals.cardDeduction)}
          </span>
        </div>
        <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4">
          <span className="text-[10px] font-bold uppercase text-neutral-400 block">
            Keeta Payouts Received
          </span>
          <span className="text-lg font-black font-mono text-emerald-400 mt-1 block">
            {formatCurrency(totals.keetaSettled)}
          </span>
        </div>
        <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4">
          <span className="text-[10px] font-bold uppercase text-neutral-400 block">
            Keeta Deduction (Monthly Exp)
          </span>
          <span className="text-lg font-black font-mono text-red-400 mt-1 block">
            {formatCurrency(totals.keetaDeduction)}
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value)}
          className="px-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-xs text-white"
        >
          <option value="">All Channels (Card &amp; Keeta)</option>
          <option value="CARD">Card Swipe Machine</option>
          <option value="KEETA">Keeta Platform</option>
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
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#161616] border-b border-[#2a2a2a] text-[10px] font-mono uppercase text-neutral-400">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Channel</th>
                <th className="py-3 px-4 text-right">Gross Sale</th>
                <th className="py-3 px-4 text-right">Settled Payout</th>
                <th className="py-3 px-4 text-right">Deducted Fee</th>
                <th className="py-3 px-4 text-right">Fee %</th>
                <th className="py-3 px-4">Notes / By</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242424] font-mono">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-neutral-500 font-sans">
                    Loading settlement deductions...
                  </td>
                </tr>
              ) : settlements.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-neutral-500 font-sans">
                    No Card or Keeta settlements logged yet.
                  </td>
                </tr>
              ) : (
                settlements.map((s) => (
                  <tr key={s.id} className="hover:bg-[#222222]/60">
                    <td className="py-3 px-4 text-neutral-300">
                      {formatDate(s.settlementDate)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                          s.channel === "CARD"
                            ? "bg-blue-500/10 text-blue-400 border-blue-500/30"
                            : "bg-amber-500/10 text-amber-400 border-amber-500/30"
                        }`}
                      >
                        {s.channel === "CARD" ? "CARD SALE" : "KEETA"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right text-white">
                      {formatCurrency(s.grossSales)}
                    </td>
                    <td className="py-3 px-4 text-right text-emerald-400">
                      {formatCurrency(s.settledAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-red-400">
                      {formatCurrency(s.deductionAmount)}
                    </td>
                    <td className="py-3 px-4 text-right text-neutral-400">
                      {s.deductionPct.toFixed(2)}%
                    </td>
                    <td className="py-3 px-4 font-sans text-neutral-400">
                      {s.notes || "—"}
                      {s.createdByUserCode ? ` (${s.createdByUserCode})` : ""}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => deleteRecord(s.id)}
                        className="p-1.5 rounded bg-[#242424] hover:bg-red-500/15 hover:text-red-400 text-neutral-400 cursor-pointer"
                      >
                        <Trash2 size={12} />
                      </button>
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
                Record Card / Keeta Settlement Deduction
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded hover:bg-[#2c2c2c] text-neutral-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={saveRecord} className="p-5 space-y-3.5">
              {error && (
                <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                  {error}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                {(["CARD", "KEETA"] as const).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setForm({ ...form, channel: ch })}
                    className={`py-2 rounded-[6px] border text-xs font-extrabold cursor-pointer ${
                      form.channel === ch
                        ? "bg-[#faedcd] text-[#1c1c1c] border-[#faedcd]"
                        : "bg-[#141414] text-neutral-300 border-[#2e2e2e]"
                    }`}
                  >
                    {ch === "CARD" ? "Card Swipe Machine" : "Keeta Payout"}
                  </button>
                ))}
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-neutral-400 block mb-1">
                  Settlement Date
                </label>
                <input
                  type="date"
                  required
                  value={form.settlementDate}
                  onChange={(e) =>
                    setForm({ ...form, settlementDate: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase text-neutral-400 block mb-1">
                    Gross Sales (e.g. 100) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={form.grossSales}
                    onChange={(e) =>
                      setForm({ ...form, grossSales: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase text-neutral-400 block mb-1">
                    Bank / Net Payout (e.g. 98) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.settledAmount}
                    onChange={(e) =>
                      setForm({ ...form, settledAmount: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
                  />
                </div>
              </div>

              <div className="p-3 rounded bg-[#141414] border border-[#2a2a2a] flex justify-between text-xs font-mono">
                <span className="text-neutral-400">
                  Deducted Fee ({previewPct.toFixed(2)}%):
                </span>
                <span className="font-bold text-red-400">
                  {formatCurrency(previewDeduction)}
                </span>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-neutral-400 block mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Batch / bank settlement reference"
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
                  <span>{saving ? "Saving..." : "Save Settlement"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

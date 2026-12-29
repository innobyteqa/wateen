"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sliders, Check, Clock } from "lucide-react";

export default function SettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "",
    code: "",
    currency: "QAR",
    taxRate: "0",
    address: "",
    phone: "",
    breakfastStart: "05:00",
    breakfastEnd: "11:30",
    lunchStart: "11:30",
    lunchEnd: "15:30",
    eveningTeaStart: "15:30",
    eveningTeaEnd: "19:00",
    dinnerStart: "19:00",
    dinnerEnd: "05:00",
  });

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/erp/settings");
        const data = await res.json();
        if (data.branch) {
          setForm({
            name: data.branch.name || "",
            code: data.branch.code || "",
            currency: data.branch.currency || "QAR",
            taxRate: String(data.branch.taxRate ?? 0),
            address: data.branch.address || "",
            phone: data.branch.phone || "",
            breakfastStart: data.branch.breakfastStart || "05:00",
            breakfastEnd: data.branch.breakfastEnd || "11:30",
            lunchStart: data.branch.lunchStart || "11:30",
            lunchEnd: data.branch.lunchEnd || "15:30",
            eveningTeaStart: data.branch.eveningTeaStart || "15:30",
            eveningTeaEnd: data.branch.eveningTeaEnd || "19:00",
            dinnerStart: data.branch.dinnerStart || "19:00",
            dinnerEnd: data.branch.dinnerEnd || "05:00",
          });
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch("/api/erp/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          code: form.code,
          currency: form.currency,
          taxRate: Number(form.taxRate || 0),
          address: form.address || null,
          phone: form.phone || null,
          breakfastStart: form.breakfastStart,
          breakfastEnd: form.breakfastEnd,
          lunchStart: form.lunchStart,
          lunchEnd: form.lunchEnd,
          eveningTeaStart: form.eveningTeaStart,
          eveningTeaEnd: form.eveningTeaEnd,
          dinnerStart: form.dinnerStart,
          dinnerEnd: form.dinnerEnd,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update settings");
        return;
      }
      setMessage(
        "Branch, tax, and 4-section daypart time settings updated successfully."
      );
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="border-b border-[#2a2a2a] pb-4">
        <h1 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
          <Sliders size={20} className="text-[#faedcd]" />
          <span>Branch &amp; Daypart Time-Period Settings</span>
        </h1>
        <p className="text-xs text-neutral-400 mt-0.5">
          Configure branch identity, POS tax rate, and start/end time periods for Breakfast, Lunch, Evening Tea, and Dinner.
        </p>
      </div>

      {loading ? (
        <div className="h-64 rounded-[8px] bg-[#1c1c1c] border border-[#2a2a2a] animate-pulse" />
      ) : (
        <form
          onSubmit={saveSettings}
          className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[10px] p-6 space-y-5"
        >
          {message && (
            <div className="p-3 rounded-[6px] bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold">
              {message}
            </div>
          )}
          {error && (
            <div className="p-3 rounded-[6px] bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                Branch Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                Branch Code *
              </label>
              <input
                type="text"
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs font-mono text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                Currency Code *
              </label>
              <input
                type="text"
                required
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                Default POS Tax Rate (%)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="50"
                value={form.taxRate}
                onChange={(e) => setForm({ ...form, taxRate: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs font-mono text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                Branch Address
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                Phone Number
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
              />
            </div>
          </div>

          {/* 4 Daypart Section Time Periods (#21) */}
          <div className="pt-4 border-t border-[#2a2a2a] space-y-3">
            <div className="flex items-center gap-2">
              <Clock size={15} className="text-[#faedcd]" />
              <div>
                <h2 className="text-sm font-black text-white">
                  4-Section Daypart Time Periods (24-Hour Format)
                </h2>
                <p className="text-[11px] text-neutral-400">
                  POS sales are automatically mapped to Breakfast, Lunch, Evening Tea, or Dinner using these windows.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  label: "Breakfast",
                  sKey: "breakfastStart" as const,
                  eKey: "breakfastEnd" as const,
                },
                {
                  label: "Lunch",
                  sKey: "lunchStart" as const,
                  eKey: "lunchEnd" as const,
                },
                {
                  label: "Evening Tea",
                  sKey: "eveningTeaStart" as const,
                  eKey: "eveningTeaEnd" as const,
                },
                {
                  label: "Dinner",
                  sKey: "dinnerStart" as const,
                  eKey: "dinnerEnd" as const,
                },
              ].map((dp) => (
                <div
                  key={dp.label}
                  className="p-3.5 rounded-[8px] bg-[#151515] border border-[#2a2a2a] space-y-2"
                >
                  <span className="text-xs font-extrabold text-[#faedcd] block">
                    {dp.label}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-neutral-500 block mb-0.5">
                        Start Time
                      </label>
                      <input
                        type="time"
                        required
                        value={form[dp.sKey]}
                        onChange={(e) =>
                          setForm({ ...form, [dp.sKey]: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-[#101010] border border-[#2e2e2e] text-xs font-mono text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-neutral-500 block mb-0.5">
                        End Time
                      </label>
                      <input
                        type="time"
                        required
                        value={form[dp.eKey]}
                        onChange={(e) =>
                          setForm({ ...form, [dp.eKey]: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-[#101010] border border-[#2e2e2e] text-xs font-mono text-white"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#2a2a2a] flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] font-black text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Check size={14} />
              <span>{saving ? "Saving..." : "Save Branch & Daypart Settings"}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sliders, Check } from "lucide-react";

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
  });

  useEffect(() => {
    (async () => {
      setLoading(true);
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
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update settings");
        return;
      }
      setMessage("Branch & tax settings updated successfully.");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5 max-w-2xl">
      <div className="border-b border-[#2a2a2a] pb-4">
        <h1 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
          <Sliders size={20} className="text-[#faedcd]" />
          <span>Branch &amp; Tax Settings</span>
        </h1>
        <p className="text-xs text-neutral-400 mt-0.5">
          Configure branch identity, default currency, POS tax rate, and receipt header details.
        </p>
      </div>

      {loading ? (
        <div className="h-64 rounded-[8px] bg-[#1c1c1c] border border-[#2a2a2a] animate-pulse" />
      ) : (
        <form
          onSubmit={saveSettings}
          className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[10px] p-6 space-y-4"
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

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
              Restaurant Address (Shown on Receipts)
            </label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs text-white"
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
              className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs font-mono text-white"
            />
          </div>

          <div className="pt-3 border-t border-[#2a2a2a] flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] font-black text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Check size={14} />
              <span>{saving ? "Saving..." : "Save Branch Settings"}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

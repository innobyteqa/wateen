"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ShieldCheck, Plus, Pencil, Trash2, X, Check } from "lucide-react";
import { formatDate, STAFF_ROLE_LABELS } from "@/lib/format";

interface StaffMember {
  id: string;
  userCode: string | null;
  name: string;
  email: string;
  role: string;
  active: boolean;
  createdAt: string;
  branch: { name: string; code: string } | null;
}

export default function RolesPage() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    userCode: "",
    name: "",
    email: "",
    password: "",
    role: "CASHIER",
    active: true,
  });

  const loadStaff = useCallback(async () => {
    try {
      const res = await fetch("/api/erp/staff");
      const data = await res.json();
      setStaff(data.staff || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  function openNew() {
    setEditing(null);
    setForm({
      userCode: "",
      name: "",
      email: "",
      password: "",
      role: "CASHIER",
      active: true,
    });
    setError("");
    setModalOpen(true);
  }

  function openEdit(member: StaffMember) {
    setEditing(member);
    setForm({
      userCode: member.userCode || "",
      name: member.name,
      email: member.email,
      password: "",
      role: member.role,
      active: member.active,
    });
    setError("");
    setModalOpen(true);
  }

  async function saveStaff(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const url = editing
        ? `/api/erp/staff/${editing.id}`
        : "/api/erp/staff";
      const payload = editing
        ? {
            userCode: form.userCode || undefined,
            name: form.name,
            role: form.role,
            active: form.active,
            ...(form.password ? { password: form.password } : {}),
          }
        : {
            ...form,
            userCode: form.userCode || undefined,
          };

      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save staff member");
        return;
      }
      setModalOpen(false);
      await loadStaff();
    } finally {
      setSaving(false);
    }
  }

  async function deleteStaff(member: StaffMember) {
    if (!confirm(`Remove staff account "${member.name}"?`)) return;
    setError("");
    const res = await fetch(`/api/erp/staff/${member.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to delete staff account");
      return;
    }
    await loadStaff();
  }

  return (
    <div className="space-y-5">
      <div className="border-b border-[#2a2a2a] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
            <ShieldCheck size={20} className="text-[#faedcd]" />
            <span>Staff, Cashiers &amp; User IDs</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-0.5">
            Assign each cashier &amp; staff member an individual User ID (e.g. CSH-001, CSH-002) for audit logging and multi-cashier billing.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="px-4 py-2 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] font-black text-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
        >
          <Plus size={14} />
          <span>Add Staff / Cashier</span>
        </button>
      </div>

      {error && !modalOpen && (
        <div className="px-4 py-2.5 rounded-[6px] bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
          {error}
        </div>
      )}

      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#161616] border-b border-[#2a2a2a] text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                <th className="py-3 px-4">User ID</th>
                <th className="py-3 px-4">Staff Member</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Created</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242424] text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-500">
                    Loading staff accounts...
                  </td>
                </tr>
              ) : (
                staff.map((m) => (
                  <tr key={m.id} className="hover:bg-[#222222]/60">
                    <td className="py-3 px-4 font-mono font-bold text-[#faedcd]">
                      {m.userCode || "—"}
                    </td>
                    <td className="py-3 px-4 font-bold text-white">{m.name}</td>
                    <td className="py-3 px-4 font-mono text-neutral-300">
                      {m.email}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-[#faedcd]/10 border border-[#faedcd]/25 text-[#faedcd] font-mono text-[10px] font-bold">
                        {STAFF_ROLE_LABELS[m.role] || m.role}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                          m.active
                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                            : "bg-neutral-800 text-neutral-400 border-neutral-700"
                        }`}
                      >
                        {m.active ? "ACTIVE" : "DISABLED"}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-neutral-400">
                      {formatDate(m.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(m)}
                          className="p-1.5 rounded bg-[#242424] hover:bg-[#303030] text-neutral-300 cursor-pointer"
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteStaff(m)}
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
                {editing ? "Edit Staff / Cashier" : "New Staff / Cashier"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded hover:bg-[#2c2c2c] text-neutral-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={saveStaff} className="p-5 space-y-3.5">
              {error && (
                <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    User ID
                  </label>
                  <input
                    type="text"
                    value={form.userCode}
                    onChange={(e) =>
                      setForm({ ...form, userCode: e.target.value.toUpperCase() })
                    }
                    placeholder="CSH-003"
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-[#faedcd]"
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                  />
                </div>
              </div>

              {!editing && (
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                  />
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                  {editing ? "New Password (leave blank to keep)" : "Password *"}
                </label>
                <input
                  type="password"
                  required={!editing}
                  minLength={6}
                  value={form.password}
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })
                  }
                  placeholder="Minimum 6 characters"
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Role
                  </label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                  >
                    <option value="ADMIN">Admin</option>
                    <option value="MANAGER">Manager</option>
                    <option value="CASHIER">Cashier</option>
                    <option value="ACCOUNTANT">Accountant</option>
                  </select>
                </div>
                <div className="flex items-end pb-1.5">
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-neutral-200">
                    <input
                      type="checkbox"
                      checked={form.active}
                      onChange={(e) =>
                        setForm({ ...form, active: e.target.checked })
                      }
                      className="accent-[#faedcd]"
                    />
                    <span>Account Active</span>
                  </label>
                </div>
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
                  <span>{saving ? "Saving..." : "Save Staff"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { UtensilsCrossed, Lock, UserCheck, ArrowRight, ShieldCheck } from "lucide-react";

const DEMO_ACCOUNTS = [
  { label: "Admin (ADM-001)", identifier: "ADM-001", pass: "admin123" },
  { label: "Manager (MGR-001)", identifier: "MGR-001", pass: "manager123" },
  { label: "Cashier 1 (CSH-001)", identifier: "CSH-001", pass: "cashier123" },
  { label: "Cashier 2 (CSH-002)", identifier: "CSH-002", pass: "cashier123" },
  { label: "Accountant (ACC-001)", identifier: "ACC-001", pass: "accountant123" },
];

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("ADM-001");
  const [password, setPassword] = useState("admin123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(submitId: string, submitPassword: string) {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: submitId, password: submitPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        setLoading(false);
        return;
      }
      router.push("/erp");
      router.refresh();
    } catch {
      setError("Network error while signing in.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#101010] text-[#eaeaea] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-[10px] bg-[#faedcd] text-[#1c1c1c] flex items-center justify-center shadow-lg">
            <UtensilsCrossed size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-white">
              Wateen Restaurant ERP
            </h1>
            <p className="text-xs font-mono text-[#faedcd] uppercase tracking-widest mt-0.5">
              Furoosiya Street, Muaither • Doha - Qatar
            </p>
          </div>
        </div>

        <div className="bg-[#1c1c1c] border border-[#2c2c2c] rounded-[10px] p-6 shadow-2xl space-y-5">
          <div className="border-b border-[#2a2a2a] pb-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck size={16} className="text-[#faedcd]" />
              <span>Staff &amp; Cashier Sign In</span>
            </h2>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              Enter your individual Cashier User ID (e.g. CSH-001) or Staff Email.
            </p>
          </div>

          {error && (
            <div className="px-3 py-2.5 rounded-[6px] bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-medium">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleLogin(identifier, password);
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block">
                User ID or Email
              </label>
              <div className="relative">
                <UserCheck
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"
                />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="CSH-001 or admin@wateen.qa"
                  className="w-full pl-9 pr-3 py-2.5 rounded-[6px] bg-[#141414] border border-[#2f2f2f] focus:border-[#faedcd] focus:outline-none text-xs font-mono text-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block">
                Password
              </label>
              <div className="relative">
                <Lock
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"
                />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2.5 rounded-[6px] bg-[#141414] border border-[#2f2f2f] focus:border-[#faedcd] focus:outline-none text-xs text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] disabled:opacity-60 text-[#1c1c1c] font-black text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>{loading ? "Signing In..." : "Sign In to ERP"}</span>
              <ArrowRight size={14} />
            </button>
          </form>

          <div className="pt-3 border-t border-[#2a2a2a] space-y-2">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-500 block">
              Quick Staff / Cashier Demo Sign-In
            </span>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.identifier}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setIdentifier(acc.identifier);
                    setPassword(acc.pass);
                    handleLogin(acc.identifier, acc.pass);
                  }}
                  className="px-2.5 py-2 rounded-[6px] bg-[#222222] hover:bg-[#2a2a2a] border border-[#323232] text-left transition-colors cursor-pointer"
                >
                  <span className="text-xs font-bold text-white block">
                    {acc.label}
                  </span>
                  <span className="text-[10px] font-mono text-[#faedcd] block truncate">
                    ID: {acc.identifier}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

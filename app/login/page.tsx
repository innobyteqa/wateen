"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { UtensilsCrossed, Lock, Mail, ArrowRight, ShieldCheck } from "lucide-react";

const DEMO_ACCOUNTS = [
  { label: "Admin", email: "admin@wateen.qa", pass: "admin123", role: "ADMIN" },
  { label: "Manager", email: "manager@wateen.qa", pass: "manager123", role: "MANAGER" },
  { label: "Cashier", email: "cashier@wateen.qa", pass: "cashier123", role: "CASHIER" },
  { label: "Accountant", email: "accountant@wateen.qa", pass: "accountant123", role: "ACCOUNTANT" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@wateen.qa");
  const [password, setPassword] = useState("admin123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(submitEmail: string, submitPassword: string) {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: submitEmail, password: submitPassword }),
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
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-[10px] bg-[#faedcd] text-[#1c1c1c] flex items-center justify-center shadow-lg">
            <UtensilsCrossed size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-white">
              Wateen Restaurant ERP
            </h1>
            <p className="text-xs font-mono text-[#faedcd] uppercase tracking-widest mt-0.5">
              Main Kitchen &amp; Dine-In • WTN-01
            </p>
          </div>
        </div>

        {/* Login Card */}
        <div className="bg-[#1c1c1c] border border-[#2c2c2c] rounded-[10px] p-6 shadow-2xl space-y-5">
          <div className="border-b border-[#2a2a2a] pb-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck size={16} className="text-[#faedcd]" />
              <span>Staff Sign In</span>
            </h2>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              Authenticate to access POS billing, purchases, and profit reports.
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
              handleLogin(email, password);
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block">
                Staff Email
              </label>
              <div className="relative">
                <Mail
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@wateen.qa"
                  className="w-full pl-9 pr-3 py-2.5 rounded-[6px] bg-[#141414] border border-[#2f2f2f] focus:border-[#faedcd] focus:outline-none text-xs text-white"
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

          {/* Quick Demo Accounts */}
          <div className="pt-3 border-t border-[#2a2a2a] space-y-2">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-500 block">
              Quick Staff Demo Sign-In
            </span>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.pass);
                    handleLogin(acc.email, acc.pass);
                  }}
                  className="px-2.5 py-2 rounded-[6px] bg-[#222222] hover:bg-[#2a2a2a] border border-[#323232] text-left transition-colors cursor-pointer"
                >
                  <span className="text-xs font-bold text-white block">
                    {acc.label}
                  </span>
                  <span className="text-[10px] font-mono text-[#faedcd] block truncate">
                    {acc.email}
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

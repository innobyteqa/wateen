"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Users,
  Plus,
  Banknote,
  ArrowDownLeft,
  FileText,
  X,
  Check,
  Printer,
} from "lucide-react";
import {
  formatCurrency,
  formatDate,
  PAYMENT_METHOD_LABELS,
  SALARY_TYPE_LABELS,
  toInputDate,
} from "@/lib/format";

interface StaffProfile {
  id: string;
  name: string;
  phone: string | null;
  designation: string | null;
  monthlySalary: number;
  active: boolean;
  totalLoans: number;
  totalAdvances: number;
  totalSalaries: number;
  totalRepaid: number;
  remainingLoanBalance: number;
}

interface StaffPayout {
  id: string;
  staffId: string;
  staffName: string;
  salaryType: string;
  amount: number;
  payoutDate: string;
  paymentMethod: string;
  notes: string | null;
  createdByUserCode: string | null;
}

interface LedgerResponse {
  staff: { id: string; name: string; designation: string | null; phone: string | null };
  asOf: string;
  summary: {
    totalLoanGiven: number;
    totalLoanRepaid: number;
    remainingLoanBalance: number;
    totalAdvances: number;
    totalNormalSalaries: number;
  };
  entries: Array<{
    id: string;
    date: string;
    entryType: string;
    label: string;
    loanDebit: number;
    loanCredit: number;
    payoutAmount: number;
    runningLoanBalance: number;
    paymentMethod: string;
    notes: string | null;
    createdByUserCode: string | null;
  }>;
}

export default function PayrollPage() {
  const [profiles, setProfiles] = useState<StaffProfile[]>([]);
  const [payouts, setPayouts] = useState<StaffPayout[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [payoutModal, setPayoutModal] = useState(false);
  const [repayModal, setRepayModal] = useState(false);
  const [profileModal, setProfileModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Staff-wise Ledger state (#11)
  const [ledgerStaffId, setLedgerStaffId] = useState("");
  const [ledgerAsOf, setLedgerAsOf] = useState(toInputDate());
  const [ledger, setLedger] = useState<LedgerResponse | null>(null);
  const [loadingLedger, setLoadingLedger] = useState(false);

  const [payoutForm, setPayoutForm] = useState({
    staffId: "",
    salaryType: "NORMAL_SALARY",
    amount: "",
    payoutDate: toInputDate(),
    paymentMethod: "CASH",
    notes: "",
  });

  const [repayForm, setRepayForm] = useState({
    staffId: "",
    amount: "",
    repaymentDate: toInputDate(),
    paymentMethod: "CASH",
    notes: "",
  });

  const [profileForm, setProfileForm] = useState({
    name: "",
    phone: "",
    designation: "",
    monthlySalary: "",
  });

  const loadPayroll = useCallback(async () => {
    try {
      const res = await fetch("/api/erp/payroll");
      const data = await res.json();
      const list: StaffProfile[] = data.profiles || [];
      setProfiles(list);
      setPayouts(data.payouts || []);
      if (list.length > 0 && !ledgerStaffId) {
        setLedgerStaffId(list[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [ledgerStaffId]);

  useEffect(() => {
    loadPayroll();
  }, [loadPayroll]);

  const loadLedger = useCallback(async () => {
    if (!ledgerStaffId) return;
    try {
      const res = await fetch(
        `/api/erp/payroll/ledger?staffId=${encodeURIComponent(
          ledgerStaffId
        )}&asOf=${encodeURIComponent(ledgerAsOf)}`
      );
      if (res.ok) {
        setLedger(await res.json());
      }
    } finally {
      setLoadingLedger(false);
    }
  }, [ledgerStaffId, ledgerAsOf]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  async function submitPayout(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/erp/payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "PAYOUT",
          staffId: payoutForm.staffId,
          salaryType: payoutForm.salaryType,
          amount: Number(payoutForm.amount),
          payoutDate: payoutForm.payoutDate,
          paymentMethod: payoutForm.paymentMethod,
          notes: payoutForm.notes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save salary payout");
        return;
      }
      setPayoutModal(false);
      await Promise.all([loadPayroll(), loadLedger()]);
    } finally {
      setSaving(false);
    }
  }

  async function submitRepayment(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/erp/payroll/repayments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staffId: repayForm.staffId,
          amount: Number(repayForm.amount),
          repaymentDate: repayForm.repaymentDate,
          paymentMethod: repayForm.paymentMethod,
          notes: repayForm.notes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to record repayment");
        return;
      }
      setRepayModal(false);
      await Promise.all([loadPayroll(), loadLedger()]);
    } finally {
      setSaving(false);
    }
  }

  async function submitProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/erp/payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "PROFILE",
          name: profileForm.name,
          phone: profileForm.phone || null,
          designation: profileForm.designation || null,
          monthlySalary: Number(profileForm.monthlySalary || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to add employee");
        return;
      }
      setProfileModal(false);
      await loadPayroll();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[#2a2a2a] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
            <Users size={20} className="text-[#faedcd]" />
            <span>Staff Payroll, Advances &amp; Loan Ledger</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-0.5">
            Record Normal Salary, Advance, or Loan; log loan repayments (auto-reflected in Other Income); view date-filtered staff ledger.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setProfileForm({ name: "", phone: "", designation: "", monthlySalary: "" });
              setError("");
              setProfileModal(true);
            }}
            className="px-3 py-2 rounded-[6px] bg-[#242424] hover:bg-[#303030] border border-[#363636] text-xs font-bold text-neutral-200 flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={13} />
            <span>Add Employee</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRepayForm({
                staffId: profiles.find((p) => p.remainingLoanBalance > 0)?.id || profiles[0]?.id || "",
                amount: "",
                repaymentDate: toInputDate(),
                paymentMethod: "CASH",
                notes: "",
              });
              setError("");
              setRepayModal(true);
            }}
            className="px-3 py-2 rounded-[6px] bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-xs font-bold text-emerald-400 flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowDownLeft size={13} />
            <span>Record Loan Repayment</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPayoutForm({
                staffId: profiles[0]?.id || "",
                salaryType: "NORMAL_SALARY",
                amount: "",
                payoutDate: toInputDate(),
                paymentMethod: "CASH",
                notes: "",
              });
              setError("");
              setPayoutModal(true);
            }}
            className="px-4 py-2 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            <Banknote size={14} />
            <span>Record Salary / Advance / Loan</span>
          </button>
        </div>
      </div>

      {/* Staff Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 print:hidden">
        {loading ? (
          <div className="col-span-4 py-8 text-center text-xs text-neutral-500">
            Loading staff payroll profiles...
          </div>
        ) : (
          profiles.map((p) => (
            <div
              key={p.id}
              onClick={() => setLedgerStaffId(p.id)}
              className={`p-4 rounded-[8px] border transition-colors cursor-pointer space-y-2 ${
                ledgerStaffId === p.id
                  ? "bg-[#242424] border-[#faedcd]"
                  : "bg-[#1c1c1c] border-[#2a2a2a] hover:border-[#3d3d3d]"
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-sm font-extrabold text-white">{p.name}</div>
                  <div className="text-[11px] text-neutral-400">
                    {p.designation || "Restaurant Staff"}
                  </div>
                </div>
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                    p.remainingLoanBalance > 0
                      ? "bg-red-500/10 text-red-400 border-red-500/30"
                      : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  }`}
                >
                  Loan Bal: {p.remainingLoanBalance.toFixed(0)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-[#2a2a2a] text-[10px] font-mono text-center">
                <div>
                  <span className="text-neutral-500 block">Loans</span>
                  <span className="text-amber-400 font-bold">
                    {p.totalLoans.toFixed(0)}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 block">Repaid</span>
                  <span className="text-emerald-400 font-bold">
                    {p.totalRepaid.toFixed(0)}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 block">Advances</span>
                  <span className="text-white font-bold">
                    {p.totalAdvances.toFixed(0)}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Staff-Wise Loan & Payment Ledger Report (#11) */}
      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[10px] p-5 space-y-4 print:bg-white print:text-black print:border-neutral-300">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#2a2a2a] pb-3 print:border-neutral-300">
          <div>
            <h2 className="text-sm font-black text-white print:text-black flex items-center gap-2">
              <FileText size={16} className="text-[#faedcd] print:text-black" />
              <span>Staff-Wise Loan &amp; Salary Ledger Report</span>
            </h2>
            <p className="text-[11px] text-neutral-400 print:text-neutral-600">
              View complete date-ordered payment &amp; loan recovery history and remaining balance as of any selected report date.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <select
              value={ledgerStaffId}
              onChange={(e) => setLedgerStaffId(e.target.value)}
              className="px-3 py-1.5 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-bold text-white"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-neutral-400">As of Date:</span>
              <input
                type="date"
                value={ledgerAsOf}
                onChange={(e) => setLedgerAsOf(e.target.value)}
                className="px-2.5 py-1.5 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-[6px] bg-[#faedcd] text-[#1c1c1c] text-xs font-black flex items-center gap-1 cursor-pointer"
            >
              <Printer size={13} />
              <span>Print Ledger</span>
            </button>
          </div>
        </div>

        {loadingLedger ? (
          <div className="py-8 text-center text-xs text-neutral-500">
            Loading staff ledger...
          </div>
        ) : ledger ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs font-mono">
              <div className="p-3 rounded bg-[#151515] border border-[#262626] print:bg-neutral-100">
                <span className="text-[10px] text-neutral-400 block">
                  Employee
                </span>
                <span className="font-bold text-white print:text-black">
                  {ledger.staff.name}
                </span>
              </div>
              <div className="p-3 rounded bg-[#151515] border border-[#262626] print:bg-neutral-100">
                <span className="text-[10px] text-neutral-400 block">
                  Total Loan Taken
                </span>
                <span className="font-bold text-amber-400 print:text-black">
                  {formatCurrency(ledger.summary.totalLoanGiven)}
                </span>
              </div>
              <div className="p-3 rounded bg-[#151515] border border-[#262626] print:bg-neutral-100">
                <span className="text-[10px] text-neutral-400 block">
                  Total Repaid (Other Income)
                </span>
                <span className="font-bold text-emerald-400 print:text-black">
                  {formatCurrency(ledger.summary.totalLoanRepaid)}
                </span>
              </div>
              <div className="p-3 rounded bg-[#151515] border border-[#262626] print:bg-neutral-100">
                <span className="text-[10px] text-neutral-400 block">
                  Remaining Loan Balance
                </span>
                <span className="font-black text-red-400 print:text-black">
                  {formatCurrency(ledger.summary.remainingLoanBalance)}
                </span>
              </div>
              <div className="p-3 rounded bg-[#151515] border border-[#262626] print:bg-neutral-100">
                <span className="text-[10px] text-neutral-400 block">
                  Normal Salary + Adv
                </span>
                <span className="font-bold text-white print:text-black">
                  {formatCurrency(
                    ledger.summary.totalNormalSalaries +
                      ledger.summary.totalAdvances
                  )}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#161616] border-b border-[#2a2a2a] text-[10px] font-mono uppercase text-neutral-400 print:bg-neutral-100 print:text-black">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Transaction Type</th>
                    <th className="py-2.5 px-3">Mode / By</th>
                    <th className="py-2.5 px-3 text-right">Loan Given (+)</th>
                    <th className="py-2.5 px-3 text-right">Repaid (-)</th>
                    <th className="py-2.5 px-3 text-right">Salary / Adv</th>
                    <th className="py-2.5 px-3 text-right">Loan Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#242424] font-mono">
                  {ledger.entries.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-6 text-center text-neutral-500 font-sans"
                      >
                        No transactions recorded for {ledger.staff.name} up to{" "}
                        {ledgerAsOf}.
                      </td>
                    </tr>
                  ) : (
                    ledger.entries.map((e) => (
                      <tr key={e.id}>
                        <td className="py-2.5 px-3 text-neutral-300 print:text-black">
                          {formatDate(e.date)}
                        </td>
                        <td className="py-2.5 px-3 font-sans">
                          <span className="font-bold text-white print:text-black">
                            {e.label}
                          </span>
                          {e.notes && (
                            <div className="text-[11px] text-neutral-500">
                              {e.notes}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-neutral-400">
                          {PAYMENT_METHOD_LABELS[e.paymentMethod] ||
                            e.paymentMethod}
                          {e.createdByUserCode ? ` • ${e.createdByUserCode}` : ""}
                        </td>
                        <td className="py-2.5 px-3 text-right text-amber-400 print:text-black">
                          {e.loanDebit > 0 ? formatCurrency(e.loanDebit) : "—"}
                        </td>
                        <td className="py-2.5 px-3 text-right text-emerald-400 print:text-black">
                          {e.loanCredit > 0 ? formatCurrency(e.loanCredit) : "—"}
                        </td>
                        <td className="py-2.5 px-3 text-right text-neutral-300 print:text-black">
                          {e.entryType !== "LOAN_GIVEN" && e.payoutAmount > 0
                            ? formatCurrency(e.payoutAmount)
                            : "—"}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-[#faedcd] print:text-black">
                          {formatCurrency(e.runningLoanBalance)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </div>

      {/* Recent Payouts Table */}
      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] overflow-hidden print:hidden">
        <div className="px-4 py-3 border-b border-[#2a2a2a]">
          <h2 className="text-sm font-bold text-white">
            Recent Salary, Advance &amp; Loan Payouts
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#161616] border-b border-[#2a2a2a] text-[10px] font-mono uppercase text-neutral-400">
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-4">Staff Member</th>
                <th className="py-2.5 px-4">Salary Type</th>
                <th className="py-2.5 px-4">Payment Mode</th>
                <th className="py-2.5 px-4">User ID</th>
                <th className="py-2.5 px-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242424]">
              {payouts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-neutral-500">
                    No salary payouts recorded yet.
                  </td>
                </tr>
              ) : (
                payouts.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 px-4 font-mono text-neutral-300">
                      {formatDate(p.payoutDate)}
                    </td>
                    <td className="py-2.5 px-4 font-bold text-white">
                      {p.staffName}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                          p.salaryType === "LOAN"
                            ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                            : p.salaryType === "ADVANCE"
                            ? "bg-blue-500/10 text-blue-400 border-blue-500/30"
                            : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                        }`}
                      >
                        {SALARY_TYPE_LABELS[p.salaryType] || p.salaryType}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-neutral-300">
                      {PAYMENT_METHOD_LABELS[p.paymentMethod] || p.paymentMethod}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-neutral-400">
                      {p.createdByUserCode || "—"}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-white">
                      {formatCurrency(p.amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payout Modal */}
      {payoutModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#202020] border border-[#333333] rounded-[10px] shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#2e2e2e] flex items-center justify-between">
              <h3 className="text-sm font-black text-white">
                Record Staff Salary / Advance / Loan
              </h3>
              <button
                type="button"
                onClick={() => setPayoutModal(false)}
                className="p-1 rounded hover:bg-[#2c2c2c] text-neutral-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={submitPayout} className="p-5 space-y-3.5">
              {error && (
                <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                  {error}
                </div>
              )}
              <div>
                <label className="text-[11px] font-bold uppercase text-neutral-400 block mb-1">
                  Staff Member *
                </label>
                <select
                  required
                  value={payoutForm.staffId}
                  onChange={(e) =>
                    setPayoutForm({ ...payoutForm, staffId: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                >
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.designation || "Staff"})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-neutral-400 block mb-1">
                  Salary Payout Type *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["NORMAL_SALARY", "ADVANCE", "LOAN"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() =>
                        setPayoutForm({ ...payoutForm, salaryType: t })
                      }
                      className={`py-2 px-2 rounded-[6px] border text-[11px] font-extrabold cursor-pointer ${
                        payoutForm.salaryType === t
                          ? "bg-[#faedcd] text-[#1c1c1c] border-[#faedcd]"
                          : "bg-[#141414] text-neutral-300 border-[#2e2e2e]"
                      }`}
                    >
                      {SALARY_TYPE_LABELS[t]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase text-neutral-400 block mb-1">
                    Amount (QAR) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={payoutForm.amount}
                    onChange={(e) =>
                      setPayoutForm({ ...payoutForm, amount: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase text-neutral-400 block mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={payoutForm.payoutDate}
                    onChange={(e) =>
                      setPayoutForm({ ...payoutForm, payoutDate: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-neutral-400 block mb-1">
                  Payment Mode
                </label>
                <select
                  value={payoutForm.paymentMethod}
                  onChange={(e) =>
                    setPayoutForm({
                      ...payoutForm,
                      paymentMethod: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                >
                  <option value="CASH">Cash</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="FAWRAN">Fawran</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-neutral-400 block mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={payoutForm.notes}
                  onChange={(e) =>
                    setPayoutForm({ ...payoutForm, notes: e.target.value })
                  }
                  placeholder="e.g. December salary / personal loan"
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#2e2e2e]">
                <button
                  type="button"
                  onClick={() => setPayoutModal(false)}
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
                  <span>{saving ? "Saving..." : "Save Payout"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Loan Repayment Modal */}
      {repayModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#202020] border border-[#333333] rounded-[10px] shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#2e2e2e] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-white">
                  Record Staff Loan Repayment
                </h3>
                <p className="text-[11px] text-emerald-400">
                  Automatically reflected in Other Income as Loan Recovery
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRepayModal(false)}
                className="p-1 rounded hover:bg-[#2c2c2c] text-neutral-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={submitRepayment} className="p-5 space-y-3.5">
              {error && (
                <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                  {error}
                </div>
              )}
              <div>
                <label className="text-[11px] font-bold uppercase text-neutral-400 block mb-1">
                  Staff Member *
                </label>
                <select
                  required
                  value={repayForm.staffId}
                  onChange={(e) =>
                    setRepayForm({ ...repayForm, staffId: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                >
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Outstanding Loan: {p.remainingLoanBalance.toFixed(2)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase text-neutral-400 block mb-1">
                    Repayment Amount *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={repayForm.amount}
                    onChange={(e) =>
                      setRepayForm({ ...repayForm, amount: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase text-neutral-400 block mb-1">
                    Repayment Date
                  </label>
                  <input
                    type="date"
                    required
                    value={repayForm.repaymentDate}
                    onChange={(e) =>
                      setRepayForm({
                        ...repayForm,
                        repaymentDate: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-neutral-400 block mb-1">
                  Received Mode
                </label>
                <select
                  value={repayForm.paymentMethod}
                  onChange={(e) =>
                    setRepayForm({
                      ...repayForm,
                      paymentMethod: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                >
                  <option value="CASH">Cash</option>
                  <option value="FAWRAN">Fawran</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-neutral-400 block mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={repayForm.notes}
                  onChange={(e) =>
                    setRepayForm({ ...repayForm, notes: e.target.value })
                  }
                  placeholder="e.g. Monthly installment recovery"
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#2e2e2e]">
                <button
                  type="button"
                  onClick={() => setRepayModal(false)}
                  className="px-4 py-2 rounded-[6px] bg-[#2a2a2a] text-xs font-bold text-neutral-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-[6px] bg-emerald-400 hover:bg-emerald-300 text-[#1c1c1c] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Check size={14} />
                  <span>{saving ? "Saving..." : "Save Repayment"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Employee Profile Modal */}
      {profileModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#202020] border border-[#333333] rounded-[10px] shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#2e2e2e] flex items-center justify-between">
              <h3 className="text-sm font-black text-white">
                Add Employee Profile
              </h3>
              <button
                type="button"
                onClick={() => setProfileModal(false)}
                className="p-1 rounded hover:bg-[#2c2c2c] text-neutral-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={submitProfile} className="p-5 space-y-3.5">
              <div>
                <label className="text-[11px] font-bold uppercase text-neutral-400 block mb-1">
                  Employee Name *
                </label>
                <input
                  type="text"
                  required
                  value={profileForm.name}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, name: e.target.value })
                  }
                  placeholder="e.g. Rahim"
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase text-neutral-400 block mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    value={profileForm.designation}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        designation: e.target.value,
                      })
                    }
                    placeholder="Chef / Driver / Helper"
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase text-neutral-400 block mb-1">
                    Monthly Salary (QAR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={profileForm.monthlySalary}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        monthlySalary: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-neutral-400 block mb-1">
                  Phone
                </label>
                <input
                  type="text"
                  value={profileForm.phone}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, phone: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#2e2e2e]">
                <button
                  type="button"
                  onClick={() => setProfileModal(false)}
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
                  <span>{saving ? "Saving..." : "Add Employee"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

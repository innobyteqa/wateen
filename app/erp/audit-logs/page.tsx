"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ClipboardList, Download, Search } from "lucide-react";
import { formatCurrency, formatDateTime } from "@/lib/format";

interface AuditEntry {
  id: string;
  userCode: string | null;
  userName: string;
  userRole: string;
  shiftNumber: number;
  action: string;
  entityType: string;
  summary: string;
  amount: number | null;
  paymentMethod: string | null;
  createdAt: string;
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [userCode, setUserCode] = useState("");
  const [entityType, setEntityType] = useState("");
  const [action, setAction] = useState("");
  const [shiftNumber, setShiftNumber] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const buildParams = useCallback(() => {
    const qs = new URLSearchParams();
    if (userCode.trim()) qs.set("userCode", userCode.trim());
    if (entityType) qs.set("entityType", entityType);
    if (action) qs.set("action", action);
    if (shiftNumber) qs.set("shiftNumber", shiftNumber);
    if (fromDate) qs.set("from", fromDate);
    if (toDate) qs.set("to", toDate);
    return qs;
  }, [userCode, entityType, action, shiftNumber, fromDate, toDate]);

  const loadLogs = useCallback(async () => {
    try {
      const qs = buildParams();
      const res = await fetch(`/api/erp/audit-logs?${qs.toString()}`);
      const data = await res.json();
      setLogs(data.logs || []);
    } finally {
      setLoading(false);
    }
  }, [buildParams]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  function exportReport(format: "xlsx" | "csv") {
    const qs = buildParams();
    qs.set("format", format);
    const a = document.createElement("a");
    a.href = `/api/erp/audit-logs?${qs.toString()}`;
    a.download = "";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  return (
    <div className="space-y-5">
      <div className="border-b border-[#2a2a2a] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
            <ClipboardList size={20} className="text-[#faedcd]" />
            <span>Multi-Cashier Audit Log</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-0.5">
            Tracks who created, edited, deleted, or settled every bill, purchase, salary, and cash/card/Fawran/Keeta transaction with date, time, shift, and User ID.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => exportReport("csv")}
            className="px-3 py-2 rounded-[6px] bg-[#242424] hover:bg-[#303030] border border-[#363636] text-xs font-bold text-neutral-200 flex items-center gap-1.5 cursor-pointer"
          >
            <Download size={13} />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => exportReport("xlsx")}
            className="px-3.5 py-2 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            <Download size={13} />
            <span>Download Excel (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"
          />
          <input
            type="text"
            value={userCode}
            onChange={(e) => setUserCode(e.target.value)}
            placeholder="User ID (e.g. CSH-001)"
            className="w-full pl-9 pr-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-xs font-mono text-white"
          />
        </div>
        <select
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          className="px-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-xs text-white"
        >
          <option value="">All Modules</option>
          <option value="ORDER">Orders / POS</option>
          <option value="PURCHASE">Purchases</option>
          <option value="EXPENSE">Expenses</option>
          <option value="OTHER_INCOME">Other Income</option>
          <option value="SALARY">Salary / Advance / Loan</option>
          <option value="LOAN_REPAYMENT">Loan Repayment</option>
          <option value="PLATFORM_SETTLEMENT">Card/Keeta Deduction</option>
          <option value="SHIFT">Shift Switch</option>
          <option value="SETTLEMENT">Period Settle</option>
          <option value="PURCHASE_IMAGE">Clear Bill Photos</option>
          <option value="USER">Staff / Login</option>
        </select>
        <select
          value={action}
          onChange={(e) => setAction(e.target.value)}
          className="px-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-xs text-white"
        >
          <option value="">All Actions</option>
          <option value="CREATE">CREATE</option>
          <option value="UPDATE">UPDATE</option>
          <option value="DELETE">DELETE</option>
          <option value="SHIFT_SWITCH">SHIFT_SWITCH</option>
          <option value="SETTLE">SETTLE</option>
          <option value="CLEAR_IMAGES">CLEAR_IMAGES</option>
          <option value="LOGIN">LOGIN</option>
        </select>
        <select
          value={shiftNumber}
          onChange={(e) => setShiftNumber(e.target.value)}
          className="px-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-xs text-white"
        >
          <option value="">All Shifts</option>
          <option value="1">Shift 1</option>
          <option value="2">Shift 2</option>
          <option value="3">Shift 3</option>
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

      {/* Audit Table */}
      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#161616] border-b border-[#2a2a2a] text-[10px] font-mono uppercase text-neutral-400">
                <th className="py-3 px-4">Date &amp; Time</th>
                <th className="py-3 px-4">User ID &amp; Staff</th>
                <th className="py-3 px-4">Shift</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Module</th>
                <th className="py-3 px-4">Summary</th>
                <th className="py-3 px-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242424]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-500">
                    Loading audit logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-500">
                    No audit log entries match these filters.
                  </td>
                </tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id} className="hover:bg-[#222222]/60">
                    <td className="py-2.5 px-4 font-mono text-[11px] text-neutral-300">
                      {formatDateTime(l.createdAt)}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="font-mono font-bold text-[#faedcd] mr-1.5">
                        {l.userCode || "SYS"}
                      </span>
                      <span className="text-white">{l.userName}</span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-neutral-400">
                      S{l.shiftNumber}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                          l.action === "DELETE"
                            ? "bg-red-500/10 text-red-400 border-red-500/30"
                            : l.action === "CREATE"
                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                            : "bg-amber-500/10 text-amber-400 border-amber-500/30"
                        }`}
                      >
                        {l.action}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-neutral-300">
                      {l.entityType}
                    </td>
                    <td className="py-2.5 px-4 text-neutral-200 max-w-md">
                      {l.summary}
                      {l.paymentMethod ? ` (${l.paymentMethod})` : ""}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-white">
                      {l.amount !== null ? formatCurrency(l.amount) : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Clock,
  Wallet,
  CreditCard,
  Smartphone,
  Bike,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import { formatCurrency, formatDateTime } from "@/lib/format";

interface ShiftsData {
  live: {
    currency: string;
    activeShiftNumber: number;
    shiftOpenedAt: string | null;
    shiftOpeningCash: number;
    drawerCash: number;
    shiftByDaypart: Record<string, number>;
    lastSettledAt: string | null;
    balances: {
      cashBalance: number;
      cardGross: number;
      cardDeductions: number;
      cardBalance: number;
      fawranBalance: number;
      keetaGross: number;
      keetaDeductions: number;
      keetaBalance: number;
      otherIncomeTotal: number;
      cashOutflowTotal: number;
    };
    today: {
      totalSales: number;
      byDaypart: Record<string, number>;
      byShift: Record<string, number>;
    };
  };
  shifts: Array<{
    id: string;
    shiftNumber: number;
    status: string;
    openingCash: number;
    closingCash: number | null;
    openedAt: string;
    closedAt: string | null;
    openedByUserCode: string | null;
    closedByUserCode: string | null;
    notes: string | null;
  }>;
  settlements: Array<{
    id: string;
    settledAt: string;
    settledByUserCode: string | null;
    periodStart: string;
    periodEnd: string;
    cashBalance: number;
    cardBalance: number;
    fawranBalance: number;
    keetaBalance: number;
    notes: string | null;
  }>;
}

export default function ShiftsAndBalancesPage() {
  const router = useRouter();
  const [data, setData] = useState<ShiftsData | null>(null);
  const [loading, setLoading] = useState(true);

  const [nextShift, setNextShift] = useState(1);
  const [openingCash, setOpeningCash] = useState("0");
  const [shiftNotes, setShiftNotes] = useState("");
  const [settleNotes, setSettleNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/erp/shifts", { cache: "no-store" });
      if (res.ok) {
        const json: ShiftsData = await res.json();
        setData(json);
        const cur = json.live.activeShiftNumber;
        setNextShift(cur >= 3 ? 1 : cur + 1);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSwitchShift(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/erp/shifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SWITCH_SHIFT",
          nextShiftNumber: nextShift,
          openingCash: Number(openingCash || 0),
          notes: shiftNotes || null,
        }),
      });
      if (res.ok) {
        setMessage(`Switched active operations to Shift ${nextShift}.`);
        setShiftNotes("");
        await loadData();
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSettlePeriod() {
    if (
      !confirm(
        "Settle & Reset Active Live Balances now? Current Shop Cash, Card, Fawran, and Keeta balances will be archived into a Settlement record and live balances will reset to 0.00 for the new period. Historical reports remain untouched."
      )
    ) {
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/erp/shifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SETTLE_PERIOD",
          notes: settleNotes || null,
        }),
      });
      if (res.ok) {
        setMessage(
          "Period settled! Live balances have been reset to 0.00 for the new period."
        );
        setSettleNotes("");
        await loadData();
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  if (loading || !data) {
    return (
      <div className="py-12 text-center text-xs text-neutral-500">
        Loading shift &amp; balance status...
      </div>
    );
  }

  const { live } = data;

  return (
    <div className="space-y-6">
      <div className="border-b border-[#2a2a2a] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
            <Clock size={20} className="text-[#faedcd]" />
            <span>Shift Switch, Live Balances &amp; Settlement Reset</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-0.5">
            Real-time Shop Cash, Card, Fawran, Keeta, and Drawer Cash balances + 4-section sales breakdown &amp; period settlement.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="px-3.5 py-2 rounded-[6px] bg-[#242424] hover:bg-[#303030] border border-[#333333] text-xs font-bold text-[#faedcd] flex items-center gap-1.5 self-start cursor-pointer"
        >
          <RefreshCw size={13} />
          <span>Refresh Live Balances</span>
        </button>
      </div>

      {message && (
        <div className="p-3 rounded-[6px] bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold">
          {message}
        </div>
      )}

      {/* Live Unsettled Balances Breakdown (#12) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-[#1c1c1c] border border-[#2c2c2c] rounded-[8px] p-4">
          <div className="flex items-center justify-between text-neutral-400 mb-1.5">
            <span className="text-[10px] font-bold uppercase">
              Cash in Hand / Shop Cash
            </span>
            <Wallet size={15} className="text-emerald-400" />
          </div>
          <div className="text-xl font-black font-mono text-emerald-400">
            {formatCurrency(live.balances.cashBalance, live.currency)}
          </div>
          <div className="text-[10px] text-neutral-500 mt-1">
            Cash In − Cash Outflows
          </div>
        </div>

        <div className="bg-[#1c1c1c] border border-[#2c2c2c] rounded-[8px] p-4">
          <div className="flex items-center justify-between text-neutral-400 mb-1.5">
            <span className="text-[10px] font-bold uppercase">
              Card Balance (Net)
            </span>
            <CreditCard size={15} className="text-blue-400" />
          </div>
          <div className="text-xl font-black font-mono text-white">
            {formatCurrency(live.balances.cardBalance, live.currency)}
          </div>
          <div className="text-[10px] text-neutral-500 mt-1">
            Gross {live.balances.cardGross.toFixed(2)} − Ded{" "}
            {live.balances.cardDeductions.toFixed(2)}
          </div>
        </div>

        <div className="bg-[#1c1c1c] border border-[#2c2c2c] rounded-[8px] p-4">
          <div className="flex items-center justify-between text-neutral-400 mb-1.5">
            <span className="text-[10px] font-bold uppercase">
              Fawran Balance
            </span>
            <Smartphone size={15} className="text-[#faedcd]" />
          </div>
          <div className="text-xl font-black font-mono text-[#faedcd]">
            {formatCurrency(live.balances.fawranBalance, live.currency)}
          </div>
          <div className="text-[10px] text-neutral-500 mt-1">
            Direct Fawran transfers
          </div>
        </div>

        <div className="bg-[#1c1c1c] border border-[#2c2c2c] rounded-[8px] p-4">
          <div className="flex items-center justify-between text-neutral-400 mb-1.5">
            <span className="text-[10px] font-bold uppercase">
              Keeta Balance (Net)
            </span>
            <Bike size={15} className="text-amber-400" />
          </div>
          <div className="text-xl font-black font-mono text-amber-400">
            {formatCurrency(live.balances.keetaBalance, live.currency)}
          </div>
          <div className="text-[10px] text-neutral-500 mt-1">
            Gross {live.balances.keetaGross.toFixed(2)} − Ded{" "}
            {live.balances.keetaDeductions.toFixed(2)}
          </div>
        </div>

        <div className="bg-[#1c1c1c] border border-[#faedcd]/35 rounded-[8px] p-4">
          <div className="flex items-center justify-between text-[#faedcd] mb-1.5">
            <span className="text-[10px] font-bold uppercase">
              Shift {live.activeShiftNumber} Drawer Cash
            </span>
            <Clock size={15} />
          </div>
          <div className="text-xl font-black font-mono text-white">
            {formatCurrency(live.drawerCash, live.currency)}
          </div>
          <div className="text-[10px] text-neutral-400 mt-1">
            Opening {live.shiftOpeningCash.toFixed(2)} + Shift Cash
          </div>
        </div>
      </div>

      {/* 4-Section Daypart Sales Breakdown in Current Shift & Today (#16) */}
      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2a2a2a] pb-3">
          <div>
            <h2 className="text-sm font-bold text-white">
              4-Section Daypart &amp; 3-Shift Sales Breakdown
            </h2>
            <p className="text-[11px] text-neutral-400">
              Active since:{" "}
              {live.lastSettledAt
                ? formatDateTime(live.lastSettledAt)
                : "Beginning of records (not yet settled)"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {(
            [
              { k: "BREAKFAST", label: "Breakfast" },
              { k: "LUNCH", label: "Lunch" },
              { k: "EVENING_TEA", label: "Evening Tea" },
              { k: "DINNER", label: "Dinner" },
            ] as const
          ).map((dp) => (
            <div
              key={dp.k}
              className="p-3.5 rounded-[6px] bg-[#151515] border border-[#262626] space-y-1"
            >
              <span className="text-[11px] font-bold text-neutral-300 block">
                {dp.label}
              </span>
              <div className="text-base font-black font-mono text-[#faedcd]">
                {formatCurrency(live.today.byDaypart[dp.k] ?? 0, live.currency)}
              </div>
              <span className="text-[10px] font-mono text-neutral-500 block">
                Current Shift:{" "}
                {formatCurrency(live.shiftByDaypart[dp.k] ?? 0, live.currency)}
              </span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-3 pt-2">
          {[1, 2, 3].map((sn) => (
            <div
              key={sn}
              className={`p-3 rounded-[6px] border text-xs font-mono flex items-center justify-between ${
                live.activeShiftNumber === sn
                  ? "bg-[#faedcd]/10 border-[#faedcd]/40 text-[#faedcd]"
                  : "bg-[#151515] border-[#262626] text-neutral-300"
              }`}
            >
              <span className="font-bold">
                Shift {sn} {live.activeShiftNumber === sn ? "(Active)" : ""}
              </span>
              <span className="font-black">
                {formatCurrency(
                  live.today.byShift[String(sn)] ?? 0,
                  live.currency
                )}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Shift Switch + Period Settlement Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Switch Shift Form */}
        <form
          onSubmit={handleSwitchShift}
          className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-5 space-y-4"
        >
          <div className="border-b border-[#2a2a2a] pb-2">
            <h2 className="text-sm font-black text-white">
              Switch Active Shift (Shift 1 / 2 / 3)
            </h2>
            <p className="text-[11px] text-neutral-400">
              Closes the current shift drawer and opens the next cashier shift.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3].map((sn) => (
              <button
                key={sn}
                type="button"
                onClick={() => setNextShift(sn)}
                className={`py-2 rounded-[6px] border text-xs font-extrabold cursor-pointer ${
                  nextShift === sn
                    ? "bg-[#faedcd] text-[#1c1c1c] border-[#faedcd]"
                    : "bg-[#141414] text-neutral-300 border-[#2e2e2e]"
                }`}
              >
                Shift {sn}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-neutral-400 block mb-1">
                New Shift Opening Cash
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-neutral-400 block mb-1">
                Handover Note
              </label>
              <input
                type="text"
                value={shiftNotes}
                onChange={(e) => setShiftNotes(e.target.value)}
                placeholder="Optional note"
                className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] font-black text-xs cursor-pointer"
          >
            {busy ? "Processing..." : `Close Current & Start Shift ${nextShift}`}
          </button>
        </form>

        {/* Period Settlement Reset Card (#12) */}
        <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="border-b border-[#2a2a2a] pb-2">
              <h2 className="text-sm font-black text-white">
                Settle Period &amp; Reset Live Balances
              </h2>
              <p className="text-[11px] text-neutral-400">
                When closing a month/period (e.g. Dec 31 / Jan 1), click Settle to snapshot current Shop Cash, Card, Fawran, and Keeta balances and reset the live balance view to 0.00 for the new period. Historical reports remain intact.
              </p>
            </div>

            <div>
              <label className="text-[11px] font-bold text-neutral-400 block mb-1">
                Settlement Note (e.g. December 2026 Closing)
              </label>
              <input
                type="text"
                value={settleNotes}
                onChange={(e) => setSettleNotes(e.target.value)}
                placeholder="e.g. End-of-month settlement verified by Admin"
                className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleSettlePeriod}
            className="w-full py-2.5 rounded-[6px] bg-emerald-400 hover:bg-emerald-300 text-[#1c1c1c] font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 size={15} />
            <span>Settle Period &amp; Reset Active Balances</span>
          </button>
        </div>
      </div>

      {/* Settlement History */}
      {data.settlements.length > 0 && (
        <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#2a2a2a]">
            <h2 className="text-sm font-bold text-white">
              Past Period Settlements
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse font-mono">
              <thead>
                <tr className="bg-[#161616] border-b border-[#2a2a2a] text-[10px] uppercase text-neutral-400">
                  <th className="py-2.5 px-4">Settled At</th>
                  <th className="py-2.5 px-4">By</th>
                  <th className="py-2.5 px-4 text-right">Cash</th>
                  <th className="py-2.5 px-4 text-right">Card</th>
                  <th className="py-2.5 px-4 text-right">Fawran</th>
                  <th className="py-2.5 px-4 text-right">Keeta</th>
                  <th className="py-2.5 px-4 font-sans">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#242424]">
                {data.settlements.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 px-4 text-neutral-300">
                      {formatDateTime(s.settledAt)}
                    </td>
                    <td className="py-2.5 px-4 text-[#faedcd]">
                      {s.settledByUserCode || "—"}
                    </td>
                    <td className="py-2.5 px-4 text-right text-emerald-400">
                      {formatCurrency(s.cashBalance)}
                    </td>
                    <td className="py-2.5 px-4 text-right text-white">
                      {formatCurrency(s.cardBalance)}
                    </td>
                    <td className="py-2.5 px-4 text-right text-white">
                      {formatCurrency(s.fawranBalance)}
                    </td>
                    <td className="py-2.5 px-4 text-right text-amber-400">
                      {formatCurrency(s.keetaBalance)}
                    </td>
                    <td className="py-2.5 px-4 font-sans text-neutral-400">
                      {s.notes || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

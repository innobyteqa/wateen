"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw, Radio, Clock, Wallet, ArrowRight } from "lucide-react";
import { formatCurrency } from "@/lib/format";

interface LiveStatsData {
  currency: string;
  activeShiftNumber: number;
  drawerCash: number;
  balances: {
    cashBalance: number;
    cardBalance: number;
    fawranBalance: number;
    keetaBalance: number;
  };
  today: {
    totalSales: number;
    orderCount: number;
    byPayment: Record<string, number>;
    byDaypart: Record<string, number>;
    updatedAt: string;
  };
}

export function LiveTodaySaleTile({ initialData }: { initialData: LiveStatsData }) {
  const [data, setData] = useState<LiveStatsData>(initialData);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/erp/live-stats", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      void refresh();
    }, 5000);
    return () => clearInterval(id);
  }, [refresh]);

  const timeStr = new Date(data.today.updatedAt).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  return (
    <div className="bg-[#1c1c1c] border border-[#353535] rounded-[10px] p-5 shadow-lg space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#2a2a2a] pb-3.5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Radio size={18} className="animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400">
                Today&apos;s Sale (Real-Time)
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[#242424] text-neutral-300 border border-[#333333]">
                Shift {data.activeShiftNumber}
              </span>
            </div>
            <div className="text-2xl md:text-3xl font-black font-mono text-white">
              {formatCurrency(data.today.totalSales, data.currency)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <span className="text-[11px] font-mono text-neutral-400">
            {data.today.orderCount} bills • Updated {timeStr}
          </span>
          <button
            type="button"
            onClick={refresh}
            className="p-2 rounded-[6px] bg-[#242424] hover:bg-[#303030] border border-[#333333] text-[#faedcd] cursor-pointer"
            title="Refresh live sales now"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* Live Payment Mode + 4-Section Daypart Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="space-y-2">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-400 block">
            Today by Payment Mode
          </span>
          <div className="grid grid-cols-4 gap-2">
            {(["CASH", "CARD", "FAWRAN", "KEETA"] as const).map((pm) => (
              <div
                key={pm}
                className="p-2.5 rounded-[6px] bg-[#151515] border border-[#262626]"
              >
                <span className="text-[10px] text-neutral-400 block">{pm}</span>
                <span className="font-mono font-bold text-white text-xs">
                  {(data.today.byPayment[pm] ?? 0).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-400 block">
            Today by 4 Daypart Sections
          </span>
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                { k: "BREAKFAST", label: "Breakfast" },
                { k: "LUNCH", label: "Lunch" },
                { k: "EVENING_TEA", label: "Eve Tea" },
                { k: "DINNER", label: "Dinner" },
              ] as const
            ).map((dp) => (
              <div
                key={dp.k}
                className="p-2.5 rounded-[6px] bg-[#151515] border border-[#262626]"
              >
                <span className="text-[10px] text-neutral-400 block">
                  {dp.label}
                </span>
                <span className="font-mono font-bold text-[#faedcd] text-xs">
                  {(data.today.byDaypart[dp.k] ?? 0).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Unsettled Balances Bar */}
      <div className="pt-3 border-t border-[#2a2a2a] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4 font-mono">
          <span className="flex items-center gap-1.5 text-neutral-300">
            <Wallet size={13} className="text-[#faedcd]" />
            Shop Cash:{" "}
            <strong className="text-emerald-400">
              {formatCurrency(data.balances.cashBalance, data.currency)}
            </strong>
          </span>
          <span className="text-neutral-400">
            Card:{" "}
            <strong className="text-white">
              {formatCurrency(data.balances.cardBalance, data.currency)}
            </strong>
          </span>
          <span className="text-neutral-400">
            Fawran:{" "}
            <strong className="text-white">
              {formatCurrency(data.balances.fawranBalance, data.currency)}
            </strong>
          </span>
          <span className="text-neutral-400">
            Keeta:{" "}
            <strong className="text-white">
              {formatCurrency(data.balances.keetaBalance, data.currency)}
            </strong>
          </span>
          <span className="flex items-center gap-1 text-neutral-400">
            <Clock size={12} className="text-[#faedcd]" />
            Shift Drawer:{" "}
            <strong className="text-[#faedcd]">
              {formatCurrency(data.drawerCash, data.currency)}
            </strong>
          </span>
        </div>

        <Link
          href="/erp/shifts"
          className="text-xs font-bold text-[#faedcd] hover:underline flex items-center gap-1"
        >
          <span>Shift Switch &amp; Settle</span>
          <ArrowRight size={12} />
        </Link>
      </div>
    </div>
  );
}

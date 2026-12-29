"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShoppingCart,
  Receipt,
  UtensilsCrossed,
  Plus,
  LogOut,
  Menu,
  X,
  Clock,
} from "lucide-react";
import { ErpSidebar } from "./ErpSidebar";

interface ErpHeaderProps {
  branchName?: string;
  branchCode?: string;
  currency?: string;
  userName?: string;
  userRole?: string;
  userCode?: string;
  activeShiftNumber?: number;
}

export function ErpHeader({
  branchName = "Wateen Restaurant",
  branchCode = "WTN-01",
  currency = "QAR",
  userName = "Wateen Admin",
  userRole = "MANAGER",
  userCode = "ADM-001",
  activeShiftNumber = 1,
}: ErpHeaderProps) {
  const router = useRouter();
  const [isOnline, setIsOnline] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        router.push("/erp/pos");
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [router]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      <header className="h-16 bg-[#181818] border-b border-[#2a2a2a] text-white px-4 md:px-6 flex items-center justify-between sticky top-0 z-40 shadow-md print:hidden">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="md:hidden p-2 rounded-[5px] bg-[#242424] border border-[#333333] text-neutral-300 hover:text-white"
            aria-label="Open menu"
          >
            <Menu size={16} />
          </button>

          <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-[6px] bg-[#242424] border border-[#383838] min-w-0">
            <UtensilsCrossed size={16} className="text-[#faedcd] shrink-0" />
            <div className="leading-tight min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-extrabold text-white truncate">
                  {branchName}
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.2 bg-[#faedcd]/10 text-[#faedcd] rounded border border-[#faedcd]/20 shrink-0">
                  {branchCode}
                </span>
              </div>
              <span className="text-[10px] text-neutral-400 block truncate">
                Operations • Currency ({currency})
              </span>
            </div>
          </div>

          <Link
            href="/erp/shifts"
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#222222] hover:bg-[#2a2a2a] border border-[#303030] text-[10px] font-mono font-bold text-[#faedcd]"
            title="Switch Shift or Check Balances"
          >
            <Clock size={12} />
            <span>Shift {activeShiftNumber}</span>
          </Link>

          <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#222222] border border-[#303030] text-[10px] font-semibold">
            {isOnline ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-emerald-400">Live Sync</span>
              </>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span className="text-amber-400">Offline</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/erp/purchases"
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] bg-[#242424] hover:bg-[#2c2c2c] border border-[#333333] text-xs font-bold text-neutral-200 transition-colors"
          >
            <Plus size={13} className="text-[#faedcd]" />
            <span>Add Purchase Bill</span>
          </Link>

          <Link
            href="/erp/pos"
            className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-[5px] bg-[#faedcd] text-[#1c1c1c] hover:bg-[#ebd59f] font-extrabold text-xs transition-colors shadow-xs"
          >
            <ShoppingCart size={13} />
            <span>POS Billing</span>
            <kbd className="text-[9px] font-mono bg-[#1c1c1c]/15 px-1 py-0.5 rounded ml-1">
              F2
            </kbd>
          </Link>

          <Link
            href="/erp/reports/monthly-summary"
            className="p-2 rounded-[5px] bg-[#242424] hover:bg-[#2c2c2c] border border-[#333333] text-neutral-300 hover:text-white transition-colors"
            title="Monthly Summary Sheet"
          >
            <Receipt size={16} />
          </Link>

          <div className="flex items-center gap-2 pl-2 border-l border-[#303030]">
            <div className="w-7 h-7 rounded-full bg-[#faedcd] text-[#1c1c1c] flex items-center justify-center font-extrabold text-xs">
              {userName.slice(0, 1).toUpperCase()}
            </div>
            <div className="hidden lg:block leading-tight text-right">
              <span className="text-xs font-bold text-white block">
                {userName}
              </span>
              <span className="text-[9px] font-mono font-bold text-[#faedcd] uppercase tracking-wider block">
                {userCode} • {userRole}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="p-1.5 rounded-[5px] bg-[#242424] hover:bg-red-500/15 hover:text-red-400 border border-[#333333] text-neutral-400 transition-colors cursor-pointer"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex print:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex flex-col bg-[#141414] h-full overflow-y-auto">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#262626]">
              <span className="text-xs font-black uppercase tracking-widest text-[#faedcd]">
                Navigation
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded bg-[#222222] text-neutral-300"
              >
                <X size={15} />
              </button>
            </div>
            <ErpSidebar onNavigate={() => setMobileMenuOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}

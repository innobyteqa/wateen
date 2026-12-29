"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingCart,
  Receipt,
  FolderTree,
  Utensils,
  Truck,
  Building2,
  Wallet,
  BarChart3,
  TrendingUp,
  ShieldCheck,
  Sliders,
  Coins,
  Users,
  Landmark,
  Clock,
  FileSpreadsheet,
  ClipboardList,
} from "lucide-react";

const navigationGroups = [
  {
    title: "Restaurant Operations",
    items: [
      { label: "Dashboard", href: "/erp", icon: LayoutDashboard },
      { label: "POS Billing", href: "/erp/pos", icon: ShoppingCart, badge: "F2" },
      { label: "Orders & Bills", href: "/erp/orders", icon: Receipt },
      { label: "Shifts & Balances", href: "/erp/shifts", icon: Clock },
    ],
  },
  {
    title: "Menu Management",
    items: [
      { label: "Categories & Subcategories", href: "/erp/menu/categories", icon: FolderTree },
      { label: "Menu Items", href: "/erp/menu/items", icon: Utensils },
    ],
  },
  {
    title: "Purchases, Income & Payroll",
    items: [
      { label: "Shop Purchases & Bills", href: "/erp/purchases", icon: Truck },
      { label: "Suppliers", href: "/erp/suppliers", icon: Building2 },
      { label: "Daily Expenses", href: "/erp/expenses", icon: Wallet },
      { label: "Other Income", href: "/erp/other-income", icon: Coins },
      { label: "Staff Payroll & Loans", href: "/erp/payroll", icon: Users },
      { label: "Card & Keeta Deductions", href: "/erp/settlements", icon: Landmark },
    ],
  },
  {
    title: "Reports & Profit",
    items: [
      { label: "Monthly Summary Sheet", href: "/erp/reports/monthly-summary", icon: FileSpreadsheet },
      { label: "Daily / Weekly / Monthly", href: "/erp/reports", icon: BarChart3 },
      { label: "Profit & Loss", href: "/erp/reports/profit-loss", icon: TrendingUp },
    ],
  },
  {
    title: "Administration",
    items: [
      { label: "Staff & Roles", href: "/erp/roles", icon: ShieldCheck },
      { label: "Audit Log", href: "/erp/audit-logs", icon: ClipboardList },
      { label: "Branch & Daypart Settings", href: "/erp/settings", icon: Sliders },
    ],
  },
];

export function ErpSidebar({ onNavigate }: { onNavigate?: () => void } = {}) {
  const pathname = usePathname();

  return (
    <aside className="w-60 bg-[#141414] text-white flex flex-col justify-between shrink-0 border-r border-[#222222] min-h-[calc(100vh-4rem)]">
      <div className="p-3 space-y-6">
        <div className="px-3 pt-2 pb-2 border-b border-[#262626]">
          <Link href="/erp" onClick={onNavigate} className="block">
            <span className="font-black text-sm tracking-widest uppercase text-white">
              Wateen
            </span>
            <span className="block text-[9px] font-mono tracking-widest text-[#faedcd] uppercase font-bold">
              Restaurant ERP System
            </span>
          </Link>
        </div>

        <div className="space-y-5">
          {navigationGroups.map((group) => (
            <div key={group.title}>
              <span className="px-3 text-[10px] font-bold uppercase tracking-wider text-neutral-500 block mb-1.5">
                {group.title}
              </span>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isExactOnly =
                    item.href === "/erp" || item.href === "/erp/reports";
                  const isActive = isExactOnly
                    ? pathname === item.href
                    : pathname === item.href || pathname.startsWith(item.href + "/");

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onNavigate}
                      className={`flex items-center justify-between px-3 py-2 rounded-[5px] text-xs font-semibold transition-all ${
                        isActive
                          ? "bg-[#faedcd] text-[#1c1c1c] font-bold shadow-xs"
                          : "text-neutral-400 hover:text-white hover:bg-[#222222]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          size={15}
                          className={isActive ? "text-[#1c1c1c] shrink-0" : "text-[#faedcd] shrink-0"}
                        />
                        <span className="truncate">{item.label}</span>
                      </div>
                      {item.badge && (
                        <span
                          className={`text-[9px] font-mono px-1 py-0.2 rounded ${
                            isActive
                              ? "bg-[#1c1c1c]/15 text-[#1c1c1c]"
                              : "bg-[#282828] text-neutral-400"
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="p-3 border-t border-[#222222] bg-[#121212]">
        <div className="px-3 py-1.5 text-[10px] font-mono text-neutral-500">
          Wateen ERP • v1.0 Operations
        </div>
      </div>
    </aside>
  );
}

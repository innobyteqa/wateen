"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ShoppingCart,
  Search,
  Plus,
  Minus,
  Trash2,
  CreditCard,
  Banknote,
  Split,
  CheckCircle2,
  Utensils,
} from "lucide-react";
import { formatCurrency } from "@/lib/format";
import { PrintableOrder, ReceiptModal } from "@/components/erp/ReceiptModal";

interface Subcategory {
  id: string;
  name: string;
}

interface Category {
  id: string;
  name: string;
  isActive: boolean;
  subcategories: Subcategory[];
}

interface MenuItem {
  id: string;
  name: string;
  sku: string | null;
  imageUrl: string | null;
  price: number;
  isVeg: boolean;
  isAvailable: boolean;
  categoryId: string;
  subcategoryId: string | null;
  category: { id: string; name: string };
  subcategory: { id: string; name: string } | null;
}

interface CartItem {
  menuItemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
}

interface BranchInfo {
  name: string;
  currency: string;
  taxRate: number;
  address: string | null;
  phone: string | null;
}

export default function PosPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [branch, setBranch] = useState<BranchInfo>({
    name: "Wateen Main Kitchen & Dine-In",
    currency: "QAR",
    taxRate: 0,
    address: null,
    phone: null,
  });
  const [loading, setLoading] = useState(true);

  const [selectedCatId, setSelectedCatId] = useState("ALL");
  const [selectedSubId, setSelectedSubId] = useState("ALL");
  const [search, setSearch] = useState("");

  // Cart & Order state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderType, setOrderType] = useState<"DINE_IN" | "TAKEAWAY" | "DELIVERY">(
    "DINE_IN"
  );
  const [tableNumber, setTableNumber] = useState("T-01");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");

  const [discountType, setDiscountType] = useState<"FIXED" | "PERCENT">("FIXED");
  const [discountValue, setDiscountValue] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<
    "CASH" | "CARD" | "SPLIT" | "ONLINE"
  >("CASH");
  const [cashTendered, setCashTendered] = useState("");
  const [splitCashAmount, setSplitCashAmount] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [completedOrder, setCompletedOrder] = useState<PrintableOrder | null>(
    null
  );

  const loadPosData = useCallback(async () => {
    try {
      const [catRes, itemRes, settingsRes] = await Promise.all([
        fetch("/api/erp/menu/categories"),
        fetch("/api/erp/menu/items?availableOnly=true"),
        fetch("/api/erp/settings"),
      ]);
      const [catData, itemData, settingsData] = await Promise.all([
        catRes.json(),
        itemRes.json(),
        settingsRes.json(),
      ]);
      setCategories((catData.categories || []).filter((c: Category) => c.isActive));
      setItems(itemData.items || []);
      if (settingsData.branch) {
        setBranch(settingsData.branch);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPosData();
  }, [loadPosData]);

  const activeCategory = useMemo(
    () => categories.find((c) => c.id === selectedCatId) || null,
    [categories, selectedCatId]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (selectedCatId !== "ALL" && it.categoryId !== selectedCatId) return false;
      if (selectedSubId !== "ALL" && it.subcategoryId !== selectedSubId) return false;
      if (
        q &&
        !it.name.toLowerCase().includes(q) &&
        !(it.sku || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, selectedCatId, selectedSubId, search]);

  function addToCart(item: MenuItem) {
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItemId === item.id);
      if (existing) {
        return prev.map((c) =>
          c.menuItemId === item.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [
        ...prev,
        {
          menuItemId: item.id,
          name: item.name,
          unitPrice: item.price,
          quantity: 1,
        },
      ];
    });
  }

  function updateQty(menuItemId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((c) =>
          c.menuItemId === menuItemId
            ? { ...c, quantity: c.quantity + delta }
            : c
        )
        .filter((c) => c.quantity > 0)
    );
  }

  const subtotal = useMemo(
    () => cart.reduce((sum, c) => sum + c.unitPrice * c.quantity, 0),
    [cart]
  );

  const discountAmount = useMemo(() => {
    const val = Number(discountValue || 0);
    if (val <= 0) return 0;
    const raw =
      discountType === "PERCENT"
        ? (subtotal * Math.min(100, val)) / 100
        : val;
    return Math.min(subtotal, raw);
  }, [subtotal, discountType, discountValue]);

  const taxAmount = useMemo(() => {
    const taxable = Math.max(0, subtotal - discountAmount);
    return (taxable * (branch.taxRate || 0)) / 100;
  }, [subtotal, discountAmount, branch.taxRate]);

  const grandTotal = useMemo(
    () => Math.max(0, subtotal - discountAmount + taxAmount),
    [subtotal, discountAmount, taxAmount]
  );

  const cashTenderedNum = Number(cashTendered || 0);
  const changeDue =
    paymentMethod === "CASH" && cashTenderedNum > grandTotal
      ? cashTenderedNum - grandTotal
      : 0;

  const splitCashNum = Math.min(grandTotal, Math.max(0, Number(splitCashAmount || 0)));
  const splitCardNum = Math.max(0, grandTotal - splitCashNum);

  async function submitOrder() {
    if (cart.length === 0) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/erp/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderType,
          tableNumber: orderType === "DINE_IN" ? tableNumber : null,
          customerName: customerName || null,
          customerPhone: customerPhone || null,
          status: "COMPLETED",
          paymentMethod,
          discountType,
          discountValue: Number(discountValue || 0),
          cashTendered:
            paymentMethod === "CASH"
              ? cashTenderedNum > 0
                ? cashTenderedNum
                : grandTotal
              : 0,
          cashAmount: paymentMethod === "SPLIT" ? splitCashNum : 0,
          cardAmount: paymentMethod === "SPLIT" ? splitCardNum : 0,
          notes: notes || null,
          items: cart.map((c) => ({
            menuItemId: c.menuItemId,
            itemName: c.name,
            quantity: c.quantity,
            unitPrice: c.unitPrice,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to place order");
        return;
      }

      setCompletedOrder(data.order);
      setCart([]);
      setDiscountValue("");
      setCashTendered("");
      setSplitCashAmount("");
      setCustomerName("");
      setCustomerPhone("");
      setNotes("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="border-b border-[#2a2a2a] pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 print:hidden">
        <div>
          <h1 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
            <ShoppingCart size={20} className="text-[#faedcd]" />
            <span>POS Billing Terminal</span>
          </h1>
          <p className="text-xs text-neutral-400">
            Select dishes by category &amp; subcategory, configure order type, and print customer bills.
          </p>
        </div>
        <div className="text-xs font-mono text-neutral-400 bg-[#1c1c1c] border border-[#2a2a2a] px-3 py-1.5 rounded-[6px]">
          Tax Rate: <span className="text-[#faedcd] font-bold">{branch.taxRate}%</span> • Currency:{" "}
          <span className="text-[#faedcd] font-bold">{branch.currency}</span>
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 print:hidden">
        {/* Left: Menu Selection (7 cols) */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-3">
          {/* Search + Category Tabs */}
          <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-3.5 space-y-3">
            <div className="relative">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dish by name or SKU (e.g. Butter Naan, CRY-003)..."
                className="w-full pl-9 pr-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs text-white"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedCatId("ALL");
                  setSelectedSubId("ALL");
                }}
                className={`px-3 py-1.5 rounded-[5px] text-xs font-extrabold transition-colors cursor-pointer ${
                  selectedCatId === "ALL"
                    ? "bg-[#faedcd] text-[#1c1c1c]"
                    : "bg-[#242424] text-neutral-300 hover:bg-[#2f2f2f]"
                }`}
              >
                All Dishes
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCatId(cat.id);
                    setSelectedSubId("ALL");
                  }}
                  className={`px-3 py-1.5 rounded-[5px] text-xs font-extrabold transition-colors cursor-pointer ${
                    selectedCatId === cat.id
                      ? "bg-[#faedcd] text-[#1c1c1c]"
                      : "bg-[#242424] text-neutral-300 hover:bg-[#2f2f2f]"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            {activeCategory && activeCategory.subcategories.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#262626]">
                <button
                  type="button"
                  onClick={() => setSelectedSubId("ALL")}
                  className={`px-2.5 py-1 rounded-[5px] text-[11px] font-semibold cursor-pointer ${
                    selectedSubId === "ALL"
                      ? "bg-[#faedcd]/20 text-[#faedcd] border border-[#faedcd]/40"
                      : "bg-[#151515] text-neutral-400 border border-[#2a2a2a]"
                  }`}
                >
                  All {activeCategory.name}
                </button>
                {activeCategory.subcategories.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSelectedSubId(sub.id)}
                    className={`px-2.5 py-1 rounded-[5px] text-[11px] font-semibold cursor-pointer ${
                      selectedSubId === sub.id
                        ? "bg-[#faedcd]/20 text-[#faedcd] border border-[#faedcd]/40"
                        : "bg-[#151515] text-neutral-400 border border-[#2a2a2a]"
                    }`}
                  >
                    {sub.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Dishes Grid */}
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="h-28 rounded-[8px] bg-[#1c1c1c] border border-[#2a2a2a] animate-pulse"
                />
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-10 text-center text-xs text-neutral-500">
              No available dishes found for this filter.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {filteredItems.map((item) => {
                const inCart = cart.find((c) => c.menuItemId === item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => addToCart(item)}
                    className={`text-left p-3 rounded-[8px] border transition-all flex flex-col justify-between min-h-[124px] cursor-pointer ${
                      inCart
                        ? "bg-[#242424] border-[#faedcd]/60 shadow-sm"
                        : "bg-[#1c1c1c] border-[#2a2a2a] hover:border-[#faedcd]/50 hover:bg-[#222222]"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        {item.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-12 h-12 rounded-[6px] object-cover border border-[#303030] shrink-0 bg-[#141414]"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-[6px] border border-[#2a2a2a] bg-[#141414] flex items-center justify-center shrink-0">
                            <Utensils size={14} className="text-neutral-600" />
                          </div>
                        )}
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              item.isVeg ? "bg-emerald-400" : "bg-red-400"
                            }`}
                            title={item.isVeg ? "Veg" : "Non-Veg"}
                          />
                          {inCart && (
                            <span className="text-[10px] font-mono font-black px-1.5 py-0.2 rounded bg-[#faedcd] text-[#1c1c1c]">
                              x{inCart.quantity}
                            </span>
                          )}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs font-extrabold text-white leading-snug line-clamp-2">
                          {item.name}
                        </div>
                        <div className="text-[10px] text-neutral-500 truncate">
                          {item.subcategory?.name || item.category.name}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 mt-2 border-t border-[#282828]">
                      <span className="text-xs font-mono font-black text-[#faedcd]">
                        {formatCurrency(item.price, branch.currency)}
                      </span>
                      {item.sku && (
                        <span className="text-[9px] font-mono text-neutral-500">
                          {item.sku}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Current Bill / Cart Panel (5 cols) */}
        <div className="lg:col-span-5 xl:col-span-4">
          <div className="bg-[#1c1c1c] border border-[#2c2c2c] rounded-[10px] p-4 space-y-4 sticky top-20">
            <div className="flex items-center justify-between border-b border-[#2a2a2a] pb-3">
              <div className="flex items-center gap-2">
                <Utensils size={15} className="text-[#faedcd]" />
                <span className="text-sm font-black text-white">Current Bill</span>
              </div>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-[11px] font-bold text-red-400 hover:underline cursor-pointer"
                >
                  Clear Cart
                </button>
              )}
            </div>

            {/* Order Type Selector */}
            <div className="grid grid-cols-3 gap-1.5 bg-[#141414] p-1 rounded-[6px] border border-[#282828]">
              {(["DINE_IN", "TAKEAWAY", "DELIVERY"] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setOrderType(type)}
                  className={`py-1.5 rounded-[5px] text-[11px] font-extrabold transition-colors cursor-pointer ${
                    orderType === type
                      ? "bg-[#faedcd] text-[#1c1c1c]"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  {type === "DINE_IN"
                    ? "Dine-In"
                    : type === "TAKEAWAY"
                    ? "Takeaway"
                    : "Delivery"}
                </button>
              ))}
            </div>

            {/* Table / Customer Details */}
            {orderType === "DINE_IN" ? (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold uppercase text-neutral-500 block mb-1">
                    Table #
                  </label>
                  <input
                    type="text"
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    placeholder="T-01"
                    className="w-full px-2.5 py-1.5 rounded bg-[#141414] border border-[#2e2e2e] text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-neutral-500 block mb-1">
                    Guest Name
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-2.5 py-1.5 rounded bg-[#141414] border border-[#2e2e2e] text-xs text-white"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold uppercase text-neutral-500 block mb-1">
                    Customer Name
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Customer name"
                    className="w-full px-2.5 py-1.5 rounded bg-[#141414] border border-[#2e2e2e] text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-neutral-500 block mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+974..."
                    className="w-full px-2.5 py-1.5 rounded bg-[#141414] border border-[#2e2e2e] text-xs font-mono text-white"
                  />
                </div>
              </div>
            )}

            {/* Cart Items */}
            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {cart.length === 0 ? (
                <div className="py-8 text-center text-xs text-neutral-500 border border-dashed border-[#2c2c2c] rounded-[6px]">
                  Tap dishes on the left to add them to this bill.
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={item.menuItemId}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-[6px] bg-[#161616] border border-[#262626]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate">
                        {item.name}
                      </div>
                      <div className="text-[10px] font-mono text-neutral-400">
                        {formatCurrency(item.unitPrice, branch.currency)} each
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateQty(item.menuItemId, -1)}
                        className="w-6 h-6 rounded bg-[#242424] hover:bg-[#333333] text-white flex items-center justify-center cursor-pointer"
                      >
                        <Minus size={11} />
                      </button>
                      <span className="w-6 text-center text-xs font-mono font-bold text-[#faedcd]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.menuItemId, 1)}
                        className="w-6 h-6 rounded bg-[#242424] hover:bg-[#333333] text-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus size={11} />
                      </button>
                    </div>

                    <div className="text-right w-18 shrink-0">
                      <div className="text-xs font-mono font-bold text-white">
                        {(item.unitPrice * item.quantity).toFixed(2)}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => updateQty(item.menuItemId, -item.quantity)}
                      className="text-neutral-500 hover:text-red-400 p-1 cursor-pointer"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Discount & Totals */}
            <div className="border-t border-[#2a2a2a] pt-3 space-y-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-neutral-400">
                  Discount:
                </span>
                <div className="flex rounded bg-[#141414] border border-[#2e2e2e] p-0.5">
                  <button
                    type="button"
                    onClick={() => setDiscountType("FIXED")}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                      discountType === "FIXED"
                        ? "bg-[#faedcd] text-[#1c1c1c]"
                        : "text-neutral-400"
                    }`}
                  >
                    {branch.currency}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscountType("PERCENT")}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                      discountType === "PERCENT"
                        ? "bg-[#faedcd] text-[#1c1c1c]"
                        : "text-neutral-400"
                    }`}
                  >
                    %
                  </button>
                </div>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder="0"
                  className="flex-1 px-2.5 py-1 rounded bg-[#141414] border border-[#2e2e2e] text-xs font-mono text-white text-right"
                />
              </div>

              <div className="space-y-1 pt-1 font-mono">
                <div className="flex justify-between text-neutral-400">
                  <span>Subtotal</span>
                  <span>{formatCurrency(subtotal, branch.currency)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-amber-400">
                    <span>Discount</span>
                    <span>-{formatCurrency(discountAmount, branch.currency)}</span>
                  </div>
                )}
                {taxAmount > 0 && (
                  <div className="flex justify-between text-neutral-400">
                    <span>Tax ({branch.taxRate}%)</span>
                    <span>{formatCurrency(taxAmount, branch.currency)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-black text-[#faedcd] pt-2 border-t border-[#2a2a2a]">
                  <span>TOTAL</span>
                  <span>{formatCurrency(grandTotal, branch.currency)}</span>
                </div>
              </div>
            </div>

            {/* Payment Method */}
            <div className="space-y-2 pt-2 border-t border-[#2a2a2a]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
                Payment Method
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("CASH")}
                  className={`py-2 rounded-[6px] border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                    paymentMethod === "CASH"
                      ? "bg-[#faedcd] text-[#1c1c1c] border-[#faedcd]"
                      : "bg-[#161616] text-neutral-300 border-[#2e2e2e]"
                  }`}
                >
                  <Banknote size={13} />
                  <span>Cash</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("CARD")}
                  className={`py-2 rounded-[6px] border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                    paymentMethod === "CARD"
                      ? "bg-[#faedcd] text-[#1c1c1c] border-[#faedcd]"
                      : "bg-[#161616] text-neutral-300 border-[#2e2e2e]"
                  }`}
                >
                  <CreditCard size={13} />
                  <span>Card</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("SPLIT")}
                  className={`py-2 rounded-[6px] border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                    paymentMethod === "SPLIT"
                      ? "bg-[#faedcd] text-[#1c1c1c] border-[#faedcd]"
                      : "bg-[#161616] text-neutral-300 border-[#2e2e2e]"
                  }`}
                >
                  <Split size={13} />
                  <span>Split</span>
                </button>
              </div>

              {paymentMethod === "CASH" && (
                <div className="flex items-center justify-between gap-2 bg-[#141414] p-2 rounded-[6px] border border-[#2a2a2a]">
                  <div className="flex-1">
                    <label className="text-[10px] text-neutral-500 block">
                      Cash Tendered
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={cashTendered}
                      onChange={(e) => setCashTendered(e.target.value)}
                      placeholder={grandTotal.toFixed(2)}
                      className="w-full bg-transparent text-xs font-mono font-bold text-white focus:outline-none"
                    />
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-neutral-500 block">
                      Change Due
                    </span>
                    <span className="text-xs font-mono font-bold text-emerald-400">
                      {formatCurrency(changeDue, branch.currency)}
                    </span>
                  </div>
                </div>
              )}

              {paymentMethod === "SPLIT" && (
                <div className="grid grid-cols-2 gap-2 bg-[#141414] p-2 rounded-[6px] border border-[#2a2a2a]">
                  <div>
                    <label className="text-[10px] text-neutral-500 block">
                      Cash Part
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={splitCashAmount}
                      onChange={(e) => setSplitCashAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-transparent text-xs font-mono font-bold text-white focus:outline-none"
                    />
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-neutral-500 block">
                      Card Part
                    </span>
                    <span className="text-xs font-mono font-bold text-[#faedcd]">
                      {formatCurrency(splitCardNum, branch.currency)}
                    </span>
                  </div>
                </div>
              )}

              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Kitchen / order notes (optional)"
                className="w-full px-2.5 py-1.5 rounded bg-[#141414] border border-[#2e2e2e] text-xs text-white"
              />
            </div>

            {error && (
              <div className="p-2 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={cart.length === 0 || submitting}
              onClick={submitOrder}
              className="w-full py-3 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] disabled:opacity-50 text-[#1c1c1c] font-black text-xs flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
            >
              <CheckCircle2 size={15} />
              <span>
                {submitting
                  ? "Processing Bill..."
                  : `Complete & Print Bill (${formatCurrency(
                      grandTotal,
                      branch.currency
                    )})`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Receipt Print Modal */}
      <ReceiptModal
        order={completedOrder}
        branchName={branch.name}
        branchAddress={branch.address}
        branchPhone={branch.phone}
        currency={branch.currency}
        onClose={() => setCompletedOrder(null)}
      />
    </div>
  );
}

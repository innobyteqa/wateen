"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Truck,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Camera,
  Image as ImageIcon,
  Archive,
  Download,
  Eraser,
} from "lucide-react";
import {
  formatCurrency,
  formatDate,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PURCHASE_CATEGORY_LABELS,
  PURCHASE_EXPENSE_TYPE_LABELS,
  toInputDate,
} from "@/lib/format";

interface Supplier {
  id: string;
  name: string;
}

interface BillItem {
  id?: string;
  itemName: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalPrice?: number;
}

interface BillImage {
  id?: string;
  pageOrder: number;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  imageData: string;
}

interface PurchaseBill {
  id: string;
  billNumber: string;
  billDate: string;
  expenseType: string;
  category: string;
  supplierId: string | null;
  supplierName: string | null;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paymentStatus: string;
  paymentMethod: string;
  receiptUrl: string | null;
  notes: string | null;
  createdByUserCode?: string | null;
  items: BillItem[];
  images: BillImage[];
}

const UNITS = ["kg", "g", "ltr", "ml", "pcs", "box", "bag", "tray"];

const EXPENSE_TYPE_STYLES: Record<string, string> = {
  DAILY_PURCHASE: "bg-[#faedcd]/15 text-[#faedcd] border-[#faedcd]/30",
  EXTRA_EXPENSE: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  MONTHLY_EXPENSE: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  SALARY: "bg-purple-500/15 text-purple-300 border-purple-500/30",
};

async function compressBillPhoto(file: File): Promise<BillImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read photo"));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("Invalid image file"));
      img.onload = () => {
        const maxDim = 1280;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
        const sizeBytes = Math.round((dataUrl.length * 3) / 4);
        resolve({
          pageOrder: 1,
          fileName: file.name.replace(/\.[^.]+$/, "") + ".jpg",
          mimeType: "image/jpeg",
          sizeBytes,
          imageData: dataUrl,
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function PurchasesPage() {
  const [bills, setBills] = useState<PurchaseBill[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [expenseTypeFilter, setExpenseTypeFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PurchaseBill | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [entryMode, setEntryMode] = useState<"ITEMIZED" | "QUICK">("ITEMIZED");
  const [quickSupplierMode, setQuickSupplierMode] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [attachedImages, setAttachedImages] = useState<BillImage[]>([]);
  const [compressingPhoto, setCompressingPhoto] = useState(false);

  // Photo viewer modal
  const [viewingBillPhotos, setViewingBillPhotos] = useState<PurchaseBill | null>(
    null
  );

  // Storage export & clear modal
  const [storageModalOpen, setStorageModalOpen] = useState(false);
  const [storagePeriod, setStoragePeriod] = useState<"weekly" | "monthly" | "all">(
    "monthly"
  );
  const [storageMonth, setStorageMonth] = useState(toInputDate().slice(0, 7));
  const [storageDate, setStorageDate] = useState(toInputDate());
  const [storageStats, setStorageStats] = useState<{
    imageCount: number;
    billCount: number;
    totalBytes: number;
  } | null>(null);
  const [storageMsg, setStorageMsg] = useState("");
  const [clearingImages, setClearingImages] = useState(false);

  const [form, setForm] = useState({
    billNumber: "",
    billDate: toInputDate(),
    expenseType: "DAILY_PURCHASE",
    category: "VEGETABLES",
    supplierId: "",
    supplierName: "",
    subtotal: "",
    taxAmount: "0",
    paymentStatus: "PAID",
    paymentMethod: "CASH",
    receiptUrl: "",
    notes: "",
  });

  const [lineItems, setLineItems] = useState<
    Array<{ itemName: string; quantity: string; unit: string; unitPrice: string }>
  >([{ itemName: "", quantity: "1", unit: "kg", unitPrice: "" }]);

  const loadData = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (fromDate) qs.set("from", fromDate);
      if (toDate) qs.set("to", toDate);
      if (expenseTypeFilter) qs.set("expenseType", expenseTypeFilter);
      if (categoryFilter) qs.set("category", categoryFilter);
      if (supplierFilter) qs.set("supplierId", supplierFilter);
      if (statusFilter) qs.set("paymentStatus", statusFilter);
      if (search.trim()) qs.set("search", search.trim());

      const [billRes, supRes] = await Promise.all([
        fetch(`/api/erp/purchases?${qs.toString()}`),
        fetch("/api/erp/suppliers"),
      ]);
      const [billData, supData] = await Promise.all([
        billRes.json(),
        supRes.json(),
      ]);
      setBills(billData.bills || []);
      setSuppliers(supData.suppliers || []);
    } finally {
      setLoading(false);
    }
  }, [
    fromDate,
    toDate,
    expenseTypeFilter,
    categoryFilter,
    supplierFilter,
    statusFilter,
    search,
  ]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const loadStorageStats = useCallback(async () => {
    const qs = new URLSearchParams({ mode: "stats", period: storagePeriod });
    if (storagePeriod === "monthly") qs.set("month", storageMonth);
    if (storagePeriod === "weekly") qs.set("date", storageDate);
    const res = await fetch(`/api/erp/purchases/images/export?${qs.toString()}`);
    if (res.ok) {
      setStorageStats(await res.json());
    }
  }, [storagePeriod, storageMonth, storageDate]);

  useEffect(() => {
    if (!storageModalOpen) return;
    let active = true;
    const qs = new URLSearchParams({ mode: "stats", period: storagePeriod });
    if (storagePeriod === "monthly") qs.set("month", storageMonth);
    if (storagePeriod === "weekly") qs.set("date", storageDate);
    fetch(`/api/erp/purchases/images/export?${qs.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setStorageStats(data);
      });
    return () => {
      active = false;
    };
  }, [storageModalOpen, storagePeriod, storageMonth, storageDate]);

  const summary = useMemo(() => {
    let total = 0;
    let paid = 0;
    let unpaid = 0;
    let photoCount = 0;
    for (const b of bills) {
      total += b.totalAmount;
      if (b.paymentStatus === "PAID") paid += b.totalAmount;
      else unpaid += b.totalAmount;
      photoCount += b.images?.length || 0;
    }
    return { total, paid, unpaid, count: bills.length, photoCount };
  }, [bills]);

  const itemizedSubtotal = useMemo(() => {
    return lineItems.reduce((sum, line) => {
      const q = Number(line.quantity || 0);
      const p = Number(line.unitPrice || 0);
      return sum + q * p;
    }, 0);
  }, [lineItems]);

  const computedTotal = useMemo(() => {
    const sub =
      entryMode === "ITEMIZED" ? itemizedSubtotal : Number(form.subtotal || 0);
    const tax = Number(form.taxAmount || 0);
    return sub + tax;
  }, [entryMode, itemizedSubtotal, form.subtotal, form.taxAmount]);

  function openNewModal() {
    setEditing(null);
    setEntryMode("ITEMIZED");
    setQuickSupplierMode(false);
    setAttachedImages([]);
    setForm({
      billNumber: "",
      billDate: toInputDate(),
      expenseType: "DAILY_PURCHASE",
      category: "VEGETABLES",
      supplierId: suppliers[0]?.id || "",
      supplierName: "",
      subtotal: "",
      taxAmount: "0",
      paymentStatus: "PAID",
      paymentMethod: "CASH",
      receiptUrl: "",
      notes: "",
    });
    setLineItems([{ itemName: "", quantity: "1", unit: "kg", unitPrice: "" }]);
    setError("");
    setModalOpen(true);
  }

  function openEditModal(bill: PurchaseBill) {
    setEditing(bill);
    const hasItems = bill.items && bill.items.length > 0;
    setEntryMode(hasItems ? "ITEMIZED" : "QUICK");
    setQuickSupplierMode(!bill.supplierId && Boolean(bill.supplierName));
    setAttachedImages(bill.images || []);
    setForm({
      billNumber: bill.billNumber,
      billDate: toInputDate(new Date(bill.billDate)),
      expenseType: bill.expenseType || "DAILY_PURCHASE",
      category: bill.category,
      supplierId: bill.supplierId || "",
      supplierName: bill.supplierName || "",
      subtotal: String(bill.subtotal),
      taxAmount: String(bill.taxAmount),
      paymentStatus: bill.paymentStatus,
      paymentMethod: bill.paymentMethod,
      receiptUrl: bill.receiptUrl || "",
      notes: bill.notes || "",
    });
    setLineItems(
      hasItems
        ? bill.items.map((it) => ({
            itemName: it.itemName,
            quantity: String(it.quantity),
            unit: it.unit,
            unitPrice: String(it.unitPrice),
          }))
        : [{ itemName: "", quantity: "1", unit: "kg", unitPrice: "" }]
    );
    setError("");
    setModalOpen(true);
  }

  async function handlePhotoFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setCompressingPhoto(true);
    setError("");
    try {
      const nextImages: BillImage[] = [];
      for (let i = 0; i < files.length; i++) {
        const compressed = await compressBillPhoto(files[i]);
        nextImages.push({
          ...compressed,
          pageOrder: attachedImages.length + nextImages.length + 1,
        });
      }
      setAttachedImages((prev) => [...prev, ...nextImages]);
    } catch {
      setError("Could not process one of the selected bill photos.");
    } finally {
      setCompressingPhoto(false);
    }
  }

  async function saveBill(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const cleanedItems =
        entryMode === "ITEMIZED"
          ? lineItems
              .filter((l) => l.itemName.trim() !== "")
              .map((l) => ({
                itemName: l.itemName.trim(),
                quantity: Number(l.quantity || 1),
                unit: l.unit || "kg",
                unitPrice: Number(l.unitPrice || 0),
              }))
          : [];

      if (entryMode === "ITEMIZED" && cleanedItems.length === 0) {
        setError(
          "Add at least one purchase item or switch to Quick Single-Total mode."
        );
        setSaving(false);
        return;
      }

      const payload = {
        billNumber: form.billNumber.trim() || null,
        billDate: form.billDate,
        expenseType: form.expenseType,
        category: form.category,
        supplierId: quickSupplierMode ? null : form.supplierId || null,
        supplierName: quickSupplierMode ? form.supplierName : null,
        quickAddSupplier: quickSupplierMode && !editing,
        subtotal:
          entryMode === "QUICK" ? Number(form.subtotal || 0) : itemizedSubtotal,
        taxAmount: Number(form.taxAmount || 0),
        paymentStatus: form.paymentStatus,
        paymentMethod: form.paymentMethod,
        receiptUrl: form.receiptUrl || null,
        notes: form.notes || null,
        items: cleanedItems,
        images: attachedImages.map((img, idx) => ({
          pageOrder: idx + 1,
          fileName: img.fileName,
          mimeType: img.mimeType,
          sizeBytes: img.sizeBytes,
          imageData: img.imageData,
        })),
      };

      const url = editing
        ? `/api/erp/purchases/${editing.id}`
        : "/api/erp/purchases";
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save purchase bill");
        return;
      }
      setModalOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  async function markAsPaid(bill: PurchaseBill) {
    await fetch(`/api/erp/purchases/${bill.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentStatus: "PAID" }),
    });
    await loadData();
  }

  async function deleteBill(bill: PurchaseBill) {
    if (!confirm(`Delete purchase bill "${bill.billNumber}"?`)) return;
    await fetch(`/api/erp/purchases/${bill.id}`, { method: "DELETE" });
    await loadData();
  }

  function handleDownloadZip() {
    const qs = new URLSearchParams({ mode: "zip", period: storagePeriod });
    if (storagePeriod === "monthly") qs.set("month", storageMonth);
    if (storagePeriod === "weekly") qs.set("date", storageDate);
    const a = document.createElement("a");
    a.href = `/api/erp/purchases/images/export?${qs.toString()}`;
    a.download = "";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function handleClearImages() {
    if (
      !confirm(
        "Clear all stored bill photos for the selected period? All billing, purchase amounts, and sales data will remain intact."
      )
    ) {
      return;
    }
    setClearingImages(true);
    setStorageMsg("");
    try {
      const res = await fetch("/api/erp/purchases/images/clear", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          period: storagePeriod,
          month: storageMonth,
          date: storageDate,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setStorageMsg(
          `Cleared ${data.deletedCount} bill photo(s). All purchase & sales records remain safe.`
        );
        await Promise.all([loadStorageStats(), loadData()]);
      }
    } finally {
      setClearingImages(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="border-b border-[#2a2a2a] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
            <Truck size={20} className="text-amber-400" />
            <span>Shop Purchases &amp; Bills</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-0.5">
            Categorize as Daily Purchase, Extra Expense, Monthly Expense, or Salary; scan multi-page bills with camera; export ZIP &amp; clear photos.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setStorageMsg("");
              setStorageModalOpen(true);
            }}
            className="px-3.5 py-2 rounded-[6px] bg-[#242424] hover:bg-[#2f2f2f] border border-[#363636] text-xs font-bold text-neutral-200 flex items-center gap-1.5 cursor-pointer"
          >
            <Archive size={14} className="text-[#faedcd]" />
            <span>Export &amp; Clear Photos ({summary.photoCount})</span>
          </button>
          <button
            type="button"
            onClick={openNewModal}
            className="px-4 py-2 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] font-black text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} />
            <span>New Purchase Bill</span>
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
            Filtered Bills
          </span>
          <span className="text-xl font-black font-mono text-white mt-1 block">
            {summary.count}
          </span>
        </div>
        <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
            Total Purchases
          </span>
          <span className="text-xl font-black font-mono text-amber-400 mt-1 block">
            {formatCurrency(summary.total)}
          </span>
        </div>
        <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
            Paid Bills
          </span>
          <span className="text-xl font-black font-mono text-emerald-400 mt-1 block">
            {formatCurrency(summary.paid)}
          </span>
        </div>
        <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
            Unpaid / Due
          </span>
          <span className="text-xl font-black font-mono text-red-400 mt-1 block">
            {formatCurrency(summary.unpaid)}
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search bill #, supplier..."
            className="w-full pl-9 pr-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] focus:border-[#faedcd] focus:outline-none text-xs text-white"
          />
        </div>
        <select
          value={expenseTypeFilter}
          onChange={(e) => setExpenseTypeFilter(e.target.value)}
          className="px-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-xs text-white"
        >
          <option value="">All Expense Types</option>
          {Object.entries(PURCHASE_EXPENSE_TYPE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-xs text-white"
        >
          <option value="">All Categories</option>
          {Object.entries(PURCHASE_CATEGORY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          value={supplierFilter}
          onChange={(e) => setSupplierFilter(e.target.value)}
          className="px-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-xs text-white"
        >
          <option value="">All Suppliers</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-xs text-white"
        >
          <option value="">All Statuses</option>
          {Object.entries(PAYMENT_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full px-2 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-[11px] font-mono text-white"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full px-2 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] text-[11px] font-mono text-white"
          />
        </div>
      </div>

      {/* Purchase Bills Table */}
      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#161616] border-b border-[#2a2a2a] text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                <th className="py-3 px-4">Bill # / Date</th>
                <th className="py-3 px-4">Expense Type &amp; Category</th>
                <th className="py-3 px-4">Supplier</th>
                <th className="py-3 px-4">Items &amp; Photos</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242424] text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-500">
                    Loading purchase bills...
                  </td>
                </tr>
              ) : bills.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-500">
                    No purchase bills recorded for these filters.
                  </td>
                </tr>
              ) : (
                bills.map((bill) => {
                  const expanded = expandedId === bill.id;
                  const etStyle =
                    EXPENSE_TYPE_STYLES[bill.expenseType] ||
                    EXPENSE_TYPE_STYLES.DAILY_PURCHASE;
                  return (
                    <React.Fragment key={bill.id}>
                      <tr className="hover:bg-[#222222]/60 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-mono font-bold text-[#faedcd]">
                            {bill.billNumber}
                          </div>
                          <div className="text-[11px] font-mono text-neutral-400">
                            {formatDate(bill.billDate)}
                            {bill.createdByUserCode
                              ? ` • ${bill.createdByUserCode}`
                              : ""}
                          </div>
                        </td>
                        <td className="py-3 px-4 space-y-1">
                          <span
                            className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded border ${etStyle}`}
                          >
                            {PURCHASE_EXPENSE_TYPE_LABELS[bill.expenseType] ||
                              bill.expenseType}
                          </span>
                          <div className="text-[11px] text-neutral-400">
                            {PURCHASE_CATEGORY_LABELS[bill.category] ||
                              bill.category}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-white">
                            {bill.supplierName || "Walk-in / Market Vendor"}
                          </div>
                          {bill.notes && (
                            <div className="text-[11px] text-neutral-500 truncate max-w-[180px]">
                              {bill.notes}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 space-y-1">
                          <div>
                            {bill.items.length > 0 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedId(expanded ? null : bill.id)
                                }
                                className="inline-flex items-center gap-1 text-[11px] font-mono text-[#faedcd] hover:underline cursor-pointer"
                              >
                                <span>{bill.items.length} line(s)</span>
                                {expanded ? (
                                  <ChevronUp size={12} />
                                ) : (
                                  <ChevronDown size={12} />
                                )}
                              </button>
                            ) : (
                              <span className="text-[11px] text-neutral-500">
                                Single Total
                              </span>
                            )}
                          </div>
                          {bill.images && bill.images.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setViewingBillPhotos(bill)}
                              className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20 cursor-pointer"
                            >
                              <ImageIcon size={10} />
                              <span>{bill.images.length} photo(s)</span>
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                                bill.paymentStatus === "PAID"
                                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                                  : bill.paymentStatus === "UNPAID"
                                  ? "bg-red-500/10 text-red-400 border-red-500/30"
                                  : "bg-amber-500/10 text-amber-400 border-amber-500/30"
                              }`}
                            >
                              {bill.paymentStatus}
                            </span>
                            <span className="text-[10px] text-neutral-400">
                              {PAYMENT_METHOD_LABELS[bill.paymentMethod] ||
                                bill.paymentMethod}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-amber-400">
                          {formatCurrency(bill.totalAmount)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            {bill.paymentStatus !== "PAID" && (
                              <button
                                type="button"
                                onClick={() => markAsPaid(bill)}
                                className="px-2 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <CheckCircle2 size={11} />
                                <span>Mark Paid</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditModal(bill)}
                              className="p-1.5 rounded bg-[#242424] hover:bg-[#303030] text-neutral-300 cursor-pointer"
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteBill(bill)}
                              className="p-1.5 rounded bg-[#242424] hover:bg-red-500/15 hover:text-red-400 text-neutral-400 cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {expanded && bill.items.length > 0 && (
                        <tr className="bg-[#151515]">
                          <td colSpan={7} className="px-6 py-3">
                            <div className="border border-[#2a2a2a] rounded-[6px] overflow-hidden">
                              <table className="w-full text-[11px]">
                                <thead>
                                  <tr className="bg-[#1b1b1b] text-neutral-400 font-mono uppercase">
                                    <th className="py-2 px-3 text-left">Item</th>
                                    <th className="py-2 px-3 text-right">Qty</th>
                                    <th className="py-2 px-3 text-right">Unit Price</th>
                                    <th className="py-2 px-3 text-right">Line Total</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#242424]">
                                  {bill.items.map((it, idx) => (
                                    <tr key={it.id || idx}>
                                      <td className="py-1.5 px-3 text-neutral-200">
                                        {it.itemName}
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono text-neutral-300">
                                        {it.quantity} {it.unit}
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono text-neutral-400">
                                        {formatCurrency(it.unitPrice)}
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono font-bold text-white">
                                        {formatCurrency(
                                          it.totalPrice ?? it.quantity * it.unitPrice
                                        )}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Purchase Modal with Expense Type + Multi-Page Camera Upload */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-[#202020] border border-[#333333] rounded-[10px] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-3.5 border-b border-[#2e2e2e] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <h3 className="text-sm font-black text-white">
                  {editing ? "Edit Purchase Bill" : "New Shop Purchase & Bill"}
                </h3>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                    EXPENSE_TYPE_STYLES[form.expenseType] ||
                    EXPENSE_TYPE_STYLES.DAILY_PURCHASE
                  }`}
                >
                  {PURCHASE_EXPENSE_TYPE_LABELS[form.expenseType]}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded hover:bg-[#2c2c2c] text-neutral-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form
              onSubmit={saveBill}
              className="p-5 space-y-4 overflow-y-auto flex-1"
            >
              {error && (
                <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                  {error}
                </div>
              )}

              {/* Expense Type Selector (Default: Daily Purchase) */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block">
                  Expense Type * (Selected:{" "}
                  <span className="text-[#faedcd]">
                    {PURCHASE_EXPENSE_TYPE_LABELS[form.expenseType]}
                  </span>
                  )
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      "DAILY_PURCHASE",
                      "EXTRA_EXPENSE",
                      "MONTHLY_EXPENSE",
                      "SALARY",
                    ] as const
                  ).map((et) => (
                    <button
                      key={et}
                      type="button"
                      onClick={() => setForm({ ...form, expenseType: et })}
                      className={`py-2 px-2.5 rounded-[6px] border text-xs font-extrabold transition-colors cursor-pointer ${
                        form.expenseType === et
                          ? "bg-[#faedcd] text-[#1c1c1c] border-[#faedcd]"
                          : "bg-[#141414] text-neutral-300 border-[#2e2e2e] hover:border-neutral-500"
                      }`}
                    >
                      {PURCHASE_EXPENSE_TYPE_LABELS[et]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Bill Number (optional)
                  </label>
                  <input
                    type="text"
                    value={form.billNumber}
                    onChange={(e) =>
                      setForm({ ...form, billNumber: e.target.value })
                    }
                    placeholder="Auto-generated if blank"
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Bill Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.billDate}
                    onChange={(e) =>
                      setForm({ ...form, billDate: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Purchase Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                  >
                    {Object.entries(PURCHASE_CATEGORY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                    Supplier / Vendor
                  </label>
                  <button
                    type="button"
                    onClick={() => setQuickSupplierMode(!quickSupplierMode)}
                    className="text-[11px] font-bold text-[#faedcd] hover:underline cursor-pointer"
                  >
                    {quickSupplierMode
                      ? "Select Existing Supplier"
                      : "+ Quick Add New Supplier"}
                  </button>
                </div>
                {quickSupplierMode ? (
                  <input
                    type="text"
                    value={form.supplierName}
                    onChange={(e) =>
                      setForm({ ...form, supplierName: e.target.value })
                    }
                    placeholder="Enter new vendor / supplier name"
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs text-white"
                  />
                ) : (
                  <select
                    value={form.supplierId}
                    onChange={(e) =>
                      setForm({ ...form, supplierId: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                  >
                    <option value="">Walk-in / Unlisted Vendor</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Camera Upload & Multi-Page Bill Scanning */}
              <div className="p-3.5 rounded-[8px] bg-[#161616] border border-[#2b2b2b] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-300 block">
                      Bill Photo Upload (Multi-Page Supported)
                    </span>
                    <span className="text-[10px] text-neutral-500">
                      Auto-compressed for fast upload without slowing down the system.
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={cameraInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => {
                        handlePhotoFiles(e.target.files);
                        e.target.value = "";
                      }}
                    />
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        handlePhotoFiles(e.target.files);
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      disabled={compressingPhoto}
                      onClick={() => cameraInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <Camera size={13} />
                      <span>
                        {attachedImages.length > 0
                          ? "More / Add Page (Camera)"
                          : "Take Photo"}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={compressingPhoto}
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-[6px] bg-[#242424] hover:bg-[#303030] border border-[#363636] text-xs font-bold text-neutral-200 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus size={13} />
                      <span>Upload Image</span>
                    </button>
                  </div>
                </div>

                {compressingPhoto && (
                  <div className="text-[11px] font-mono text-[#faedcd]">
                    Compressing bill photo...
                  </div>
                )}

                {attachedImages.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                    {attachedImages.map((img, idx) => (
                      <div
                        key={idx}
                        className="relative rounded-[6px] overflow-hidden border border-[#333333] bg-[#101010] group"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.imageData}
                          alt={`Page ${idx + 1}`}
                          className="w-full h-24 object-cover"
                        />
                        <div className="px-1.5 py-1 bg-[#141414] flex items-center justify-between text-[10px] font-mono text-neutral-300">
                          <span>Page {idx + 1}</span>
                          <span>{Math.round(img.sizeBytes / 1024)} KB</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setAttachedImages(
                              attachedImages.filter((_, i) => i !== idx)
                            )
                          }
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/80 text-red-400 flex items-center justify-center cursor-pointer"
                        >
                          <X size={11} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Entry Mode Toggle */}
              <div className="flex items-center justify-between pt-2 border-t border-[#2e2e2e]">
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                  Bill Items
                </span>
                <div className="inline-flex rounded-[6px] bg-[#141414] p-0.5 border border-[#2e2e2e]">
                  <button
                    type="button"
                    onClick={() => setEntryMode("ITEMIZED")}
                    className={`px-3 py-1 rounded-[5px] text-[11px] font-bold cursor-pointer ${
                      entryMode === "ITEMIZED"
                        ? "bg-[#faedcd] text-[#1c1c1c]"
                        : "text-neutral-400"
                    }`}
                  >
                    Itemized Lines
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryMode("QUICK")}
                    className={`px-3 py-1 rounded-[5px] text-[11px] font-bold cursor-pointer ${
                      entryMode === "QUICK"
                        ? "bg-[#faedcd] text-[#1c1c1c]"
                        : "text-neutral-400"
                    }`}
                  >
                    Quick Single Total
                  </button>
                </div>
              </div>

              {entryMode === "ITEMIZED" ? (
                <div className="space-y-2">
                  {lineItems.map((line, idx) => {
                    const lineTotal =
                      Number(line.quantity || 0) * Number(line.unitPrice || 0);
                    return (
                      <div
                        key={idx}
                        className="grid grid-cols-12 gap-2 items-center bg-[#161616] p-2 rounded-[6px] border border-[#282828]"
                      >
                        <input
                          type="text"
                          placeholder="Item (e.g. Tomatoes)"
                          value={line.itemName}
                          onChange={(e) => {
                            const next = [...lineItems];
                            next[idx].itemName = e.target.value;
                            setLineItems(next);
                          }}
                          className="col-span-4 px-2.5 py-1.5 rounded bg-[#111111] border border-[#2e2e2e] text-xs text-white"
                        />
                        <input
                          type="number"
                          step="0.001"
                          min="0"
                          placeholder="Qty"
                          value={line.quantity}
                          onChange={(e) => {
                            const next = [...lineItems];
                            next[idx].quantity = e.target.value;
                            setLineItems(next);
                          }}
                          className="col-span-2 px-2 py-1.5 rounded bg-[#111111] border border-[#2e2e2e] text-xs font-mono text-white"
                        />
                        <select
                          value={line.unit}
                          onChange={(e) => {
                            const next = [...lineItems];
                            next[idx].unit = e.target.value;
                            setLineItems(next);
                          }}
                          className="col-span-2 px-2 py-1.5 rounded bg-[#111111] border border-[#2e2e2e] text-xs text-white"
                        >
                          {UNITS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Unit Price"
                          value={line.unitPrice}
                          onChange={(e) => {
                            const next = [...lineItems];
                            next[idx].unitPrice = e.target.value;
                            setLineItems(next);
                          }}
                          className="col-span-2 px-2 py-1.5 rounded bg-[#111111] border border-[#2e2e2e] text-xs font-mono text-white"
                        />
                        <div className="col-span-2 flex items-center justify-end gap-1.5">
                          <span className="text-[11px] font-mono font-bold text-[#faedcd]">
                            {lineTotal.toFixed(2)}
                          </span>
                          {lineItems.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setLineItems(lineItems.filter((_, i) => i !== idx))
                              }
                              className="p-1 text-neutral-500 hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() =>
                      setLineItems([
                        ...lineItems,
                        { itemName: "", quantity: "1", unit: "kg", unitPrice: "" },
                      ])
                    }
                    className="text-xs font-bold text-[#faedcd] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>Add Line Item</span>
                  </button>
                </div>
              ) : (
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Bill Subtotal (QAR) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={form.subtotal}
                    onChange={(e) =>
                      setForm({ ...form, subtotal: e.target.value })
                    }
                    placeholder="0.00"
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs font-mono text-white"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#2e2e2e]">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Tax Amount (QAR)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.taxAmount}
                    onChange={(e) =>
                      setForm({ ...form, taxAmount: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Payment Method
                  </label>
                  <select
                    value={form.paymentMethod}
                    onChange={(e) =>
                      setForm({ ...form, paymentMethod: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                  >
                    <option value="CASH">Cash</option>
                    <option value="CARD">Card</option>
                    <option value="FAWRAN">Fawran</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="ONLINE">Online</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Payment Status
                  </label>
                  <select
                    value={form.paymentStatus}
                    onChange={(e) =>
                      setForm({ ...form, paymentStatus: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                  >
                    <option value="PAID">Paid</option>
                    <option value="UNPAID">Unpaid</option>
                    <option value="PARTIAL">Partial</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Delivery / bill remarks..."
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] text-xs text-white"
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#2e2e2e]">
                <div>
                  <span className="text-[10px] font-mono uppercase text-neutral-400 block">
                    Total Bill Amount
                  </span>
                  <span className="text-lg font-black font-mono text-[#faedcd]">
                    {formatCurrency(computedTotal)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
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
                    <span>{saving ? "Saving..." : "Save Purchase Bill"}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bill Photos Lightbox Modal */}
      {viewingBillPhotos && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-[#202020] border border-[#333333] rounded-[10px] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-3.5 border-b border-[#2e2e2e] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-white">
                  Scanned Bill Photos • {viewingBillPhotos.billNumber}
                </h3>
                <p className="text-[11px] text-neutral-400">
                  {viewingBillPhotos.images.length} page(s) attached
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingBillPhotos(null)}
                className="p-1 rounded hover:bg-[#2c2c2c] text-neutral-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              {viewingBillPhotos.images.map((img, idx) => (
                <div
                  key={img.id || idx}
                  className="bg-[#141414] border border-[#2c2c2c] rounded-[8px] overflow-hidden"
                >
                  <div className="px-3 py-1.5 bg-[#1a1a1a] border-b border-[#2a2a2a] flex justify-between text-[11px] font-mono text-neutral-300">
                    <span>Page {img.pageOrder || idx + 1}</span>
                    <span>{img.fileName}</span>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.imageData}
                    alt={`Bill Page ${idx + 1}`}
                    className="w-full max-h-[60vh] object-contain bg-black"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Export ZIP & Clear Bill Images Modal (#6) */}
      {storageModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#202020] border border-[#333333] rounded-[10px] shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#2e2e2e] flex items-center justify-between">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Archive size={16} className="text-[#faedcd]" />
                <span>Bill Photo Storage (Export &amp; Clear)</span>
              </h3>
              <button
                type="button"
                onClick={() => setStorageModalOpen(false)}
                className="p-1 rounded hover:bg-[#2c2c2c] text-neutral-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <p className="text-neutral-400">
                Download uploaded bill photos as a ZIP archive for backup, then clear images after account verification. All billing, expense, and sales records remain untouched.
              </p>

              <div className="grid grid-cols-3 gap-1.5 bg-[#141414] p-1 rounded-[6px] border border-[#2a2a2a]">
                {(["weekly", "monthly", "all"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setStoragePeriod(p)}
                    className={`py-1.5 rounded-[5px] text-[11px] font-bold capitalize cursor-pointer ${
                      storagePeriod === p
                        ? "bg-[#faedcd] text-[#1c1c1c]"
                        : "text-neutral-400"
                    }`}
                  >
                    {p === "all" ? "All Time" : p}
                  </button>
                ))}
              </div>

              {storagePeriod === "monthly" && (
                <div>
                  <label className="text-[11px] font-bold text-neutral-400 block mb-1">
                    Select Month
                  </label>
                  <input
                    type="month"
                    value={storageMonth}
                    onChange={(e) => setStorageMonth(e.target.value)}
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] font-mono text-white"
                  />
                </div>
              )}

              {storagePeriod === "weekly" && (
                <div>
                  <label className="text-[11px] font-bold text-neutral-400 block mb-1">
                    Week Ending Date
                  </label>
                  <input
                    type="date"
                    value={storageDate}
                    onChange={(e) => setStorageDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] font-mono text-white"
                  />
                </div>
              )}

              {storageStats && (
                <div className="grid grid-cols-3 gap-2 p-3 rounded-[6px] bg-[#151515] border border-[#2a2a2a] text-center font-mono">
                  <div>
                    <span className="text-[10px] text-neutral-500 block">
                      Bills
                    </span>
                    <span className="text-sm font-black text-white">
                      {storageStats.billCount}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-neutral-500 block">
                      Photos
                    </span>
                    <span className="text-sm font-black text-[#faedcd]">
                      {storageStats.imageCount}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-neutral-500 block">
                      Size
                    </span>
                    <span className="text-sm font-black text-emerald-400">
                      {(storageStats.totalBytes / 1024 / 1024).toFixed(2)} MB
                    </span>
                  </div>
                </div>
              )}

              {storageMsg && (
                <div className="p-2.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-semibold">
                  {storageMsg}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#2e2e2e]">
                <button
                  type="button"
                  disabled={!storageStats || storageStats.imageCount === 0}
                  onClick={handleDownloadZip}
                  className="flex-1 py-2.5 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] disabled:opacity-40 text-[#1c1c1c] font-black flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download size={14} />
                  <span>Download ZIP</span>
                </button>
                <button
                  type="button"
                  disabled={
                    clearingImages ||
                    !storageStats ||
                    storageStats.imageCount === 0
                  }
                  onClick={handleClearImages}
                  className="flex-1 py-2.5 rounded-[6px] bg-red-500/15 hover:bg-red-500/25 disabled:opacity-40 border border-red-500/30 text-red-400 font-black flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Eraser size={14} />
                  <span>
                    {clearingImages ? "Clearing..." : "Clear Images"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

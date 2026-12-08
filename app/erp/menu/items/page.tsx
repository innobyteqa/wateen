"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Utensils,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Check,
} from "lucide-react";
import { formatCurrency } from "@/lib/format";

interface Subcategory {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
}

interface Category {
  id: string;
  name: string;
  slug: string;
  subcategories: Subcategory[];
}

interface MenuItem {
  id: string;
  name: string;
  sku: string | null;
  description: string | null;
  imageUrl: string | null;
  price: number;
  costPrice: number;
  isVeg: boolean;
  isAvailable: boolean;
  categoryId: string;
  subcategoryId: string | null;
  category: { id: string; name: string; slug: string };
  subcategory: { id: string; name: string; slug: string } | null;
}

export default function MenuItemsPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCatId, setSelectedCatId] = useState("ALL");
  const [selectedSubId, setSelectedSubId] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    name: "",
    sku: "",
    description: "",
    imageUrl: "",
    price: "",
    costPrice: "",
    isVeg: false,
    isAvailable: true,
    categoryId: "",
    subcategoryId: "",
  });

  const loadData = useCallback(async () => {
    try {
      const [catRes, itemRes] = await Promise.all([
        fetch("/api/erp/menu/categories"),
        fetch("/api/erp/menu/items"),
      ]);
      const [catData, itemData] = await Promise.all([
        catRes.json(),
        itemRes.json(),
      ]);
      setCategories(catData.categories || []);
      setItems(itemData.items || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeCategoryObj = useMemo(
    () => categories.find((c) => c.id === selectedCatId) || null,
    [categories, selectedCatId]
  );

  const formSubcategories = useMemo(() => {
    const cat = categories.find((c) => c.id === form.categoryId);
    return cat?.subcategories || [];
  }, [categories, form.categoryId]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCatId !== "ALL" && item.categoryId !== selectedCatId) return false;
      if (selectedSubId !== "ALL" && item.subcategoryId !== selectedSubId) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !(item.sku || "").toLowerCase().includes(q) &&
        !(item.description || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, selectedCatId, selectedSubId, search]);

  function openNewModal() {
    const defaultCatId =
      selectedCatId !== "ALL" ? selectedCatId : categories[0]?.id || "";
    setEditingItem(null);
    setForm({
      name: "",
      sku: "",
      description: "",
      imageUrl: "",
      price: "",
      costPrice: "0",
      isVeg: false,
      isAvailable: true,
      categoryId: defaultCatId,
      subcategoryId: "",
    });
    setError("");
    setModalOpen(true);
  }

  function openEditModal(item: MenuItem) {
    setEditingItem(item);
    setForm({
      name: item.name,
      sku: item.sku || "",
      description: item.description || "",
      imageUrl: item.imageUrl || "",
      price: String(item.price),
      costPrice: String(item.costPrice),
      isVeg: item.isVeg,
      isAvailable: item.isAvailable,
      categoryId: item.categoryId,
      subcategoryId: item.subcategoryId || "",
    });
    setError("");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        name: form.name,
        sku: form.sku || null,
        description: form.description || null,
        imageUrl: form.imageUrl || null,
        price: Number(form.price),
        costPrice: Number(form.costPrice || 0),
        isVeg: form.isVeg,
        isAvailable: form.isAvailable,
        categoryId: form.categoryId,
        subcategoryId: form.subcategoryId || null,
      };
      const url = editingItem
        ? `/api/erp/menu/items/${editingItem.id}`
        : "/api/erp/menu/items";
      const res = await fetch(url, {
        method: editingItem ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save menu item");
        return;
      }
      setModalOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  async function toggleAvailability(item: MenuItem) {
    await fetch(`/api/erp/menu/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAvailable: !item.isAvailable }),
    });
    await loadData();
  }

  async function deleteItem(item: MenuItem) {
    if (!confirm(`Delete menu item "${item.name}"?`)) return;
    await fetch(`/api/erp/menu/items/${item.id}`, { method: "DELETE" });
    await loadData();
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="border-b border-[#2a2a2a] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
            <Utensils size={20} className="text-[#faedcd]" />
            <span>Menu Items &amp; Dish Pricing</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-0.5">
            Manage dishes, selling prices, food cost estimates, SKU codes, and POS availability.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="px-4 py-2 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] font-black text-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
        >
          <Plus size={14} />
          <span>Add Menu Item</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dish name, SKU, or description..."
              className="w-full pl-9 pr-3 py-2 rounded-[6px] bg-[#141414] border border-[#2f2f2f] focus:border-[#faedcd] focus:outline-none text-xs text-white"
            />
          </div>
          <div className="text-xs font-mono text-neutral-400 flex items-center px-3 py-2 rounded-[6px] bg-[#141414] border border-[#262626]">
            Showing {filteredItems.length} of {items.length} items
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSelectedCatId("ALL");
              setSelectedSubId("ALL");
            }}
            className={`px-3 py-1.5 rounded-[5px] text-xs font-bold transition-colors cursor-pointer ${
              selectedCatId === "ALL"
                ? "bg-[#faedcd] text-[#1c1c1c]"
                : "bg-[#242424] text-neutral-300 hover:bg-[#2d2d2d]"
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSelectedCatId(cat.id);
                setSelectedSubId("ALL");
              }}
              className={`px-3 py-1.5 rounded-[5px] text-xs font-bold transition-colors cursor-pointer ${
                selectedCatId === cat.id
                  ? "bg-[#faedcd] text-[#1c1c1c]"
                  : "bg-[#242424] text-neutral-300 hover:bg-[#2d2d2d]"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Subcategory Pills */}
        {activeCategoryObj && activeCategoryObj.subcategories.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#262626]">
            <button
              type="button"
              onClick={() => setSelectedSubId("ALL")}
              className={`px-2.5 py-1 rounded-[5px] text-[11px] font-semibold cursor-pointer ${
                selectedSubId === "ALL"
                  ? "bg-[#faedcd]/20 text-[#faedcd] border border-[#faedcd]/40"
                  : "bg-[#161616] text-neutral-400 border border-[#2a2a2a]"
              }`}
            >
              All {activeCategoryObj.name}
            </button>
            {activeCategoryObj.subcategories.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setSelectedSubId(sub.id)}
                className={`px-2.5 py-1 rounded-[5px] text-[11px] font-semibold cursor-pointer ${
                  selectedSubId === sub.id
                    ? "bg-[#faedcd]/20 text-[#faedcd] border border-[#faedcd]/40"
                    : "bg-[#161616] text-neutral-400 border border-[#2a2a2a]"
                }`}
              >
                {sub.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#161616] border-b border-[#2a2a2a] text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                <th className="py-3 px-4">Dish / SKU</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4 text-right">Sell Price</th>
                <th className="py-3 px-4 text-right">Est. Cost</th>
                <th className="py-3 px-4 text-right">Margin</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242424] text-xs">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-neutral-500">
                    Loading menu items...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-neutral-500">
                    No menu items match your filters.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const margin =
                    item.price > 0
                      ? ((item.price - item.costPrice) / item.price) * 100
                      : 0;
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-[#222222]/60 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {item.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="w-10 h-10 rounded-[6px] object-cover border border-[#303030] shrink-0 bg-[#141414]"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-[6px] border border-[#2a2a2a] bg-[#141414] flex items-center justify-center text-[10px] font-mono text-neutral-600 shrink-0">
                              IMG
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-bold text-white">{item.name}</div>
                            <div className="flex items-center gap-2 mt-0.5">
                              {item.sku && (
                                <span className="text-[10px] font-mono text-[#faedcd]">
                                  {item.sku}
                                </span>
                              )}
                              {item.description && (
                                <span className="text-[11px] text-neutral-500 truncate max-w-xs">
                                  {item.description}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-neutral-200 font-semibold block">
                          {item.category.name}
                        </span>
                        {item.subcategory && (
                          <span className="text-[10px] text-neutral-400">
                            {item.subcategory.name}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded border ${
                            item.isVeg
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                              : "bg-red-500/10 text-red-400 border-red-500/30"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.isVeg ? "bg-emerald-400" : "bg-red-400"
                            }`}
                          />
                          {item.isVeg ? "VEG" : "NON-VEG"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-[#faedcd]">
                        {formatCurrency(item.price)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-neutral-400">
                        {formatCurrency(item.costPrice)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-400">
                        {margin.toFixed(0)}%
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => toggleAvailability(item)}
                          className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border cursor-pointer ${
                            item.isAvailable
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                              : "bg-neutral-800 text-neutral-400 border-neutral-700"
                          }`}
                        >
                          {item.isAvailable ? "AVAILABLE" : "OUT OF STOCK"}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="p-1.5 rounded bg-[#242424] hover:bg-[#303030] text-neutral-300 cursor-pointer"
                            title="Edit"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteItem(item)}
                            className="p-1.5 rounded bg-[#242424] hover:bg-red-500/15 hover:text-red-400 text-neutral-400 cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Item Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#202020] border border-[#333333] rounded-[10px] shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="px-5 py-3.5 border-b border-[#2e2e2e] flex items-center justify-between">
              <h3 className="text-sm font-black text-white">
                {editingItem ? "Edit Menu Item" : "New Menu Item"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded hover:bg-[#2c2c2c] text-neutral-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              {error && (
                <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Dish Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Butter Chicken"
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    SKU
                  </label>
                  <input
                    type="text"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="CRY-003"
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs font-mono text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Category *
                  </label>
                  <select
                    required
                    value={form.categoryId}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        categoryId: e.target.value,
                        subcategoryId: "",
                      })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs text-white"
                  >
                    <option value="">Select category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Subcategory
                  </label>
                  <select
                    value={form.subcategoryId}
                    onChange={(e) =>
                      setForm({ ...form, subcategoryId: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs text-white"
                  >
                    <option value="">None</option>
                    {formSubcategories.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Selling Price (QAR) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Est. Food Cost (QAR)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.costPrice}
                    onChange={(e) =>
                      setForm({ ...form, costPrice: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs font-mono text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                  Image URL
                </label>
                <input
                  type="text"
                  value={form.imageUrl}
                  onChange={(e) =>
                    setForm({ ...form, imageUrl: e.target.value })
                  }
                  placeholder="/menu-images/... or https://..."
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs text-white"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Short description for staff / menu..."
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs text-white"
                />
              </div>

              <div className="flex flex-wrap gap-6 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-neutral-200">
                  <input
                    type="checkbox"
                    checked={form.isVeg}
                    onChange={(e) =>
                      setForm({ ...form, isVeg: e.target.checked })
                    }
                    className="accent-emerald-400"
                  />
                  <span>Vegetarian Dish</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-xs text-neutral-200">
                  <input
                    type="checkbox"
                    checked={form.isAvailable}
                    onChange={(e) =>
                      setForm({ ...form, isAvailable: e.target.checked })
                    }
                    className="accent-[#faedcd]"
                  />
                  <span>Available in POS</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#2e2e2e]">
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
                  <span>{saving ? "Saving..." : "Save Menu Item"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  FolderTree,
  Plus,
  Pencil,
  Trash2,
  X,
  Check,
  Layers,
} from "lucide-react";

interface Subcategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  categoryId: string;
  _count?: { items: number };
}

interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  subcategories: Subcategory[];
  _count?: { items: number };
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Category modal state
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catForm, setCatForm] = useState({
    name: "",
    description: "",
    sortOrder: 0,
    isActive: true,
  });

  // Subcategory modal state
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [subParentCat, setSubParentCat] = useState<Category | null>(null);
  const [editingSub, setEditingSub] = useState<Subcategory | null>(null);
  const [subForm, setSubForm] = useState({
    name: "",
    description: "",
    sortOrder: 0,
    isActive: true,
  });

  const [saving, setSaving] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const res = await fetch("/api/erp/menu/categories");
      const data = await res.json();
      if (res.ok) setCategories(data.categories || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  function openNewCategory() {
    setEditingCat(null);
    setCatForm({
      name: "",
      description: "",
      sortOrder: categories.length + 1,
      isActive: true,
    });
    setError("");
    setCatModalOpen(true);
  }

  function openEditCategory(cat: Category) {
    setEditingCat(cat);
    setCatForm({
      name: cat.name,
      description: cat.description || "",
      sortOrder: cat.sortOrder,
      isActive: cat.isActive,
    });
    setError("");
    setCatModalOpen(true);
  }

  async function saveCategory(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const url = editingCat
        ? `/api/erp/menu/categories/${editingCat.id}`
        : "/api/erp/menu/categories";
      const res = await fetch(url, {
        method: editingCat ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(catForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save category");
        return;
      }
      setCatModalOpen(false);
      await loadCategories();
    } finally {
      setSaving(false);
    }
  }

  async function toggleCategoryActive(cat: Category) {
    await fetch(`/api/erp/menu/categories/${cat.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !cat.isActive }),
    });
    await loadCategories();
  }

  async function deleteCategory(cat: Category) {
    if (!confirm(`Delete category "${cat.name}" and its subcategories?`)) return;
    setError("");
    const res = await fetch(`/api/erp/menu/categories/${cat.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to delete category");
      return;
    }
    await loadCategories();
  }

  function openNewSubcategory(cat: Category) {
    setSubParentCat(cat);
    setEditingSub(null);
    setSubForm({
      name: "",
      description: "",
      sortOrder: cat.subcategories.length + 1,
      isActive: true,
    });
    setError("");
    setSubModalOpen(true);
  }

  function openEditSubcategory(cat: Category, sub: Subcategory) {
    setSubParentCat(cat);
    setEditingSub(sub);
    setSubForm({
      name: sub.name,
      description: sub.description || "",
      sortOrder: sub.sortOrder,
      isActive: sub.isActive,
    });
    setError("");
    setSubModalOpen(true);
  }

  async function saveSubcategory(e: React.FormEvent) {
    e.preventDefault();
    if (!subParentCat) return;
    setSaving(true);
    setError("");
    try {
      const url = editingSub
        ? `/api/erp/menu/subcategories/${editingSub.id}`
        : "/api/erp/menu/subcategories";
      const res = await fetch(url, {
        method: editingSub ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...subForm,
          categoryId: subParentCat.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save subcategory");
        return;
      }
      setSubModalOpen(false);
      await loadCategories();
    } finally {
      setSaving(false);
    }
  }

  async function deleteSubcategory(sub: Subcategory) {
    if (!confirm(`Delete subcategory "${sub.name}"?`)) return;
    await fetch(`/api/erp/menu/subcategories/${sub.id}`, { method: "DELETE" });
    await loadCategories();
  }

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="border-b border-[#2a2a2a] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
            <FolderTree size={20} className="text-[#faedcd]" />
            <span>Menu Categories &amp; Subcategories</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-0.5">
            Organize Wateen dishes into Categories (Bread, Soup, Starters, Curry) and nested Subcategories.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewCategory}
          className="px-4 py-2 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] font-black text-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
        >
          <Plus size={14} />
          <span>New Category</span>
        </button>
      </div>

      {error && !catModalOpen && !subModalOpen && (
        <div className="px-4 py-2.5 rounded-[6px] bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-44 rounded-[8px] bg-[#1c1c1c] border border-[#2a2a2a] animate-pulse"
            />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <div className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-10 text-center text-xs text-neutral-400">
          No menu categories yet. Create your first category to start building the menu.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="bg-[#1c1c1c] border border-[#2a2a2a] rounded-[8px] p-4 flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#242424] text-neutral-400 border border-[#333333]">
                        #{cat.sortOrder}
                      </span>
                      <h2 className="text-base font-extrabold text-white">
                        {cat.name}
                      </h2>
                      <button
                        type="button"
                        onClick={() => toggleCategoryActive(cat)}
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border cursor-pointer ${
                          cat.isActive
                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                            : "bg-neutral-800 text-neutral-400 border-neutral-700"
                        }`}
                      >
                        {cat.isActive ? "ACTIVE" : "HIDDEN"}
                      </button>
                    </div>
                    {cat.description && (
                      <p className="text-xs text-neutral-400 mt-1">
                        {cat.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] font-mono text-[#faedcd] bg-[#faedcd]/10 border border-[#faedcd]/20 px-2 py-0.5 rounded">
                      {cat._count?.items ?? 0} dishes
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditCategory(cat)}
                      className="p-1.5 rounded bg-[#242424] hover:bg-[#303030] text-neutral-300 cursor-pointer"
                      title="Edit Category"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCategory(cat)}
                      className="p-1.5 rounded bg-[#242424] hover:bg-red-500/15 hover:text-red-400 text-neutral-400 cursor-pointer"
                      title="Delete Category"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {/* Subcategories */}
                <div className="mt-4 pt-3 border-t border-[#262626] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                      <Layers size={11} className="text-[#faedcd]" />
                      <span>Subcategories ({cat.subcategories.length})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => openNewSubcategory(cat)}
                      className="text-[11px] font-bold text-[#faedcd] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={11} />
                      <span>Add Subcategory</span>
                    </button>
                  </div>

                  {cat.subcategories.length === 0 ? (
                    <div className="text-[11px] text-neutral-500 py-1">
                      No subcategories added yet.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {cat.subcategories.map((sub) => (
                        <div
                          key={sub.id}
                          className="flex items-center justify-between px-3 py-2 rounded-[6px] bg-[#161616] border border-[#262626]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[10px] font-mono text-neutral-500">
                              #{sub.sortOrder}
                            </span>
                            <span className="text-xs font-semibold text-neutral-200 truncate">
                              {sub.name}
                            </span>
                            {!sub.isActive && (
                              <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-neutral-800 text-neutral-400">
                                HIDDEN
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] font-mono text-neutral-400">
                              {sub._count?.items ?? 0} items
                            </span>
                            <button
                              type="button"
                              onClick={() => openEditSubcategory(cat, sub)}
                              className="p-1 rounded hover:bg-[#262626] text-neutral-400 hover:text-white cursor-pointer"
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteSubcategory(sub)}
                              className="p-1 rounded hover:bg-red-500/15 text-neutral-500 hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Category Modal */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#202020] border border-[#333333] rounded-[10px] shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#2e2e2e] flex items-center justify-between">
              <h3 className="text-sm font-black text-white">
                {editingCat ? "Edit Menu Category" : "New Menu Category"}
              </h3>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="p-1 rounded hover:bg-[#2c2c2c] text-neutral-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={saveCategory} className="p-5 space-y-4">
              {error && (
                <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                  {error}
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  placeholder="e.g. Bread, Soup, Starters, Curry"
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs text-white"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={catForm.description}
                  onChange={(e) =>
                    setCatForm({ ...catForm, description: e.target.value })
                  }
                  placeholder="Optional short description"
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    value={catForm.sortOrder}
                    onChange={(e) =>
                      setCatForm({ ...catForm, sortOrder: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs font-mono text-white"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-neutral-200">
                    <input
                      type="checkbox"
                      checked={catForm.isActive}
                      onChange={(e) =>
                        setCatForm({ ...catForm, isActive: e.target.checked })
                      }
                      className="accent-[#faedcd]"
                    />
                    <span>Active in POS &amp; Menu</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#2e2e2e]">
                <button
                  type="button"
                  onClick={() => setCatModalOpen(false)}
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
                  <span>{saving ? "Saving..." : "Save Category"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Subcategory Modal */}
      {subModalOpen && subParentCat && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#202020] border border-[#333333] rounded-[10px] shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#2e2e2e] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-white">
                  {editingSub ? "Edit Subcategory" : "New Subcategory"}
                </h3>
                <p className="text-[11px] text-[#faedcd]">
                  Parent: {subParentCat.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubModalOpen(false)}
                className="p-1 rounded hover:bg-[#2c2c2c] text-neutral-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={saveSubcategory} className="p-5 space-y-4">
              {error && (
                <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                  {error}
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                  Subcategory Name *
                </label>
                <input
                  type="text"
                  required
                  value={subForm.name}
                  onChange={(e) => setSubForm({ ...subForm, name: e.target.value })}
                  placeholder="e.g. Tandoori Breads, Chicken Curries"
                  className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    value={subForm.sortOrder}
                    onChange={(e) =>
                      setSubForm({ ...subForm, sortOrder: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-[6px] bg-[#141414] border border-[#303030] focus:border-[#faedcd] focus:outline-none text-xs font-mono text-white"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-neutral-200">
                    <input
                      type="checkbox"
                      checked={subForm.isActive}
                      onChange={(e) =>
                        setSubForm({ ...subForm, isActive: e.target.checked })
                      }
                      className="accent-[#faedcd]"
                    />
                    <span>Active</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#2e2e2e]">
                <button
                  type="button"
                  onClick={() => setSubModalOpen(false)}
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
                  <span>{saving ? "Saving..." : "Save Subcategory"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

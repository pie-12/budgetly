"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import UserShell from "@/components/layout/UserShell";
import CategoryIcon from "@/components/common/CategoryIcon";
import ResponsiveModal from "@/components/common/ResponsiveModal";
import { api, ApiCategory, getErrorMessage } from "@/services/api";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";
import {
  Tags,
  Plus,
  Search,
  AlertCircle,
  RefreshCw,
  Loader2,
  CheckCircle2,
  Lock,
  User,
  Pencil,
  Trash2,
} from "lucide-react";

const COLOR_OPTIONS = [
  { value: "bg-emerald-500", labelVi: "Xanh ngọc", labelEn: "Emerald" },
  { value: "bg-blue-500", labelVi: "Xanh dương", labelEn: "Blue" },
  { value: "bg-amber-500", labelVi: "Vàng hổ phách", labelEn: "Amber" },
  { value: "bg-rose-500", labelVi: "Hồng đỏ", labelEn: "Rose" },
  { value: "bg-purple-500", labelVi: "Tím", labelEn: "Purple" },
  { value: "bg-teal-500", labelVi: "Xanh mòng két", labelEn: "Teal" },
];

export default function CategoriesPage() {
  const { t, language } = useLanguage();
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "EXPENSE" | "INCOME">("ALL");

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ApiCategory | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const [color, setColor] = useState("bg-emerald-500");
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<ApiCategory | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadData = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .getCategories()
      .then((response) => {
        if (!cancelled) {
          setCategories(response.data);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            getErrorMessage(
              err,
              language === "vi" ? "Không thể tải danh sách danh mục" : "Could not load categories"
            )
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey, language]);

  const openAddModal = () => {
    setEditingCategory(null);
    setName("");
    setType("EXPENSE");
    setColor("bg-emerald-500");
    setFormError(null);
    setShowAddModal(true);
  };

  const openEditModal = (cat: ApiCategory) => {
    setEditingCategory(cat);
    setName(cat.name);
    setType(cat.type);
    setColor(cat.color || "bg-emerald-500");
    setFormError(null);
    setShowAddModal(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError(
        language === "vi" ? "Vui lòng nhập tên danh mục." : "Please enter a category name."
      );
      return;
    }

    const duplicate = categories.some(
      (c) =>
        c.id !== editingCategory?.id &&
        c.name.toLowerCase() === trimmed.toLowerCase() &&
        c.type === type
    );
    if (duplicate) {
      setFormError(
        language === "vi"
          ? "Danh mục này đã tồn tại trong cùng phân loại."
          : "This category already exists for the selected type."
      );
      return;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      if (editingCategory) {
        const res = await api.updateCategory(editingCategory.id, {
          name: trimmed,
          type,
          color,
        });
        setCategories((prev) =>
          prev.map((item) => (item.id === editingCategory.id ? res.data : item))
        );
        setShowAddModal(false);
        setEditingCategory(null);
        showToast(
          language === "vi"
            ? `Đã cập nhật danh mục "${res.data.name}".`
            : `Updated category "${res.data.name}".`
        );
      } else {
        const res = await api.createCategory({
          name: trimmed,
          type,
          color,
          is_default: false,
        });
        setCategories((prev) => [res.data, ...prev]);
        setShowAddModal(false);
        showToast(
          language === "vi"
            ? `Đã thêm danh mục cá nhân "${res.data.name}".`
            : `Personal category "${res.data.name}" created.`
        );
      }
      setName("");
      setType("EXPENSE");
      setColor("bg-emerald-500");
    } catch (err) {
      setFormError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể lưu danh mục" : "Could not save category"
        )
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDeleteCategory = async () => {
    if (!categoryToDelete) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteCategory(categoryToDelete.id);
      const removedName = categoryToDelete.name;
      setCategories((prev) => prev.filter((item) => item.id !== categoryToDelete.id));
      setCategoryToDelete(null);
      showToast(
        language === "vi"
          ? `Đã xóa danh mục "${removedName}".`
          : `Deleted category "${removedName}".`
      );
    } catch (err) {
      setDeleteError(
        getErrorMessage(
          err,
          language === "vi"
            ? "Không thể xóa danh mục đang được sử dụng."
            : "Could not delete category in use."
        )
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories.filter((c) => {
      if (typeFilter !== "ALL" && c.type !== typeFilter) return false;
      if (!q) return true;
      const translated = formatCategoryName(c.name, language).toLowerCase();
      return c.name.toLowerCase().includes(q) || translated.includes(q);
    });
  }, [categories, search, typeFilter, language]);

  const systemCategories = filteredCategories.filter((c) => c.is_default);
  const personalCategories = filteredCategories.filter((c) => !c.is_default);

  const renderCategoryCard = (cat: ApiCategory) => (
    <div
      key={cat.id}
      className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col justify-between gap-4 transition-colors duration-200"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/60 flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0">
            <CategoryIcon name={cat.name} icon={cat.icon || undefined} className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
              {formatCategoryName(cat.name, language)}
            </h4>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded border inline-block mt-1 ${
                cat.type === "INCOME"
                  ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20"
                  : "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/20"
              }`}
            >
              {cat.type === "INCOME" ? t("income") : t("expense")}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span
            className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
              cat.is_default
                ? "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700"
                : "bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/30"
            }`}
          >
            {cat.is_default ? <Lock className="w-2.5 h-2.5" /> : <User className="w-2.5 h-2.5" />}
            <span>
              {cat.is_default
                ? language === "vi"
                  ? "Hệ thống"
                  : "System"
                : language === "vi"
                ? "Cá nhân"
                : "Personal"}
            </span>
          </span>
          {!cat.is_default && (
            <>
              <button
                type="button"
                onClick={() => openEditModal(cat)}
                title={t("edit")}
                aria-label={`${t("edit")} ${cat.name}`}
                className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeleteError(null);
                  setCategoryToDelete(cat);
                }}
                title={t("delete")}
                aria-label={`${t("delete")} ${cat.name}`}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <UserShell categories={categories} onTransactionCreated={loadData}>
      <main className="flex-1 p-3.5 sm:p-6 lg:p-8 space-y-5 sm:space-y-8">
        {toastMessage && (
          <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex items-center gap-2 px-4 py-3 bg-emerald-50 dark:bg-emerald-950 border border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300 rounded-xl shadow-lg text-xs font-medium max-w-[calc(100vw-2rem)]">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h2 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
              {language === "vi" ? "Danh mục thu chi" : "Income & Expense Categories"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {language === "vi"
                ? "Quản lý danh mục cá nhân và xem bộ danh mục mặc định của hệ thống"
                : "Manage your personal categories and view protected system default categories"}
            </p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="min-h-[42px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{language === "vi" ? "Thêm danh mục cá nhân" : "Add Personal Category"}</span>
          </button>
        </div>

        {/* Search & Type Filter */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 sm:p-4 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={language === "vi" ? "Tìm kiếm danh mục..." : "Search categories..."}
              className="w-full min-h-[40px] pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-3 sm:flex p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
            {(["ALL", "EXPENSE", "INCOME"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTypeFilter(mode)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer text-center ${
                  typeFilter === mode
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                {mode === "ALL" ? t("all") : mode === "EXPENSE" ? t("expense") : t("income")}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="flex items-center justify-between gap-4 px-4 py-3 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" strokeWidth={2} />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={loadData}
              className="px-3 py-1.5 rounded-xl bg-rose-100 dark:bg-rose-500/20 border border-rose-300 dark:border-rose-500/40 font-bold hover:bg-rose-200 dark:hover:bg-rose-500/30 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t("retry")}</span>
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="h-48 flex flex-col items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-sm gap-2 animate-pulse">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600 dark:text-emerald-400" />
            <span>{t("loading")}</span>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Personal Categories Section */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <User className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>
                    {language === "vi" ? "Danh mục cá nhân của bạn" : "Your Personal Categories"} ({personalCategories.length})
                  </span>
                </h3>
              </div>

              {personalCategories.length === 0 ? (
                <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                  {language === "vi"
                    ? "Bạn chưa tạo danh mục cá nhân nào. Nhấn \"Thêm danh mục cá nhân\" để tạo mới."
                    : "You have no personal categories yet. Click \"Add Personal Category\" to create one."}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {personalCategories.map(renderCategoryCard)}
                </div>
              )}
            </section>

            {/* System Default Categories Section */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                  <span>
                    {language === "vi" ? "Danh mục mặc định hệ thống" : "System Default Categories"} ({systemCategories.length})
                  </span>
                </h3>
              </div>

              {systemCategories.length === 0 ? (
                <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                  {language === "vi" ? "Không tìm thấy danh mục phù hợp." : "No matching categories found."}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {systemCategories.map(renderCategoryCard)}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Add/Edit Personal Category Modal */}
        <ResponsiveModal
          isOpen={showAddModal}
          onClose={() => {
            setShowAddModal(false);
            setEditingCategory(null);
          }}
          disableClose={isSaving}
          title={
            editingCategory
              ? language === "vi"
                ? "Chỉnh sửa danh mục cá nhân"
                : "Edit Personal Category"
              : language === "vi"
              ? "Thêm danh mục cá nhân"
              : "Add Personal Category"
          }
          icon={<Tags className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}
          footer={
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowAddModal(false);
                  setEditingCategory(null);
                }}
                disabled={isSaving}
                className="w-1/2 min-h-[44px] py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {t("cancel")}
              </button>
              <button
                type="submit"
                form="add-category-form"
                disabled={isSaving}
                className="w-1/2 min-h-[44px] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-xs font-bold text-white shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{language === "vi" ? "Đang lưu..." : "Saving..."}</span>
                  </>
                ) : (
                  t("save")
                )}
              </button>
            </div>
          }
        >
          <form id="add-category-form" onSubmit={handleSaveCategory} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                {language === "vi" ? "Tên danh mục *" : "Category Name *"}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={language === "vi" ? "Ví dụ: Thú cưng, Thể thao..." : "e.g. Pets, Sports..."}
                className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  {language === "vi" ? "Phân loại" : "Type"}
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as "EXPENSE" | "INCOME")}
                  className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
                >
                  <option value="EXPENSE">{t("expense")}</option>
                  <option value="INCOME">{t("income")}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  {language === "vi" ? "Màu sắc" : "Color"}
                </label>
                <select
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
                >
                  {COLOR_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {language === "vi" ? opt.labelVi : opt.labelEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {formError && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
          </form>
        </ResponsiveModal>

        {/* Delete Personal Category Modal */}
        <ResponsiveModal
          isOpen={Boolean(categoryToDelete)}
          onClose={() => setCategoryToDelete(null)}
          disableClose={isDeleting}
          title={language === "vi" ? "Xóa danh mục cá nhân" : "Delete Personal Category"}
          icon={<Trash2 className="w-5 h-5 text-rose-600 dark:text-rose-400" />}
          footer={
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setCategoryToDelete(null)}
                disabled={isDeleting}
                className="w-1/2 min-h-[44px] py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteCategory}
                disabled={isDeleting}
                className="w-1/2 min-h-[44px] py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-xs font-bold text-white shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{language === "vi" ? "Đang xóa..." : "Deleting..."}</span>
                  </>
                ) : (
                  t("delete")
                )}
              </button>
            </div>
          }
        >
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {language === "vi"
              ? `Bạn có chắc chắn muốn xóa danh mục "${categoryToDelete?.name}"? Lưu ý không thể xóa nếu danh mục đang gắn với giao dịch hoặc ngân sách.`
              : `Are you sure you want to delete "${categoryToDelete?.name}"? Categories used by transactions or budgets cannot be deleted.`}
          </p>
          {deleteError && (
            <div className="mt-4 px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{deleteError}</span>
            </div>
          )}
        </ResponsiveModal>
      </main>
    </UserShell>
  );
}

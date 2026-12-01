"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import UserShell from "@/components/layout/UserShell";
import CategoryIcon from "@/components/common/CategoryIcon";
import ResponsiveModal from "@/components/common/ResponsiveModal";
import SectionHeader from "@/components/ui/SectionHeader";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import StatusBadge from "@/components/ui/StatusBadge";
import EmptyState from "@/components/ui/EmptyState";
import Skeleton from "@/components/ui/Skeleton";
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
  const personalCount = categories.filter((c) => !c.is_default).length;
  const systemCount = categories.length - personalCount;
  const hasFilters = search.trim().length > 0 || typeFilter !== "ALL";

  const renderCategoryCard = (cat: ApiCategory) => {
    const isIncome = cat.type === "INCOME";
    const isDefault = cat.is_default;
    const roleLabel = isDefault
      ? language === "vi"
        ? "Hệ thống"
        : "System"
      : language === "vi"
      ? "Cá nhân"
      : "Personal";

    return (
      <article
        key={cat.id}
        className="group relative flex min-w-0 flex-col gap-4 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm shadow-black/[0.03] transition-all duration-200 hover:border-emerald-300 dark:hover:border-emerald-500/40 hover:shadow-md sm:hover:-translate-y-0.5"
      >
        <div className="flex items-start justify-between gap-2">
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${
              isIncome
                ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-500/20"
                : "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-300 border-rose-200/70 dark:border-rose-500/20"
            }`}
          >
            <CategoryIcon
              name={cat.name}
              icon={cat.icon || undefined}
              className="w-5 h-5"
            />
          </span>

          {!isDefault && (
            <div className="flex items-center gap-0.5 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
              <button
                type="button"
                onClick={() => openEditModal(cat)}
                title={t("edit")}
                aria-label={`${t("edit")} ${cat.name}`}
                className="inline-flex min-w-[32px] min-h-[32px] items-center justify-center rounded-xl text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
              >
                <Pencil className="w-3.5 h-3.5" strokeWidth={1.8} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeleteError(null);
                  setCategoryToDelete(cat);
                }}
                title={t("delete")}
                aria-label={`${t("delete")} ${cat.name}`}
                className="inline-flex min-w-[32px] min-h-[32px] items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/40"
              >
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.8} />
              </button>
            </div>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                cat.color || "bg-emerald-500"
              }`}
            />
            <h4
              className="truncate text-sm font-bold text-slate-900 dark:text-slate-100"
              title={formatCategoryName(cat.name, language)}
            >
              {formatCategoryName(cat.name, language)}
            </h4>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <StatusBadge tone={isIncome ? "success" : "danger"}>
              {isIncome ? t("income") : t("expense")}
            </StatusBadge>
            <StatusBadge tone={isDefault ? "neutral" : "info"}>
              {isDefault ? (
                <Lock className="w-2.5 h-2.5" />
              ) : (
                <User className="w-2.5 h-2.5" />
              )}
              <span>{roleLabel}</span>
            </StatusBadge>
          </div>
        </div>
      </article>
    );
  };

  return (
    <UserShell categories={categories} onTransactionCreated={loadData}>
      <main className="flex-1 w-full max-w-[1400px] mx-auto p-3.5 sm:p-6 lg:p-8 space-y-5 sm:space-y-8">
        {toastMessage && (
          <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex items-center gap-2 px-4 py-3 bg-emerald-50 dark:bg-emerald-950 border border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300 rounded-xl shadow-lg text-xs font-medium max-w-[calc(100vw-2rem)]">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        <SectionHeader
          title={language === "vi" ? "Danh mục thu chi" : "Income & Expense Categories"}
          subtitle={
            isLoading
              ? t("loading")
              : language === "vi"
              ? `${categories.length} danh mục · ${personalCount} cá nhân · ${systemCount} hệ thống`
              : `${categories.length} categories · ${personalCount} personal · ${systemCount} system`
          }
          action={
            <Button type="button" onClick={openAddModal}>
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">
                {language === "vi" ? "Thêm danh mục cá nhân" : "Add Personal Category"}
              </span>
              <span className="sm:hidden">{language === "vi" ? "Thêm" : "Add"}</span>
            </Button>
          }
        />

        {/* Search & Type Filter */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 sm:p-3.5 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs">
          <div className="relative flex-1 min-w-0 sm:max-w-xs">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={language === "vi" ? "Tìm kiếm danh mục..." : "Search categories..."}
              aria-label={language === "vi" ? "Tìm kiếm danh mục" : "Search categories"}
              className="w-full min-h-[40px] pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(["ALL", "EXPENSE", "INCOME"] as const).map((mode) => (
              <Pill
                key={mode}
                active={typeFilter === mode}
                onClick={() => setTypeFilter(mode)}
              >
                {mode === "ALL" ? t("all") : mode === "EXPENSE" ? t("expense") : t("income")}
              </Pill>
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
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
            {Array.from({ length: 8 }).map((_, key) => (
              <div
                key={key}
                className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5"
              >
                <Skeleton className="h-11 w-11" />
                <Skeleton className="mt-4 h-3.5 w-3/4" />
                <Skeleton className="mt-3 h-5 w-20" />
              </div>
            ))}
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {categories.length === 0 ? (
              <EmptyState
                icon={Tags}
                title={language === "vi" ? "Chưa có danh mục nào" : "No categories yet"}
                description={
                  language === "vi"
                    ? "Tạo danh mục cá nhân đầu tiên để phân loại khoản thu chi."
                    : "Create your first personal category to classify income and expenses."
                }
                action={
                  <Button type="button" onClick={openAddModal}>
                    <Plus className="w-4 h-4" />
                    {language === "vi" ? "Thêm danh mục cá nhân" : "Add Personal Category"}
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={Search}
                title={
                  language === "vi"
                    ? "Không tìm thấy danh mục phù hợp"
                    : "No matching categories"
                }
                description={
                  language === "vi"
                    ? "Thử từ khóa khác hoặc đổi bộ lọc loại danh mục."
                    : "Try another keyword or change the category type filter."
                }
              />
            )}
          </div>
        ) : (
          <div className="space-y-6 sm:space-y-8">
            {/* Personal Categories Section */}
            <section className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                <User className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                <span>
                  {language === "vi" ? "Danh mục cá nhân của bạn" : "Your Personal Categories"} ({personalCategories.length})
                </span>
              </h3>

              {personalCategories.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  {hasFilters
                    ? language === "vi"
                      ? "Không có danh mục cá nhân nào khớp bộ lọc hiện tại."
                      : "No personal categories match the current filters."
                    : language === "vi"
                    ? "Bạn chưa tạo danh mục cá nhân nào. Nhấn \"Thêm danh mục cá nhân\" để tạo mới."
                    : "You have no personal categories yet. Click \"Add Personal Category\" to create one."}
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                  {personalCategories.map(renderCategoryCard)}
                </div>
              )}
            </section>

            {/* System Default Categories Section */}
            <section className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                <Lock className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <span>
                  {language === "vi" ? "Danh mục mặc định hệ thống" : "System Default Categories"} ({systemCategories.length})
                </span>
              </h3>

              {systemCategories.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  {language === "vi" ? "Không tìm thấy danh mục phù hợp." : "No matching categories found."}
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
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

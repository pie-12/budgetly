"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import CategoryIcon from "@/components/common/CategoryIcon";
import ResponsiveModal from "@/components/common/ResponsiveModal";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";
import { api, ApiAdminCategory, getErrorMessage } from "@/services/api";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  Tags,
  RefreshCw,
  AlertCircle,
  Loader2,
  Users,
} from "lucide-react";

const COLOR_OPTIONS = [
  { value: "bg-emerald-500", labelVi: "Xanh rêu", labelEn: "Olive / Emerald" },
  { value: "bg-amber-500", labelVi: "Vàng hổ phách", labelEn: "Amber" },
  { value: "bg-blue-500", labelVi: "Xanh dương", labelEn: "Blue" },
  { value: "bg-rose-500", labelVi: "Hồng đỏ", labelEn: "Rose" },
  { value: "bg-purple-500", labelVi: "Tím", labelEn: "Purple" },
  { value: "bg-teal-500", labelVi: "Xanh mòng két", labelEn: "Teal" },
];

export default function AdminCategoriesPage() {
  const { language, t } = useLanguage();
  const [categories, setCategories] = useState<ApiAdminCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "EXPENSE" | "INCOME">("ALL");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ApiAdminCategory | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<"INCOME" | "EXPENSE">("EXPENSE");
  const [color, setColor] = useState("bg-emerald-500");
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [categoryToDelete, setCategoryToDelete] = useState<ApiAdminCategory | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showNotification = (msg: string) => {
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
      .getAdminCategories()
      .then((res) => {
        if (!cancelled) {
          setCategories(res.data);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            getErrorMessage(
              err,
              language === "vi"
                ? "Không thể tải danh mục hệ thống từ PostgreSQL."
                : "Could not load system categories from PostgreSQL."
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

  const openCreateModal = () => {
    setEditingCategory(null);
    setName("");
    setType("EXPENSE");
    setColor("bg-emerald-500");
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (cat: ApiAdminCategory) => {
    setEditingCategory(cat);
    setName(cat.name);
    setType(cat.type === "INCOME" ? "INCOME" : "EXPENSE");
    setColor(cat.color || "bg-emerald-500");
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError(
        language === "vi" ? "Tên danh mục không được để trống." : "Category name is required."
      );
      return;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      if (editingCategory) {
        const res = await api.updateAdminCategory(editingCategory.id, {
          name: trimmed,
          type,
          color,
        });
        setCategories((prev) =>
          prev.map((item) => (item.id === editingCategory.id ? res.data : item))
        );
        setIsModalOpen(false);
        setEditingCategory(null);
        showNotification(
          language === "vi"
            ? `Đã cập nhật danh mục "${res.data.name}" cho toàn bộ người dùng.`
            : `Updated system category "${res.data.name}" across users.`
        );
      } else {
        const res = await api.createAdminCategory({
          name: trimmed,
          type,
          color,
        });
        setCategories((prev) => [res.data, ...prev]);
        setIsModalOpen(false);
        showNotification(
          language === "vi"
            ? `Đã tạo danh mục hệ thống "${res.data.name}" trong PostgreSQL.`
            : `Created system category "${res.data.name}" in PostgreSQL.`
        );
      }
      setName("");
    } catch (err) {
      setFormError(
        getErrorMessage(
          err,
          language === "vi"
            ? "Không thể lưu danh mục hệ thống."
            : "Could not save system category."
        )
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!categoryToDelete) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteAdminCategory(categoryToDelete.id);
      const removedName = categoryToDelete.name;
      setCategories((prev) => prev.filter((c) => c.id !== categoryToDelete.id));
      setCategoryToDelete(null);
      showNotification(
        language === "vi"
          ? `Đã xóa danh mục hệ thống "${removedName}".`
          : `Deleted system category "${removedName}".`
      );
    } catch (err) {
      setDeleteError(
        getErrorMessage(
          err,
          language === "vi"
            ? "Không thể xóa danh mục đang được giao dịch hoặc ngân sách sử dụng."
            : "Cannot delete category referenced by transactions or budgets."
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
      const localized = formatCategoryName(c.name, language).toLowerCase();
      return c.name.toLowerCase().includes(q) || localized.includes(q);
    });
  }, [categories, search, typeFilter, language]);

  return (
    <div className="flex-1 pb-12 font-sans transition-colors duration-200">
      <AdminHeader
        title={
          language === "vi" ? "Quản lý danh mục thu chi hệ thống" : "System Categories Management"
        }
        subtitle={
          language === "vi"
            ? "Đồng bộ danh mục mặc định từ PostgreSQL kèm lượt sử dụng thực tế trên toàn hệ thống"
            : "Manage PostgreSQL default categories with real usage statistics across users"
        }
      />

      <div className="p-3.5 sm:p-6 lg:p-8 space-y-5 sm:space-y-6 max-w-7xl mx-auto">
        {/* Toast */}
        {toastMessage && (
          <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex items-center gap-2 px-4 py-3 bg-emerald-50 dark:bg-emerald-950 border border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300 rounded-xl shadow-lg text-xs font-medium max-w-[calc(100vw-2rem)]">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {error && (
          <div className="p-4 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 rounded-2xl flex items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-400">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={loadData}
              className="px-3 py-1.5 bg-rose-600 text-white rounded-lg font-semibold cursor-pointer"
            >
              {t("retry")}
            </button>
          </div>
        )}

        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 sm:p-4 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder={language === "vi" ? "Tìm kiếm danh mục..." : "Search categories..."}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full min-h-[40px] pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as "ALL" | "EXPENSE" | "INCOME")}
              className="min-h-[40px] px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:border-emerald-500 transition-colors"
            >
              <option value="ALL">
                {language === "vi" ? "Tất cả loại (Thu & chi)" : "All types (Income & Expense)"}
              </option>
              <option value="EXPENSE">{t("expense")}</option>
              <option value="INCOME">{t("income")}</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadData}
              disabled={isLoading}
              aria-label={t("refresh")}
              className="min-h-[42px] px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="flex-1 sm:flex-initial min-h-[42px] flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-xs transition-all shrink-0 active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{language === "vi" ? "Thêm danh mục hệ thống" : "Add System Category"}</span>
            </button>
          </div>
        </div>

        {/* Categories Grid */}
        {isLoading ? (
          <div className="h-56 flex flex-col items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs gap-2 animate-pulse">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            <span>{t("loading")}</span>
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="h-44 flex flex-col items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 text-slate-400 text-xs gap-2">
            <Tags className="w-6 h-6 opacity-40" />
            <span>
              {language === "vi"
                ? "Không tìm thấy danh mục hệ thống phù hợp."
                : "No matching system categories found."}
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {filteredCategories.map((cat) => {
              const displayName = formatCategoryName(cat.name, language);
              const isIncome = cat.type === "INCOME";

              return (
                <div
                  key={cat.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col justify-between group transition-all"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/60 flex items-center justify-center text-slate-700 dark:text-slate-200 shadow-xs shrink-0">
                          <CategoryIcon
                            name={cat.name}
                            icon={cat.icon || undefined}
                            type={isIncome ? "INCOME" : "EXPENSE"}
                            className="w-5 h-5"
                          />
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate">
                            {displayName}
                          </h4>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded border inline-block mt-0.5 ${
                              isIncome
                                ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20"
                                : "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/20"
                            }`}
                          >
                            {isIncome ? t("income") : t("expense")}
                          </span>
                        </div>
                      </div>
                    </div>

                    {displayName !== cat.name && (
                      <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500 truncate">
                        {cat.name}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
                      <div>
                        <span className="font-bold text-slate-900 dark:text-slate-200 tabular-nums">
                          {cat.usage_count.toLocaleString("en-US")}
                        </span>{" "}
                        {language === "vi" ? "giao dịch" : "transactions"}
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-slate-400">
                        <Users className="w-3 h-3" />
                        <span className="tabular-nums">
                          {cat.users_count} {language === "vi" ? "tài khoản" : "users"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(cat)}
                        aria-label={`${t("edit")} ${displayName}`}
                        title={t("edit")}
                        className="min-w-[34px] min-h-[34px] flex items-center justify-center text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 rounded-xl transition-colors cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setCategoryToDelete(cat);
                        }}
                        aria-label={`${t("delete")} ${displayName}`}
                        title={t("delete")}
                        className="min-w-[34px] min-h-[34px] flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit System Category Modal */}
      <ResponsiveModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingCategory(null);
        }}
        disableClose={isSaving}
        title={
          editingCategory
            ? language === "vi"
              ? "Chỉnh sửa danh mục hệ thống"
              : "Edit System Category"
            : language === "vi"
            ? "Thêm danh mục hệ thống"
            : "Add System Category"
        }
        subtitle={
          language === "vi"
            ? "Thay đổi được đồng bộ xuống toàn bộ tài khoản người dùng"
            : "Changes apply across all user default category lists"
        }
        icon={<Tags className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => {
                setIsModalOpen(false);
                setEditingCategory(null);
              }}
              disabled={isSaving}
              className="w-1/2 min-h-[44px] py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              form="admin-category-form"
              disabled={isSaving}
              className="w-1/2 min-h-[44px] py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white shadow-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{language === "vi" ? "Lưu danh mục" : "Save Category"}</span>
            </button>
          </div>
        }
      >
        <form id="admin-category-form" onSubmit={handleSaveCategory} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {language === "vi" ? "Tên danh mục *" : "Category Name *"}
            </label>
            <input
              type="text"
              required
              placeholder={
                language === "vi" ? "Ví dụ: Healthcare, Education..." : "e.g. Healthcare, Education..."
              }
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {language === "vi" ? "Phân loại" : "Type"}
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as "INCOME" | "EXPENSE")}
                className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                <option value="EXPENSE">{t("expense")}</option>
                <option value="INCOME">{t("income")}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {language === "vi" ? "Màu sắc" : "Color"}
              </label>
              <select
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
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

      {/* Delete Category Confirmation Modal */}
      <ResponsiveModal
        isOpen={Boolean(categoryToDelete)}
        onClose={() => setCategoryToDelete(null)}
        disableClose={isDeleting}
        title={language === "vi" ? "Xác nhận xóa danh mục hệ thống" : "Confirm Delete System Category"}
        icon={<Trash2 className="w-5 h-5 text-rose-600 dark:text-rose-400" />}
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setCategoryToDelete(null)}
              disabled={isDeleting}
              className="w-1/2 min-h-[44px] py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="w-1/2 min-h-[44px] py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{t("delete")}</span>
            </button>
          </div>
        }
      >
        {categoryToDelete && (
          <div className="space-y-3">
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {language === "vi"
                ? `Bạn có chắc chắn muốn xóa danh mục hệ thống "${formatCategoryName(categoryToDelete.name, language)}" trên toàn bộ tài khoản? Không thể xóa nếu đang có giao dịch hoặc ngân sách gắn với danh mục này.`
                : `Are you sure you want to delete "${categoryToDelete.name}" across all user accounts? Categories still used by transactions or budgets cannot be deleted.`}
            </p>
            {deleteError && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}
          </div>
        )}
      </ResponsiveModal>
    </div>
  );
}

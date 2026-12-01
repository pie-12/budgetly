"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import UserShell from "@/components/layout/UserShell";
import CategoryIcon from "@/components/common/CategoryIcon";
import { api, ApiCategory, getErrorMessage } from "@/services/api";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";
import {
  Tags,
  Plus,
  Search,
  AlertCircle,
  RefreshCw,
  Loader2,
  X,
  CheckCircle2,
  Lock,
  User,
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
  const [name, setName] = useState("");
  const [type, setType] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const [color, setColor] = useState("bg-emerald-500");
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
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

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError(
        language === "vi" ? "Vui lòng nhập tên danh mục." : "Please enter a category name."
      );
      return;
    }

    const duplicate = categories.some(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase() && c.type === type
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
      const res = await api.createCategory({
        name: trimmed,
        type,
        color,
        is_default: false,
      });
      setCategories((prev) => [res.data, ...prev]);
      setName("");
      setType("EXPENSE");
      setColor("bg-emerald-500");
      setShowAddModal(false);
      showToast(
        language === "vi"
          ? `Đã thêm danh mục cá nhân "${res.data.name}".`
          : `Personal category "${res.data.name}" created.`
      );
    } catch (err) {
      setFormError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể tạo danh mục mới" : "Could not create category"
        )
      );
    } finally {
      setIsSaving(false);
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

        <span
          className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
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
      </div>
    </div>
  );

  return (
    <UserShell categories={categories} onTransactionCreated={loadData}>
      <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 sm:space-y-8">
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 bg-emerald-50 dark:bg-emerald-950 border border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300 rounded-xl shadow-lg text-xs font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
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
            onClick={() => {
              setFormError(null);
              setShowAddModal(true);
            }}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{language === "vi" ? "Thêm danh mục cá nhân" : "Add Personal Category"}</span>
          </button>
        </div>

        {/* Search & Type Filter */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={language === "vi" ? "Tìm kiếm danh mục..." : "Search categories..."}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs self-start sm:self-auto">
            {(["ALL", "EXPENSE", "INCOME"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTypeFilter(mode)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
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

        {/* Add Personal Category Modal */}
        {showAddModal && (
          <div className="fixed inset-0 z-50 bg-black/60 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 relative shadow-2xl transition-colors duration-200">
              <div className="flex items-center justify-between pb-3.5 border-b border-slate-200/80 dark:border-slate-800 mb-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Tags className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <span>{language === "vi" ? "Thêm danh mục cá nhân" : "Add Personal Category"}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateCategory} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    {language === "vi" ? "Tên danh mục" : "Category Name"}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={language === "vi" ? "Ví dụ: Thú cưng, Thể thao..." : "e.g. Pets, Sports..."}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                      {language === "vi" ? "Phân loại" : "Type"}
                    </label>
                    <select
                      value={type}
                      onChange={(e) => setType(e.target.value as "EXPENSE" | "INCOME")}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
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
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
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

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="w-1/2 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {t("cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="w-1/2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-xs font-bold text-white shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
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
              </form>
            </div>
          </div>
        )}
      </main>
    </UserShell>
  );
}

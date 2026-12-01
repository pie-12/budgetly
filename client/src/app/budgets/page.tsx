"use client";

import { useCallback, useEffect, useState } from "react";
import UserShell from "@/components/layout/UserShell";
import CategoryIcon from "@/components/common/CategoryIcon";
import ResponsiveModal from "@/components/common/ResponsiveModal";
import { api, ApiBudget, ApiCategory, getErrorMessage, toNumber } from "@/services/api";
import {
  Target,
  Plus,
  AlertCircle,
  RefreshCw,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Pencil,
  Trash2,
} from "lucide-react";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";

const currentMonth = new Date().toISOString().slice(0, 7);

export default function BudgetsPage() {
  const { t, language } = useLanguage();
  const [budgets, setBudgets] = useState<ApiBudget[]>([]);
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [limit, setLimit] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [budgetToDelete, setBudgetToDelete] = useState<ApiBudget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const handleConfirmDeleteBudget = async () => {
    if (!budgetToDelete) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteBudget(budgetToDelete.id);
      setBudgets((prev) => prev.filter((item) => item.id !== budgetToDelete.id));
      setBudgetToDelete(null);
    } catch (err) {
      setDeleteError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể xóa ngân sách này." : "Failed to delete budget."
        )
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const loadData = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.getBudgets(), api.getCategories()])
      .then(([budgetsRes, categoriesRes]) => {
        if (!cancelled) {
          setBudgets(budgetsRes.data);
          const expenseCats = categoriesRes.data.filter(
            (category) => category.type === "EXPENSE"
          );
          setCategories(expenseCats);
          if (expenseCats.length > 0) {
            setCategoryId((prev) => prev || expenseCats[0].id);
          }
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            getErrorMessage(
              err,
              language === "vi"
                ? "Không thể tải danh sách ngân sách"
                : "Could not load budgets"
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

  const handleOpenBudgetModal = (prefillCategoryId?: string, prefillLimit?: number) => {
    setFormError(null);
    if (prefillCategoryId) setCategoryId(prefillCategoryId);
    setLimit(prefillLimit && prefillLimit > 0 ? String(prefillLimit) : "");
    setShowModal(true);
  };

  const handleSetBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!limit || !categoryId) return;

    setIsSaving(true);
    setFormError(null);
    try {
      await api.saveBudget({
        category_id: categoryId,
        amount_limit: parseFloat(limit),
        month_year: currentMonth,
      });
      setShowModal(false);
      setLimit("");
      loadData();
    } catch (err) {
      setFormError(
        getErrorMessage(
          err,
          language === "vi"
            ? "Không thể lưu hạn mức ngân sách"
            : "Could not save budget cap"
        )
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <UserShell onTransactionCreated={loadData}>
      <main className="flex-1 p-3.5 sm:p-6 lg:p-8 space-y-5 sm:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h2 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
              {t("budgets_title")}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {t("budgets_subtitle")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleOpenBudgetModal()}
            className="min-h-[42px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t("set_budget")}</span>
          </button>
        </div>

        {error && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" strokeWidth={2} />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={loadData}
              className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-rose-100 dark:bg-rose-500/20 border border-rose-300 dark:border-rose-500/40 font-bold hover:bg-rose-200 dark:hover:bg-rose-500/30 transition-all flex items-center gap-1.5 cursor-pointer"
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
        ) : budgets.length === 0 ? (
          <div className="h-48 flex flex-col items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 text-slate-400 text-sm px-4 text-center gap-2">
            <Target className="w-7 h-7 opacity-40" />
            <span>
              {language === "vi"
                ? `Chưa có ngân sách nào được thiết lập cho tháng ${currentMonth}.`
                : `No budgets configured yet for ${currentMonth}.`}
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {budgets.map((budget) => {
              const cap = toNumber(budget.amount_limit);
              const spent = toNumber(budget.spent_amount);
              const rawPct = cap > 0 ? (spent / cap) * 100 : 0;
              const percentage = Math.min(rawPct, 100);
              const isExceeded = rawPct >= 100;
              const isWarning = rawPct >= 85 && rawPct < 100;

              return (
                <div
                  key={budget.id}
                  className="p-4 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-3.5 sm:space-y-4 transition-colors duration-200"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                        <CategoryIcon name={budget.category_name} icon={budget.category_icon} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 truncate">
                          {formatCategoryName(budget.category_name, language)}
                        </h4>
                        <span className="text-[11px] text-slate-400 font-mono">
                          {budget.month_year}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                          isExceeded
                            ? "bg-rose-50 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300 border-rose-200 dark:border-rose-500/40"
                            : isWarning
                            ? "bg-amber-50 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 border-amber-200 dark:border-amber-500/40"
                            : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/30"
                        }`}
                      >
                        {isExceeded ? (
                          <AlertCircle className="w-3.5 h-3.5" />
                        ) : isWarning ? (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        <span>{rawPct.toFixed(0)}%</span>
                      </span>

                      <button
                        type="button"
                        onClick={() => handleOpenBudgetModal(budget.category_id, cap)}
                        title={t("edit")}
                        aria-label={`${t("edit")} ${budget.category_name}`}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setBudgetToDelete(budget);
                        }}
                        title={t("delete")}
                        aria-label={`${t("delete")} ${budget.category_name}`}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-between items-baseline gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono">
                    <span>
                      {language === "vi" ? "Đã chi:" : "Spent:"}{" "}
                      <b className="text-slate-900 dark:text-slate-100 tabular-nums">
                        {spent.toLocaleString("vi-VN")} ₫
                      </b>
                    </span>
                    <span>
                      {language === "vi" ? "Hạn mức:" : "Limit:"}{" "}
                      <b className="text-slate-700 dark:text-slate-300 tabular-nums">
                        {cap.toLocaleString("vi-VN")} ₫
                      </b>
                    </span>
                  </div>

                  {/* Visual Progress Bar */}
                  <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 rounded-full ${
                        isExceeded
                          ? "bg-rose-500"
                          : isWarning
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                      }`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    <span>
                      {language === "vi" ? "Còn lại:" : "Remaining:"}{" "}
                      <strong className="text-slate-700 dark:text-slate-300 font-mono tabular-nums">
                        {Math.max(cap - spent, 0).toLocaleString("vi-VN")} ₫
                      </strong>
                    </span>
                    {isExceeded ? (
                      <span className="text-rose-600 dark:text-rose-400 font-bold flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {language === "vi"
                            ? `Vượt mức +${(spent - cap).toLocaleString("vi-VN")} ₫`
                            : `Exceeded +${(spent - cap).toLocaleString("vi-VN")} ₫`}
                        </span>
                      </span>
                    ) : isWarning ? (
                      <span className="text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{language === "vi" ? "Sắp chạm hạn mức" : "Near limit"}</span>
                      </span>
                    ) : (
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{language === "vi" ? "Trong tầm kiểm soát" : "On track"}</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Set Budget Modal */}
      <ResponsiveModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        disableClose={isSaving}
        title={language === "vi" ? "Thiết lập hạn mức ngân sách" : "Set Budget Limit"}
        icon={<Target className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              disabled={isSaving}
              className="w-1/2 min-h-[44px] py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              form="set-budget-form"
              disabled={isSaving || categories.length === 0}
              className="w-1/2 min-h-[44px] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-xs font-bold text-white shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{language === "vi" ? "Đang lưu..." : "Saving..."}</span>
                </>
              ) : (
                <span>{language === "vi" ? "Lưu ngân sách" : "Save Budget"}</span>
              )}
            </button>
          </div>
        }
      >
        <form id="set-budget-form" onSubmit={handleSetBudget} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Danh mục chi tiêu *" : "Category *"}
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              {categories.length === 0 ? (
                <option value="">
                  {language === "vi" ? "Không có danh mục chi tiêu" : "No categories"}
                </option>
              ) : (
                categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {formatCategoryName(category.name, language)}
                  </option>
                ))
              )}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Hạn mức hàng tháng (VNĐ) *" : "Monthly Limit (VND) *"}
            </label>
            <input
              type="number"
              required
              min="1"
              inputMode="decimal"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              placeholder={language === "vi" ? "Ví dụ: 3000000" : "e.g. 3000000"}
              className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500 font-mono"
            />
          </div>

          {formError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}
        </form>
      </ResponsiveModal>

      {/* Delete Budget Confirmation Modal */}
      <ResponsiveModal
        isOpen={Boolean(budgetToDelete)}
        onClose={() => setBudgetToDelete(null)}
        disableClose={isDeleting}
        title={language === "vi" ? "Xóa hạn mức ngân sách" : "Delete Budget Limit"}
        icon={<Trash2 className="w-5 h-5 text-rose-600 dark:text-rose-400" />}
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setBudgetToDelete(null)}
              disabled={isDeleting}
              className="w-1/2 min-h-[44px] py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              onClick={handleConfirmDeleteBudget}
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
            ? `Bạn có chắc chắn muốn xóa hạn mức ngân sách tháng ${budgetToDelete?.month_year} cho danh mục "${budgetToDelete ? formatCategoryName(budgetToDelete.category_name, language) : ""}"?`
            : `Are you sure you want to delete the ${budgetToDelete?.month_year} budget limit for "${budgetToDelete ? formatCategoryName(budgetToDelete.category_name, language) : ""}"?`}
        </p>
        {deleteError && (
          <div className="mt-4 px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{deleteError}</span>
          </div>
        )}
      </ResponsiveModal>
    </UserShell>
  );
}

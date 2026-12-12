"use client";

import { useCallback, useEffect, useState } from "react";
import UserShell from "@/components/layout/UserShell";
import CategoryIcon from "@/components/common/CategoryIcon";
import ResponsiveModal from "@/components/common/ResponsiveModal";
import Card from "@/components/ui/Card";
import SectionHeader from "@/components/ui/SectionHeader";
import StatCard from "@/components/ui/StatCard";
import Pill from "@/components/ui/Pill";
import StatusBadge from "@/components/ui/StatusBadge";
import ProgressBar from "@/components/ui/ProgressBar";
import EmptyState from "@/components/ui/EmptyState";
import Skeleton from "@/components/ui/Skeleton";
import SpendingLoader from "@/components/common/SpendingLoader";
import Button from "@/components/ui/Button";
import AmountInput from "@/components/ui/AmountInput";
import Select from "@/components/ui/Select";
import { api, ApiBudget, ApiCategory, getErrorMessage, toNumber } from "@/services/api";
import {
  Target,
  Plus,
  AlertCircle,
  RefreshCw,
  Loader2,
  Pencil,
  Trash2,
  Calendar,
  ArrowUpRight,
  PiggyBank,
} from "lucide-react";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";

const currentMonth = new Date().toISOString().slice(0, 7);
const currentMonthLabel = `${currentMonth.slice(5, 7)}/${currentMonth.slice(0, 4)}`;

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
    setLimit(prefillLimit && prefillLimit > 0 ? String(Math.round(prefillLimit)) : "");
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

  // Presentation only: totals derived from the budgets already loaded above.
  const totalLimit = budgets.reduce((sum, budget) => sum + toNumber(budget.amount_limit), 0);
  const totalSpent = budgets.reduce((sum, budget) => sum + toNumber(budget.spent_amount), 0);
  const totalRemaining = budgets.reduce(
    (sum, budget) =>
      sum + Math.max(toNumber(budget.amount_limit) - toNumber(budget.spent_amount), 0),
    0
  );
  const usagePercent = totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;
  const hasBudgets = budgets.length > 0;

  return (
    <UserShell onTransactionCreated={loadData}>
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[1400px] flex flex-col gap-5 p-3.5 sm:gap-6 sm:p-6 lg:p-8">
          <SectionHeader
            size="page"
            title={t("budgets_title")}
            subtitle={t("budgets_subtitle")}
            action={
              <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                <Pill className="shrink-0 font-mono tabular-nums">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.9} />
                  {currentMonthLabel}
                </Pill>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleOpenBudgetModal()}
                  className="shrink-0 font-bold sm:min-h-[38px]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("set_budget")}</span>
                </Button>
              </div>
            }
          />

          {error && (
            <div className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 sm:flex-row sm:items-center sm:justify-between dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={2} />
                <span>{error}</span>
              </div>
              <Button variant="danger" size="sm" onClick={loadData} className="self-start sm:self-auto">
                <RefreshCw className="h-3.5 w-3.5" />
                {t("retry")}
              </Button>
            </div>
          )}

          {isLoading ? (
            <div className="space-y-4 sm:space-y-5">
              <SpendingLoader
                inline
                size="sm"
                label={
                  language === "vi"
                    ? "Đang tải dữ liệu ngân sách..."
                    : "Loading budgets..."
                }
              />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
                <Skeleton className="h-24 rounded-3xl" />
                <Skeleton className="h-24 rounded-3xl" />
                <Skeleton className="col-span-2 h-24 rounded-3xl sm:col-span-1" />
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 sm:gap-5 xl:grid-cols-3">
                {[0, 1, 2, 3, 4, 5].map((key) => (
                  <Skeleton key={key} className="h-[190px] rounded-3xl" />
                ))}
              </div>
            </div>
          ) : (
            <>
              {hasBudgets && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
                  <StatCard
                    label={language === "vi" ? "Tổng hạn mức" : "Total limit"}
                    value={`${totalLimit.toLocaleString("vi-VN")} ₫`}
                    hint={
                      language === "vi"
                        ? `${budgets.length} danh mục`
                        : `${budgets.length} categories`
                    }
                    icon={Target}
                  />
                  <StatCard
                    label={language === "vi" ? "Đã chi" : "Total spent"}
                    value={`${totalSpent.toLocaleString("vi-VN")} ₫`}
                    hint={
                      language === "vi"
                        ? `${usagePercent}% hạn mức`
                        : `${usagePercent}% of limit`
                    }
                    icon={ArrowUpRight}
                    tone="sage"
                  />
                  <StatCard
                    label={language === "vi" ? "Còn lại" : "Remaining"}
                    value={`${totalRemaining.toLocaleString("vi-VN")} ₫`}
                    hint={
                      language === "vi"
                        ? "Trong hạn mức tháng này"
                        : "Left within this month"
                    }
                    icon={PiggyBank}
                    tone="dark"
                    className="col-span-2 sm:col-span-1"
                  />
                </div>
              )}

              {!hasBudgets ? (
                <Card padded={false} className="border-dashed">
                  <EmptyState
                    icon={Target}
                    title={language === "vi" ? "Chưa có ngân sách nào" : "No budgets yet"}
                    description={
                      language === "vi"
                        ? `Chưa có ngân sách nào được thiết lập cho tháng ${currentMonth}.`
                        : `No budgets configured yet for ${currentMonth}.`
                    }
                    action={
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleOpenBudgetModal()}
                        className="font-bold"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {t("set_budget")}
                      </Button>
                    }
                  />
                </Card>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 sm:gap-5 xl:grid-cols-3">
                  {budgets.map((budget) => {
                    const cap = toNumber(budget.amount_limit);
                    const spent = toNumber(budget.spent_amount);
                    const rawPct = cap > 0 ? (spent / cap) * 100 : 0;
                    const isExceeded = rawPct >= 100;
                    const isWarning = rawPct >= 85 && rawPct < 100;
                    const remaining = Math.max(cap - spent, 0);

                    return (
                      <Card
                        key={budget.id}
                        className="flex min-w-0 flex-col gap-3.5 transition-shadow hover:shadow-md"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-emerald-200/70 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
                              <CategoryIcon
                                name={budget.category_name}
                                icon={budget.category_icon}
                                className="h-4 w-4"
                              />
                            </span>
                            <div className="min-w-0">
                              <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                                {formatCategoryName(budget.category_name, language)}
                              </h3>
                              <p className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                                {budget.month_year}
                              </p>
                            </div>
                          </div>

                          <StatusBadge tone={isExceeded ? "danger" : isWarning ? "warning" : "success"}>
                            {isExceeded
                              ? language === "vi"
                                ? "Vượt mức"
                                : "Exceeded"
                              : isWarning
                              ? language === "vi"
                                ? "Cảnh báo"
                                : "Warning"
                              : language === "vi"
                              ? "Trong mức"
                              : "On track"}
                          </StatusBadge>
                        </div>

                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400 dark:text-slate-500">
                            {language === "vi" ? "Đã chi" : "Spent"}
                          </p>
                          <p
                            className={`truncate text-2xl font-extrabold tracking-tight tabular-nums sm:text-[26px] ${
                              isExceeded
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-slate-900 dark:text-white"
                            }`}
                          >
                            {spent.toLocaleString("vi-VN")} ₫
                          </p>
                        </div>

                        <ProgressBar
                          value={rawPct}
                          label={`${spent.toLocaleString("vi-VN")} ₫ / ${cap.toLocaleString(
                            "vi-VN"
                          )} ₫`}
                        />

                        <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800/80">
                          <p className="min-w-0 truncate text-[11px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
                            {isExceeded ? (
                              <span className="font-bold text-rose-600 dark:text-rose-400">
                                {language === "vi" ? "Vượt +" : "Over +"}
                                {(spent - cap).toLocaleString("vi-VN")} ₫
                              </span>
                            ) : (
                              <>
                                {language === "vi" ? "Còn lại " : "Left "}
                                <strong className="font-bold text-slate-700 dark:text-slate-200">
                                  {remaining.toLocaleString("vi-VN")} ₫
                                </strong>
                              </>
                            )}
                          </p>

                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => handleOpenBudgetModal(budget.category_id, cap)}
                              title={t("edit")}
                              aria-label={`${t("edit")} ${budget.category_name}`}
                              className="flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-emerald-600 dark:hover:bg-slate-800 dark:hover:text-emerald-400"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setBudgetToDelete(budget);
                              }}
                              title={t("delete")}
                              aria-label={`${t("delete")} ${budget.category_name}`}
                              className="flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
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
            <Select
              value={categoryId}
              onChange={setCategoryId}
              options={categories.map((category) => ({
                value: category.id,
                label: formatCategoryName(category.name, language),
              }))}
              emptyLabel={language === "vi" ? "Không có danh mục chi tiêu" : "No categories"}
              aria-label={language === "vi" ? "Danh mục chi tiêu" : "Category"}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Hạn mức hàng tháng (VNĐ) *" : "Monthly Limit (VND) *"}
            </label>
            <div className="relative flex items-center">
              <AmountInput
                required
                value={limit}
                onValueChange={setLimit}
                placeholder={language === "vi" ? "Ví dụ: 3.000.000" : "e.g. 3.000.000"}
                className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl pl-4 pr-10 py-2.5 text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              />
              <span className="absolute right-3.5 text-xs font-bold text-slate-400 font-mono pointer-events-none">
                ₫
              </span>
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

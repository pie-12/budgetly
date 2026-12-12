"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import UserShell from "@/components/layout/UserShell";
import SummaryCards from "@/components/dashboard/SummaryCards";
import AIForecastAlert from "@/components/dashboard/AIForecastAlert";
import ExpenseBreakdownChart from "@/components/dashboard/ExpenseBreakdownChart";
import RecentTransactions, { type Transaction } from "@/components/dashboard/RecentTransactions";
import FinancialTrendCard from "@/components/dashboard/FinancialTrendCard";
import BudgetGoalsCard from "@/components/dashboard/BudgetGoalsCard";
import SpendingInsights from "@/components/dashboard/SpendingInsights";
import Skeleton from "@/components/ui/Skeleton";
import Button from "@/components/ui/Button";
import ResponsiveModal from "@/components/common/ResponsiveModal";
import TransactionFormModal from "@/components/modals/TransactionFormModal";
import { PageLoadingOverlay } from "@/components/common/SpendingLoader";
import {
  api,
  ApiAnalyticsSummary,
  ApiCategory,
  ApiWallet,
  getErrorMessage,
  mapApiTransaction,
  toNumber,
  UiTransaction,
} from "@/services/api";
import { AlertCircle, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";

function greeting(language: string): string {
  const hour = new Date().getHours();
  const vi = language === "vi";
  if (hour < 11) return vi ? "Chào buổi sáng" : "Good morning";
  if (hour < 14) return vi ? "Chào buổi trưa" : "Good afternoon";
  if (hour < 18) return vi ? "Chào buổi chiều" : "Good afternoon";
  return vi ? "Chào buổi tối" : "Good evening";
}

export default function Home() {
  const { language, t } = useLanguage();
  const { user } = useAuth();
  const [summary, setSummary] = useState<ApiAnalyticsSummary | null>(null);
  const [transactions, setTransactions] = useState<UiTransaction[]>([]);
  const [wallets, setWallets] = useState<ApiWallet[]>([]);
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forecastRefreshKey, setForecastRefreshKey] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [editingTx, setEditingTx] = useState<UiTransaction | null>(null);
  const [txToDelete, setTxToDelete] = useState<UiTransaction | null>(null);
  const [isDeletingTx, setIsDeletingTx] = useState(false);

  const loadData = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
    setForecastRefreshKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.getSummary(),
      api.getTransactions(20),
      api.getWallets(),
      api.getCategories(),
    ])
      .then(([summaryRes, transactionsRes, walletsRes, categoriesRes]) => {
        if (!cancelled) {
          setSummary(summaryRes.data);
          setTransactions(transactionsRes.data.map(mapApiTransaction));
          setWallets(walletsRes.data);
          setCategories(categoriesRes.data);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, "Không thể tải dữ liệu bảng điều khiển"));
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const handleConfirmDeleteTransaction = async () => {
    if (!txToDelete) return;
    setIsDeletingTx(true);
    try {
      await api.deleteTransaction(txToDelete.id);
      setTxToDelete(null);
      loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Không thể xóa giao dịch"));
      setTxToDelete(null);
    } finally {
      setIsDeletingTx(false);
    }
  };

  const handleRequestDeleteById = (id: number | string) => {
    const matched = transactions.find((tx) => String(tx.id) === String(id)) || null;
    if (matched) setTxToDelete(matched);
  };

  const handleEditRecentTransaction = (tx: Transaction) => {
    const matched = transactions.find((item) => String(item.id) === String(tx.id));
    if (matched) {
      setEditingTx(matched);
    }
  };

  const totalBalance = toNumber(summary?.total_balance);
  const monthlyIncome = toNumber(summary?.monthly_income);
  const monthlyExpense = toNumber(summary?.monthly_expense);
  const monthlyBudget = toNumber(summary?.monthly_budget);
  const remainingBudget = toNumber(summary?.remaining_budget);

  const categoryBreakdown = useMemo(
    () =>
      (summary?.category_breakdown ?? []).map((item) => ({
        name: item.name,
        amount: toNumber(item.amount),
        color: item.color,
        icon: item.icon,
      })),
    [summary]
  );

  const incomeCategoryBreakdown = useMemo(
    () =>
      (summary?.income_category_breakdown ?? []).map((item) => ({
        name: item.name,
        amount: toNumber(item.amount),
        color: item.color,
        icon: item.icon,
      })),
    [summary]
  );

  const displayName = user?.full_name?.trim() || user?.email?.split("@")[0] || "";
  const today = new Date().toLocaleDateString(language === "vi" ? "vi-VN" : "en-GB", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  });

  return (
    <UserShell wallets={wallets} categories={categories} onTransactionCreated={loadData}>
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[1400px] flex flex-col gap-5 p-3.5 sm:gap-6 sm:p-6 lg:p-8">
          {error && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={2} />
                <span>{error}</span>
              </div>
              <button
                onClick={loadData}
                className="self-start sm:self-auto min-h-[36px] px-3 rounded-xl bg-rose-100 dark:bg-rose-500/20 border border-rose-300 dark:border-rose-500/40 font-bold hover:bg-rose-200 dark:hover:bg-rose-500/30 transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {t("retry")}
              </button>
            </div>
          )}

          {/* Greeting */}
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div className="min-w-0">
              <h1
                suppressHydrationWarning
                className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white"
              >
                {greeting(language)}
                {displayName ? `, ${displayName}` : ""}!
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                {language === "vi"
                  ? "Đây là tổng quan tài chính của bạn."
                  : "Here is your financial overview."}{" "}
                <span suppressHydrationWarning className="text-slate-400 dark:text-slate-500">
                  · {today}
                </span>
              </p>
            </div>
          </div>

          {isLoading && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-5">
                {[0, 1, 2, 3].map((key) => (
                  <Skeleton key={key} className="h-28 rounded-3xl" />
                ))}
              </div>
              <div className="grid lg:grid-cols-3 gap-5">
                <Skeleton className="lg:col-span-2 h-[260px] rounded-3xl" />
                <Skeleton className="h-[260px] rounded-3xl" />
              </div>
              <Skeleton className="h-[220px] rounded-3xl" />
            </div>
          )}

          <div className={isLoading ? "hidden" : "space-y-5"}>
            <SummaryCards
              totalBalance={totalBalance}
              monthlyIncome={monthlyIncome}
              monthlyExpense={monthlyExpense}
              remainingBudget={remainingBudget}
              walletCount={wallets.length}
              monthlyBudget={monthlyBudget}
            />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 min-w-0">
                <FinancialTrendCard refreshKey={forecastRefreshKey} />
              </div>
              <div className="min-w-0">
                <BudgetGoalsCard refreshKey={forecastRefreshKey} />
              </div>
            </div>

            {/* 2 Pie/Donut Chart Cards directly below Financial Trend: Expense & Income by Category */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="min-w-0">
                <ExpenseBreakdownChart
                  mode="expense"
                  categories={categoryBreakdown}
                  totalAmount={monthlyExpense}
                />
              </div>
              <div className="min-w-0">
                <ExpenseBreakdownChart
                  mode="income"
                  categories={incomeCategoryBreakdown}
                  totalAmount={monthlyIncome}
                />
              </div>
            </div>

            <div className="min-w-0">
              <RecentTransactions
                transactions={transactions}
                onEditTransaction={handleEditRecentTransaction}
                onDeleteTransaction={handleRequestDeleteById}
                pageSize={7}
              />
            </div>

            <AIForecastAlert refreshKey={forecastRefreshKey} />
            <SpendingInsights refreshKey={forecastRefreshKey} />
          </div>
        </div>
      </main>

      <TransactionFormModal
        isOpen={Boolean(editingTx)}
        onClose={() => setEditingTx(null)}
        onSaved={loadData}
        wallets={wallets}
        categories={categories}
        editingTransaction={editingTx}
      />

      <ResponsiveModal
        isOpen={Boolean(txToDelete)}
        onClose={() => setTxToDelete(null)}
        disableClose={isDeletingTx}
        mobileTextBoost
        title={language === "vi" ? "Xác nhận xóa giao dịch" : "Confirm Delete Transaction"}
        icon={<Trash2 className="w-5 h-5 text-rose-600 dark:text-rose-400" />}
        footer={
          <div className="flex gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setTxToDelete(null)}
              disabled={isDeletingTx}
              className="w-1/2 min-h-[44px]"
            >
              {t("cancel")}
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleConfirmDeleteTransaction}
              disabled={isDeletingTx}
              className="w-1/2 min-h-[44px] !bg-rose-600 hover:!bg-rose-500 !text-white !border-rose-600"
            >
              {isDeletingTx ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{language === "vi" ? "Đang xóa..." : "Deleting..."}</span>
                </>
              ) : (
                <span>{language === "vi" ? "Xác nhận xóa" : "Confirm Delete"}</span>
              )}
            </Button>
          </div>
        }
      >
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {language === "vi" ? (
            <>
              Bạn có chắc chắn muốn xóa giao dịch{" "}
              <strong className="text-slate-900 dark:text-white">
                &ldquo;{txToDelete?.description}&rdquo;
              </strong>{" "}
              (
              <strong className="font-mono text-slate-900 dark:text-white">
                {txToDelete ? txToDelete.amount.toLocaleString("vi-VN") : 0} ₫
              </strong>
              ) không? Thao tác này không thể hoàn tác.
            </>
          ) : (
            <>
              Are you sure you want to delete{" "}
              <strong className="text-slate-900 dark:text-white">
                &ldquo;{txToDelete?.description}&rdquo;
              </strong>{" "}
              (
              <strong className="font-mono text-slate-900 dark:text-white">
                {txToDelete ? txToDelete.amount.toLocaleString("en-US") : 0} ₫
              </strong>
              )? This action cannot be undone.
            </>
          )}
        </p>
      </ResponsiveModal>
      <PageLoadingOverlay show={isLoading} />
    </UserShell>
  );
}

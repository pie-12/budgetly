"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import UserShell from "@/components/layout/UserShell";
import SummaryCards from "@/components/dashboard/SummaryCards";
import AIForecastAlert from "@/components/dashboard/AIForecastAlert";
import ExpenseBreakdownChart from "@/components/dashboard/ExpenseBreakdownChart";
import RecentTransactions from "@/components/dashboard/RecentTransactions";
import FinancialTrendCard from "@/components/dashboard/FinancialTrendCard";
import BudgetGoalsCard from "@/components/dashboard/BudgetGoalsCard";
import SpendingInsights from "@/components/dashboard/SpendingInsights";
import Skeleton from "@/components/ui/Skeleton";
import SpendingLoader from "@/components/common/SpendingLoader";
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
import { AlertCircle, RefreshCw } from "lucide-react";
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

  const loadData = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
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
          setForecastRefreshKey((prev) => prev + 1);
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

  const handleDeleteTransaction = async (id: number | string) => {
    try {
      await api.deleteTransaction(String(id));
      loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Không thể xóa giao dịch"));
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
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {greeting(language)}
                {displayName ? `, ${displayName}` : ""}!
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                {language === "vi"
                  ? "Đây là tổng quan tài chính của bạn."
                  : "Here is your financial overview."}{" "}
                <span className="text-slate-400 dark:text-slate-500">· {today}</span>
              </p>
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-5">
              <SpendingLoader
                inline
                size="sm"
                label={
                  language === "vi"
                    ? "Đang tải tổng quan tài chính..."
                    : "Loading financial overview..."
                }
              />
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
          ) : (
            <>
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
                  onDeleteTransaction={handleDeleteTransaction}
                  pageSize={7}
                />
              </div>

              <AIForecastAlert refreshKey={forecastRefreshKey} />
              <SpendingInsights refreshKey={forecastRefreshKey} />
            </>
          )}
        </div>
      </main>
    </UserShell>
  );
}

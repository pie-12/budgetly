"use client";

import { useCallback, useEffect, useState } from "react";
import UserShell from "@/components/layout/UserShell";
import SummaryCards from "@/components/dashboard/SummaryCards";
import SmartAIInput from "@/components/dashboard/SmartAIInput";
import AIForecastAlert from "@/components/dashboard/AIForecastAlert";
import ExpenseBreakdownChart from "@/components/dashboard/ExpenseBreakdownChart";
import RecentTransactions from "@/components/dashboard/RecentTransactions";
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
import { AlertCircle, RefreshCw, Loader2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

export default function Home() {
  const { language, t } = useLanguage();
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

  // Live financial summary from the analytics API
  const totalBalance = toNumber(summary?.total_balance);
  const monthlyIncome = toNumber(summary?.monthly_income);
  const monthlyExpense = toNumber(summary?.monthly_expense);
  const monthlyBudget = toNumber(summary?.monthly_budget);
  const remainingBudget = toNumber(summary?.remaining_budget);
  const categoryBreakdown = (summary?.category_breakdown ?? []).map((item) => ({
    name: item.name,
    amount: toNumber(item.amount),
    color: item.color,
    icon: item.icon,
  }));

  return (
    <UserShell
      wallets={wallets}
      categories={categories}
      onTransactionCreated={loadData}
    >
      <main className="p-3.5 sm:p-6 lg:p-8 space-y-5 sm:space-y-8 flex-1 overflow-y-auto">
        {error && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" strokeWidth={2} />
              <span>{error}</span>
            </div>
            <button
              onClick={loadData}
              className="self-start sm:self-auto min-h-[36px] px-3 py-1.5 rounded-xl bg-rose-100 dark:bg-rose-500/20 border border-rose-300 dark:border-rose-500/40 font-bold hover:bg-rose-200 dark:hover:bg-rose-500/30 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t("retry")}</span>
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="h-72 flex flex-col items-center justify-center rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-sm gap-3 shadow-xs">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-600 dark:text-emerald-400" />
            <span>{language === "vi" ? "Đang tải bảng điều khiển tài chính..." : "Loading financial dashboard..."}</span>
          </div>
        ) : (
          <>
            {/* Top Metric Cards */}
            <SummaryCards
              totalBalance={totalBalance}
              monthlyIncome={monthlyIncome}
              monthlyExpense={monthlyExpense}
              remainingBudget={remainingBudget}
              walletCount={wallets.length}
              monthlyBudget={monthlyBudget}
            />

            {/* AI Intelligent NLP Input Bar */}
            <SmartAIInput wallets={wallets} categories={categories} onCreated={loadData} />

            {/* AI Spending Projection & Alert */}
            <AIForecastAlert refreshKey={forecastRefreshKey} />

            {/* Dashboard Visuals Grid: Charts first or beside Recent Transactions */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-8">
              <div className="order-2 lg:order-1 lg:col-span-2">
                <RecentTransactions
                  transactions={transactions}
                  onDeleteTransaction={handleDeleteTransaction}
                  pageSize={8}
                />
              </div>
              <div className="order-1 lg:order-2">
                <ExpenseBreakdownChart
                  categories={categoryBreakdown}
                  totalExpense={monthlyExpense}
                />
              </div>
            </div>
          </>
        )}
      </main>
    </UserShell>
  );
}

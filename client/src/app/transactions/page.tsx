"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import UserShell from "@/components/layout/UserShell";
import RecentTransactions from "@/components/dashboard/RecentTransactions";
import {
  api,
  ApiCategory,
  ApiWallet,
  getErrorMessage,
  mapApiTransaction,
  UiTransaction,
} from "@/services/api";
import {
  RefreshCw,
  AlertCircle,
  Loader2,
  Filter,
  RotateCcw,
} from "lucide-react";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";

function TransactionsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, language } = useLanguage();

  const selectedWalletId = searchParams.get("wallet_id") || "";
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [selectedType, setSelectedType] = useState<"" | "INCOME" | "EXPENSE">("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [transactions, setTransactions] = useState<UiTransaction[]>([]);
  const [wallets, setWallets] = useState<ApiWallet[]>([]);
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState(true);
  const [isLoadingTx, setIsLoadingTx] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [optionsReloadKey, setOptionsReloadKey] = useState(0);
  const [txReloadKey, setTxReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.getWallets(), api.getCategories()])
      .then(([walletsRes, categoriesRes]) => {
        if (!cancelled) {
          setWallets(walletsRes.data);
          setCategories(categoriesRes.data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, "Không thể tải danh sách ví và danh mục"));
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingOptions(false);
      });
    return () => {
      cancelled = true;
    };
  }, [optionsReloadKey]);

  useEffect(() => {
    let cancelled = false;
    api
      .getTransactions({
        wallet_id: selectedWalletId || undefined,
        category_id: selectedCategoryId || undefined,
        type: selectedType || undefined,
        limit: 100,
      })
      .then((transactionsRes) => {
        if (!cancelled) {
          setTransactions(transactionsRes.data.map(mapApiTransaction));
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setTransactions([]);
          setError(getErrorMessage(err, "Không thể tải danh sách giao dịch"));
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingTx(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedWalletId, selectedCategoryId, selectedType, txReloadKey]);

  const loadTransactions = useCallback(() => {
    setIsLoadingTx(true);
    setError(null);
    setTxReloadKey((prev) => prev + 1);
  }, []);

  const handleRefresh = () => {
    setIsLoadingOptions(true);
    setIsLoadingTx(true);
    setError(null);
    setOptionsReloadKey((prev) => prev + 1);
    setTxReloadKey((prev) => prev + 1);
  };

  const handleWalletChange = (value: string) => {
    setIsLoadingTx(true);
    if (value) {
      router.replace(`/transactions?wallet_id=${encodeURIComponent(value)}`);
    } else {
      router.replace("/transactions");
    }
  };

  const handleResetFilters = () => {
    setIsLoadingTx(true);
    setSelectedCategoryId("");
    setSelectedType("");
    setFromDate("");
    setToDate("");
    if (searchParams.get("wallet_id")) {
      router.replace("/transactions");
    }
  };

  const handleDeleteTransaction = async (id: number | string) => {
    try {
      await api.deleteTransaction(String(id));
      setTransactions((prev) => prev.filter((tx) => tx.id !== String(id)));
    } catch (err) {
      setError(getErrorMessage(err, "Không thể xóa giao dịch"));
    }
  };

  const displayedTransactions = useMemo(() => {
    if (!fromDate && !toDate) return transactions;
    return transactions.filter((tx) => {
      if (!tx.date) return false;
      if (fromDate && tx.date < fromDate) return false;
      if (toDate && tx.date > toDate) return false;
      return true;
    });
  }, [transactions, fromDate, toDate]);

  const hasActiveFilter = Boolean(
    selectedWalletId || selectedCategoryId || selectedType || fromDate || toDate
  );

  return (
    <UserShell
      wallets={wallets}
      categories={categories}
      onTransactionCreated={handleRefresh}
    >
      <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
              {language === "vi" ? "Sổ giao dịch & lịch sử chi tiêu" : "Transactions & Expense History"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {language === "vi"
                ? "Lịch sử toàn bộ các khoản thu chi kèm bộ lọc theo ví, danh mục và thời gian"
                : "Full transaction history filtered by wallet, category, type, and date"}
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-all shadow-xs cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>{t("refresh")}</span>
          </button>
        </div>

        {/* Multi-Filter Bar */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
              <Filter className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{language === "vi" ? "Bộ lọc giao dịch" : "Transaction filters"}</span>
            </div>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{language === "vi" ? "Xóa bộ lọc" : "Reset filters"}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {/* Wallet Filter (backend query) */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                {language === "vi" ? "Ví tài chính" : "Wallet"}
              </label>
              <select
                value={selectedWalletId}
                onChange={(e) => handleWalletChange(e.target.value)}
                disabled={isLoadingOptions}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="">{language === "vi" ? "Tất cả ví" : "All wallets"}</option>
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Category Filter (backend query) */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                {language === "vi" ? "Danh mục" : "Category"}
              </label>
              <select
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
                disabled={isLoadingOptions}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="">{language === "vi" ? "Tất cả danh mục" : "All categories"}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {formatCategoryName(c.name, language)}
                  </option>
                ))}
              </select>
            </div>

            {/* Type Filter (backend query) */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                {language === "vi" ? "Loại giao dịch" : "Type"}
              </label>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value as "" | "INCOME" | "EXPENSE")}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="">{t("all")}</option>
                <option value="EXPENSE">{t("expense")}</option>
                <option value="INCOME">{t("income")}</option>
              </select>
            </div>

            {/* From Date */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                {language === "vi" ? "Từ ngày" : "From date"}
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* To Date */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                {language === "vi" ? "Đến ngày" : "To date"}
              </label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>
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
              onClick={loadTransactions}
              className="px-3 py-1.5 rounded-xl bg-rose-100 dark:bg-rose-500/20 border border-rose-300 dark:border-rose-500/40 font-bold hover:bg-rose-200 dark:hover:bg-rose-500/30 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t("retry")}</span>
            </button>
          </div>
        )}

        <div className="min-h-[460px]">
          {isLoadingTx ? (
            <div className="h-96 flex flex-col items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-sm gap-2 animate-pulse">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-600 dark:text-emerald-400" />
              <span>{t("loading")}</span>
            </div>
          ) : (
            <RecentTransactions
              transactions={displayedTransactions}
              onDeleteTransaction={handleDeleteTransaction}
            />
          )}
        </div>
      </main>
    </UserShell>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
        </div>
      }
    >
      <TransactionsContent />
    </Suspense>
  );
}

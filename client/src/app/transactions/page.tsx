"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import UserShell from "@/components/layout/UserShell";
import CategoryIcon from "@/components/common/CategoryIcon";
import TransactionFormModal from "@/components/modals/TransactionFormModal";
import ResponsiveModal from "@/components/common/ResponsiveModal";
import TransactionCalendar from "@/components/transactions/TransactionCalendar";
import TransactionCategoryChart from "@/components/transactions/TransactionCategoryChart";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import Pill from "@/components/ui/Pill";
import Skeleton from "@/components/ui/Skeleton";
import { PageLoadingOverlay } from "@/components/common/SpendingLoader";
import StatusBadge from "@/components/ui/StatusBadge";
import {
  api,
  ApiCategory,
  ApiWallet,
  getErrorMessage,
  mapApiTransaction,
  UiTransaction,
} from "@/services/api";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Inbox,
  Loader2,
  Pencil,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { formatCategoryName, useLanguage } from "@/context/LanguageContext";

const formatTransactionDate = (value: string): string => {
  if (!value) return "";
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
};

function getMonthDateBounds(monthKey: string): { fromDate: string; toDate: string } {
  const [year, month] = monthKey.split("-").map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  return {
    fromDate: `${monthKey}-01`,
    toDate: `${monthKey}-${String(lastDay).padStart(2, "0")}`,
  };
}

export default function TransactionsPage() {
  const { t, language } = useLanguage();

  const [monthKey, setMonthKey] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  // Default view mode is EXPENSE ("mặc định là giao dịch chi")
  const [activeType, setActiveType] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Edit & Delete Transaction Modal State
  const [editingTx, setEditingTx] = useState<UiTransaction | null>(null);
  const [txToDelete, setTxToDelete] = useState<UiTransaction | null>(null);
  const [isDeletingTx, setIsDeletingTx] = useState(false);

  const [monthTransactions, setMonthTransactions] = useState<UiTransaction[]>([]);
  const [wallets, setWallets] = useState<ApiWallet[]>([]);
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [isLoadingTx, setIsLoadingTx] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const { fromDate, toDate } = getMonthDateBounds(monthKey);

    Promise.all([
      api.getTransactions({ from_date: fromDate, to_date: toDate, page_size: 200 }),
      api.getWallets(),
      api.getCategories(),
    ])
      .then(([txRes, walletsRes, categoriesRes]) => {
        if (cancelled) return;
        setMonthTransactions(txRes.data.map(mapApiTransaction));
        setWallets(walletsRes.data);
        setCategories(categoriesRes.data);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            getErrorMessage(
              err,
              language === "vi"
                ? "Không thể tải dữ liệu giao dịch"
                : "Could not load transactions"
            )
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingTx(false);
      });

    return () => {
      cancelled = true;
    };
  }, [monthKey, reloadKey, language]);

  const handleRefresh = useCallback(() => {
    setIsLoadingTx(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  }, []);

  const handleChangeMonth = (nextMonth: string) => {
    setIsLoadingTx(true);
    setMonthKey(nextMonth);
    setSelectedDate(null);
    setSelectedCategory(null);
  };

  const handleSwitchType = (nextType: "EXPENSE" | "INCOME") => {
    if (nextType === activeType) return;
    setActiveType(nextType);
    setSelectedCategory(null);
  };

  const filteredTransactions = useMemo(() => {
    return monthTransactions.filter((tx) => {
      const matchesType =
        activeType === "EXPENSE" ? tx.type === "expense" : tx.type === "income";
      if (!matchesType) return false;
      if (selectedDate && tx.date !== selectedDate) return false;
      if (selectedCategory && tx.category !== selectedCategory) return false;
      return true;
    });
  }, [monthTransactions, activeType, selectedDate, selectedCategory]);

  const handleConfirmDeleteTransaction = async () => {
    if (!txToDelete) return;
    setIsDeletingTx(true);
    try {
      await api.deleteTransaction(txToDelete.id);
      setMonthTransactions((prev) => prev.filter((tx) => tx.id !== txToDelete.id));
      setTxToDelete(null);
      handleRefresh();
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể xóa giao dịch" : "Could not delete transaction"
        )
      );
      setTxToDelete(null);
    } finally {
      setIsDeletingTx(false);
    }
  };

  const hasSelection = Boolean(selectedDate || selectedCategory);

  return (
    <UserShell
      wallets={wallets}
      categories={categories}
      onTransactionCreated={handleRefresh}
    >
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[1400px] px-2.5 py-3.5 sm:p-6 lg:p-8 flex flex-col gap-5 sm:gap-6">
          {/* Unified Page Header + Mode Toggle */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 px-1 sm:px-0">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {t("nav_transactions")}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {language === "vi"
                  ? "Theo dõi thu chi từng ngày qua lịch tháng và biểu đồ danh mục"
                  : "Track daily income & expenses with interactive monthly calendar and category breakdown"}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0 px-1 sm:px-0">
              {/* Expense / Income Type Toggle (defaults to Expense) */}
              <div className="inline-flex items-center gap-1 p-1 rounded-full bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                <Pill
                  active={activeType === "EXPENSE"}
                  onClick={() => handleSwitchType("EXPENSE")}
                  className="min-h-[32px]"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>{language === "vi" ? "Giao dịch Chi" : "Expenses"}</span>
                </Pill>
                <Pill
                  active={activeType === "INCOME"}
                  onClick={() => handleSwitchType("INCOME")}
                  className="min-h-[32px]"
                >
                  <ArrowDownLeft className="w-3.5 h-3.5" />
                  <span>{language === "vi" ? "Giao dịch Thu" : "Income"}</span>
                </Pill>
              </div>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300"
            >
              <div className="flex items-start gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span className="min-w-0 break-words">{error}</span>
              </div>
              <Button variant="danger" size="sm" onClick={handleRefresh}>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t("retry")}</span>
              </Button>
            </div>
          )}

          {/* Interactive Calendar + Category Pie Chart */}
          {isLoadingTx ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
              <Skeleton className="lg:col-span-7 h-[380px] rounded-3xl" />
              <Skeleton className="lg:col-span-5 h-[380px] rounded-3xl" />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
              <div className="lg:col-span-7 min-w-0">
                <TransactionCalendar
                  monthKey={monthKey}
                  transactions={monthTransactions}
                  activeType={activeType}
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                  onChangeMonth={handleChangeMonth}
                />
              </div>

              <div className="lg:col-span-5 min-w-0">
                <TransactionCategoryChart
                  transactions={monthTransactions}
                  activeType={activeType}
                  selectedCategory={selectedCategory}
                  onSelectCategory={setSelectedCategory}
                />
              </div>
            </div>
          )}

          {/* Filtered Transaction List */}
          {isLoadingTx ? (
            <Card padded={false} className="p-3 sm:p-4">
              <div className="space-y-1">
                {Array.from({ length: 5 }).map((_, index) => (
                  <div key={index} className="flex items-center gap-3 p-2.5">
                    <Skeleton className="w-10 h-10 rounded-2xl shrink-0" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-3.5 w-1/2 max-w-[220px]" />
                      <Skeleton className="h-2.5 w-1/3 max-w-[140px]" />
                    </div>
                    <Skeleton className="h-4 w-24 shrink-0" />
                  </div>
                ))}
              </div>
            </Card>
          ) : (
            <Card padded={false} className="p-3.5 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    {activeType === "EXPENSE"
                      ? language === "vi"
                        ? "Danh sách khoản chi"
                        : "Expense Transactions"
                      : language === "vi"
                      ? "Danh sách khoản thu"
                      : "Income Transactions"}
                  </h2>
                  <StatusBadge tone="neutral">
                    {filteredTransactions.length.toLocaleString("vi-VN")}{" "}
                    {language === "vi" ? "giao dịch" : "items"}
                  </StatusBadge>
                </div>

                {hasSelection && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {selectedDate && (
                      <button
                        type="button"
                        onClick={() => setSelectedDate(null)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-[11px] font-semibold cursor-pointer"
                      >
                        <span>
                          {language === "vi" ? "Ngày" : "Date"}: {formatTransactionDate(selectedDate)}
                        </span>
                        <X className="w-3 h-3" />
                      </button>
                    )}
                    {selectedCategory && (
                      <button
                        type="button"
                        onClick={() => setSelectedCategory(null)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-[11px] font-semibold cursor-pointer"
                      >
                        <span>{formatCategoryName(selectedCategory, language)}</span>
                        <X className="w-3 h-3" />
                      </button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSelectedDate(null);
                        setSelectedCategory(null);
                      }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{language === "vi" ? "Xem cả tháng" : "Show full month"}</span>
                    </Button>
                  </div>
                )}
              </div>

              {filteredTransactions.length === 0 ? (
                <EmptyState
                  icon={Inbox}
                  title={
                    hasSelection
                      ? language === "vi"
                        ? "Không có giao dịch phù hợp"
                        : "No transactions match selection"
                      : t("no_transactions_yet")
                  }
                  description={
                    hasSelection
                      ? language === "vi"
                        ? "Thử chọn ngày/danh mục khác hoặc bỏ chọn để xem toàn bộ tháng."
                        : "Select another date/category or clear selection to view the full month."
                      : language === "vi"
                      ? "Thêm giao dịch mới để hiển thị trên lịch và biểu đồ."
                      : "Add a transaction to populate the calendar and category chart."
                  }
                  action={
                    hasSelection ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setSelectedDate(null);
                          setSelectedCategory(null);
                        }}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{language === "vi" ? "Xem cả tháng" : "Full month"}</span>
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <ul className="space-y-0.5 sm:space-y-1">
                  {filteredTransactions.map((tx) => {
                    const isIncome = tx.type === "income";
                    return (
                      <li
                        key={tx.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setEditingTx(tx)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setEditingTx(tx);
                          }
                        }}
                        aria-label={`${t("edit")} ${tx.description}`}
                        className="group flex items-center gap-2 sm:gap-3 rounded-2xl border border-transparent py-1.5 px-2 sm:p-3 transition-colors hover:border-slate-200/80 dark:hover:border-slate-700/70 hover:bg-slate-50/80 dark:hover:bg-slate-950/50 active:bg-slate-100/70 dark:active:bg-slate-900/80 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                      >
                        <span
                          className={`w-9 h-9 sm:w-10 sm:h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                            isIncome
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                              : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          <CategoryIcon name={tx.category} className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                        </span>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {tx.description}
                          </p>
                          <p className="mt-0.5 flex min-w-0 items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="truncate">
                              {formatCategoryName(tx.category, language)}
                            </span>
                            <span
                              className="shrink-0 text-slate-300 dark:text-slate-600"
                              aria-hidden="true"
                            >
                              ·
                            </span>
                            <span className="truncate">{tx.wallet}</span>
                          </p>
                        </div>

                        <div className="shrink-0 text-right">
                          <p
                            className={`whitespace-nowrap text-[13px] sm:text-sm font-bold font-mono tabular-nums ${
                              isIncome
                                ? "text-emerald-700 dark:text-emerald-300"
                                : "text-slate-900 dark:text-slate-100"
                            }`}
                          >
                            {isIncome ? "+" : "−"}
                            {tx.amount.toLocaleString(language === "vi" ? "vi-VN" : "en-US")} ₫
                          </p>
                          <div className="mt-1 flex items-center justify-end gap-1.5">
                            <span className="whitespace-nowrap text-[10px] text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                              {formatTransactionDate(tx.date)}
                            </span>
                            <StatusBadge tone={isIncome ? "success" : "neutral"}>
                              {isIncome
                                ? language === "vi"
                                  ? "Thu"
                                  : "Income"
                                : language === "vi"
                                ? "Chi"
                                : "Expense"}
                            </StatusBadge>
                          </div>
                        </div>

                        <div className="hidden md:flex shrink-0 items-center gap-0.5 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingTx(tx);
                            }}
                            aria-label={`${t("edit")} ${tx.description}`}
                            title={t("edit")}
                            className="inline-flex w-8 h-8 items-center justify-center rounded-xl text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:text-emerald-300 dark:hover:bg-emerald-500/10 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" strokeWidth={1.8} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setTxToDelete(tx);
                            }}
                            aria-label={`${t("delete")} ${tx.description}`}
                            title={t("delete")}
                            className="inline-flex w-8 h-8 items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-300 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.8} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          )}
        </div>
      </main>

      {/* Edit Transaction Modal (synchronized UI with Add Transaction modal) */}
      <TransactionFormModal
        isOpen={Boolean(editingTx)}
        onClose={() => setEditingTx(null)}
        onSaved={handleRefresh}
        wallets={wallets}
        categories={categories}
        editingTransaction={editingTx}
      />

      {/* Delete Transaction Confirmation Modal */}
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
      <PageLoadingOverlay show={isLoadingTx} />
    </UserShell>
  );
}

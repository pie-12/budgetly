"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import UserShell from "@/components/layout/UserShell";
import CategoryIcon from "@/components/common/CategoryIcon";
import ResponsiveModal from "@/components/common/ResponsiveModal";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import Pill from "@/components/ui/Pill";
import Skeleton from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import {
  api,
  ApiCategory,
  ApiPaginationMeta,
  ApiWallet,
  getErrorMessage,
  mapApiTransaction,
  UiTransaction,
} from "@/services/api";
import {
  RefreshCw,
  AlertCircle,
  Loader2,
  RotateCcw,
  X,
  Search,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Inbox,
  CalendarDays,
} from "lucide-react";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";

const formatTransactionDate = (value: string): string => {
  if (!value) return "";
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
};

function TransactionsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, language } = useLanguage();

  const selectedWalletId = searchParams.get("wallet_id") || "";
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [selectedType, setSelectedType] = useState<"" | "INCOME" | "EXPENSE">("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [paginationMeta, setPaginationMeta] = useState<ApiPaginationMeta | null>(null);

  // Edit Transaction Modal State
  const [editingTx, setEditingTx] = useState<UiTransaction | null>(null);
  const [editWalletId, setEditWalletId] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editType, setEditType] = useState<"INCOME" | "EXPENSE">("EXPENSE");
  const [editDate, setEditDate] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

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
          setError(
            getErrorMessage(
              err,
              language === "vi"
                ? "Không thể tải danh sách ví và danh mục"
                : "Could not load wallets and categories"
            )
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingOptions(false);
      });
    return () => {
      cancelled = true;
    };
  }, [optionsReloadKey, language]);

  useEffect(() => {
    let cancelled = false;
    api
      .getTransactions({
        wallet_id: selectedWalletId || undefined,
        category_id: selectedCategoryId || undefined,
        type: selectedType || undefined,
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
        q: searchQuery.trim() || undefined,
        page: currentPage,
        page_size: 20,
      })
      .then((transactionsRes) => {
        if (!cancelled) {
          setTransactions(transactionsRes.data.map(mapApiTransaction));
          setPaginationMeta(transactionsRes.meta ?? null);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setTransactions([]);
          setPaginationMeta(null);
          setError(
            getErrorMessage(
              err,
              language === "vi"
                ? "Không thể tải danh sách giao dịch"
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
  }, [
    selectedWalletId,
    selectedCategoryId,
    selectedType,
    fromDate,
    toDate,
    searchQuery,
    currentPage,
    txReloadKey,
    language,
  ]);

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
    setCurrentPage(1);
    if (value) {
      router.replace(`/transactions?wallet_id=${encodeURIComponent(value)}`);
    } else {
      router.replace("/transactions");
    }
  };

  const handleResetFilters = () => {
    setIsLoadingTx(true);
    setCurrentPage(1);
    setSelectedCategoryId("");
    setSelectedType("");
    setFromDate("");
    setToDate("");
    setSearchQuery("");
    if (searchParams.get("wallet_id")) {
      router.replace("/transactions");
    }
  };

  const openEditTxModal = (tx: UiTransaction) => {
    const uiTx = transactions.find((item) => item.id === tx.id);
    if (!uiTx) return;
    setEditingTx(uiTx);
    setEditWalletId(uiTx.wallet_id);
    setEditCategoryId(uiTx.category_id || "");
    setEditAmount(String(uiTx.amount));
    setEditType(uiTx.type === "income" ? "INCOME" : "EXPENSE");
    setEditDate(uiTx.date || new Date().toISOString().slice(0, 10));
    setEditDescription(uiTx.description);
    setEditError(null);
  };

  const handleSaveEditTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    const parsedAmount = parseFloat(editAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setEditError(
        language === "vi" ? "Số tiền phải lớn hơn 0." : "Amount must be greater than 0."
      );
      return;
    }

    setIsSavingEdit(true);
    setEditError(null);
    try {
      await api.updateTransaction(editingTx.id, {
        wallet_id: editWalletId || undefined,
        category_id: editCategoryId || null,
        amount: parsedAmount,
        transaction_type: editType,
        transaction_date: editDate ? `${editDate}T00:00:00` : undefined,
        description: editDescription.trim() || "Untitled transaction",
      });
      setEditingTx(null);
      handleRefresh();
    } catch (err) {
      setEditError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể cập nhật giao dịch" : "Could not update transaction"
        )
      );
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteTransaction = async (id: number | string) => {
    try {
      await api.deleteTransaction(String(id));
      setTransactions((prev) => prev.filter((tx) => tx.id !== String(id)));
      handleRefresh();
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể xóa giao dịch" : "Could not delete transaction"
        )
      );
    }
  };

  // The app shell owns the add-transaction modal; trigger its existing header CTA
  // so this page can reuse that flow without duplicating modal or form state.
  const handleAddTransaction = () => {
    const label = t("add_tx_btn");
    const trigger = Array.from(
      document.querySelectorAll<HTMLButtonElement>("button[aria-label]")
    ).find((button) => button.getAttribute("aria-label") === label);
    trigger?.click();
  };

  const activeFilterCount = [
    selectedWalletId,
    selectedCategoryId,
    selectedType,
    fromDate,
    toDate,
    searchQuery.trim(),
  ].filter(Boolean).length;

  const resultCount = paginationMeta?.total ?? transactions.length;
  const resultLabel =
    language === "vi"
      ? `${resultCount.toLocaleString("vi-VN")} giao dịch`
      : `${resultCount.toLocaleString("en-US")} ${
          resultCount === 1 ? "transaction" : "transactions"
        }`;
  const resultSummary = isLoadingTx && !paginationMeta ? t("loading") : resultLabel;

  const typeOptions = [
    { value: "" as const, label: t("all") },
    { value: "INCOME" as const, label: t("income") },
    { value: "EXPENSE" as const, label: t("expense") },
  ];

  return (
    <UserShell
      wallets={wallets}
      categories={categories}
      onTransactionCreated={handleRefresh}
    >
      <main className="flex-1 min-w-0 p-3.5 sm:p-6 lg:p-8 space-y-4 sm:space-y-6">
        {/* Page header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {t("nav_transactions")}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                {resultSummary}
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="hidden sm:inline">
                {language === "vi"
                  ? "Lọc theo ví, danh mục và thời gian"
                  : "Filter by wallet, category and date"}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="secondary"
              onClick={handleRefresh}
              title={t("refresh")}
              aria-label={t("refresh")}
              className="min-h-[42px]"
            >
              <RefreshCw className="w-4 h-4" />
              <span className="hidden sm:inline">{t("refresh")}</span>
            </Button>
            <Button
              type="button"
              onClick={handleAddTransaction}
              className="flex-1 sm:flex-none min-h-[42px]"
            >
              <Plus className="w-4 h-4" />
              <span>{t("add_tx_btn")}</span>
            </Button>
          </div>
        </div>

        {/* Filters */}
        <Card padded={false} className="p-3 sm:p-4 space-y-3">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
            <div className="relative w-full min-w-0 lg:max-w-xs xl:max-w-sm">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setCurrentPage(1);
                  setSearchQuery(e.target.value);
                }}
                placeholder={
                  language === "vi" ? "Tìm theo mô tả giao dịch..." : "Search transactions..."
                }
                aria-label={language === "vi" ? "Tìm kiếm giao dịch" : "Search transactions"}
                className="w-full min-h-[40px] rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-9 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setCurrentPage(1);
                    setSearchQuery("");
                  }}
                  aria-label={language === "vi" ? "Xóa tìm kiếm" : "Clear search"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex w-7 h-7 items-center justify-center rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:flex-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {typeOptions.map((option) => (
                <Pill
                  key={option.value || "all"}
                  active={selectedType === option.value}
                  onClick={() => {
                    setCurrentPage(1);
                    setSelectedType(option.value);
                  }}
                  className="shrink-0 whitespace-nowrap"
                >
                  {option.label}
                </Pill>
              ))}
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {language === "vi" ? "Ví" : "Wallet"}
              </span>
              {isLoadingOptions ? (
                <Skeleton className="h-7 w-28 rounded-full" />
              ) : (
                <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <Pill
                    active={!selectedWalletId}
                    onClick={() => handleWalletChange("")}
                    className="shrink-0 whitespace-nowrap"
                  >
                    {language === "vi" ? "Tất cả ví" : "All wallets"}
                  </Pill>
                  {wallets.map((wallet) => (
                    <Pill
                      key={wallet.id}
                      active={selectedWalletId === wallet.id}
                      onClick={() => handleWalletChange(wallet.id)}
                      className="shrink-0 whitespace-nowrap"
                    >
                      {wallet.name}
                    </Pill>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 min-w-0">
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {language === "vi" ? "Danh mục" : "Category"}
              </span>
              {isLoadingOptions ? (
                <Skeleton className="h-7 w-32 rounded-full" />
              ) : (
                <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <Pill
                    active={!selectedCategoryId}
                    onClick={() => {
                      setCurrentPage(1);
                      setSelectedCategoryId("");
                    }}
                    className="shrink-0 whitespace-nowrap"
                  >
                    {t("all")}
                  </Pill>
                  {categories.map((category) => (
                    <Pill
                      key={category.id}
                      active={selectedCategoryId === category.id}
                      onClick={() => {
                        setCurrentPage(1);
                        setSelectedCategoryId(category.id);
                      }}
                      className="shrink-0 whitespace-nowrap"
                    >
                      {formatCategoryName(category.name, language)}
                    </Pill>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label className="flex min-w-0 items-center gap-2 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 min-h-[40px] focus-within:border-emerald-500">
                <CalendarDays className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                  {language === "vi" ? "Từ ngày" : "From"}
                </span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    setCurrentPage(1);
                    setFromDate(e.target.value);
                  }}
                  aria-label={language === "vi" ? "Từ ngày" : "From date"}
                  className="min-w-0 flex-1 bg-transparent text-xs text-slate-800 dark:text-slate-200 focus:outline-none"
                />
              </label>

              <label className="flex min-w-0 items-center gap-2 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 min-h-[40px] focus-within:border-emerald-500">
                <CalendarDays className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                  {language === "vi" ? "Đến ngày" : "To"}
                </span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => {
                    setCurrentPage(1);
                    setToDate(e.target.value);
                  }}
                  aria-label={language === "vi" ? "Đến ngày" : "To date"}
                  className="min-w-0 flex-1 bg-transparent text-xs text-slate-800 dark:text-slate-200 focus:outline-none"
                />
              </label>
            </div>

            {activeFilterCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="self-start sm:self-auto shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t("reset_filters")}</span>
              </Button>
            )}
          </div>
        </Card>

        {error && (
          <div
            role="alert"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300"
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircle
                className="w-4 h-4 mt-0.5 shrink-0 text-rose-600 dark:text-rose-400"
                strokeWidth={2}
              />
              <span className="min-w-0 break-words">{error}</span>
            </div>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={loadTransactions}
              className="self-start sm:self-auto shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t("retry")}</span>
            </Button>
          </div>
        )}

        {isLoadingTx ? (
          <Card padded={false} className="p-2 sm:p-3">
            <div className="space-y-0.5" aria-hidden="true">
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2.5 sm:gap-3 rounded-2xl p-2.5 sm:p-3"
                >
                  <Skeleton className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl shrink-0" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-3 w-2/3 max-w-[220px]" />
                    <Skeleton className="h-2.5 w-1/3 max-w-[140px]" />
                  </div>
                  <div className="shrink-0 space-y-1.5">
                    <Skeleton className="h-3.5 w-20 ml-auto" />
                    <Skeleton className="h-2.5 w-14 ml-auto" />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ) : transactions.length === 0 ? (
          !error && (
            <Card padded={false}>
              <EmptyState
                icon={Inbox}
                title={
                  activeFilterCount > 0
                    ? language === "vi"
                      ? "Không tìm thấy giao dịch"
                      : "No matching transactions"
                    : t("no_transactions_yet")
                }
                description={
                  activeFilterCount > 0
                    ? language === "vi"
                      ? "Thử nới lỏng bộ lọc hoặc thêm một giao dịch mới."
                      : "Try relaxing the filters or add a new transaction."
                    : language === "vi"
                    ? "Thêm giao dịch đầu tiên để bắt đầu theo dõi dòng tiền."
                    : "Add your first transaction to start tracking your money."
                }
                action={
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {activeFilterCount > 0 && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={handleResetFilters}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{t("reset_filters")}</span>
                      </Button>
                    )}
                    <Button type="button" size="sm" onClick={handleAddTransaction}>
                      <Plus className="w-4 h-4" />
                      <span>{t("add_tx_btn")}</span>
                    </Button>
                  </div>
                }
              />
            </Card>
          )
        ) : (
          <div className="space-y-3">
            <Card padded={false} className="p-2 sm:p-3">
              <ul className="space-y-0.5">
                {transactions.map((tx) => {
                  const isIncome = tx.type === "income";
                  return (
                    <li
                      key={tx.id}
                      className="group flex items-center gap-2.5 sm:gap-3 rounded-2xl border border-transparent p-2.5 sm:p-3 transition-colors hover:border-slate-200/80 dark:hover:border-slate-700/70 hover:bg-slate-50/80 dark:hover:bg-slate-950/50"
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
                          className={`whitespace-nowrap text-[13px] sm:text-sm font-bold tabular-nums ${
                            isIncome
                              ? "text-emerald-700 dark:text-emerald-300"
                              : "text-slate-900 dark:text-slate-100"
                          }`}
                        >
                          {isIncome ? "+" : "−"}
                          {tx.amount.toLocaleString(language === "vi" ? "vi-VN" : "en-US")} ₫
                        </p>
                        <div className="mt-1 flex items-center justify-end gap-1.5">
                          <span className="whitespace-nowrap text-[10px] text-slate-400 dark:text-slate-500">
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

                      <div className="flex shrink-0 flex-col items-center gap-0.5 sm:flex-row md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => openEditTxModal(tx)}
                          aria-label={`${t("edit")} ${tx.description}`}
                          title={t("edit")}
                          className="inline-flex w-8 h-8 items-center justify-center rounded-xl text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:text-emerald-300 dark:hover:bg-emerald-500/10 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" strokeWidth={1.8} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTransaction(tx.id)}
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
            </Card>

            {paginationMeta && paginationMeta.pages > 1 && (
              <div className="flex items-center justify-between gap-2 px-0.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                  disabled={currentPage <= 1}
                  className="shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="hidden sm:inline">{t("previous_page")}</span>
                </Button>
                <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                  {t("page_label")} {paginationMeta.page} / {paginationMeta.pages}
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setCurrentPage((page) => Math.min(paginationMeta.pages, page + 1))
                  }
                  disabled={currentPage >= paginationMeta.pages}
                  className="shrink-0"
                >
                  <span className="hidden sm:inline">{t("next_page")}</span>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Edit Transaction Modal */}
      <ResponsiveModal
        isOpen={Boolean(editingTx)}
        onClose={() => setEditingTx(null)}
        disableClose={isSavingEdit}
        title={language === "vi" ? "Chỉnh sửa giao dịch" : "Edit Transaction"}
        icon={<Pencil className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setEditingTx(null)}
              disabled={isSavingEdit}
              className="w-1/3 min-h-[44px] py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              form="edit-transaction-form"
              disabled={isSavingEdit}
              className="w-2/3 min-h-[44px] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-bold text-white shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isSavingEdit ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{language === "vi" ? "Đang lưu..." : "Saving..."}</span>
                </>
              ) : (
                t("save")
              )}
            </button>
          </div>
        }
      >
        <form id="edit-transaction-form" onSubmit={handleSaveEditTx} className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            {(["EXPENSE", "INCOME"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setEditType(mode)}
                className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  editType === mode
                    ? mode === "EXPENSE"
                      ? "bg-rose-600 text-white shadow-xs"
                      : "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                {mode === "EXPENSE" ? t("expense") : t("income")}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Số tiền (VNĐ) *" : "Amount (VND) *"}
            </label>
            <input
              type="number"
              required
              min="1"
              step="any"
              inputMode="decimal"
              value={editAmount}
              onChange={(e) => setEditAmount(e.target.value)}
              className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500 font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                {language === "vi" ? "Ví tài chính" : "Wallet"}
              </label>
              <select
                value={editWalletId}
                onChange={(e) => setEditWalletId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                {language === "vi" ? "Danh mục" : "Category"}
              </label>
              <select
                value={editCategoryId}
                onChange={(e) => setEditCategoryId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="">{language === "vi" ? "Chưa phân loại" : "Uncategorized"}</option>
                {categories
                  .filter((c) => c.type === editType)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {formatCategoryName(c.name, language)}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                {language === "vi" ? "Ngày giao dịch" : "Transaction Date"}
              </label>
              <input
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                {language === "vi" ? "Ghi chú / mô tả" : "Description"}
              </label>
              <input
                type="text"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {editError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{editError}</span>
            </div>
          )}
        </form>
      </ResponsiveModal>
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

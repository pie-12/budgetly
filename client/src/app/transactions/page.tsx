"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import UserShell from "@/components/layout/UserShell";
import RecentTransactions, { Transaction } from "@/components/dashboard/RecentTransactions";
import ResponsiveModal from "@/components/common/ResponsiveModal";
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
  Filter,
  RotateCcw,
  X,
  Search,
  Pencil,
  ChevronLeft,
  ChevronRight,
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
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [paginationMeta, setPaginationMeta] = useState<ApiPaginationMeta | null>(null);

  // Mobile Filter Sheet Draft State
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [draftWalletId, setDraftWalletId] = useState(selectedWalletId);
  const [draftCategoryId, setDraftCategoryId] = useState("");
  const [draftType, setDraftType] = useState<"" | "INCOME" | "EXPENSE">("");
  const [draftFromDate, setDraftFromDate] = useState("");
  const [draftToDate, setDraftToDate] = useState("");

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
    setDraftWalletId("");
    setDraftCategoryId("");
    setDraftType("");
    setDraftFromDate("");
    setDraftToDate("");
    if (searchParams.get("wallet_id")) {
      router.replace("/transactions");
    }
    setIsMobileFilterOpen(false);
  };

  const openMobileFilters = () => {
    setDraftWalletId(selectedWalletId);
    setDraftCategoryId(selectedCategoryId);
    setDraftType(selectedType);
    setDraftFromDate(fromDate);
    setDraftToDate(toDate);
    setIsMobileFilterOpen(true);
  };

  const applyMobileFilters = () => {
    setIsLoadingTx(true);
    setCurrentPage(1);
    setSelectedCategoryId(draftCategoryId);
    setSelectedType(draftType);
    setFromDate(draftFromDate);
    setToDate(draftToDate);
    if (draftWalletId !== selectedWalletId) {
      if (draftWalletId) {
        router.replace(`/transactions?wallet_id=${encodeURIComponent(draftWalletId)}`);
      } else {
        router.replace("/transactions");
      }
    }
    setIsMobileFilterOpen(false);
  };

  const openEditTxModal = (tx: Transaction) => {
    const uiTx = transactions.find((item) => item.id === String(tx.id));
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

  const activeFilterCount = [
    selectedWalletId,
    selectedCategoryId,
    selectedType,
    fromDate,
    toDate,
    searchQuery.trim(),
  ].filter(Boolean).length;

  const activeWalletName = wallets.find((w) => w.id === selectedWalletId)?.name;
  const activeCategoryName = categories.find((c) => c.id === selectedCategoryId)?.name;

  return (
    <UserShell
      wallets={wallets}
      categories={categories}
      onTransactionCreated={handleRefresh}
    >
      <main className="flex-1 p-3.5 sm:p-6 lg:p-8 space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h2 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
              {language === "vi" ? "Sổ giao dịch & lịch sử chi tiêu" : "Transactions & Expense History"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {language === "vi"
                ? "Lịch sử toàn bộ các khoản thu chi kèm bộ lọc theo ví, danh mục và thời gian"
                : "Full transaction history filtered by wallet, category, type, and date"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Mobile Filter Trigger */}
            <button
              type="button"
              onClick={openMobileFilters}
              className="md:hidden flex-1 min-h-[42px] flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-all shadow-xs cursor-pointer"
            >
              <Filter className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{t("filter_btn")}</span>
              {activeFilterCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleRefresh}
              className="min-h-[42px] sm:min-h-0 flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-all shadow-xs cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>{t("refresh")}</span>
            </button>
          </div>
        </div>

        {/* Active Filter Chips on Mobile */}
        {activeFilterCount > 0 && (
          <div className="md:hidden flex items-center gap-2 overflow-x-auto pb-1">
            {activeWalletName && (
              <button
                type="button"
                onClick={() => handleWalletChange("")}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-[11px] font-semibold shrink-0 cursor-pointer"
              >
                <span>{activeWalletName}</span>
                <X className="w-3 h-3" />
              </button>
            )}
            {activeCategoryName && (
              <button
                type="button"
                onClick={() => setSelectedCategoryId("")}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-[11px] font-semibold shrink-0 cursor-pointer"
              >
                <span>{formatCategoryName(activeCategoryName, language)}</span>
                <X className="w-3 h-3" />
              </button>
            )}
            {selectedType && (
              <button
                type="button"
                onClick={() => setSelectedType("")}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-[11px] font-semibold shrink-0 cursor-pointer"
              >
                <span>{selectedType === "EXPENSE" ? t("expense") : t("income")}</span>
                <X className="w-3 h-3" />
              </button>
            )}
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setFromDate("");
                  setToDate("");
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-[11px] font-semibold shrink-0 cursor-pointer"
              >
                <span>
                  {fromDate || "..."} → {toDate || "..."}
                </span>
                <X className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-rose-600 dark:text-rose-400 shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{t("reset_filters")}</span>
            </button>
          </div>
        )}

        {/* Desktop Multi-Filter Bar */}
        <div className="hidden md:block p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
              <Filter className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{language === "vi" ? "Bộ lọc giao dịch" : "Transaction filters"}</span>
            </div>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t("reset_filters")}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                {language === "vi" ? "Tìm mô tả" : "Search notes"}
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setCurrentPage(1);
                    setSearchQuery(e.target.value);
                  }}
                  placeholder={language === "vi" ? "Từ khóa..." : "Keyword..."}
                  className="w-full pl-8 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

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

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                {language === "vi" ? "Danh mục" : "Category"}
              </label>
              <select
                value={selectedCategoryId}
                onChange={(e) => {
                  setCurrentPage(1);
                  setSelectedCategoryId(e.target.value);
                }}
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

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                {language === "vi" ? "Loại giao dịch" : "Type"}
              </label>
              <select
                value={selectedType}
                onChange={(e) => {
                  setCurrentPage(1);
                  setSelectedType(e.target.value as "" | "INCOME" | "EXPENSE");
                }}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="">{t("all")}</option>
                <option value="EXPENSE">{t("expense")}</option>
                <option value="INCOME">{t("income")}</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                {language === "vi" ? "Từ ngày" : "From date"}
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setCurrentPage(1);
                  setFromDate(e.target.value);
                }}
                className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                {language === "vi" ? "Đến ngày" : "To date"}
              </label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setCurrentPage(1);
                  setToDate(e.target.value);
                }}
                className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" strokeWidth={2} />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={loadTransactions}
              className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-rose-100 dark:bg-rose-500/20 border border-rose-300 dark:border-rose-500/40 font-bold hover:bg-rose-200 dark:hover:bg-rose-500/30 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t("retry")}</span>
            </button>
          </div>
        )}

        <div className="min-h-[360px]">
          {isLoadingTx ? (
            <div className="h-72 flex flex-col items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-sm gap-2 animate-pulse">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-600 dark:text-emerald-400" />
              <span>{t("loading")}</span>
            </div>
          ) : (
            <div className="space-y-4">
              <RecentTransactions
                transactions={transactions}
                onEditTransaction={openEditTxModal}
                onDeleteTransaction={handleDeleteTransaction}
                pageSize={20}
                maxHeightClass="max-h-none"
              />

              {paginationMeta && paginationMeta.pages > 1 && (
                <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 flex items-center justify-between gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage <= 1}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>{t("previous_page")}</span>
                  </button>
                  <span className="font-mono text-slate-600 dark:text-slate-400">
                    {t("page_label")} {paginationMeta.page} / {paginationMeta.pages} ({paginationMeta.total}{" "}
                    {language === "vi" ? "giao dịch" : "records"})
                  </span>
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(paginationMeta.pages, p + 1))}
                    disabled={currentPage >= paginationMeta.pages}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <span>{t("next_page")}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Mobile Filter Bottom Sheet */}
      <ResponsiveModal
        isOpen={isMobileFilterOpen}
        onClose={() => setIsMobileFilterOpen(false)}
        title={language === "vi" ? "Bộ lọc giao dịch" : "Filter Transactions"}
        icon={<Filter className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
        footer={
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleResetFilters}
              className="w-1/3 min-h-[44px] py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t("reset_filters")}
            </button>
            <button
              type="button"
              onClick={applyMobileFilters}
              className="w-2/3 min-h-[44px] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shadow-xs cursor-pointer active:scale-[0.98]"
            >
              {t("apply_filters")}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Ví tài chính" : "Wallet"}
            </label>
            <select
              value={draftWalletId}
              onChange={(e) => setDraftWalletId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="">{language === "vi" ? "Tất cả ví" : "All wallets"}</option>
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
              value={draftCategoryId}
              onChange={(e) => setDraftCategoryId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="">{language === "vi" ? "Tất cả danh mục" : "All categories"}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {formatCategoryName(c.name, language)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Loại giao dịch" : "Type"}
            </label>
            <select
              value={draftType}
              onChange={(e) => setDraftType(e.target.value as "" | "INCOME" | "EXPENSE")}
              className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="">{t("all")}</option>
              <option value="EXPENSE">{t("expense")}</option>
              <option value="INCOME">{t("income")}</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                {language === "vi" ? "Từ ngày" : "From date"}
              </label>
              <input
                type="date"
                value={draftFromDate}
                onChange={(e) => setDraftFromDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                {language === "vi" ? "Đến ngày" : "To date"}
              </label>
              <input
                type="date"
                value={draftToDate}
                onChange={(e) => setDraftToDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>
      </ResponsiveModal>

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

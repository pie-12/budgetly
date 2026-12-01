"use client";

import { useCallback, useEffect, useState } from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import ResponsiveModal from "@/components/common/ResponsiveModal";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";
import {
  api,
  ApiAdminTransaction,
  ApiPaginationMeta,
  getErrorMessage,
  toNumber,
} from "@/services/api";
import {
  Search,
  AlertTriangle,
  CheckCircle2,
  Eye,
  ShieldAlert,
  FileSpreadsheet,
  Filter,
  RefreshCw,
  AlertCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

export default function AdminTransactionsPage() {
  const { language, t } = useLanguage();
  const [transactions, setTransactions] = useState<ApiAdminTransaction[]>([]);
  const [meta, setMeta] = useState<ApiPaginationMeta | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"All" | "INCOME" | "EXPENSE">("All");
  const [flagFilter, setFlagFilter] = useState<"All" | "Flagged" | "Normal">("All");
  const [currentPage, setCurrentPage] = useState(1);

  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [draftTypeFilter, setDraftTypeFilter] = useState<"All" | "INCOME" | "EXPENSE">("All");
  const [draftFlagFilter, setDraftFlagFilter] = useState<"All" | "Flagged" | "Normal">("All");

  const [selectedTx, setSelectedTx] = useState<ApiAdminTransaction | null>(null);
  const [flaggingTarget, setFlaggingTarget] = useState<ApiAdminTransaction | null>(null);
  const [flagReasonInput, setFlagReasonInput] = useState("");
  const [isSubmittingFlag, setIsSubmittingFlag] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showNotification = (msg: string) => {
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
      .getAdminTransactions({
        q: search.trim() || undefined,
        flagged: flagFilter === "All" ? undefined : flagFilter === "Flagged",
        page: currentPage,
        page_size: 20,
      })
      .then((res) => {
        if (!cancelled) {
          setTransactions(res.data);
          setMeta(res.meta ?? null);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setTransactions([]);
          setMeta(null);
          setError(
            getErrorMessage(
              err,
              language === "vi"
                ? "Không thể tải danh sách giao dịch hệ thống."
                : "Could not load system transactions."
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
  }, [search, flagFilter, currentPage, reloadKey, language]);

  const handleRequestToggleFlag = (tx: ApiAdminTransaction) => {
    if (tx.is_flagged) {
      void submitFlagUpdate(tx, false);
    } else {
      setFlagReasonInput(tx.flag_reason || "");
      setFlaggingTarget(tx);
    }
  };

  const submitFlagUpdate = async (
    tx: ApiAdminTransaction,
    nextFlagged: boolean,
    reason?: string
  ) => {
    setIsSubmittingFlag(true);
    try {
      const res = await api.flagAdminTransaction(tx.id, {
        is_flagged: nextFlagged,
        flag_reason: nextFlagged
          ? reason?.trim() ||
            (language === "vi"
              ? "Được gắn cờ kiểm duyệt bởi quản trị viên"
              : "Flagged by administrator")
          : undefined,
      });
      setTransactions((prev) =>
        prev.map((item) => (item.id === tx.id ? res.data : item))
      );
      if (selectedTx?.id === tx.id) {
        setSelectedTx(res.data);
      }
      setFlaggingTarget(null);
      showNotification(
        nextFlagged
          ? language === "vi"
            ? "Đã gắn cờ cảnh báo giao dịch."
            : "Transaction flagged successfully."
          : language === "vi"
          ? "Đã gỡ cờ cảnh báo giao dịch."
          : "Transaction flag removed."
      );
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể cập nhật trạng thái cờ." : "Failed to update flag."
        )
      );
    } finally {
      setIsSubmittingFlag(false);
    }
  };

  const handleExportCSV = async () => {
    setIsExporting(true);
    try {
      const blob = await api.exportAdminTransactionsCsv({
        q: search.trim() || undefined,
        flagged: flagFilter === "All" ? undefined : flagFilter === "Flagged",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "budgetly-admin-transactions.csv");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showNotification(
        language === "vi"
          ? "Đã trích xuất danh sách giao dịch (.csv) thành công!"
          : "Exported transactions to CSV successfully!"
      );
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể xuất CSV giao dịch." : "Failed to export CSV."
        )
      );
    } finally {
      setIsExporting(false);
    }
  };

  const displayedTransactions =
    typeFilter === "All"
      ? transactions
      : transactions.filter((tx) => tx.type === typeFilter);

  const activeFilterCount = (typeFilter !== "All" ? 1 : 0) + (flagFilter !== "All" ? 1 : 0);

  return (
    <div className="flex-1 pb-12 font-sans transition-colors duration-200">
      <AdminHeader
        title={
          language === "vi"
            ? "Giám sát & quản lý giao dịch toàn hệ thống"
            : "System Transactions Monitoring"
        }
        subtitle={
          language === "vi"
            ? "Theo dõi luân chuyển tiền tệ từ PostgreSQL, gắn cờ nghi vấn và xuất báo cáo CSV"
            : "Monitor live PostgreSQL transactions, flag anomalies, and export CSV reports"
        }
      />

      <div className="p-3.5 sm:p-6 lg:p-8 space-y-5 sm:space-y-6 max-w-7xl mx-auto">
        {toastMessage && (
          <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex items-center gap-2 px-4 py-3 bg-emerald-50 dark:bg-emerald-950 border border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300 rounded-xl shadow-lg text-xs font-medium max-w-[calc(100vw-2rem)]">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {error && (
          <div className="p-4 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 rounded-2xl flex items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-400">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={loadData}
              className="px-3 py-1.5 bg-rose-600 text-white rounded-lg font-semibold cursor-pointer"
            >
              {t("retry")}
            </button>
          </div>
        )}

        {/* Toolbar */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 sm:p-4 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder={
                  language === "vi"
                    ? "Tìm email, mô tả, lý do gắn cờ..."
                    : "Search email, description, flag reason..."
                }
                value={search}
                onChange={(e) => {
                  setCurrentPage(1);
                  setSearch(e.target.value);
                }}
                className="w-full min-h-[40px] pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>

            <div className="hidden md:flex items-center gap-2.5">
              <select
                value={typeFilter}
                onChange={(e) =>
                  setTypeFilter(e.target.value as "All" | "INCOME" | "EXPENSE")
                }
                className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:border-emerald-500 transition-colors"
              >
                <option value="All">
                  {language === "vi" ? "Tất cả loại (Thu & Chi)" : "All types"}
                </option>
                <option value="EXPENSE">{t("expense")}</option>
                <option value="INCOME">{t("income")}</option>
              </select>

              <select
                value={flagFilter}
                onChange={(e) => {
                  setCurrentPage(1);
                  setFlagFilter(e.target.value as "All" | "Flagged" | "Normal");
                }}
                className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:border-emerald-500 transition-colors"
              >
                <option value="All">
                  {language === "vi" ? "Tất cả trạng thái cờ" : "All flag statuses"}
                </option>
                <option value="Flagged">{language === "vi" ? "Đang gắn cờ" : "Flagged"}</option>
                <option value="Normal">{language === "vi" ? "Bình thường" : "Normal"}</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDraftTypeFilter(typeFilter);
                setDraftFlagFilter(flagFilter);
                setIsMobileFilterOpen(true);
              }}
              className="md:hidden min-h-[40px] px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Filter className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{t("filter_btn")}</span>
              {activeFilterCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={loadData}
              disabled={isLoading}
              aria-label={t("refresh")}
              className="min-h-[40px] px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              disabled={isExporting}
              className="flex-1 md:flex-initial min-h-[40px] flex items-center justify-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 transition-all shrink-0 cursor-pointer active:scale-95"
            >
              {isExporting ? (
                <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
              ) : (
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>{language === "vi" ? "Xuất CSV" : "Export CSV"}</span>
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="h-56 flex flex-col items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs gap-2 animate-pulse">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            <span>{t("loading")}</span>
          </div>
        ) : displayedTransactions.length === 0 ? (
          <div className="h-44 flex flex-col items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 text-slate-400 text-xs">
            {language === "vi"
              ? "Không tìm thấy giao dịch phù hợp."
              : "No matching transactions found."}
          </div>
        ) : (
          <>
            {/* Mobile Transaction Card List */}
            <div className="md:hidden space-y-3">
              {displayedTransactions.map((tx) => {
                const amt = toNumber(tx.amount);
                const isIncome = tx.type === "INCOME";
                return (
                  <div
                    key={tx.id}
                    className="p-4 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                            {tx.id.slice(0, 8)}
                          </span>
                          <span className="text-[11px] text-slate-400 font-mono">
                            {tx.transaction_date.slice(0, 10)}
                          </span>
                        </div>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                          {tx.user_email || "—"}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {tx.wallet_name || "Wallet"} · {tx.input_method}
                        </p>
                      </div>

                      <span
                        className={`font-mono font-extrabold text-sm tabular-nums shrink-0 ${
                          isIncome
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-slate-900 dark:text-slate-100"
                        }`}
                      >
                        {isIncome ? "+" : "−"}
                        {amt.toLocaleString("vi-VN")} ₫
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                          {formatCategoryName(tx.category_name || "Miscellaneous", language)}
                        </span>
                        {tx.is_flagged ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30">
                            <AlertTriangle className="w-3 h-3" />
                            {language === "vi" ? "Gắn cờ" : "Flagged"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                            {t("normal")}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedTx(tx)}
                          aria-label={`View ${tx.id}`}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRequestToggleFlag(tx)}
                          aria-label={`Flag ${tx.id}`}
                          className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl cursor-pointer ${
                            tx.is_flagged
                              ? "bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          <ShieldAlert className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Transactions Table */}
            <div className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                  <thead className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-6 py-4">
                        {language === "vi" ? "Mã & người dùng" : "ID & User"}
                      </th>
                      <th className="px-6 py-4">
                        {language === "vi" ? "Danh mục & nguồn" : "Category & Method"}
                      </th>
                      <th className="px-6 py-4">{language === "vi" ? "Số tiền" : "Amount"}</th>
                      <th className="px-6 py-4">{language === "vi" ? "Ví" : "Wallet"}</th>
                      <th className="px-6 py-4">
                        {language === "vi" ? "Trạng thái cờ" : "Flag Status"}
                      </th>
                      <th className="px-6 py-4">{language === "vi" ? "Ngày GD" : "Date"}</th>
                      <th className="px-6 py-4 text-right">
                        {language === "vi" ? "Thao tác" : "Actions"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {displayedTransactions.map((tx) => {
                      const amt = toNumber(tx.amount);
                      const isIncome = tx.type === "INCOME";
                      return (
                        <tr
                          key={tx.id}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                        >
                          <td className="px-6 py-4">
                            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-[11px]">
                              {tx.id.slice(0, 8)}
                            </span>
                            <p className="font-semibold text-slate-900 dark:text-slate-200 mt-0.5">
                              {tx.user_email || "—"}
                            </p>
                          </td>

                          <td className="px-6 py-4">
                            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                              {formatCategoryName(tx.category_name || "Miscellaneous", language)}
                            </span>
                            <span className="ml-1.5 text-[10px] font-mono text-slate-400">
                              {tx.input_method}
                            </span>
                          </td>

                          <td className="px-6 py-4 font-mono font-bold text-sm">
                            <span
                              className={
                                isIncome
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-slate-900 dark:text-slate-100"
                              }
                            >
                              {isIncome ? "+" : "−"}
                              {amt.toLocaleString("vi-VN")} ₫
                            </span>
                          </td>

                          <td className="px-6 py-4 text-slate-600 dark:text-slate-300 font-medium">
                            {tx.wallet_name || "—"}
                          </td>

                          <td className="px-6 py-4">
                            {tx.is_flagged ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                {language === "vi" ? "Đã gắn cờ" : "Flagged"}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-medium bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                                {t("normal")}
                              </span>
                            )}
                          </td>

                          <td className="px-6 py-4 text-slate-400 dark:text-slate-500 font-mono text-[11px]">
                            {tx.transaction_date.slice(0, 10)}
                          </td>

                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setSelectedTx(tx)}
                                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 rounded-lg transition-colors cursor-pointer"
                                title={language === "vi" ? "Xem chi tiết" : "View details"}
                              >
                                <Eye className="w-4 h-4" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleRequestToggleFlag(tx)}
                                className={`p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer ${
                                  tx.is_flagged
                                    ? "text-rose-600 hover:text-emerald-600"
                                    : "text-slate-400 hover:text-rose-600"
                                }`}
                                title={
                                  tx.is_flagged
                                    ? language === "vi"
                                      ? "Gỡ cờ cảnh báo"
                                      : "Unflag"
                                    : language === "vi"
                                    ? "Gắn cờ cảnh báo"
                                    : "Flag transaction"
                                }
                              >
                                <ShieldAlert className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {meta && meta.pages > 1 && (
              <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 flex items-center justify-between gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 disabled:opacity-40 font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>{t("previous_page")}</span>
                </button>
                <span className="font-mono text-slate-500">
                  {t("page_label")} {meta.page} / {meta.pages} ({meta.total})
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(meta.pages, p + 1))}
                  disabled={currentPage >= meta.pages}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 disabled:opacity-40 font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  <span>{t("next_page")}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Mobile Filter Bottom Sheet */}
      <ResponsiveModal
        isOpen={isMobileFilterOpen}
        onClose={() => setIsMobileFilterOpen(false)}
        title={language === "vi" ? "Lọc giao dịch" : "Filter Transactions"}
        icon={<Filter className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => {
                setTypeFilter("All");
                setFlagFilter("All");
                setCurrentPage(1);
                setIsMobileFilterOpen(false);
              }}
              className="w-1/3 min-h-[44px] py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {t("reset_filters")}
            </button>
            <button
              type="button"
              onClick={() => {
                setTypeFilter(draftTypeFilter);
                setFlagFilter(draftFlagFilter);
                setCurrentPage(1);
                setIsMobileFilterOpen(false);
              }}
              className="w-2/3 min-h-[44px] py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
            >
              {t("apply_filters")}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {language === "vi" ? "Loại giao dịch" : "Type"}
            </label>
            <select
              value={draftTypeFilter}
              onChange={(e) =>
                setDraftTypeFilter(e.target.value as "All" | "INCOME" | "EXPENSE")
              }
              className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200"
            >
              <option value="All">{language === "vi" ? "Tất cả loại" : "All types"}</option>
              <option value="EXPENSE">{t("expense")}</option>
              <option value="INCOME">{t("income")}</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {language === "vi" ? "Trạng thái cờ" : "Flag Status"}
            </label>
            <select
              value={draftFlagFilter}
              onChange={(e) =>
                setDraftFlagFilter(e.target.value as "All" | "Flagged" | "Normal")
              }
              className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200"
            >
              <option value="All">{language === "vi" ? "Tất cả" : "All"}</option>
              <option value="Flagged">{language === "vi" ? "Đang gắn cờ" : "Flagged"}</option>
              <option value="Normal">{t("normal")}</option>
            </select>
          </div>
        </div>
      </ResponsiveModal>

      {/* Flag Reason Modal */}
      <ResponsiveModal
        isOpen={Boolean(flaggingTarget)}
        onClose={() => setFlaggingTarget(null)}
        disableClose={isSubmittingFlag}
        title={language === "vi" ? "Gắn cờ kiểm duyệt giao dịch" : "Flag Transaction"}
        icon={<ShieldAlert className="w-4 h-4 text-rose-600" />}
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setFlaggingTarget(null)}
              disabled={isSubmittingFlag}
              className="w-1/3 min-h-[44px] py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              disabled={isSubmittingFlag}
              onClick={() =>
                flaggingTarget && void submitFlagUpdate(flaggingTarget, true, flagReasonInput)
              }
              className="w-2/3 min-h-[44px] py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isSubmittingFlag && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{language === "vi" ? "Xác nhận gắn cờ" : "Confirm Flag"}</span>
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {flaggingTarget?.user_email} ·{" "}
            <span className="font-mono font-bold">
              {toNumber(flaggingTarget?.amount).toLocaleString("vi-VN")} ₫
            </span>
          </p>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {language === "vi" ? "Lý do gắn cờ" : "Flag Reason"}
            </label>
            <textarea
              rows={3}
              value={flagReasonInput}
              onChange={(e) => setFlagReasonInput(e.target.value)}
              placeholder={
                language === "vi"
                  ? "Ví dụ: Giao dịch giá trị lớn bất thường..."
                  : "e.g. Unusual high-value activity..."
              }
              className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-rose-500"
            />
          </div>
        </div>
      </ResponsiveModal>

      {/* Detail Modal */}
      <ResponsiveModal
        isOpen={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title={language === "vi" ? "Chi tiết giao dịch" : "Transaction Details"}
        subtitle={selectedTx?.id}
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setSelectedTx(null)}
              className="w-full sm:w-auto min-h-[42px] px-5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {t("close")}
            </button>
          </div>
        }
      >
        {selectedTx && (
          <div className="space-y-3 bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
            <div className="flex justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              <span className="text-slate-500 dark:text-slate-400">Email</span>
              <span className="text-slate-700 dark:text-slate-300 font-mono text-right break-all">
                {selectedTx.user_email || "—"}
              </span>
            </div>
            <div className="flex justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              <span className="text-slate-500 dark:text-slate-400">
                {language === "vi" ? "Số tiền" : "Amount"}
              </span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                {toNumber(selectedTx.amount).toLocaleString("vi-VN")} ₫
              </span>
            </div>
            <div className="flex justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              <span className="text-slate-500 dark:text-slate-400">
                {language === "vi" ? "Ví thanh toán" : "Wallet"}
              </span>
              <span className="text-slate-800 dark:text-slate-200">
                {selectedTx.wallet_name || "—"}
              </span>
            </div>
            <div className="flex justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              <span className="text-slate-500 dark:text-slate-400">
                {language === "vi" ? "Phương thức nhập" : "Input Method"}
              </span>
              <span className="font-mono text-slate-800 dark:text-slate-200">
                {selectedTx.input_method}
              </span>
            </div>
            {selectedTx.is_flagged && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-500/30 rounded-xl text-rose-700 dark:text-rose-300">
                <p className="font-bold flex items-center gap-1.5 mb-1">
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  {language === "vi" ? "Lý do gắn cờ:" : "Flag Reason:"}
                </p>
                <p className="text-[11px] text-rose-800 dark:text-rose-200">
                  {selectedTx.flag_reason || "—"}
                </p>
              </div>
            )}
          </div>
        )}
      </ResponsiveModal>
    </div>
  );
}

"use client";

import { useState } from "react";
import CategoryIcon from "@/components/common/CategoryIcon";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";
import { Search, Trash2, Pencil, Inbox, ChevronLeft, ChevronRight } from "lucide-react";

export interface Transaction {
  id: number | string;
  wallet_id?: string;
  category_id?: string | null;
  description: string;
  amount: number;
  type: "income" | "expense";
  category: string;
  wallet: string;
  date: string;
}

interface RecentTransactionsProps {
  transactions: Transaction[];
  onDeleteTransaction?: (id: number | string) => void;
  onEditTransaction?: (tx: Transaction) => void;
  pageSize?: number;
  maxHeightClass?: string;
}

export default function RecentTransactions({
  transactions,
  onDeleteTransaction,
  onEditTransaction,
  pageSize = 10,
  maxHeightClass = "md:max-h-[420px]",
}: RecentTransactionsProps) {
  const { t, language } = useLanguage();
  const [filter, setFilter] = useState<"all" | "expense" | "income">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const filteredTransactions = transactions.filter((tx) => {
    if (filter !== "all" && tx.type !== filter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        tx.description.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        tx.wallet.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTransactions = filteredTransactions.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  return (
    <div className="p-4 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col h-full transition-colors duration-200">
      {/* Header Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-5">
        <div className="min-w-0">
          <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
            {t("recent_transactions")}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {language === "vi"
              ? "Danh sách các khoản thu chi mới nhất"
              : "Realtime log of recorded expenditures"}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 w-full xl:w-auto shrink-0">
          {/* Search Input */}
          <div className="relative min-w-0 w-full sm:w-44 lg:w-48">
            <Search
              className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              strokeWidth={2}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder={t("search")}
              className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl pl-8 pr-3.5 py-2 sm:py-1.5 text-xs text-slate-900 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 w-full transition-all"
            />
          </div>

          {/* Filter Segmented Buttons */}
          <div className="grid grid-cols-3 sm:flex p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800/80 text-xs shrink-0">
            {(["all", "expense", "income"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setFilter(mode);
                  setCurrentPage(1);
                }}
                className={`px-2.5 sm:px-3 py-1.5 sm:py-1 rounded-lg font-semibold transition-all cursor-pointer text-center whitespace-nowrap ${
                  filter === mode
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                {mode === "all" ? t("all") : mode === "expense" ? t("expense") : t("income")}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Transaction List Items */}
      <div className={`space-y-2.5 flex-1 md:overflow-y-auto md:pr-1 ${maxHeightClass}`}>
        {paginatedTransactions.length === 0 ? (
          <div className="h-44 flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 text-xs gap-2 text-center px-4">
            <Inbox className="w-8 h-8 text-slate-300 dark:text-slate-600" strokeWidth={1.5} />
            <span>{t("no_transactions_yet")}</span>
          </div>
        ) : (
          paginatedTransactions.map((tx) => (
            <div
              key={tx.id}
              className="p-3 sm:p-3.5 rounded-xl bg-slate-50/80 hover:bg-slate-100/80 dark:bg-slate-950/60 dark:hover:bg-slate-800/60 border border-slate-200/70 hover:border-slate-300 dark:border-slate-800/70 dark:hover:border-slate-700/80 transition-all flex items-center justify-between gap-2.5 group"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                    tx.type === "income"
                      ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                  }`}
                >
                  <CategoryIcon name={tx.category} className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <h5 className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-slate-200 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate">
                    {tx.description}
                  </h5>
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 min-w-0">
                    <span className="shrink-0">{tx.date}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-700 dark:text-slate-300 font-medium truncate max-w-[110px] sm:max-w-none">
                      {tx.wallet}
                    </span>
                    <span className="hidden sm:inline" aria-hidden="true">
                      ·
                    </span>
                    <span className="px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-800 text-[10px] text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/50 truncate max-w-[120px]">
                      {formatCategoryName(tx.category, language)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                <div className="text-right">
                  <span
                    className={`font-bold text-xs sm:text-sm block font-mono tabular-nums ${
                      tx.type === "income"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-slate-900 dark:text-slate-100"
                    }`}
                  >
                    {tx.type === "income" ? "+" : "−"}
                    {tx.amount.toLocaleString("vi-VN")} ₫
                  </span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-medium">
                    {tx.type === "income" ? t("income") : t("expense")}
                  </span>
                </div>

                {onEditTransaction && (
                  <button
                    type="button"
                    onClick={() => onEditTransaction(tx)}
                    aria-label={`${t("edit")} ${tx.description}`}
                    className="sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition-all cursor-pointer"
                    title={t("edit")}
                  >
                    <Pencil className="w-4 h-4 sm:w-3.5 sm:h-3.5" strokeWidth={1.8} />
                  </button>
                )}

                {onDeleteTransaction && (
                  <button
                    type="button"
                    onClick={() => onDeleteTransaction(tx.id)}
                    aria-label={`${t("delete")} ${tx.description}`}
                    className="sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-all cursor-pointer"
                    title={t("delete")}
                  >
                    <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" strokeWidth={1.8} />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Responsive Pagination Bar */}
      {totalPages > 1 && (
        <div className="mt-4 pt-3.5 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={safePage <= 1}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 font-semibold flex items-center gap-1 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{t("previous_page")}</span>
          </button>

          <span className="font-semibold text-slate-600 dark:text-slate-400 font-mono tabular-nums">
            {t("page_label")} {safePage} / {totalPages}
          </span>

          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={safePage >= totalPages}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 font-semibold flex items-center gap-1 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <span>{t("next_page")}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

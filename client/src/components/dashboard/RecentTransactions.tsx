"use client";

import { useMemo, useState } from "react";
import CategoryIcon from "@/components/common/CategoryIcon";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";
import Pill from "@/components/ui/Pill";
import EmptyState from "@/components/ui/EmptyState";
import StatusBadge from "@/components/ui/StatusBadge";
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
  pageSize = 8,
}: RecentTransactionsProps) {
  const { t, language } = useLanguage();
  const [filter, setFilter] = useState<"all" | "expense" | "income">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const filtered = useMemo(() => {
    return transactions.filter((tx) => {
      if (filter !== "all" && tx.type !== filter) return false;
      if (!searchQuery.trim()) return true;
      const query = searchQuery.toLowerCase();
      return (
        tx.description.toLowerCase().includes(query) ||
        tx.category.toLowerCase().includes(query) ||
        tx.wallet.toLowerCase().includes(query)
      );
    });
  }, [transactions, filter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm shadow-black/[0.03] p-4 sm:p-6 flex flex-col h-full">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            {t("recent_transactions")}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {language === "vi" ? "Các khoản thu chi mới nhất" : "Latest income and expenses"}
          </p>
        </div>

        <div className="flex items-center gap-2 min-w-0">
          <div className="relative flex-1 sm:w-44 min-w-0">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setCurrentPage(1);
              }}
              placeholder={t("search")}
              aria-label={t("search")}
              className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {(["all", "expense", "income"] as const).map((mode) => (
              <Pill
                key={mode}
                active={filter === mode}
                onClick={() => {
                  setFilter(mode);
                  setCurrentPage(1);
                }}
              >
                {mode === "all" ? t("all") : mode === "expense" ? t("expense") : t("income")}
              </Pill>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 space-y-0.5 sm:space-y-1.5">
        {pageItems.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title={t("no_transactions_yet")}
            description={
              language === "vi"
                ? "Bắt đầu ghi khoản chi đầu tiên của bạn."
                : "Start tracking your first expense."
            }
          />
        ) : (
          pageItems.map((tx) => {
            const isIncome = tx.type === "income";
            return (
              <div
                key={tx.id}
                role={onEditTransaction ? "button" : undefined}
                tabIndex={onEditTransaction ? 0 : undefined}
                onClick={() => onEditTransaction?.(tx)}
                onKeyDown={(e) => {
                  if (onEditTransaction && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    onEditTransaction(tx);
                  }
                }}
                className={`group flex items-center gap-2 sm:gap-3 py-1.5 px-2 sm:p-3 rounded-2xl border border-transparent hover:border-slate-200/80 dark:hover:border-slate-700/70 hover:bg-slate-50/70 dark:hover:bg-slate-950/50 transition-colors ${
                  onEditTransaction ? "cursor-pointer" : ""
                }`}
              >
                <span
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                    isIncome
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  <CategoryIcon name={tx.category} className="w-4.5 h-4.5" />
                </span>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {tx.description}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {formatCategoryName(tx.category, language)} · {tx.wallet}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <p
                    className={`text-sm font-bold tabular-nums ${
                      isIncome ? "text-emerald-700 dark:text-emerald-300" : "text-slate-900 dark:text-white"
                    }`}
                  >
                    {isIncome ? "+" : "−"}
                    {tx.amount.toLocaleString("vi-VN")} ₫
                  </p>
                  <div className="flex items-center justify-end gap-1.5 mt-0.5">
                    <span className="text-[10px] text-slate-400">{tx.date}</span>
                    <StatusBadge tone={isIncome ? "success" : "neutral"}>
                      {isIncome ? t("income") : t("expense")}
                    </StatusBadge>
                  </div>
                </div>

                <div className="hidden md:flex items-center gap-1 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity">
                  {onEditTransaction && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditTransaction(tx);
                      }}
                      aria-label={`${t("edit")} ${tx.description}`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" strokeWidth={1.8} />
                    </button>
                  )}
                  {onDeleteTransaction && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteTransaction(tx.id);
                      }}
                      aria-label={`${t("delete")} ${tx.description}`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.8} />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-4 pt-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
            disabled={safePage <= 1}
            className="min-h-[36px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            {t("previous_page")}
          </button>
          <span className="font-semibold text-slate-500 tabular-nums">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
            disabled={safePage >= totalPages}
            className="min-h-[36px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1"
          >
            {t("next_page")}
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

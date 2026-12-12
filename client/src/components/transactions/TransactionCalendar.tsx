"use client";

import { useMemo } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import Card from "@/components/ui/Card";
import { UiTransaction } from "@/services/api";
import { useLanguage } from "@/context/LanguageContext";

interface TransactionCalendarProps {
  monthKey: string; // YYYY-MM
  transactions: UiTransaction[];
  activeType: "EXPENSE" | "INCOME";
  selectedDate: string | null; // YYYY-MM-DD
  onSelectDate: (date: string | null) => void;
  onChangeMonth: (nextMonthKey: string) => void;
}

function formatCompactMoney(amount: number): string {
  if (amount <= 0) return "";
  if (amount >= 1_000_000) {
    const val = amount / 1_000_000;
    return `${Number.isInteger(val) ? val : val.toFixed(1).replace(/\.0$/, "")}tr`;
  }
  if (amount >= 1_000) {
    const val = Math.round(amount / 1_000);
    return `${val}k`;
  }
  return String(Math.round(amount));
}

function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}

export default function TransactionCalendar({
  monthKey,
  transactions,
  activeType,
  selectedDate,
  onSelectDate,
  onChangeMonth,
}: TransactionCalendarProps) {
  const { language } = useLanguage();
  const isExpense = activeType === "EXPENSE";

  const [year, month] = monthKey.split("-").map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  // Convert Sunday=0..Saturday=6 into Monday-first index (0=Mon .. 6=Sun)
  const firstDayWeekday = (new Date(year, month - 1, 1).getDay() + 6) % 7;

  const todayStr = (() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;
  })();

  const dailyTotals = useMemo(() => {
    const map: Record<string, { income: number; expense: number }> = {};
    for (const tx of transactions) {
      if (!tx.date || !tx.date.startsWith(monthKey)) continue;
      if (!map[tx.date]) map[tx.date] = { income: 0, expense: 0 };
      if (tx.type === "income") {
        map[tx.date].income += tx.amount;
      } else {
        map[tx.date].expense += tx.amount;
      }
    }
    return map;
  }, [transactions, monthKey]);

  const monthTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const item of Object.values(dailyTotals)) {
      income += item.income;
      expense += item.expense;
    }
    return { income, expense };
  }, [dailyTotals]);

  const weekdayHeaders =
    language === "vi"
      ? ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]
      : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  const leadingBlanks = Array.from({ length: firstDayWeekday });
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  return (
    <Card padded={false} className="p-2.5 sm:p-6 flex flex-col justify-between h-full">
      <div>
        {/* Calendar Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 sm:mb-4 px-1 sm:px-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/20 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shrink-0">
              <CalendarDays className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {language === "vi" ? "Lịch thu / chi theo ngày" : "Daily Cashflow Calendar"}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {language === "vi"
                  ? "Chọn một ngày để lọc giao dịch chi tiết"
                  : "Select a day to filter transactions"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/70 rounded-xl p-1 shrink-0">
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonthKey(monthKey, -1))}
              aria-label={language === "vi" ? "Tháng trước" : "Previous month"}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-bold tabular-nums text-slate-800 dark:text-slate-100">
              {String(month).padStart(2, "0")}/{year}
            </span>
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonthKey(monthKey, 1))}
              aria-label={language === "vi" ? "Tháng sau" : "Next month"}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-0.5 sm:gap-1.5 mb-1.5">
          {weekdayHeaders.map((dayName) => (
            <div
              key={dayName}
              className="text-center text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 py-1"
            >
              {dayName}
            </div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-0.5 sm:gap-1.5">
          {leadingBlanks.map((_, idx) => (
            <div key={`blank-${idx}`} className="min-h-[52px] sm:min-h-[58px]" aria-hidden="true" />
          ))}

          {days.map((day) => {
            const dateStr = `${monthKey}-${String(day).padStart(2, "0")}`;
            const totals = dailyTotals[dateStr] || { income: 0, expense: 0 };
            const activeAmount = isExpense ? totals.expense : totals.income;
            const otherAmount = isExpense ? totals.income : totals.expense;
            const isSelected = selectedDate === dateStr;
            const isToday = todayStr === dateStr;

            return (
              <button
                key={dateStr}
                type="button"
                data-no-uppercase
                onClick={() => onSelectDate(isSelected ? null : dateStr)}
                aria-pressed={isSelected}
                aria-label={`${day}/${month}/${year}`}
                className={`min-h-[52px] sm:min-h-[58px] px-0.5 py-1.5 sm:p-1.5 rounded-xl border flex flex-col items-center justify-between transition-all cursor-pointer min-w-0 ${
                  isSelected
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                    : isToday
                    ? "bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-400/70 dark:border-emerald-500/40 text-slate-900 dark:text-white hover:border-emerald-500"
                    : activeAmount > 0
                    ? "bg-slate-50/90 dark:bg-slate-950/60 border-slate-200/80 dark:border-slate-800 text-slate-900 dark:text-slate-100 hover:border-emerald-400"
                    : "bg-transparent border-slate-100 dark:border-slate-800/60 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                }`}
              >
                <div className="w-full flex items-center justify-between gap-0.5 px-0.5">
                  <span
                    className={`text-[11px] sm:text-xs font-bold leading-none tabular-nums ${
                      isSelected ? "text-white" : ""
                    }`}
                  >
                    {day}
                  </span>
                  {otherAmount > 0 && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        isSelected
                          ? "bg-white/80"
                          : isExpense
                          ? "bg-emerald-500"
                          : "bg-rose-500"
                      }`}
                    />
                  )}
                </div>

                <span
                  className={`text-[9.5px] sm:text-[10.5px] font-bold font-mono leading-none tracking-tight sm:tracking-normal tabular-nums whitespace-nowrap truncate max-w-full ${
                    activeAmount > 0
                      ? isSelected
                        ? "text-white"
                        : isExpense
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-emerald-600 dark:text-emerald-400"
                      : "text-transparent select-none"
                  }`}
                >
                  {activeAmount > 0
                    ? `${isExpense ? "-" : "+"}${formatCompactMoney(activeAmount)}`
                    : "0"}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer Summary & Selected Date Pill */}
      <div className="mt-4 pt-3.5 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-slate-500 dark:text-slate-400">
            {isExpense
              ? language === "vi"
                ? "Tổng chi tháng:"
                : "Monthly expense:"
              : language === "vi"
              ? "Tổng thu tháng:"
              : "Monthly income:"}
          </span>
          <span
            className={`font-extrabold tabular-nums ${
              isExpense
                ? "text-rose-600 dark:text-rose-400"
                : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {(isExpense ? monthTotals.expense : monthTotals.income).toLocaleString("vi-VN")} ₫
          </span>
        </div>

        {selectedDate && (
          <button
            type="button"
            onClick={() => onSelectDate(null)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-[11px] font-semibold hover:bg-emerald-100 cursor-pointer"
          >
            <span>
              {selectedDate.split("-").reverse().join("/")}
            </span>
            <X className="w-3 h-3" />
          </button>
        )}
      </div>
    </Card>
  );
}

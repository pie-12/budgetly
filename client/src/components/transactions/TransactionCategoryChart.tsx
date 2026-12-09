"use client";

import { useMemo } from "react";
import { PieChart, X } from "lucide-react";
import Card from "@/components/ui/Card";
import CategoryIcon from "@/components/common/CategoryIcon";
import { UiTransaction } from "@/services/api";
import { formatCategoryName, useLanguage } from "@/context/LanguageContext";

interface TransactionCategoryChartProps {
  transactions: UiTransaction[];
  activeType: "EXPENSE" | "INCOME";
  selectedCategory: string | null;
  onSelectCategory: (categoryName: string | null) => void;
}

const SLICE_PALETTE = [
  "#7c8e64",
  "#c98b78",
  "#8aa39c",
  "#c9a85c",
  "#8e93a8",
  "#a9b98f",
  "#c08a5e",
  "#66784f",
];

export default function TransactionCategoryChart({
  transactions,
  activeType,
  selectedCategory,
  onSelectCategory,
}: TransactionCategoryChartProps) {
  const { language, t } = useLanguage();
  const isExpense = activeType === "EXPENSE";

  const { items, totalAmount } = useMemo(() => {
    const grouped: Record<string, { name: string; amount: number }> = {};
    let total = 0;

    for (const tx of transactions) {
      if ((isExpense && tx.type !== "expense") || (!isExpense && tx.type !== "income")) {
        continue;
      }
      const key = tx.category || (language === "vi" ? "Khác" : "Miscellaneous");
      if (!grouped[key]) {
        grouped[key] = { name: key, amount: 0 };
      }
      grouped[key].amount += tx.amount;
      total += tx.amount;
    }

    const sorted = Object.values(grouped).sort((a, b) => b.amount - a.amount);
    return { items: sorted, totalAmount: total };
  }, [transactions, isExpense, language]);

  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    return items.reduce<
      Array<{
        name: string;
        amount: number;
        percentage: number;
        color: string;
        dashLength: number;
        dashOffset: number;
        startAngle: number;
      }>
    >((acc, item, idx) => {
      const pct = totalAmount > 0 ? Math.max((item.amount / totalAmount) * 100, 0) : 0;
      const dashLength = (pct / 100) * circumference;
      const prevConsumed = acc.reduce((sum, s) => sum + s.dashLength, 0);
      acc.push({
        name: item.name,
        amount: item.amount,
        percentage: pct,
        color: SLICE_PALETTE[idx % SLICE_PALETTE.length],
        dashLength,
        dashOffset: -prevConsumed,
        startAngle: (prevConsumed / circumference) * 2 * Math.PI,
      });
      return acc;
    }, []);
  }, [items, totalAmount, circumference]);

  const dividerAngles = useMemo(() => {
    const visible = segments.filter((s) => s.dashLength > 0.5);
    return visible.length > 1 ? visible.map((s) => s.startAngle) : [];
  }, [segments]);

  const chartTitle = isExpense
    ? language === "vi"
      ? "Chi tiêu theo danh mục"
      : "Expense by Category"
    : language === "vi"
    ? "Thu nhập theo danh mục"
    : "Income by Category";

  return (
    <Card className="flex flex-col justify-between h-full">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/20 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shrink-0">
              <PieChart className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {chartTitle}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {language === "vi"
                  ? "Nhấn vào danh mục để lọc giao dịch"
                  : "Click a category to filter list"}
              </p>
            </div>
          </div>

          {selectedCategory && (
            <button
              type="button"
              onClick={() => onSelectCategory(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-[11px] font-semibold hover:bg-emerald-100 cursor-pointer shrink-0"
            >
              <span className="truncate max-w-[110px]">
                {formatCategoryName(selectedCategory, language)}
              </span>
              <X className="w-3 h-3 shrink-0" />
            </button>
          )}
        </div>

        {/* Interactive Donut Chart */}
        {items.length > 0 && totalAmount > 0 ? (
          <div className="flex flex-col items-center justify-center mb-4">
            <div className="relative w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center">
              <svg
                viewBox="0 0 160 160"
                className="w-full h-full -rotate-90"
                role="img"
                aria-label={chartTitle}
              >
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="22"
                  className="text-slate-100 dark:text-slate-800"
                />
                {segments.map((seg) => {
                  const isActive = selectedCategory === seg.name;
                  const dimmed = selectedCategory !== null && !isActive;
                  return (
                    <circle
                      key={seg.name}
                      cx="80"
                      cy="80"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={isActive ? "26" : "22"}
                      strokeDasharray={`${seg.dashLength} ${circumference}`}
                      strokeDashoffset={seg.dashOffset}
                      opacity={dimmed ? 0.35 : 1}
                      onClick={() => onSelectCategory(isActive ? null : seg.name)}
                      className="transition-all duration-300 cursor-pointer"
                    />
                  );
                })}
                {dividerAngles.map((angle, idx) => (
                  <line
                    key={`divider-${idx}`}
                    x1={80 + 41 * Math.cos(angle)}
                    y1={80 + 41 * Math.sin(angle)}
                    x2={80 + 71 * Math.cos(angle)}
                    y2={80 + 71 * Math.sin(angle)}
                    strokeWidth="2.5"
                    className="stroke-white dark:stroke-slate-900 pointer-events-none"
                  />
                ))}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {isExpense ? t("expense") : t("income")}
                </span>
                <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white tabular-nums truncate max-w-full">
                  {totalAmount.toLocaleString("vi-VN")} ₫
                </span>
              </div>
            </div>
          </div>
        ) : null}

        {/* Clickable Category Breakdown Rows */}
        <div className="space-y-1.5">
          {items.length === 0 ? (
            <p className="text-xs text-slate-400 py-10 text-center">
              {isExpense
                ? language === "vi"
                  ? "Chưa có khoản chi nào trong tháng này"
                  : "No expenses recorded for this month"
                : language === "vi"
                ? "Chưa có khoản thu nào trong tháng này"
                : "No income recorded for this month"}
            </p>
          ) : (
            segments.map((seg) => {
              const isSelected = selectedCategory === seg.name;
              return (
                <button
                  key={seg.name}
                  type="button"
                  onClick={() => onSelectCategory(isSelected ? null : seg.name)}
                  aria-pressed={isSelected}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-xs transition-all cursor-pointer ${
                    isSelected
                      ? "bg-emerald-50/90 dark:bg-emerald-500/15 border-emerald-400 dark:border-emerald-500/50 shadow-2xs"
                      : "bg-transparent border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:border-slate-200/80 dark:hover:border-slate-800"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0 relative">
                      <CategoryIcon name={seg.name} className="w-3.5 h-3.5" />
                      <span
                        className="w-2 h-2 rounded-full absolute -top-0.5 -right-0.5 border border-white dark:border-slate-900"
                        style={{ backgroundColor: seg.color }}
                      />
                    </div>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate text-left">
                      {formatCategoryName(seg.name, language)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      {seg.percentage.toFixed(1)}%
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white min-w-[72px] text-right tabular-nums">
                      {seg.amount.toLocaleString("vi-VN")} ₫
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </Card>
  );
}

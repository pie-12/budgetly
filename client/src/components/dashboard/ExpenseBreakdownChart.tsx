"use client";

import CategoryIcon from "@/components/common/CategoryIcon";
import { PieChart } from "lucide-react";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";

interface CategoryExpense {
  name: string;
  amount: number;
  color: string;
  icon: string;
}

interface ExpenseBreakdownChartProps {
  categories: CategoryExpense[];
  totalExpense?: number;
  totalAmount?: number;
  mode?: "expense" | "income";
}

const TAILWIND_BG_TO_HEX: Record<string, string> = {
  "bg-emerald-500": "#7c8e64",
  "bg-teal-500": "#8aa39c",
  "bg-blue-500": "#7f8f8a",
  "bg-indigo-500": "#8e93a8",
  "bg-purple-500": "#99a884",
  "bg-pink-500": "#c8a58c",
  "bg-rose-500": "#c98b78",
  "bg-amber-500": "#c9a85c",
  "bg-orange-500": "#c08a5e",
  "bg-cyan-500": "#8aa3a0",
  "bg-lime-500": "#a9b98f",
};

const FALLBACK_COLORS = [
  "#10b981",
  "#3b82f6",
  "#f59e0b",
  "#f43f5e",
  "#a855f7",
  "#14b8a6",
  "#f97316",
];

const resolveColorHex = (twColor: string, index: number): string => {
  if (twColor && TAILWIND_BG_TO_HEX[twColor]) {
    return TAILWIND_BG_TO_HEX[twColor];
  }
  if (twColor && twColor.startsWith("#")) {
    return twColor;
  }
  return FALLBACK_COLORS[index % FALLBACK_COLORS.length];
};

export default function ExpenseBreakdownChart({
  categories,
  totalExpense,
  totalAmount,
  mode = "expense",
}: ExpenseBreakdownChartProps) {
  const { language, t } = useLanguage();
  const isIncome = mode === "income";
  const resolvedTotal = totalAmount ?? totalExpense ?? 0;

  const now = new Date();
  const currentPeriodLabel = `${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;

  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const segments = categories.reduce<
    Array<{
      name: string;
      amount: number;
      percentage: number;
      stroke: string;
      dashLength: number;
      dashOffset: number;
      startAngle: number;
    }>
  >((acc, cat, idx) => {
    const pct = resolvedTotal > 0 ? Math.max((cat.amount / resolvedTotal) * 100, 0) : 0;
    const dashLength = (pct / 100) * circumference;
    const consumed = acc.reduce((sum, s) => sum + s.dashLength, 0);
    acc.push({
      name: cat.name,
      amount: cat.amount,
      percentage: pct,
      stroke: resolveColorHex(cat.color, idx),
      dashLength,
      dashOffset: -consumed,
      startAngle: (consumed / circumference) * 2 * Math.PI,
    });
    return acc;
  }, []);

  const dividerAngles =
    segments.filter((s) => s.dashLength > 0.5).length > 1
      ? segments.filter((s) => s.dashLength > 0.5).map((s) => s.startAngle)
      : [];

  const chartTitle = isIncome
    ? language === "vi"
      ? "Thu nhập theo danh mục"
      : "Income by Category"
    : language === "vi"
    ? "Chi tiêu theo danh mục"
    : "Expense by Category";

  return (
    <div className="p-4 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col justify-between h-full transition-colors duration-200">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4 sm:mb-5">
          <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base flex items-center gap-2 min-w-0">
            <PieChart
              className={`w-4 h-4 shrink-0 ${
                isIncome
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-500 dark:text-rose-400"
              }`}
              strokeWidth={1.8}
            />
            <span className="truncate">{chartTitle}</span>
          </h3>
          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-500/20 shrink-0">
            {language === "vi" ? `Tháng ${currentPeriodLabel}` : currentPeriodLabel}
          </span>
        </div>

        {/* Responsive Donut Chart */}
        {categories.length > 0 && resolvedTotal > 0 && (
          <div className="flex flex-col items-center justify-center mb-5">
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
                {segments.map((seg, idx) => (
                  <circle
                    key={idx}
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke={seg.stroke}
                    strokeWidth="22"
                    strokeDasharray={`${seg.dashLength} ${circumference}`}
                    strokeDashoffset={seg.dashOffset}
                    className="transition-all duration-500"
                  />
                ))}
                {dividerAngles.map((angle, idx) => (
                  <line
                    key={`divider-${idx}`}
                    x1={80 + 42 * Math.cos(angle)}
                    y1={80 + 42 * Math.sin(angle)}
                    x2={80 + 70 * Math.cos(angle)}
                    y2={80 + 70 * Math.sin(angle)}
                    strokeWidth="2.5"
                    className="stroke-white dark:stroke-slate-900 pointer-events-none"
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {isIncome ? t("income") : t("expense")}
                </span>
                <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100 font-mono tabular-nums truncate max-w-full">
                  {resolvedTotal.toLocaleString("vi-VN")} ₫
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Visual Multi-color Progress Stack Bar */}
        <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 flex overflow-hidden mb-5">
          {categories.map((cat, idx) => {
            const percentage = resolvedTotal > 0 ? (cat.amount / resolvedTotal) * 100 : 0;
            return (
              <div
                key={idx}
                className="h-full transition-all duration-300"
                style={{
                  width: `${percentage}%`,
                  backgroundColor: resolveColorHex(cat.color, idx),
                }}
                title={`${formatCategoryName(cat.name, language)}: ${cat.amount.toLocaleString("vi-VN")} ₫ (${percentage.toFixed(1)}%)`}
              />
            );
          })}
        </div>

        {/* Category List Details */}
        <div className="space-y-3">
          {categories.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              {isIncome
                ? language === "vi"
                  ? "Chưa có dữ liệu thu nhập trong kỳ"
                  : "No income breakdown for this period"
                : language === "vi"
                ? "Chưa có dữ liệu chi tiêu trong kỳ"
                : "No expense breakdown for this period"}
            </p>
          ) : (
            categories.map((cat, idx) => {
              const percentage = resolvedTotal > 0 ? (cat.amount / resolvedTotal) * 100 : 0;
              const dotColor = resolveColorHex(cat.color, idx);
              return (
                <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0 border border-slate-200/60 dark:border-slate-700/60 relative">
                      <CategoryIcon name={cat.name} icon={cat.icon} className="w-3.5 h-3.5" />
                      <span
                        className="w-2 h-2 rounded-full absolute -top-0.5 -right-0.5 border border-white dark:border-slate-900"
                        style={{ backgroundColor: dotColor }}
                      />
                    </div>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {formatCategoryName(cat.name, language)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-slate-500 dark:text-slate-400 font-medium text-[11px] tabular-nums">
                      {percentage.toFixed(1)}%
                    </span>
                    <span className="font-bold text-slate-900 dark:text-slate-100 min-w-[76px] text-right font-mono tabular-nums">
                      {cat.amount.toLocaleString("vi-VN")} ₫
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="mt-5 pt-4 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span className="truncate">
          {isIncome
            ? language === "vi"
              ? "Tổng thu nhập đã theo dõi"
              : "Total tracked income"
            : language === "vi"
            ? "Tổng chi tiêu đã theo dõi"
            : "Total tracked expenses"}
        </span>
        <span className="font-extrabold text-slate-900 dark:text-slate-100 text-sm font-mono tabular-nums shrink-0">
          {resolvedTotal.toLocaleString("vi-VN")} ₫
        </span>
      </div>
    </div>
  );
}

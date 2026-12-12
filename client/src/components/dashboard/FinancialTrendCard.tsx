"use client";

import { useEffect, useState } from "react";
import { TrendingUp } from "lucide-react";
import Card from "@/components/ui/Card";
import SectionHeader from "@/components/ui/SectionHeader";
import Pill from "@/components/ui/Pill";
import Skeleton from "@/components/ui/Skeleton";
import EmptyState from "@/components/ui/EmptyState";
import { api, ApiTimeseriesPoint, getErrorMessage, toNumber } from "@/services/api";
import { useLanguage } from "@/context/LanguageContext";
import { usePageLoadingGate } from "@/context/NavigationLoadingContext";

const CHART = { width: 640, height: 220, left: 44, right: 12, top: 14, bottom: 28 };

function compact(value: number): string {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)} tỷ`;
  if (value >= 1_000_000) return `${Math.round(value / 1_000_000)} tr`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(Math.round(value));
}

interface FinancialTrendCardProps {
  refreshKey?: number;
  allowGranularityToggle?: boolean;
  granularity?: "day" | "month";
  onGranularityChange?: (next: "day" | "month") => void;
  defaultGranularity?: "day" | "month";
  className?: string;
}

export default function FinancialTrendCard({
  refreshKey = 0,
  allowGranularityToggle = false,
  granularity: controlledGranularity,
  onGranularityChange,
  defaultGranularity = "month",
  className = "",
}: FinancialTrendCardProps) {
  const { language } = useLanguage();
  const [internalGranularity, setInternalGranularity] = useState<"day" | "month">(defaultGranularity);
  const granularity = controlledGranularity ?? internalGranularity;

  const [points, setPoints] = useState<ApiTimeseriesPoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  usePageLoadingGate("widget-financial-trend", !hasLoadedOnce && isLoading);

  const handleGranularityClick = (next: "day" | "month") => {
    if (next === granularity) return;
    setIsLoading(true);
    setError(null);
    if (onGranularityChange) {
      onGranularityChange(next);
    } else {
      setInternalGranularity(next);
    }
  };

  useEffect(() => {
    let cancelled = false;
    api
      .getTimeseries({ granularity })
      .then((res) => {
        if (cancelled) return;
        setPoints(res.data?.points ?? []);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Không thể tải xu hướng tài chính"));
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
          setHasLoadedOnce(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey, retry, granularity]);

  const sliceCount = granularity === "day" ? 12 : 8;
  const data = points.slice(-sliceCount).map((point) => {
    const parts = point.period.split("-");
    const label =
      granularity === "day" && parts.length === 3
        ? `${parts[2]}/${parts[1]}`
        : point.period.slice(5);
    return {
      period: point.period,
      label,
      income: toNumber(point.income),
      expense: toNumber(point.expense),
    };
  });
  const maxValue = Math.max(1, ...data.map((item) => Math.max(item.income, item.expense)));
  const plotWidth = CHART.width - CHART.left - CHART.right;
  const plotHeight = CHART.height - CHART.top - CHART.bottom;
  const slot = plotWidth / Math.max(1, data.length);
  const barWidth = Math.min(18, slot * 0.28);

  const totalIncome = data.reduce((sum, item) => sum + item.income, 0);
  const totalExpense = data.reduce((sum, item) => sum + item.expense, 0);

  return (
    <Card className={`h-full ${className}`}>
      <SectionHeader
        title={language === "vi" ? "Xu hướng tài chính" : "Financial trend"}
        subtitle={
          granularity === "day"
            ? language === "vi"
              ? "So sánh thu nhập và chi tiêu theo ngày"
              : "Income and expenses, day by day"
            : language === "vi"
            ? "So sánh thu nhập và chi tiêu theo tháng"
            : "Income and expenses, month by month"
        }
        action={
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                {language === "vi" ? "Thu" : "Income"}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-900 dark:bg-emerald-300" />
                {language === "vi" ? "Chi" : "Expense"}
              </span>
            </div>
            {allowGranularityToggle && (
              <div className="flex items-center gap-1.5">
                <Pill
                  active={granularity === "day"}
                  onClick={() => handleGranularityClick("day")}
                >
                  {language === "vi" ? "Ngày" : "Daily"}
                </Pill>
                <Pill
                  active={granularity === "month"}
                  onClick={() => handleGranularityClick("month")}
                >
                  {language === "vi" ? "Tháng" : "Monthly"}
                </Pill>
              </div>
            )}
          </div>
        }
      />

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-[180px] w-full" />
        </div>
      ) : error ? (
        <EmptyState
          icon={TrendingUp}
          title={language === "vi" ? "Không tải được biểu đồ" : "Chart unavailable"}
          description={error}
          action={
            <button
              type="button"
              onClick={() => setRetry((value) => value + 1)}
              className="min-h-[36px] px-3 rounded-xl bg-emerald-700 text-white text-xs font-bold cursor-pointer"
            >
              {language === "vi" ? "Thử lại" : "Retry"}
            </button>
          }
        />
      ) : data.length === 0 ? (
        <EmptyState
          icon={TrendingUp}
          title={language === "vi" ? "Chưa có dữ liệu" : "No data yet"}
          description={
            language === "vi"
              ? "Thêm giao dịch để xem xu hướng theo tháng."
              : "Add a transaction to see the monthly trend."
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 mb-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {language === "vi" ? "Tổng thu" : "Income"}
              </p>
              <p className="text-lg font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
                {totalIncome.toLocaleString("vi-VN")} ₫
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {language === "vi" ? "Tổng chi" : "Expense"}
              </p>
              <p className="text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
                {totalExpense.toLocaleString("vi-VN")} ₫
              </p>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${CHART.width} ${CHART.height}`}
            className="w-full h-auto"
            role="img"
            aria-label={language === "vi" ? "Biểu đồ thu chi theo tháng" : "Monthly income and expense chart"}
          >
            {[0, 0.5, 1].map((ratio) => {
              const y = CHART.top + plotHeight * (1 - ratio);
              return (
                <g key={ratio}>
                  <line
                    x1={CHART.left}
                    x2={CHART.width - CHART.right}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-800"
                    strokeDasharray="3 4"
                    strokeWidth={1}
                  />
                  <text x={CHART.left - 8} y={y + 3} textAnchor="end" className="fill-slate-400 text-[9px]">
                    {compact(maxValue * ratio)}
                  </text>
                </g>
              );
            })}

            {data.map((item) => {
              const center = CHART.left + slot * data.indexOf(item) + slot / 2;
              const incomeHeight = (item.income / maxValue) * plotHeight;
              const expenseHeight = (item.expense / maxValue) * plotHeight;
              return (
                <g key={item.period}>
                  <rect
                    x={center - barWidth - 2}
                    y={CHART.top + plotHeight - incomeHeight}
                    width={barWidth}
                    height={Math.max(0, incomeHeight)}
                    rx={4}
                    className="fill-emerald-300 dark:fill-emerald-500/60"
                  />
                  <rect
                    x={center + 2}
                    y={CHART.top + plotHeight - expenseHeight}
                    width={barWidth}
                    height={Math.max(0, expenseHeight)}
                    rx={4}
                    className="fill-emerald-800 dark:fill-emerald-300"
                  />
                  <text x={center} y={CHART.height - 8} textAnchor="middle" className="fill-slate-400 text-[9px]">
                    {item.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </>
      )}
    </Card>
  );
}

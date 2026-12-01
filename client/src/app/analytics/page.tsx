"use client";

import { useCallback, useEffect, useState } from "react";
import UserShell from "@/components/layout/UserShell";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";
import Card from "@/components/ui/Card";
import SectionHeader from "@/components/ui/SectionHeader";
import StatCard from "@/components/ui/StatCard";
import Pill from "@/components/ui/Pill";
import StatusBadge from "@/components/ui/StatusBadge";
import EmptyState from "@/components/ui/EmptyState";
import Skeleton from "@/components/ui/Skeleton";
import Button from "@/components/ui/Button";
import {
  api,
  ApiAnalyticsSummary,
  ApiCategory,
  ApiInsights,
  ApiTimeseries,
  ApiWallet,
  getErrorMessage,
  toNumber,
} from "@/services/api";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  PieChart,
  BarChart3,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  Calendar,
  CheckCircle2,
  Sparkles,
} from "lucide-react";

const DONUT_RADIUS = 56;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

// Sage ramp shared by the donut arcs and the legend dots (palette classes only).
const DONUT_TONES = [
  "text-emerald-700 dark:text-emerald-300",
  "text-emerald-500 dark:text-emerald-400",
  "text-teal-500 dark:text-teal-400",
  "text-emerald-400 dark:text-emerald-300",
  "text-teal-400 dark:text-emerald-500",
  "text-emerald-300 dark:text-emerald-400",
  "text-slate-400 dark:text-slate-500",
  "text-emerald-600 dark:text-emerald-300",
];

export default function AnalyticsPage() {
  const { t, language } = useLanguage();
  const [summary, setSummary] = useState<ApiAnalyticsSummary | null>(null);
  const [insights, setInsights] = useState<ApiInsights | null>(null);
  const [wallets, setWallets] = useState<ApiWallet[]>([]);
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [granularity, setGranularity] = useState<"day" | "month">("day");
  const [timeseries, setTimeseries] = useState<ApiTimeseries | null>(null);
  const [isTimeseriesLoading, setIsTimeseriesLoading] = useState(true);
  const [timeseriesError, setTimeseriesError] = useState<string | null>(null);
  const [timeseriesReloadKey, setTimeseriesReloadKey] = useState(0);

  const loadData = useCallback(() => {
    setIsLoading(true);
    setIsTimeseriesLoading(true);
    setError(null);
    setTimeseriesError(null);
    setReloadKey((prev) => prev + 1);
    setTimeseriesReloadKey((prev) => prev + 1);
  }, []);

  const handleGranularityChange = (next: "day" | "month") => {
    if (next === granularity) return;
    setIsTimeseriesLoading(true);
    setTimeseriesError(null);
    setGranularity(next);
  };

  const handleRetryTimeseries = () => {
    setIsTimeseriesLoading(true);
    setTimeseriesError(null);
    setTimeseriesReloadKey((prev) => prev + 1);
  };

  useEffect(() => {
    let cancelled = false;
    api
      .getTimeseries({ granularity })
      .then((res) => {
        if (!cancelled) {
          setTimeseries(res.data);
          setTimeseriesError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setTimeseries(null);
          setTimeseriesError(
            getErrorMessage(
              err,
              language === "vi"
                ? "Không thể tải dữ liệu biểu đồ xu hướng thu - chi."
                : "Could not load cashflow trend data."
            )
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsTimeseriesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [granularity, timeseriesReloadKey, language]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.getSummary(),
      api.getWallets(),
      api.getCategories(),
      api.getInsights().catch(() => null),
    ])
      .then(([summaryRes, walletsRes, categoriesRes, insightsRes]) => {
        if (!cancelled) {
          setSummary(summaryRes.data);
          setWallets(walletsRes.data);
          setCategories(categoriesRes.data);
          setInsights(insightsRes?.data ?? null);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, "Không thể tải dữ liệu báo cáo phân tích"));
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const monthlyIncome = toNumber(summary?.monthly_income);
  const monthlyExpense = toNumber(summary?.monthly_expense);
  const netCashflow = monthlyIncome - monthlyExpense;
  const breakdown = summary?.category_breakdown ?? [];
  const cashflowTotal = monthlyIncome + monthlyExpense || 1;
  const hasCashflow = monthlyIncome + monthlyExpense > 0;
  const incomeShare = hasCashflow ? Math.round((monthlyIncome / cashflowTotal) * 100) : 0;
  const expenseShare = hasCashflow ? 100 - incomeShare : 0;
  const savingsRate =
    monthlyIncome > 0 ? Math.max(0, Math.round((netCashflow / monthlyIncome) * 100)) : 0;

  const currentMonthYear = new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date());

  // Donut arcs are laid out from the breakdown the summary already returns.
  const donutSegments = breakdown.reduce<
    Array<{
      name: string;
      amount: number;
      percentage: number;
      dashLength: number;
      dashOffset: number;
      tone: string;
    }>
  >((acc, item, index) => {
    const percentage = Number.isFinite(item.percentage)
      ? Math.max(0, Math.min(100, item.percentage))
      : 0;
    const dashLength = (percentage / 100) * DONUT_CIRCUMFERENCE;
    const consumed = acc.reduce((sum, segment) => sum + segment.dashLength, 0);
    acc.push({
      name: item.name,
      amount: toNumber(item.amount),
      percentage,
      dashLength,
      dashOffset: -consumed,
      tone: DONUT_TONES[index % DONUT_TONES.length],
    });
    return acc;
  }, []);

  const points = timeseries?.points ?? [];
  const maxPointVal =
    points.reduce(
      (max, point) => Math.max(max, toNumber(point.income), toNumber(point.expense)),
      0
    ) || 1;
  const hasPoints =
    points.length > 0 &&
    points.some((point) => toNumber(point.income) !== 0 || toNumber(point.expense) !== 0);

  return (
    <UserShell wallets={wallets} categories={categories} onTransactionCreated={loadData}>
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[1400px] space-y-5 p-3.5 sm:space-y-6 sm:p-6 lg:p-8">
          <SectionHeader
            title={t("analytics_title")}
            subtitle={t("analytics_subtitle")}
            className="flex-col sm:flex-row sm:items-start"
            action={
              <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
                <Pill className="shrink-0">
                  <Sparkles className="h-3 w-3" strokeWidth={2} />
                  AI Insights
                </Pill>
                <Pill className="shrink-0">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.9} />
                  <span className="capitalize">{currentMonthYear}</span>
                </Pill>
              </div>
            }
          />

          {error && (
            <div className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 sm:flex-row sm:items-center sm:justify-between dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={2} />
                <span>{error}</span>
              </div>
              <Button variant="danger" size="sm" onClick={loadData} className="self-start sm:self-auto">
                <RefreshCw className="h-3.5 w-3.5" />
                {t("retry")}
              </Button>
            </div>
          )}

          {isLoading ? (
            <div className="space-y-4 sm:space-y-5">
              <Skeleton className="h-32 rounded-3xl" />
              <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                {[0, 1, 2, 3].map((key) => (
                  <Skeleton key={key} className="h-28 rounded-3xl" />
                ))}
              </div>
              <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3">
                <Skeleton className="h-[360px] rounded-3xl" />
                <Skeleton className="h-[360px] rounded-3xl lg:col-span-2" />
              </div>
            </div>
          ) : (
            <>
              {/* Headline: total spending this month */}
              <Card>
                <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">
                      {language === "vi" ? "Tổng chi tiêu tháng" : "Total spending this month"}
                    </p>
                    <p className="mt-1 truncate text-3xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white sm:text-4xl">
                      {monthlyExpense.toLocaleString("vi-VN")} ₫
                    </p>
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                      {language === "vi" ? "Trên thu nhập " : "Against income "}
                      <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                        {monthlyIncome.toLocaleString("vi-VN")} ₫
                      </span>
                    </p>
                  </div>

                  <div className="w-full shrink-0 sm:w-64">
                    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full bg-emerald-500 transition-[width] duration-500"
                        style={{ width: `${incomeShare}%` }}
                      />
                      <div
                        className="h-full bg-rose-400 transition-[width] duration-500 dark:bg-rose-500"
                        style={{ width: `${expenseShare}%` }}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        {t("income")}
                        <span className="tabular-nums text-slate-900 dark:text-white">
                          {incomeShare}%
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-rose-400 dark:bg-rose-500" />
                        {t("expense")}
                        <span className="tabular-nums text-slate-900 dark:text-white">
                          {expenseShare}%
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Summary stats */}
              <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                <StatCard
                  label={t("monthly_income")}
                  value={`${monthlyIncome.toLocaleString("vi-VN")} ₫`}
                  hint={language === "vi" ? "Ghi nhận trong tháng" : "Recorded this month"}
                  icon={ArrowDownLeft}
                  tone="sage"
                />
                <StatCard
                  label={t("monthly_expense")}
                  value={`${monthlyExpense.toLocaleString("vi-VN")} ₫`}
                  hint={language === "vi" ? "Tổng đã giải ngân" : "Total spent"}
                  icon={ArrowUpRight}
                />
                <StatCard
                  label={t("net_cashflow")}
                  value={`${netCashflow >= 0 ? "+" : "−"}${Math.abs(netCashflow).toLocaleString(
                    "vi-VN"
                  )} ₫`}
                  hint={
                    netCashflow >= 0
                      ? language === "vi"
                        ? "Thặng dư tài chính"
                        : "Positive surplus"
                      : language === "vi"
                      ? "Thâm hụt dòng tiền"
                      : "Cashflow deficit"
                  }
                  icon={Wallet}
                  tone={netCashflow >= 0 ? "sage" : "default"}
                />
                <StatCard
                  label={t("savings_rate")}
                  value={`${savingsRate}%`}
                  hint={language === "vi" ? "Mục tiêu tối thiểu 20%" : "Minimum 20% target"}
                  icon={PieChart}
                  tone="dark"
                />
              </div>

              {/* Category donut + cashflow trend */}
              <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3">
                <Card className="flex min-w-0 flex-col">
                  <SectionHeader
                    title={
                      language === "vi"
                        ? "Cơ cấu chi tiêu"
                        : "Expense breakdown"
                    }
                    subtitle={
                      language === "vi"
                        ? "Theo danh mục trong tháng"
                        : "By category this month"
                    }
                    action={
                      <StatusBadge tone="neutral">
                        {breakdown.length} {language === "vi" ? "danh mục" : "cat."}
                      </StatusBadge>
                    }
                  />

                  {breakdown.length === 0 ? (
                    <EmptyState
                      icon={BarChart3}
                      title={language === "vi" ? "Chưa có dữ liệu" : "No data yet"}
                      description={
                        language === "vi"
                          ? "Chưa có dữ liệu chi tiêu ghi nhận trong kỳ"
                          : "No expense data recorded for this period"
                      }
                    />
                  ) : (
                    <div className="flex flex-col gap-4">
                      <div className="relative mx-auto h-40 w-40 sm:h-44 sm:w-44">
                        <svg
                          viewBox="0 0 160 160"
                          className="h-full w-full -rotate-90"
                          role="img"
                          aria-label={t("category_breakdown")}
                        >
                          <circle
                            cx="80"
                            cy="80"
                            r={DONUT_RADIUS}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="22"
                            className="text-slate-100 dark:text-slate-800"
                          />
                          {donutSegments.map((segment) => (
                            <circle
                              key={segment.name}
                              cx="80"
                              cy="80"
                              r={DONUT_RADIUS}
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="22"
                              strokeDasharray={`${segment.dashLength} ${DONUT_CIRCUMFERENCE}`}
                              strokeDashoffset={segment.dashOffset}
                              className={`${segment.tone} transition-[stroke-dasharray] duration-500`}
                            />
                          ))}
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                            {t("expense")}
                          </span>
                          <span className="max-w-full truncate text-xs font-extrabold tabular-nums text-slate-900 dark:text-white sm:text-sm">
                            {monthlyExpense.toLocaleString("vi-VN")} ₫
                          </span>
                        </div>
                      </div>

                      <ul className="space-y-2.5">
                        {donutSegments.map((segment) => (
                          <li
                            key={segment.name}
                            className="flex items-center justify-between gap-2"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className={`h-2.5 w-2.5 shrink-0 rounded-full bg-current ${segment.tone}`}
                              />
                              <span className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                                {formatCategoryName(segment.name, language)}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="text-[11px] font-semibold tabular-nums text-slate-400 dark:text-slate-500">
                                {Math.round(segment.percentage)}%
                              </span>
                              <span className="text-[11px] font-bold tabular-nums text-slate-900 dark:text-white">
                                {segment.amount.toLocaleString("vi-VN")} ₫
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </Card>

                <Card className="flex min-w-0 flex-col lg:col-span-2">
                  <SectionHeader
                    title={
                      language === "vi" ? "Xu hướng thu - chi" : "Income & expense trend"
                    }
                    subtitle={
                      timeseries
                        ? `${timeseries.from_date} → ${timeseries.to_date}`
                        : language === "vi"
                        ? "Biến động thu nhập và chi tiêu"
                        : "Income and expenses over time"
                    }
                    action={
                      <div className="flex items-center gap-1.5">
                        <Pill
                          active={granularity === "day"}
                          onClick={() => handleGranularityChange("day")}
                        >
                          {language === "vi" ? "Ngày" : "Daily"}
                        </Pill>
                        <Pill
                          active={granularity === "month"}
                          onClick={() => handleGranularityChange("month")}
                        >
                          {language === "vi" ? "Tháng" : "Monthly"}
                        </Pill>
                      </div>
                    }
                  />

                  <div className="mb-3 flex items-center gap-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      {t("income")}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-rose-500" />
                      {t("expense")}
                    </span>
                  </div>

                  {isTimeseriesLoading ? (
                    <div className="space-y-3">
                      <Skeleton className="h-3 w-32" />
                      <Skeleton className="h-52 w-full rounded-2xl" />
                    </div>
                  ) : timeseriesError ? (
                    <EmptyState
                      icon={AlertCircle}
                      title={
                        language === "vi" ? "Không tải được biểu đồ" : "Chart unavailable"
                      }
                      description={timeseriesError}
                      action={
                        <Button variant="secondary" size="sm" onClick={handleRetryTimeseries}>
                          <RefreshCw className="h-3.5 w-3.5" />
                          {t("retry")}
                        </Button>
                      }
                    />
                  ) : !hasPoints ? (
                    <EmptyState
                      icon={BarChart3}
                      title={language === "vi" ? "Chưa có giao dịch" : "No activity yet"}
                      description={
                        language === "vi"
                          ? "Chưa có giao dịch thu - chi nào trong khoảng thời gian này."
                          : "No income or expense activity recorded in this period."
                      }
                    />
                  ) : (
                    <div className="overflow-x-auto pb-1">
                      <div
                        className="flex h-56 items-end gap-1.5 border-b border-slate-200 pt-6 pr-1 dark:border-slate-800 sm:gap-2"
                        style={{ minWidth: `${Math.max(points.length * 26, 320)}px` }}
                      >
                        {points.map((point, index) => {
                          const income = toNumber(point.income);
                          const expense = toNumber(point.expense);
                          const incomePct =
                            income > 0 ? Math.max((income / maxPointVal) * 100, 4) : 0;
                          const expensePct =
                            expense > 0 ? Math.max((expense / maxPointVal) * 100, 4) : 0;
                          const shortLabel =
                            granularity === "day" ? point.period.slice(5) : point.period;
                          const showLabel =
                            granularity === "month" ||
                            points.length <= 15 ||
                            index % 5 === 0 ||
                            index === points.length - 1;

                          return (
                            <div
                              key={point.period}
                              className="group relative flex h-full min-w-[18px] flex-1 flex-col items-center justify-end"
                              title={`${point.period}\n${t("income")}: ${income.toLocaleString(
                                "vi-VN"
                              )} ₫\n${t("expense")}: ${expense.toLocaleString("vi-VN")} ₫`}
                            >
                              <div className="flex w-full flex-1 items-end justify-center gap-0.5 sm:gap-1">
                                <div
                                  className="w-2 rounded-t bg-emerald-500/90 transition-all duration-300 group-hover:bg-emerald-400 sm:w-2.5"
                                  style={{ height: `${incomePct}%` }}
                                />
                                <div
                                  className="w-2 rounded-t bg-rose-500/90 transition-all duration-300 group-hover:bg-rose-400 sm:w-2.5"
                                  style={{ height: `${expensePct}%` }}
                                />
                              </div>
                              <span className="mt-2 h-4 whitespace-nowrap font-mono text-[10px] leading-4 text-slate-400 dark:text-slate-500">
                                {showLabel ? shortLabel : ""}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </Card>
              </div>

              {/* Spending anomaly insights */}
              <Card>
                <SectionHeader
                  title={
                    language === "vi"
                      ? "Phát hiện chi tiêu bất thường"
                      : "Spending anomaly insights"
                  }
                  subtitle={
                    insights
                      ? language === "vi"
                        ? `So sánh tháng ${insights.month} với trung bình ${insights.months_analysed} tháng gần đây`
                        : `Comparing ${insights.month} against trailing ${insights.months_analysed}-month average`
                      : language === "vi"
                      ? "Phân tích biến động chi tiêu bất thường theo danh mục"
                      : "Category-level spending spike detection"
                  }
                  action={
                    <StatusBadge
                      tone={insights && insights.anomalies.length > 0 ? "warning" : "success"}
                    >
                      <Sparkles className="h-3 w-3" />
                      {insights && insights.anomalies.length > 0
                        ? `${insights.anomalies.length}`
                        : language === "vi"
                        ? "Ổn định"
                        : "Stable"}
                    </StatusBadge>
                  }
                />

                {!insights || insights.anomalies.length === 0 ? (
                  <div className="flex items-center gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={2} />
                    <span>
                      {language === "vi"
                        ? "Không phát hiện danh mục nào chi tiêu tăng đột biến bất thường trong tháng này."
                        : "No unusual spending spikes detected across categories this month."}
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                    {insights.anomalies.map((item) => (
                      <div
                        key={item.category}
                        className="space-y-2 rounded-2xl border border-amber-200/70 bg-amber-50/60 p-4 dark:border-amber-500/25 dark:bg-amber-500/10"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <AlertTriangle
                              className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                              strokeWidth={2}
                            />
                            <span className="truncate text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                              {formatCategoryName(item.category, language)}
                            </span>
                          </div>
                          <StatusBadge tone="warning">Z = {item.z_score.toFixed(2)}</StatusBadge>
                        </div>
                        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {item.message}
                        </p>
                        <div className="flex items-center justify-between gap-2 border-t border-amber-200/60 pt-2 font-mono text-[11px] text-slate-500 dark:border-amber-500/20 dark:text-slate-400">
                          <span>
                            {language === "vi" ? "Tháng này:" : "Current:"}{" "}
                            <strong className="font-bold text-rose-600 dark:text-rose-400">
                              {item.current_total.toLocaleString("vi-VN")} ₫
                            </strong>
                          </span>
                          <span>
                            {language === "vi" ? "Trung bình:" : "Avg:"}{" "}
                            <strong className="font-bold text-slate-700 dark:text-slate-200">
                              {item.average.toLocaleString("vi-VN")} ₫
                            </strong>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      </main>
    </UserShell>
  );
}

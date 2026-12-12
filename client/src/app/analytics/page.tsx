"use client";

import { useCallback, useEffect, useState } from "react";
import UserShell from "@/components/layout/UserShell";
import AIForecastAlert from "@/components/dashboard/AIForecastAlert";
import FinancialTrendCard from "@/components/dashboard/FinancialTrendCard";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";
import Card from "@/components/ui/Card";
import SectionHeader from "@/components/ui/SectionHeader";
import StatCard from "@/components/ui/StatCard";
import Pill from "@/components/ui/Pill";
import StatusBadge from "@/components/ui/StatusBadge";
import EmptyState from "@/components/ui/EmptyState";
import Skeleton from "@/components/ui/Skeleton";
import { PageLoadingOverlay } from "@/components/common/SpendingLoader";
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

// Synced Tr-Save multi-hue slice palette shared across Dashboard, Transactions, and Analytics.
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

function buildDonutData(
  items: Array<{ name: string; amount: number | string; percentage?: number }>
) {
  const total = items.reduce((sum, item) => sum + toNumber(item.amount), 0);
  const segments = items.reduce<
    Array<{
      name: string;
      amount: number;
      percentage: number;
      dashLength: number;
      dashOffset: number;
      startAngle: number;
      color: string;
    }>
  >((acc, item, index) => {
    const amount = toNumber(item.amount);
    const percentage = Number.isFinite(item.percentage)
      ? Math.max(0, Math.min(100, item.percentage as number))
      : total > 0
      ? Math.max(0, (amount / total) * 100)
      : 0;
    const dashLength = (percentage / 100) * DONUT_CIRCUMFERENCE;
    const consumed = acc.reduce((sum, segment) => sum + segment.dashLength, 0);
    acc.push({
      name: item.name,
      amount,
      percentage,
      dashLength,
      dashOffset: -consumed,
      startAngle: (consumed / DONUT_CIRCUMFERENCE) * 2 * Math.PI,
      color: SLICE_PALETTE[index % SLICE_PALETTE.length],
    });
    return acc;
  }, []);

  const visible = segments.filter((s) => s.dashLength > 0.5);
  const dividerAngles = visible.length > 1 ? visible.map((s) => s.startAngle) : [];
  return { segments, dividerAngles, total };
}

function compactAxisValue(value: number): string {
  if (value <= 0) return "0";
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1).replace(/\.0$/, "")}tỷ`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}tr`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(Math.round(value));
}

function formatPeriodLabel(period: string, granularity: "day" | "month", language: string): string {
  if (granularity === "month") {
    const [year, month] = period.split("-");
    if (!year || !month) return period;
    return language === "vi" ? `T${Number(month)}/${year.slice(2)}` : `${month}/${year.slice(2)}`;
  }
  const parts = period.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}`;
  }
  return period.slice(5);
}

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
  const [timeseriesReloadKey, setTimeseriesReloadKey] = useState(0);
  const [isInitialTimeseriesLoading, setIsInitialTimeseriesLoading] = useState(true);

  const loadData = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
    setTimeseriesReloadKey((prev) => prev + 1);
  }, []);

  const handleGranularityChange = (next: "day" | "month") => {
    if (next === granularity) return;
    setGranularity(next);
  };

  useEffect(() => {
    let cancelled = false;
    api
      .getTimeseries({ granularity })
      .then((res) => {
        if (!cancelled) {
          setTimeseries(res.data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTimeseries(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsInitialTimeseriesLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [granularity, timeseriesReloadKey]);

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
  const incomeBreakdown = summary?.income_category_breakdown ?? [];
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

  const { segments: donutSegments, dividerAngles: expenseDividers } =
    buildDonutData(breakdown);
  const { segments: incomeSegments, dividerAngles: incomeDividers } =
    buildDonutData(incomeBreakdown);

  const positiveWallets = wallets.filter((w) => toNumber(w.balance) > 0);
  const totalWalletBalance =
    positiveWallets.reduce((sum, w) => sum + toNumber(w.balance), 0) || 1;

  const points = timeseries?.points ?? [];
  const maxAbsNetVal =
    points.reduce(
      (max, point) => Math.max(max, Math.abs(toNumber(point.income) - toNumber(point.expense))),
      0
    ) || 1;
  const hasPoints =
    points.length > 0 &&
    points.some((point) => toNumber(point.income) !== 0 || toNumber(point.expense) !== 0);

  return (
    <UserShell wallets={wallets} categories={categories} onTransactionCreated={loadData}>
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[1400px] flex flex-col gap-5 p-3.5 sm:gap-6 sm:p-6 lg:p-8">
          <SectionHeader
            size="page"
            title={t("analytics_title")}
            subtitle={t("analytics_subtitle")}
            action={
              <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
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

          {isLoading && (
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
          )}
          <div className={isLoading ? "hidden" : "space-y-4 sm:space-y-5"}>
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
                              stroke={segment.color}
                              strokeWidth="22"
                              strokeDasharray={`${segment.dashLength} ${DONUT_CIRCUMFERENCE}`}
                              strokeDashoffset={segment.dashOffset}
                              className="transition-[stroke-dasharray] duration-500"
                            />
                          ))}
                          {expenseDividers.map((angle, idx) => (
                            <line
                              key={`exp-div-${idx}`}
                              x1={80 + 42 * Math.cos(angle)}
                              y1={80 + 42 * Math.sin(angle)}
                              x2={80 + 70 * Math.cos(angle)}
                              y2={80 + 70 * Math.sin(angle)}
                              strokeWidth="2.5"
                              className="stroke-white dark:stroke-slate-900 pointer-events-none"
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
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: segment.color }}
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

                <FinancialTrendCard
                  refreshKey={reloadKey}
                  allowGranularityToggle
                  granularity={granularity}
                  onGranularityChange={handleGranularityChange}
                  className="lg:col-span-2"
                />
              </div>

              {/* Income Breakdown Donut + Wallet Distribution */}
              <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-2">
                <Card className="flex min-w-0 flex-col">
                  <SectionHeader
                    title={
                      language === "vi"
                        ? "Cơ cấu thu nhập"
                        : "Income breakdown"
                    }
                    subtitle={
                      language === "vi"
                        ? "Theo danh mục trong tháng"
                        : "By category this month"
                    }
                    action={
                      <StatusBadge tone="success">
                        {incomeBreakdown.length} {language === "vi" ? "nguồn thu" : "sources"}
                      </StatusBadge>
                    }
                  />

                  {incomeBreakdown.length === 0 ? (
                    <EmptyState
                      icon={PieChart}
                      title={language === "vi" ? "Chưa có thu nhập" : "No income yet"}
                      description={
                        language === "vi"
                          ? "Chưa có dữ liệu thu nhập ghi nhận trong kỳ."
                          : "No income data recorded for this period."
                      }
                    />
                  ) : (
                    <div className="flex flex-col sm:flex-row items-center gap-5">
                      <div className="relative h-40 w-40 shrink-0">
                        <svg
                          viewBox="0 0 160 160"
                          className="h-full w-full -rotate-90"
                          role="img"
                          aria-label={language === "vi" ? "Cơ cấu thu nhập" : "Income breakdown"}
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
                          {incomeSegments.map((segment) => (
                            <circle
                              key={segment.name}
                              cx="80"
                              cy="80"
                              r={DONUT_RADIUS}
                              fill="none"
                              stroke={segment.color}
                              strokeWidth="22"
                              strokeDasharray={`${segment.dashLength} ${DONUT_CIRCUMFERENCE}`}
                              strokeDashoffset={segment.dashOffset}
                              className="transition-[stroke-dasharray] duration-500"
                            />
                          ))}
                          {incomeDividers.map((angle, idx) => (
                            <line
                              key={`inc-div-${idx}`}
                              x1={80 + 42 * Math.cos(angle)}
                              y1={80 + 42 * Math.sin(angle)}
                              x2={80 + 70 * Math.cos(angle)}
                              y2={80 + 70 * Math.sin(angle)}
                              strokeWidth="2.5"
                              className="stroke-white dark:stroke-slate-900 pointer-events-none"
                            />
                          ))}
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                            {t("income")}
                          </span>
                          <span className="max-w-full truncate text-xs font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
                            {monthlyIncome.toLocaleString("vi-VN")} ₫
                          </span>
                        </div>
                      </div>

                      <ul className="w-full flex-1 space-y-2.5 min-w-0">
                        {incomeSegments.map((segment) => (
                          <li
                            key={segment.name}
                            className="flex items-center justify-between gap-2"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: segment.color }}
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

                {/* Wallet Balance Distribution */}
                <Card className="flex min-w-0 flex-col">
                  <SectionHeader
                    title={
                      language === "vi"
                        ? "Phân bổ số dư ví"
                        : "Wallet distribution"
                    }
                    subtitle={
                      language === "vi"
                        ? "Tỷ trọng tài sản trên từng nguồn tiền"
                        : "Asset share across active wallets"
                    }
                    action={
                      <StatusBadge tone="neutral">
                        {wallets.length} {language === "vi" ? "ví" : "wallets"}
                      </StatusBadge>
                    }
                  />

                  {wallets.length === 0 ? (
                    <EmptyState
                      icon={Wallet}
                      title={language === "vi" ? "Chưa có ví nào" : "No wallets yet"}
                      description={
                        language === "vi"
                          ? "Tạo ví tài chính để theo dõi cơ cấu tài sản."
                          : "Create a wallet to inspect asset allocation."
                      }
                    />
                  ) : (
                    <div className="space-y-4">
                      {/* Multi-segment stacked bar */}
                      <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        {positiveWallets.map((w, idx) => {
                          const share = (toNumber(w.balance) / totalWalletBalance) * 100;
                          return (
                            <div
                              key={w.id}
                              style={{
                                width: `${share}%`,
                                backgroundColor: SLICE_PALETTE[idx % SLICE_PALETTE.length],
                              }}
                              className="h-full border-r border-white dark:border-slate-900 last:border-r-0 transition-[width] duration-500"
                              title={`${w.name}: ${toNumber(w.balance).toLocaleString("vi-VN")} ₫`}
                            />
                          );
                        })}
                      </div>

                      <div className="space-y-3">
                        {wallets.map((w, idx) => {
                          const bal = toNumber(w.balance);
                          const pct =
                            bal > 0 && totalWalletBalance > 0
                              ? Math.round((bal / totalWalletBalance) * 100)
                              : 0;
                          const color = SLICE_PALETTE[idx % SLICE_PALETTE.length];
                          return (
                            <div key={w.id} className="space-y-1">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                                  {w.name}
                                </span>
                                <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-white shrink-0">
                                  {bal.toLocaleString("vi-VN")} ₫{" "}
                                  <span className="text-[11px] font-medium text-slate-400">
                                    ({pct}%)
                                  </span>
                                </span>
                              </div>
                              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-[width] duration-500"
                                  style={{ width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: color }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </Card>
              </div>

              {/* Net Cashflow Diverging Bar Chart */}
              <Card>
                <SectionHeader
                  title={
                    language === "vi"
                      ? "Biến động dòng tiền ròng"
                      : "Net cashflow trend"
                  }
                  subtitle={
                    language === "vi"
                      ? "Chênh lệch Thu trừ Chi theo từng kỳ (Thặng dư / Thâm hụt)"
                      : "Net surplus or deficit (Income minus Expense) per period"
                  }
                  action={
                    <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        {language === "vi" ? "Thặng dư (+)" : "Surplus (+)"}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-rose-500" />
                        {language === "vi" ? "Thâm hụt (-)" : "Deficit (-)"}
                      </span>
                    </div>
                  }
                />

                {!hasPoints ? (
                  <EmptyState
                    icon={BarChart3}
                    title={language === "vi" ? "Chưa có dữ liệu dòng tiền" : "No cashflow activity"}
                    description={
                      language === "vi"
                        ? "Chưa có phát sinh thu - chi trong kỳ để tính dòng tiền ròng."
                        : "No income or expense records to calculate net cashflow."
                    }
                  />
                ) : (
                  <div className="flex gap-2.5 sm:gap-3 pt-1">
                    <div className="flex h-48 w-9 sm:w-11 shrink-0 flex-col justify-between pb-6 text-right font-mono text-[10px] tabular-nums text-slate-400 dark:text-slate-500 select-none">
                      <span>+{compactAxisValue(maxAbsNetVal)}</span>
                      <span>0</span>
                      <span>-{compactAxisValue(maxAbsNetVal)}</span>
                    </div>

                    <div className="relative flex-1 min-w-0 overflow-x-auto pb-1">
                      <div
                        className="relative flex h-48 items-stretch gap-1 sm:gap-1.5"
                        style={{
                          minWidth: `${
                            granularity === "month"
                              ? Math.max(points.length * 56, 460)
                              : Math.max(points.length * 28, 360)
                          }px`,
                        }}
                      >
                        {/* Baseline & outer dashed limits */}
                        <div className="pointer-events-none absolute inset-x-0 top-1 bottom-6 flex flex-col justify-between">
                          <div className="border-t border-dashed border-slate-200/80 dark:border-slate-800/90" />
                          <div className="border-t border-slate-300 dark:border-slate-700" />
                          <div className="border-t border-dashed border-slate-200/80 dark:border-slate-800/90" />
                        </div>

                        {points.map((point, index) => {
                          const net = toNumber(point.income) - toNumber(point.expense);
                          const isPositive = net >= 0;
                          const heightPct =
                            net !== 0 ? Math.max((Math.abs(net) / maxAbsNetVal) * 100, 6) : 0;
                          const shortLabel = formatPeriodLabel(point.period, granularity, language);
                          const showLabel =
                            granularity === "month" ||
                            points.length <= 15 ||
                            index % 5 === 0 ||
                            index === points.length - 1;

                          return (
                            <div
                              key={`net-${point.period}`}
                              className={`group relative z-10 flex flex-1 flex-col items-center rounded-lg px-0.5 transition-colors hover:bg-slate-100/70 dark:hover:bg-slate-800/40 ${
                                granularity === "month" ? "min-w-[52px]" : "min-w-[22px]"
                              }`}
                              title={`${point.period}\n${language === "vi" ? "Dòng tiền ròng" : "Net"}: ${
                                net >= 0 ? "+" : "-"
                              }${Math.abs(net).toLocaleString("vi-VN")} ₫`}
                            >
                              <div className="flex w-full flex-1 flex-col pt-1">
                                {/* Positive half */}
                                <div className="flex flex-1 items-end justify-center">
                                  {isPositive && heightPct > 0 && (
                                    <div
                                      className={`rounded-t-md bg-emerald-500 transition-all duration-300 group-hover:bg-emerald-400 ${
                                        granularity === "month" ? "w-4 sm:w-5" : "w-2.5 sm:w-3"
                                      }`}
                                      style={{ height: `${heightPct}%` }}
                                    />
                                  )}
                                </div>
                                {/* Negative half */}
                                <div className="flex flex-1 items-start justify-center">
                                  {!isPositive && heightPct > 0 && (
                                    <div
                                      className={`rounded-b-md bg-rose-500 transition-all duration-300 group-hover:bg-rose-400 ${
                                        granularity === "month" ? "w-4 sm:w-5" : "w-2.5 sm:w-3"
                                      }`}
                                      style={{ height: `${heightPct}%` }}
                                    />
                                  )}
                                </div>
                              </div>
                              <span className="mt-1.5 h-5 whitespace-nowrap font-mono text-[10px] sm:text-[11px] font-medium leading-5 tabular-nums text-slate-500 dark:text-slate-400">
                                {showLabel ? shortLabel : ""}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </Card>

              {/* AI Financial Forecast & Budget Alert */}
              <AIForecastAlert refreshKey={reloadKey} />

              {/* Weekly Spending Anomaly Insights */}
              <Card>
                <SectionHeader
                  title={
                    language === "vi"
                      ? "Phát hiện chi tiêu bất thường theo tuần"
                      : "Weekly spending anomaly insights"
                  }
                  subtitle={
                    insights?.week_start && insights?.week_end
                      ? language === "vi"
                        ? `Kiểm tra toàn bộ giao dịch tuần ${insights.week_start.slice(8, 10)}/${insights.week_start.slice(5, 7)} – ${insights.week_end.slice(8, 10)}/${insights.week_end.slice(5, 7)} và so sánh với tuần trước`
                        : `Analysing week ${insights.week_start.slice(5)} to ${insights.week_end.slice(5)} against previous week`
                      : language === "vi"
                      ? "Phân tích toàn bộ giao dịch trong tuần và so sánh với tuần trước"
                      : "Weekly transaction and category spike detection"
                  }
                  action={
                    <StatusBadge
                      tone={insights && insights.anomalies.length > 0 ? "warning" : "success"}
                    >
                      <Sparkles className="h-3 w-3" />
                      {insights && insights.anomalies.length > 0
                        ? language === "vi"
                          ? `${insights.anomalies.length} bất thường`
                          : `${insights.anomalies.length} alert(s)`
                        : language === "vi"
                        ? "Ổn định"
                        : "Stable"}
                    </StatusBadge>
                  }
                />

                {insights && (
                  <div className="mb-4 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-950/60">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {language === "vi" ? "Chi tiêu tuần này" : "This week total"}
                      </p>
                      <p className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                        {toNumber(insights.current_week_total).toLocaleString("vi-VN")} ₫
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {language === "vi" ? "Chi tiêu tuần trước" : "Previous week total"}
                      </p>
                      <p className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-slate-700 dark:text-slate-300">
                        {toNumber(insights.previous_week_total).toLocaleString("vi-VN")} ₫
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {language === "vi" ? "So với tuần trước" : "Week-over-week"}
                      </p>
                      <p
                        className={`mt-0.5 font-mono text-base font-extrabold tabular-nums ${
                          insights.change_percentage == null
                            ? "text-slate-500"
                            : insights.change_percentage > 10
                            ? "text-rose-600 dark:text-rose-400"
                            : insights.change_percentage < -5
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-slate-700 dark:text-slate-200"
                        }`}
                      >
                        {insights.change_percentage == null
                          ? `${insights.transactions_analysed ?? 0} ${language === "vi" ? "giao dịch" : "tx"}`
                          : `${insights.change_percentage > 0 ? "+" : ""}${insights.change_percentage}%`}
                      </p>
                    </div>
                    {(insights.summary_vi || insights.summary_en) && (
                      <p className="sm:col-span-3 border-t border-slate-200/70 pt-2.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
                        {language === "vi"
                          ? insights.summary_vi || insights.summary_en
                          : insights.summary_en || insights.summary_vi}
                      </p>
                    )}
                  </div>
                )}

                {!insights || insights.anomalies.length === 0 ? (
                  <div className="flex items-center gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={2} />
                    <span>
                      {language === "vi"
                        ? `Đã phân tích ${insights?.transactions_analysed ?? 0} giao dịch trong tuần này — chưa phát hiện chi tiêu hoặc giao dịch bất thường so với tuần trước.`
                        : `Analysed ${insights?.transactions_analysed ?? 0} transaction(s) this week — no unusual spending or outlier transactions detected vs last week.`}
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                    {insights.anomalies.map((item, idx) => {
                      const isTxOutlier = item.kind === "unusual_transaction";
                      const localizedMsg =
                        language === "vi"
                          ? item.message_vi || item.message
                          : item.message || item.message_vi;
                      return (
                        <div
                          key={`${item.category}-${item.kind || "cat"}-${idx}`}
                          className="space-y-2 rounded-2xl border border-amber-200/70 bg-amber-50/60 p-4 dark:border-amber-500/25 dark:bg-amber-500/10"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <AlertTriangle
                                className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                                strokeWidth={2}
                              />
                              <span className="truncate text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                                {isTxOutlier && item.transaction_description
                                  ? item.transaction_description
                                  : formatCategoryName(item.category, language)}
                              </span>
                            </div>
                            <StatusBadge tone="warning">
                              {isTxOutlier
                                ? language === "vi"
                                  ? "Giao dịch đột biến"
                                  : "Unusual Tx"
                                : `Mức độ ${item.z_score.toFixed(1)}x`}
                            </StatusBadge>
                          </div>
                          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                            {localizedMsg}
                          </p>
                          <div className="flex items-center justify-between gap-2 border-t border-amber-200/60 pt-2 font-mono text-[11px] text-slate-500 dark:border-amber-500/20 dark:text-slate-400">
                            <span>
                              {isTxOutlier
                                ? language === "vi"
                                  ? "Số tiền:"
                                  : "Amount:"
                                : language === "vi"
                                ? "Tuần này:"
                                : "This week:"}{" "}
                              <strong className="font-bold text-rose-600 dark:text-rose-400">
                                {item.current_total.toLocaleString("vi-VN")} ₫
                              </strong>
                            </span>
                            <span>
                              {isTxOutlier
                                ? language === "vi"
                                  ? "Trung vị tuần:"
                                  : "Weekly median:"
                                : language === "vi"
                                ? "Tuần trước / TB:"
                                : "Last week / Avg:"}{" "}
                              <strong className="font-bold text-slate-700 dark:text-slate-200">
                                {item.average.toLocaleString("vi-VN")} ₫
                              </strong>
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
          </div>
        </div>
      </main>
      <PageLoadingOverlay show={isLoading || isInitialTimeseriesLoading} />
    </UserShell>
  );
}

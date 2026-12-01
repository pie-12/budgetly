"use client";

import { useCallback, useEffect, useState } from "react";
import UserShell from "@/components/layout/UserShell";
import CategoryIcon from "@/components/common/CategoryIcon";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";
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
  Loader2,
  Calendar,
  CheckCircle2,
  Sparkles,
} from "lucide-react";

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
  const maxCategoryAmount =
    breakdown.reduce((max, item) => Math.max(max, toNumber(item.amount)), 0) || 1;
  const cashflowTotal = monthlyIncome + monthlyExpense || 1;
  const savingsRate =
    monthlyIncome > 0 ? Math.max(0, Math.round((netCashflow / monthlyIncome) * 100)) : 0;

  const currentMonthYear = new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date());

  return (
    <UserShell
      wallets={wallets}
      categories={categories}
      onTransactionCreated={loadData}
    >
      <main className="flex-1 p-3.5 sm:p-6 lg:p-8 space-y-5 sm:space-y-8">
          {/* Header Title Section */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {t("analytics_title")}
                </h2>
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                  <Sparkles className="w-3 h-3" />
                  AI Insights
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {t("analytics_subtitle")}
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs text-xs font-medium text-slate-700 dark:text-slate-300">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span className="capitalize">{currentMonthYear}</span>
            </div>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="flex items-center justify-between gap-4 px-4 py-3 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" strokeWidth={2} />
                <span>{error}</span>
              </div>
              <button
                onClick={loadData}
                className="px-3 py-1.5 rounded-xl bg-rose-100 dark:bg-rose-500/20 border border-rose-300 dark:border-rose-500/40 font-bold hover:bg-rose-200 dark:hover:bg-rose-500/30 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t("retry")}</span>
              </button>
            </div>
          )}

          {/* Loading State */}
          {isLoading ? (
            <div className="h-72 flex flex-col items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-sm gap-2 animate-pulse">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600 dark:text-emerald-400" />
              <span>{t("loading")}</span>
            </div>
          ) : (
            <>
              {/* KPI Cards Row */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {/* Monthly Income Card */}
                <div className="p-3.5 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs transition-colors duration-200 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 line-clamp-2">
                      {t("monthly_income")}
                    </span>
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                      <ArrowDownLeft className="w-4 h-4" strokeWidth={2} />
                    </div>
                  </div>
                  <div className="mt-2.5 sm:mt-3">
                    <div className="text-base sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 font-mono tabular-nums truncate">
                      {monthlyIncome.toLocaleString("vi-VN")} ₫
                    </div>
                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                      {language === "vi" ? "Ghi nhận trong tháng" : "Recorded this month"}
                    </span>
                  </div>
                </div>

                {/* Monthly Expense Card */}
                <div className="p-3.5 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs transition-colors duration-200 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 line-clamp-2">
                      {t("monthly_expense")}
                    </span>
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
                      <ArrowUpRight className="w-4 h-4" strokeWidth={2} />
                    </div>
                  </div>
                  <div className="mt-2.5 sm:mt-3">
                    <div className="text-base sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 font-mono tabular-nums truncate">
                      {monthlyExpense.toLocaleString("vi-VN")} ₫
                    </div>
                    <span className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                      {language === "vi" ? "Tổng đã giải ngân" : "Total spent"}
                    </span>
                  </div>
                </div>

                {/* Net Cash Flow Card */}
                <div className="p-3.5 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs transition-colors duration-200 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 line-clamp-2">
                      {t("net_cashflow")}
                    </span>
                    <div
                      className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl border flex items-center justify-center shrink-0 ${
                        netCashflow >= 0
                          ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                          : "bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      <Wallet className="w-4 h-4" strokeWidth={2} />
                    </div>
                  </div>
                  <div className="mt-2.5 sm:mt-3">
                    <div
                      className={`text-base sm:text-xl font-bold tracking-tight font-mono tabular-nums truncate ${
                        netCashflow >= 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {netCashflow >= 0 ? "+" : "−"}
                      {Math.abs(netCashflow).toLocaleString("vi-VN")} ₫
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                      {netCashflow >= 0
                        ? (language === "vi" ? "Thặng dư tài chính" : "Positive surplus")
                        : (language === "vi" ? "Thâm hụt dòng tiền" : "Cashflow deficit")}
                    </span>
                  </div>
                </div>

                {/* Savings Rate Card */}
                <div className="p-3.5 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs transition-colors duration-200 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 line-clamp-2">
                      {t("savings_rate")}
                    </span>
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                      <PieChart className="w-4 h-4" strokeWidth={2} />
                    </div>
                  </div>
                  <div className="mt-2.5 sm:mt-3">
                    <div className="text-base sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                      {savingsRate}%
                    </div>
                    <span className="text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                      {language === "vi" ? "Mục tiêu tối thiểu 20%" : "Minimum 20% target"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Main 2-Column Analytics Section */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Expense Allocation by Category */}
                <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-6 transition-colors duration-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/60 dark:border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                        <PieChart className="w-4 h-4" strokeWidth={2} />
                      </div>
                      <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                        {language === "vi" ? "Cơ cấu chi tiêu theo danh mục" : "Expense Breakdown by Category"}
                      </h3>
                    </div>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {breakdown.length} {language === "vi" ? "danh mục" : "categories"}
                    </span>
                  </div>

                  {breakdown.length === 0 ? (
                    <div className="h-64 flex flex-col items-center justify-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-slate-400 dark:text-slate-500 text-xs gap-2 text-center px-4">
                      <BarChart3 className="w-8 h-8 opacity-40" strokeWidth={1.5} />
                      <span>
                        {language === "vi"
                          ? "Chưa có dữ liệu chi tiêu ghi nhận trong kỳ"
                          : "No expense data recorded for this period"}
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {breakdown.map((item) => {
                        const amount = toNumber(item.amount);
                        const percent = item.percentage;
                        return (
                          <div key={item.name} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="p-1 rounded-md bg-slate-100 dark:bg-slate-800 shrink-0">
                                  <CategoryIcon
                                    name={item.name}
                                    type="EXPENSE"
                                    className="w-3.5 h-3.5 text-slate-700 dark:text-slate-300"
                                  />
                                </div>
                                <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                  {formatCategoryName(item.name, language)}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-slate-500 dark:text-slate-400 font-medium">
                                  {amount.toLocaleString("vi-VN")} ₫
                                </span>
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                  {percent}%
                                </span>
                              </div>
                            </div>
                            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div
                                className="h-full bg-emerald-500 dark:bg-emerald-400 rounded-full transition-all duration-500"
                                style={{ width: `${(amount / maxCategoryAmount) * 100}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Income vs. Expense Trend */}
                <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-6 transition-colors duration-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-200/60 dark:border-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-400">
                        <BarChart3 className="w-4 h-4" strokeWidth={2} />
                      </div>
                      <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                        {language === "vi" ? "Đối ứng thu nhập & chi tiêu" : "Income vs. Expense Balance"}
                      </h3>
                    </div>
                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {language === "vi" ? "Tỷ lệ cân đối" : "Balance ratio"}
                    </span>
                  </div>

                  <div className="space-y-5 pt-1">
                    {/* Income Bar */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                          <ArrowDownLeft className="w-3.5 h-3.5" />
                          {language === "vi" ? "Thu nhập trong tháng" : "Monthly income"}
                        </span>
                        <span className="text-slate-900 dark:text-slate-100 font-bold">
                          {monthlyIncome.toLocaleString("vi-VN")} ₫
                        </span>
                      </div>
                      <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden p-0.5">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                          style={{
                            width: `${cashflowTotal > 0 ? (monthlyIncome / cashflowTotal) * 100 : 0}%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Expense Bar */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          {language === "vi" ? "Chi tiêu trong tháng" : "Monthly expense"}
                        </span>
                        <span className="text-slate-900 dark:text-slate-100 font-bold">
                          {monthlyExpense.toLocaleString("vi-VN")} ₫
                        </span>
                      </div>
                      <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden p-0.5">
                        <div
                          className="h-full bg-rose-500 rounded-full transition-all duration-500"
                          style={{
                            width: `${cashflowTotal > 0 ? (monthlyExpense / cashflowTotal) * 100 : 0}%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Financial Summary Card */}
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80">
                      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
                        <div>
                          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                            {language === "vi" ? "Số dư dòng tiền ròng" : "Net Cashflow Balance"}
                          </span>
                          <div className="flex items-center gap-1.5 mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                            <span>
                              {netCashflow >= 0
                                ? (language === "vi" ? "Dòng tiền dương ổn định" : "Stable positive cashflow")
                                : (language === "vi" ? "Cần hạn chế chi tiêu vượt mức" : "Overspending alert")}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`font-black text-lg ${
                            netCashflow >= 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {netCashflow >= 0 ? "+" : "−"}
                          {Math.abs(netCashflow).toLocaleString("vi-VN")} ₫
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Income & Expense Trend Time-Series Chart */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-5 transition-colors duration-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/60 dark:border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                      <BarChart3 className="w-4 h-4" strokeWidth={2} />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                        {language === "vi" ? "Biểu đồ xu hướng thu - chi" : "Income & Expense Trend"}
                      </h3>
                      {timeseries && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {timeseries.from_date} → {timeseries.to_date}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3">
                    <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                        {t("income")}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-rose-500 inline-block" />
                        {t("expense")}
                      </span>
                    </div>

                    <div className="flex p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                      <button
                        type="button"
                        onClick={() => handleGranularityChange("day")}
                        className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                          granularity === "day"
                            ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                            : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                        }`}
                      >
                        {language === "vi" ? "Theo ngày" : "Daily"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGranularityChange("month")}
                        className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                          granularity === "month"
                            ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                            : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                        }`}
                      >
                        {language === "vi" ? "Theo tháng" : "Monthly"}
                      </button>
                    </div>
                  </div>
                </div>

                {isTimeseriesLoading ? (
                  <div className="h-56 flex flex-col items-center justify-center rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800/70 text-xs text-slate-500 dark:text-slate-400 gap-2">
                    <Loader2 className="w-5 h-5 animate-spin text-emerald-600 dark:text-emerald-400" />
                    <span>{t("loading")}</span>
                  </div>
                ) : timeseriesError ? (
                  <div className="h-56 flex flex-col items-center justify-center rounded-xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 gap-3 px-4 text-center">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{timeseriesError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleRetryTimeseries}
                      className="px-3 py-1.5 rounded-lg bg-rose-100 dark:bg-rose-500/20 border border-rose-300 dark:border-rose-500/40 font-bold hover:bg-rose-200 dark:hover:bg-rose-500/30 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{t("retry")}</span>
                    </button>
                  </div>
                ) : !timeseries ||
                  timeseries.points.length === 0 ||
                  timeseries.points.every(
                    (pt) => toNumber(pt.income) === 0 && toNumber(pt.expense) === 0
                  ) ? (
                  <div className="h-56 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400 dark:text-slate-500 gap-2">
                    <BarChart3 className="w-8 h-8 opacity-40" strokeWidth={1.5} />
                    <span>
                      {language === "vi"
                        ? "Chưa có giao dịch thu - chi nào trong khoảng thời gian này."
                        : "No income or expense activity recorded in this period."}
                    </span>
                  </div>
                ) : (
                  (() => {
                    const maxPointVal =
                      timeseries.points.reduce(
                        (max, pt) =>
                          Math.max(max, toNumber(pt.income), toNumber(pt.expense)),
                        0
                      ) || 1;
                    const points = timeseries.points;

                    return (
                      <div className="overflow-x-auto pb-2">
                        <div
                          className="h-56 flex items-end gap-1.5 sm:gap-2 pt-6 px-2 border-b border-slate-200 dark:border-slate-800"
                          style={{ minWidth: `${Math.max(points.length * 26, 320)}px` }}
                        >
                          {points.map((pt, idx) => {
                            const inc = toNumber(pt.income);
                            const exp = toNumber(pt.expense);
                            const incPct = inc > 0 ? Math.max((inc / maxPointVal) * 100, 4) : 0;
                            const expPct = exp > 0 ? Math.max((exp / maxPointVal) * 100, 4) : 0;
                            const shortLabel =
                              granularity === "day" ? pt.period.slice(5) : pt.period;
                            const showLabel =
                              granularity === "month" ||
                              points.length <= 15 ||
                              idx % 5 === 0 ||
                              idx === points.length - 1;

                            return (
                              <div
                                key={pt.period}
                                className="flex-1 flex flex-col items-center h-full justify-end group relative min-w-[18px]"
                                title={`${pt.period}\n${t("income")}: ${inc.toLocaleString("vi-VN")} ₫\n${t("expense")}: ${exp.toLocaleString("vi-VN")} ₫`}
                              >
                                <div className="w-full flex items-end justify-center gap-0.5 sm:gap-1 flex-1">
                                  <div
                                    className="w-2 sm:w-2.5 rounded-t bg-emerald-500/90 group-hover:bg-emerald-400 transition-all duration-300"
                                    style={{ height: `${incPct}%` }}
                                  />
                                  <div
                                    className="w-2 sm:w-2.5 rounded-t bg-rose-500/90 group-hover:bg-rose-400 transition-all duration-300"
                                    style={{ height: `${expPct}%` }}
                                  />
                                </div>
                                <span className="mt-2 text-[10px] text-slate-400 dark:text-slate-500 font-mono h-4 leading-4 whitespace-nowrap">
                                  {showLabel ? shortLabel : ""}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()
                )}
              </div>

              {/* AI Spending Anomaly Insights (Z-Score) */}
              <div className="p-4 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs transition-colors duration-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
                        {language === "vi"
                          ? "Phát hiện chi tiêu bất thường (AI Z-Score)"
                          : "AI Spending Anomaly Insights (Z-Score)"}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {insights
                          ? language === "vi"
                            ? `So sánh tháng ${insights.month} với trung bình ${insights.months_analysed} tháng gần đây`
                            : `Comparing ${insights.month} against trailing ${insights.months_analysed}-month average`
                          : language === "vi"
                          ? "Phân tích biến động chi tiêu bất thường theo danh mục"
                          : "Category-level spending spike detection"}
                      </p>
                    </div>
                  </div>
                </div>

                {!insights || insights.anomalies.length === 0 ? (
                  <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-500/30 flex items-center gap-3 text-xs text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      {language === "vi"
                        ? "Không phát hiện danh mục nào chi tiêu tăng đột biến bất thường trong tháng này."
                        : "No unusual spending spikes detected across categories this month."}
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {insights.anomalies.map((item) => (
                      <div
                        key={item.category}
                        className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-500/30 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                              {formatCategoryName(item.category, language)}
                            </span>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30">
                            Z = {item.z_score.toFixed(2)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {item.message}
                        </p>
                        <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-1 border-t border-amber-200/60 dark:border-amber-500/20">
                          <span>
                            {language === "vi" ? "Tháng này:" : "Current:"}{" "}
                            <strong className="text-rose-600 dark:text-rose-400">
                              {item.current_total.toLocaleString("vi-VN")} ₫
                            </strong>
                          </span>
                          <span>
                            {language === "vi" ? "Trung bình:" : "Avg:"}{" "}
                            <strong className="text-slate-700 dark:text-slate-200">
                              {item.average.toLocaleString("vi-VN")} ₫
                            </strong>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </main>
    </UserShell>
  );
}

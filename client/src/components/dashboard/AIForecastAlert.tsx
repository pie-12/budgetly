"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, TrendingUp, AlertCircle, RefreshCw, Loader2, Target } from "lucide-react";
import { api, ApiForecast, getErrorMessage, toNumber } from "@/services/api";
import { useLanguage } from "@/context/LanguageContext";
import { usePageLoadingGate } from "@/context/NavigationLoadingContext";

interface AIForecastAlertProps {
  refreshKey?: number;
}

export default function AIForecastAlert({ refreshKey = 0 }: AIForecastAlertProps) {
  const { t, language } = useLanguage();
  const [forecast, setForecast] = useState<ApiForecast | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  usePageLoadingGate("widget-ai-forecast", !hasLoadedOnce && isLoading);

  useEffect(() => {
    let cancelled = false;

    api
      .getForecast()
      .then((res) => {
        if (!cancelled) {
          setForecast(res.data);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setForecast(null);
          setError(
            getErrorMessage(
              err,
              language === "vi"
                ? "Không thể tải dữ liệu dự báo chi tiêu từ AI."
                : "Could not load AI spending forecast."
            )
          );
        }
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
  }, [refreshKey, retryCount, language]);

  const handleRetry = () => {
    setIsLoading(true);
    setError(null);
    setRetryCount((prev) => prev + 1);
  };

  if (isLoading) {
    return (
      <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
        <Loader2 className="w-4 h-4 animate-spin text-emerald-600 dark:text-emerald-400 shrink-0" />
        <span>
          {language === "vi"
            ? "Đang phân tích dữ liệu và dự báo chi tiêu AI..."
            : "Loading AI spending forecast..."}
        </span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-5 sm:p-6 rounded-3xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-500/30 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={2} />
          <span>{error}</span>
        </div>
        <button
          type="button"
          onClick={handleRetry}
          className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-rose-100 dark:bg-rose-500/20 border border-rose-300 dark:border-rose-500/40 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-200 dark:hover:bg-rose-500/30 transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{t("retry")}</span>
        </button>
      </div>
    );
  }

  if (!forecast) {
    return (
      <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm text-xs text-slate-500 dark:text-slate-400">
        {language === "vi"
          ? "Chưa có đủ dữ liệu để AI dự báo chi tiêu trong tháng này."
          : "No forecast data available."}
      </div>
    );
  }

  const forecastTotal = toNumber(forecast.forecast_total);
  const budgetLimit = toNumber(forecast.budget_limit);
  const riskPercentage = Number.isFinite(forecast.risk_percentage) ? forecast.risk_percentage : 0;
  const hasBudget = budgetLimit > 0;
  const isOverBudgetRisk = hasBudget && forecast.is_at_risk;
  const overAmount = Math.max(forecastTotal - budgetLimit, 0);

  const formattedForecast = forecastTotal.toLocaleString("vi-VN", { maximumFractionDigits: 0 });
  const formattedBudget = budgetLimit.toLocaleString("vi-VN", { maximumFractionDigits: 0 });
  const formattedOver = overAmount.toLocaleString("vi-VN", { maximumFractionDigits: 0 });

  const localizedMessage =
    language === "vi"
      ? !hasBudget
        ? `Dự kiến tổng chi tiêu cuối tháng đạt ${formattedForecast} ₫. Hãy thiết lập hạn mức ngân sách để nhận cảnh báo sớm khi có nguy cơ vượt chi.`
        : isOverBudgetRisk
        ? overAmount > 0
          ? `Cảnh báo: Với tốc độ chi tiêu hiện tại, cuối tháng dự kiến vượt ngân sách ${formattedOver} ₫ (${riskPercentage.toFixed(1)}% hạn mức). Bạn nên cân nhắc cắt giảm các khoản chi không thiết yếu.`
          : `Cảnh báo sớm: Chi tiêu dự kiến cuối tháng đạt ${riskPercentage.toFixed(1)}% tổng ngân sách (${formattedForecast} ₫ / ${formattedBudget} ₫). Hãy theo dõi sát các khoản chi sắp tới.`
        : `Chi tiêu dự kiến cuối tháng đạt ${formattedForecast} ₫ (${riskPercentage.toFixed(1)}% ngân sách). Tốc độ chi tiêu hiện tại đang nằm trong tầm kiểm soát.`
      : !hasBudget
      ? `Projected month-end spending is ${formattedForecast} ₫. Set a monthly budget to unlock overspending alerts.`
      : isOverBudgetRisk
      ? overAmount > 0
        ? `Warning: Projected month-end spending exceeds your budget by ${formattedOver} ₫ (${riskPercentage.toFixed(1)}% of limit). Consider trimming discretionary expenses.`
        : `Heads up: Projected month-end spending is nearing your budget cap at ${riskPercentage.toFixed(1)}% (${formattedForecast} ₫ of ${formattedBudget} ₫).`
      : `Projected month-end spending is ${formattedForecast} ₫ (${riskPercentage.toFixed(1)}% of budget). Your spending pace is currently on track.`;

  return (
    <div
      className={`p-5 sm:p-6 rounded-3xl border shadow-sm shadow-black/[0.03] transition-all duration-200 ${
        isOverBudgetRisk
          ? "bg-gradient-to-r from-rose-50/70 via-white to-white dark:from-rose-950/30 dark:via-slate-900 dark:to-slate-900 border-rose-200 dark:border-rose-500/30 hover:border-rose-300 dark:hover:border-rose-500/50"
          : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              isOverBudgetRisk
                ? "bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400 border-rose-200 dark:border-rose-500/30"
                : "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/30"
            }`}
          >
            {isOverBudgetRisk ? (
              <AlertTriangle className="w-5 h-5 animate-pulse" strokeWidth={2} />
            ) : (
              <TrendingUp className="w-5 h-5" strokeWidth={2} />
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="font-bold uppercase tracking-wide text-slate-900 dark:text-slate-100 text-sm sm:text-base">
                {language === "vi" ? "Dự báo & cảnh báo ngân sách AI" : "AI Financial Forecast & Budget Alert"}
              </h4>
              <span
                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md uppercase tracking-wider ${
                  !hasBudget
                    ? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30"
                    : isOverBudgetRisk
                    ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30"
                    : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30"
                }`}
              >
                {!hasBudget
                  ? language === "vi"
                    ? "Chưa đặt ngân sách"
                    : "No budget"
                  : isOverBudgetRisk
                  ? language === "vi"
                    ? "Nguy cơ vượt mức"
                    : "High Risk"
                  : language === "vi"
                  ? "Trong tầm kiểm soát"
                  : "On Track"}
              </span>
            </div>

            <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {localizedMessage}
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400 pt-0.5">
              <span>
                {language === "vi" ? "Dự báo cuối tháng:" : "Projected month-end:"}{" "}
                <strong
                  className={`font-mono ${
                    isOverBudgetRisk
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-slate-900 dark:text-slate-100"
                  }`}
                >
                  {formattedForecast} ₫
                </strong>
              </span>

              {hasBudget ? (
                <>
                  <span>
                    {language === "vi" ? "Hạn mức ngân sách:" : "Budget limit:"}{" "}
                    <strong className="font-mono text-slate-900 dark:text-slate-100">
                      {formattedBudget} ₫
                    </strong>
                  </span>
                  {overAmount > 0 && (
                    <span className="text-rose-600 dark:text-rose-400 font-semibold">
                      {language === "vi" ? "Dự kiến vượt:" : "Projected excess:"}{" "}
                      <strong className="font-mono">
                        +{formattedOver} ₫
                      </strong>
                    </span>
                  )}
                </>
              ) : (
                <Link
                  href="/budgets"
                  className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold hover:underline"
                >
                  <Target className="w-3.5 h-3.5" />
                  <span>{t("set_budget")}</span>
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="flex sm:block items-center justify-between text-left sm:text-right shrink-0 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-slate-200/70 dark:border-slate-800/70">
          <span className="text-xs text-slate-500 dark:text-slate-400 block font-medium">
            {language === "vi" ? "Tỷ lệ sử dụng dự kiến" : "Projected budget usage"}
          </span>
          <span
            className={`text-lg sm:text-xl font-black font-mono ${
              !hasBudget
                ? "text-slate-500 dark:text-slate-400"
                : isOverBudgetRisk
                ? "text-rose-600 dark:text-rose-400"
                : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {hasBudget ? `${riskPercentage.toFixed(1)}%` : "—"}
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      {hasBudget && (
        <div className="mt-4 w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden relative">
          <div
            className={`h-full transition-all duration-500 rounded-full ${
              isOverBudgetRisk
                ? "bg-gradient-to-r from-amber-500 to-rose-500"
                : "bg-gradient-to-r from-emerald-500 to-teal-400"
            }`}
            style={{ width: `${Math.min(Math.max(riskPercentage, 0), 100)}%` }}
          />
        </div>
      )}
    </div>
  );
}

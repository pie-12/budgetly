"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Sparkles, TrendingUp } from "lucide-react";
import Card from "@/components/ui/Card";
import SectionHeader from "@/components/ui/SectionHeader";
import Skeleton from "@/components/ui/Skeleton";
import EmptyState from "@/components/ui/EmptyState";
import StatusBadge from "@/components/ui/StatusBadge";
import { api, ApiInsights, getErrorMessage, toNumber } from "@/services/api";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";
import { usePageLoadingGate } from "@/context/NavigationLoadingContext";

function formatShortWeekDate(isoDate?: string | null): string {
  if (!isoDate || isoDate.length < 10) return "";
  const [, month, day] = isoDate.slice(0, 10).split("-");
  return `${day}/${month}`;
}

export default function SpendingInsights({ refreshKey = 0 }: { refreshKey?: number }) {
  const { language } = useLanguage();
  const [insights, setInsights] = useState<ApiInsights | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [error, setError] = useState<string | null>(null);

  usePageLoadingGate("widget-spending-insights", !hasLoadedOnce && isLoading);

  useEffect(() => {
    let cancelled = false;
    api
      .getInsights()
      .then((res) => {
        if (cancelled) return;
        setInsights(res.data ?? null);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Không thể tải gợi ý AI"));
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
  }, [refreshKey]);

  const anomalies = insights?.anomalies ?? [];
  const curTotal = toNumber(insights?.current_week_total);
  const prevTotal = toNumber(insights?.previous_week_total);
  const changePct = insights?.change_percentage;
  const weekRange =
    insights?.week_start && insights?.week_end
      ? `${formatShortWeekDate(insights.week_start)} – ${formatShortWeekDate(insights.week_end)}`
      : "";
  const aiSummary =
    language === "vi" ? insights?.summary_vi || insights?.summary_en : insights?.summary_en || insights?.summary_vi;

  return (
    <Card>
      <SectionHeader
        title={language === "vi" ? "Gợi ý từ AI" : "AI insights"}
        subtitle={
          language === "vi"
            ? `Phát hiện chi tiêu bất thường theo tuần${weekRange ? ` (${weekRange})` : ""}`
            : `Weekly unusual spending detection${weekRange ? ` (${weekRange})` : ""}`
        }
        action={
          <StatusBadge tone={anomalies.length > 0 ? "warning" : "info"}>
            <Sparkles className="w-3 h-3" />
            {anomalies.length > 0
              ? language === "vi"
                ? `${anomalies.length} cảnh báo`
                : `${anomalies.length} alert(s)`
              : language === "vi"
              ? "Theo tuần"
              : "Weekly AI"}
          </StatusBadge>
        }
      />

      {isLoading ? (
        <div className="space-y-2.5">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      ) : error ? (
        <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
      ) : (
        <div className="space-y-3.5">
          {/* Weekly summary comparison strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 p-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {language === "vi" ? "Chi tuần này" : "This week"}
              </p>
              <p className="text-sm font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                {curTotal.toLocaleString("vi-VN")} ₫
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {language === "vi" ? "Tuần trước" : "Last week"}
              </p>
              <p className="text-sm font-extrabold font-mono tabular-nums text-slate-700 dark:text-slate-300 mt-0.5">
                {prevTotal.toLocaleString("vi-VN")} ₫
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 flex sm:flex-col items-center sm:items-end justify-between sm:justify-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {language === "vi" ? "Biến động" : "Change"}
              </p>
              <span
                className={`text-xs font-extrabold font-mono tabular-nums mt-0.5 ${
                  changePct === null || changePct === undefined
                    ? "text-slate-500"
                    : changePct > 10
                    ? "text-rose-600 dark:text-rose-400"
                    : changePct < -5
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-slate-700 dark:text-slate-300"
                }`}
              >
                {changePct === null || changePct === undefined
                  ? `${insights?.transactions_analysed ?? 0} ${language === "vi" ? "giao dịch" : "tx"}`
                  : `${changePct > 0 ? "+" : ""}${changePct}%`}
              </span>
            </div>
          </div>

          {aiSummary && (
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 px-1">
              {aiSummary}
            </p>
          )}

          {anomalies.length === 0 ? (
            <EmptyState
              icon={TrendingUp}
              title={language === "vi" ? "Chi tiêu tuần ổn định" : "Weekly spending looks steady"}
              description={
                language === "vi"
                  ? `Đã kiểm tra ${insights?.transactions_analysed ?? 0} giao dịch tuần này, chưa phát hiện khoản chi bất thường so với tuần trước.`
                  : `Analysed ${insights?.transactions_analysed ?? 0} transaction(s) this week with no unusual spikes vs last week.`
              }
            />
          ) : (
            <ul className="space-y-3">
              {anomalies.map((item, idx) => {
                const isTxOutlier = item.kind === "unusual_transaction";
                const msg =
                  language === "vi"
                    ? item.message_vi || item.message
                    : item.message || item.message_vi;
                return (
                  <li
                    key={`${item.category}-${item.kind || "cat"}-${idx}`}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/20"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {isTxOutlier && item.transaction_description
                            ? item.transaction_description
                            : formatCategoryName(item.category, language)}
                        </p>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 border border-amber-200/70 dark:border-amber-500/20">
                          {isTxOutlier
                            ? language === "vi"
                              ? "Giao dịch bất thường"
                              : "Unusual transaction"
                            : language === "vi"
                            ? "Danh mục tăng đột biến"
                            : "Category spike"}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        {msg}
                      </p>
                    </div>
                    <div className="shrink-0 sm:text-right">
                      <p className="text-sm font-extrabold font-mono tabular-nums text-amber-700 dark:text-amber-300">
                        {toNumber(item.current_total).toLocaleString("vi-VN")} ₫
                      </p>
                      <p className="text-[10px] font-semibold text-slate-500">
                        {language === "vi" ? "So sánh" : "Ref"}:{" "}
                        {toNumber(item.average).toLocaleString("vi-VN")} ₫
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}

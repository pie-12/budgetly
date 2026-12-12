"use client";

import { useEffect, useState } from "react";
import { Sparkles, TrendingUp } from "lucide-react";
import Card from "@/components/ui/Card";
import SectionHeader from "@/components/ui/SectionHeader";
import Skeleton from "@/components/ui/Skeleton";
import EmptyState from "@/components/ui/EmptyState";
import StatusBadge from "@/components/ui/StatusBadge";
import { api, ApiInsights, getErrorMessage, toNumber } from "@/services/api";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";

export default function SpendingInsights({ refreshKey = 0 }: { refreshKey?: number }) {
  const { language } = useLanguage();
  const [insights, setInsights] = useState<ApiInsights | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const anomalies = insights?.anomalies ?? [];

  return (
    <Card>
      <SectionHeader
        title={language === "vi" ? "Gợi ý từ AI" : "AI insights"}
        subtitle={
          language === "vi"
            ? "Phát hiện chi tiêu bất thường theo tháng"
            : "Unusual spending detected across months"
        }
        action={
          <StatusBadge tone="info">
            <Sparkles className="w-3 h-3" />
            {language === "vi" ? "AI" : "AI"}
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
      ) : anomalies.length === 0 ? (
        <EmptyState
          icon={TrendingUp}
          title={language === "vi" ? "Chi tiêu ổn định" : "Spending looks steady"}
          description={
            language === "vi"
              ? `Không phát hiện bất thường trong ${insights?.months_analysed ?? 0} tháng gần đây.`
              : `No anomaly across the last ${insights?.months_analysed ?? 0} months.`
          }
        />
      ) : (
        <ul className="space-y-3">
          {anomalies.map((item) => (
            <li
              key={item.category}
              className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/20"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  {formatCategoryName(item.category, language)}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                  {language === "vi"
                    ? `Chi tiêu cho ${formatCategoryName(item.category, language)} tháng này là ${toNumber(
                        item.current_total
                      ).toLocaleString("vi-VN")} ₫, cao hơn mức trung bình (${toNumber(
                        item.average
                      ).toLocaleString("vi-VN")} ₫) ${item.z_score.toFixed(1)} độ lệch chuẩn.`
                    : item.message}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-sm font-extrabold tabular-nums text-amber-700 dark:text-amber-300">
                  {toNumber(item.current_total).toLocaleString("vi-VN")} ₫
                </p>
                <p className="text-[10px] font-semibold text-slate-500">
                  z = {item.z_score.toFixed(1)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

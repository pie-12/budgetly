"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PiggyBank, ArrowRight } from "lucide-react";
import Card from "@/components/ui/Card";
import SectionHeader from "@/components/ui/SectionHeader";
import ProgressBar from "@/components/ui/ProgressBar";
import StatusBadge from "@/components/ui/StatusBadge";
import Skeleton from "@/components/ui/Skeleton";
import EmptyState from "@/components/ui/EmptyState";
import { api, ApiBudget, getErrorMessage, toNumber } from "@/services/api";
import { useLanguage } from "@/context/LanguageContext";
import { usePageLoadingGate } from "@/context/NavigationLoadingContext";

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export default function BudgetGoalsCard({ refreshKey = 0 }: { refreshKey?: number }) {
  const { language } = useLanguage();
  const [budgets, setBudgets] = useState<ApiBudget[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [error, setError] = useState<string | null>(null);

  usePageLoadingGate("widget-budget-goals", !hasLoadedOnce && isLoading);

  useEffect(() => {
    let cancelled = false;
    api
      .getBudgets(currentMonth())
      .then((res) => {
        if (cancelled) return;
        setBudgets(res.data ?? []);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Không thể tải ngân sách"));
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

  const visible = budgets.slice(0, 3);

  return (
    <Card className="h-full flex flex-col">
      <SectionHeader
        title={language === "vi" ? "Ngân sách tháng" : "Budget goals"}
        subtitle={language === "vi" ? "Theo dõi hạn mức chi tiêu" : "Track your spending limits"}
        action={
          <Link
            href="/budgets"
            className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline"
          >
            {language === "vi" ? "Tất cả" : "All"}
            <ArrowRight className="w-3 h-3" />
          </Link>
        }
      />

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-12 w-full" />
          ))}
        </div>
      ) : error ? (
        <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title={language === "vi" ? "Chưa đặt ngân sách" : "No budget yet"}
          description={
            language === "vi"
              ? "Tạo hạn mức cho danh mục để theo dõi chi tiêu."
              : "Set a limit per category to track spending."
          }
          action={
            <Link
              href="/budgets"
              className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-xl bg-emerald-700 text-white text-xs font-bold"
            >
              {language === "vi" ? "Tạo ngân sách" : "Create budget"}
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        />
      ) : (
        <ul className="space-y-4">
          {visible.map((budget) => {
            const limit = toNumber(budget.amount_limit);
            const spent = toNumber(budget.spent_amount);
            const percent = limit > 0 ? (spent / limit) * 100 : 0;
            const tone = percent >= 100 ? "danger" : percent >= 75 ? "warning" : "success";
            const label = percent >= 100 ? "Exceeded" : percent >= 75 ? "Warning" : "On track";

            return (
              <li key={budget.id}>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {budget.category_name}
                  </p>
                  <StatusBadge tone={tone}>{label}</StatusBadge>
                </div>
                <ProgressBar value={percent} />
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                  {spent.toLocaleString("vi-VN")} ₫ / {limit.toLocaleString("vi-VN")} ₫
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

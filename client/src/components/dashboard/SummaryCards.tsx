"use client";

import { Wallet, ArrowDownLeft, ArrowUpRight, Target } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

interface SummaryCardsProps {
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpense: number;
  remainingBudget: number;
  walletCount?: number;
  monthlyBudget?: number;
}

export default function SummaryCards({
  totalBalance,
  monthlyIncome,
  monthlyExpense,
  remainingBudget,
  walletCount,
  monthlyBudget,
}: SummaryCardsProps) {
  const { t, language } = useLanguage();
  const netFlow = monthlyIncome - monthlyExpense;

  const cards = [
    {
      title: t("total_balance"),
      amount: totalBalance,
      subtext:
        typeof walletCount === "number"
          ? language === "vi"
            ? `${walletCount} ví kết nối`
            : `${walletCount} linked wallets`
          : language === "vi"
          ? "Tổng ví tài chính"
          : "All wallets",
      icon: Wallet,
      iconColor: "text-indigo-600 dark:text-indigo-400",
      iconBg: "bg-indigo-50 dark:bg-indigo-500/10 border-indigo-200/80 dark:border-indigo-500/20",
      amountColor: "text-slate-900 dark:text-white",
    },
    {
      title: t("monthly_income"),
      amount: monthlyIncome,
      subtext: language === "vi" ? "Tổng thu tháng này" : "Recorded income",
      icon: ArrowDownLeft,
      iconColor: "text-emerald-600 dark:text-emerald-400",
      iconBg: "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200/80 dark:border-emerald-500/20",
      amountColor: "text-emerald-600 dark:text-emerald-400",
    },
    {
      title: t("monthly_expense"),
      amount: monthlyExpense,
      subtext: language === "vi" ? "Chi tiêu trong tháng" : "Recorded expenses",
      icon: ArrowUpRight,
      iconColor: "text-rose-600 dark:text-rose-400",
      iconBg: "bg-rose-50 dark:bg-rose-500/10 border-rose-200/80 dark:border-rose-500/20",
      amountColor: "text-rose-600 dark:text-rose-400",
    },
    {
      title: language === "vi" ? "Ngân sách còn lại" : "Remaining Budget",
      amount: remainingBudget,
      subtext:
        typeof monthlyBudget === "number" && monthlyBudget > 0
          ? `${language === "vi" ? "Hạn mức" : "Cap"}: ${monthlyBudget.toLocaleString("vi-VN")} ₫`
          : language === "vi"
          ? "Chưa đặt hạn mức"
          : "No budget cap",
      icon: Target,
      iconColor: "text-amber-600 dark:text-amber-400",
      iconBg: "bg-amber-50 dark:bg-amber-500/10 border-amber-200/80 dark:border-amber-500/20",
      amountColor: "text-amber-600 dark:text-amber-400",
    },
  ];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-5">
        {cards.map((card, idx) => {
          const Icon = card.icon;
          // The last card is the "hero" tile: deep olive like the reference's
          // Total Savings card.
          const featured = idx === cards.length - 1;
          return (
            <div
              key={idx}
              className={`flex flex-col justify-between p-3.5 sm:p-5 rounded-2xl border shadow-xs hover:shadow-md transition-all duration-200 sm:hover:-translate-y-0.5 min-w-0 ${
                featured
                  ? "bg-emerald-900 dark:bg-emerald-950 border-emerald-800 text-white"
                  : "bg-white dark:bg-slate-900/90 border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span
                  className={`text-[10px] sm:text-xs font-bold uppercase tracking-wider leading-tight line-clamp-2 ${
                    featured ? "text-emerald-100" : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {card.title}
                </span>
                <div
                  className={`p-1.5 sm:p-2 rounded-xl border shrink-0 ${
                    featured ? "bg-white/10 border-white/10" : card.iconBg
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${featured ? "text-white" : card.iconColor}`}
                    strokeWidth={2}
                  />
                </div>
              </div>
              <div>
                <div
                  className={`text-base sm:text-2xl xl:text-[26px] font-extrabold tracking-tight tabular-nums truncate mb-0.5 ${
                    featured ? "text-white" : card.amountColor
                  }`}
                  title={`${card.amount.toLocaleString("vi-VN")} ₫`}
                >
                  {card.amount.toLocaleString("vi-VN")} ₫
                </div>
                <div
                  className={`text-[11px] sm:text-xs font-medium truncate ${
                    featured ? "text-emerald-200/80" : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {card.subtext}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Compact Net Flow Strip on Mobile (inspired by Income - Expense strip in reference) */}
      <div className="sm:hidden px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 flex items-center justify-between text-xs shadow-xs">
        <span className="font-semibold text-slate-600 dark:text-slate-400">
          {language === "vi" ? "Chênh lệch Thu − Chi tháng" : "Monthly Net (In − Out)"}
        </span>
        <span
          className={`font-extrabold font-mono tabular-nums ${
            netFlow >= 0
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-rose-600 dark:text-rose-400"
          }`}
        >
          {netFlow >= 0 ? "+" : "−"}
          {Math.abs(netFlow).toLocaleString("vi-VN")} ₫
        </span>
      </div>
    </div>
  );
}

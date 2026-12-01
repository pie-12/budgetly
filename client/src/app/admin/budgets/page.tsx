"use client";

import { useState } from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import { useLanguage } from "@/context/LanguageContext";
import { CheckCircle2, Settings, Send } from "lucide-react";

interface UserBudgetMonitor {
  id: string;
  userName: string;
  userEmail: string;
  budgetName: string;
  allocatedAmount: number;
  spentAmount: number;
  percentageUsed: number;
  status: "Normal" | "Warning" | "Exceeded";
}

const initialBudgets: UserBudgetMonitor[] = [
  {
    id: "BDG-01",
    userName: "Nguyen Tung Lam",
    userEmail: "lam23it138@budgetly.io",
    budgetName: "Chi tiêu ăn uống hàng tháng",
    allocatedAmount: 5000000,
    spentAmount: 4850000,
    percentageUsed: 97,
    status: "Warning",
  },
  {
    id: "BDG-02",
    userName: "Tran Minh Hoa",
    userEmail: "hoa.tran@gmail.com",
    budgetName: "Mua sắm thiết bị",
    allocatedAmount: 10000000,
    spentAmount: 11200000,
    percentageUsed: 112,
    status: "Exceeded",
  },
  {
    id: "BDG-03",
    userName: "Pham Khanh Linh",
    userEmail: "linh.pham@outlook.com",
    budgetName: "Giải trí & Du lịch",
    allocatedAmount: 15000000,
    spentAmount: 6200000,
    percentageUsed: 41,
    status: "Normal",
  },
  {
    id: "BDG-04",
    userName: "Le Hoang Nam",
    userEmail: "nam.le99@yahoo.com",
    budgetName: "Chi phí di chuyển & xăng xe",
    allocatedAmount: 2000000,
    spentAmount: 1950000,
    percentageUsed: 97.5,
    status: "Warning",
  },
];

export default function AdminBudgetsPage() {
  const { language, t } = useLanguage();
  const [budgets] = useState<UserBudgetMonitor[]>(initialBudgets);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [freeTierLimit, setFreeTierLimit] = useState(15000000);
  const [premiumTierLimit, setPremiumTierLimit] = useState(100000000);

  const showNotification = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleSendNudge = (userEmail: string) => {
    showNotification(
      language === "vi"
        ? `Đã tạo thông báo nhắc nhở tới ${userEmail} trên UI (chờ backend /admin/budgets)`
        : `Queued warning nudge to ${userEmail} (awaiting /admin/budgets API)`
    );
  };

  const handleSaveTierLimits = (e: React.FormEvent) => {
    e.preventDefault();
    showNotification(
      language === "vi"
        ? "Đã cập nhật trên UI (chờ API backend /admin/budgets để lưu DB)"
        : "Updated in UI (awaiting backend /admin/budgets API)"
    );
  };

  return (
    <div className="flex-1 pb-12 font-sans transition-colors duration-200">
      <AdminHeader
        title={
          language === "vi"
            ? "Quản lý ngân sách & hạn mức hệ thống"
            : "System Budgets & Limits Management"
        }
        subtitle={
          language === "vi"
            ? "Giám sát người dùng vượt hạn mức chi tiêu và cấu hình trần ngân sách theo gói tài khoản"
            : "Monitor spending threshold overruns and account tier caps"
        }
      />

      <div className="p-3.5 sm:p-6 lg:p-8 space-y-5 sm:space-y-8 max-w-7xl mx-auto">
        <div className="px-4 py-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 text-[11px] sm:text-xs text-amber-800 dark:text-amber-200">
          {language === "vi"
            ? "Chế độ xem giao diện: dữ liệu giám sát ngân sách dùng dữ liệu mẫu trong lúc chờ backend hoàn tất /api/v1/admin/budgets."
            : "UI Preview Mode: budget monitor uses sample data while awaiting backend /api/v1/admin/budgets."}
        </div>

        {/* Toast */}
        {toastMessage && (
          <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex items-center gap-2 px-4 py-3 bg-emerald-50 dark:bg-emerald-950 border border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300 rounded-xl shadow-lg text-xs font-medium max-w-[calc(100vw-2rem)]">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Global Limits Configuration Panel */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xs">
          <div className="flex items-center gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl border border-emerald-200 dark:border-emerald-500/20 shrink-0">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
                {language === "vi"
                  ? "Cấu hình trần ngân sách theo gói người dùng"
                  : "Budget tier caps configuration"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === "vi"
                  ? "Thiết lập giới hạn ngân sách tối đa được phép tạo trên hệ thống"
                  : "Define maximum budget caps allowed per user tier"}
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveTierLimits} className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {language === "vi" ? "Gói miễn phí (Free tier)" : "Free Tier - Monthly Cap"}
              </label>
              <div className="relative">
                <input
                  type="number"
                  value={freeTierLimit}
                  onChange={(e) => setFreeTierLimit(Number(e.target.value))}
                  className="w-full min-h-[42px] px-3.5 pr-12 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 font-mono focus:outline-none focus:border-emerald-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 font-bold">
                  VND
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {language === "vi" ? "Gói nâng cao (Premium tier)" : "Premium Tier - Monthly Cap"}
              </label>
              <div className="relative">
                <input
                  type="number"
                  value={premiumTierLimit}
                  onChange={(e) => setPremiumTierLimit(Number(e.target.value))}
                  className="w-full min-h-[42px] px-3.5 pr-12 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 font-mono focus:outline-none focus:border-emerald-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 font-bold">
                  VND
                </span>
              </div>
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                className="w-full min-h-[42px] py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer active:scale-95"
              >
                {language === "vi" ? "Lưu cấu hình hạn mức" : "Save Tier Limits"}
              </button>
            </div>
          </form>
        </div>

        {/* Mobile Budget Cards (md:hidden) */}
        <div className="md:hidden space-y-3">
          {budgets.map((b) => (
            <div
              key={b.id}
              className="p-4 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                    {b.budgetName}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                    {b.userName} · <span className="text-slate-400">{b.userEmail}</span>
                  </p>
                </div>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                    b.status === "Exceeded"
                      ? "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/30"
                      : b.status === "Warning"
                      ? "bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-500/30"
                      : "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20"
                  }`}
                >
                  {b.status === "Exceeded"
                    ? language === "vi"
                      ? "Vượt mức"
                      : "Exceeded"
                    : b.status === "Warning"
                    ? t("warning")
                    : language === "vi"
                    ? "An toàn"
                    : "Safe"}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-500 dark:text-slate-400">
                    {b.spentAmount.toLocaleString("vi-VN")} ₫ / {b.allocatedAmount.toLocaleString("vi-VN")} ₫
                  </span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {b.percentageUsed}%
                  </span>
                </div>
                <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      b.percentageUsed >= 100
                        ? "bg-rose-500"
                        : b.percentageUsed >= 90
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                    }`}
                    style={{ width: `${Math.min(b.percentageUsed, 100)}%` }}
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => handleSendNudge(b.userEmail)}
                  className="min-h-[38px] px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{language === "vi" ? "Nhắc nhở" : "Send Nudge"}</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop User Budget Health Monitor Table (hidden md:block) */}
        <div className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="p-6 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
              {language === "vi" ? "Giám sát cảnh báo ngân sách thời gian thực" : "Realtime Budget Alert Monitor"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {language === "vi" ? "Các tài khoản chạm ngưỡng cảnh báo (>90% hạn mức)" : "Accounts reaching threshold warning (>90% limit)"}
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-4">{language === "vi" ? "Người dùng" : "User"}</th>
                  <th className="px-6 py-4">{language === "vi" ? "Tên ngân sách" : "Budget Name"}</th>
                  <th className="px-6 py-4">{language === "vi" ? "Hạn mức đặt" : "Budget Cap"}</th>
                  <th className="px-6 py-4">{language === "vi" ? "Đã chi tiêu" : "Spent"}</th>
                  <th className="px-6 py-4">{language === "vi" ? "Tỷ lệ đã dùng" : "Usage Rate"}</th>
                  <th className="px-6 py-4">{t("status")}</th>
                  <th className="px-6 py-4 text-right">{t("actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {budgets.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                    <td className="px-6 py-4">
                      <span className="font-semibold text-slate-900 dark:text-slate-200">{b.userName}</span>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500">{b.userEmail}</p>
                    </td>

                    <td className="px-6 py-4 font-medium text-slate-800 dark:text-slate-300">{b.budgetName}</td>

                    <td className="px-6 py-4 font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {b.allocatedAmount.toLocaleString("vi-VN")} ₫
                    </td>

                    <td className="px-6 py-4 font-mono font-bold text-slate-900 dark:text-slate-100">
                      {b.spentAmount.toLocaleString("vi-VN")} ₫
                    </td>

                    <td className="px-6 py-4">
                      <div className="w-36 space-y-1">
                        <div className="flex justify-between text-[10px] font-bold">
                          <span
                            className={
                              b.percentageUsed >= 100
                                ? "text-rose-600 dark:text-rose-400"
                                : b.percentageUsed >= 90
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-emerald-600 dark:text-emerald-400"
                            }
                          >
                            {b.percentageUsed}%
                          </span>
                        </div>
                        <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              b.percentageUsed >= 100
                                ? "bg-rose-500"
                                : b.percentageUsed >= 90
                                ? "bg-amber-500"
                                : "bg-emerald-500"
                            }`}
                            style={{ width: `${Math.min(b.percentageUsed, 100)}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                          b.status === "Exceeded"
                            ? "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/30"
                            : b.status === "Warning"
                            ? "bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-500/30"
                            : "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20"
                        }`}
                      >
                        {b.status === "Exceeded"
                          ? language === "vi"
                            ? "Vượt mức"
                            : "Exceeded"
                          : b.status === "Warning"
                          ? t("warning")
                          : language === "vi"
                          ? "An toàn"
                          : "Safe"}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleSendNudge(b.userEmail)}
                        className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 transition-all flex items-center gap-1 ml-auto cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>{language === "vi" ? "Nhắc nhở" : "Nudge"}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

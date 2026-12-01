"use client";

import { useState } from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import { useLanguage } from "@/context/LanguageContext";
import {
  BarChart3,
  TrendingUp,
  Calendar,
  Users,
  Receipt,
  Zap,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
} from "lucide-react";

export default function AdminReportsPage() {
  const { language } = useLanguage();
  const [timeRange, setTimeRange] = useState("30");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showNotification = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const metrics = [
    {
      title: language === "vi" ? "Tổng luân chuyển tiền tệ" : "Total money volume",
      value: "4.85 tỷ ₫",
      growth: "+24.5%",
      icon: Receipt,
      color: "from-emerald-600 to-teal-600",
    },
    {
      title: language === "vi" ? "Tỷ lệ đổi sang gói Premium" : "Premium conversion rate",
      value: "18.2%",
      growth: "+4.1%",
      icon: Users,
      color: "from-indigo-600 to-purple-600",
    },
    {
      title: language === "vi" ? "Lượt quét hóa đơn AI" : "AI invoice scans",
      value: "14,890",
      growth: "+32.8%",
      icon: Zap,
      color: "from-purple-600 to-pink-600",
    },
    {
      title: language === "vi" ? "Doanh thu dự kiến tháng" : "Monthly projected revenue",
      value: "128.4M ₫",
      growth: "+15.6%",
      icon: TrendingUp,
      color: "from-amber-500 to-orange-600",
    },
    {
      title: language === "vi" ? "Số dư bình quân / user" : "Average Balance / User",
      value: "19.6M ₫",
      growth: "+8.4%",
      icon: BarChart3,
      color: "from-blue-600 to-cyan-600",
    },
  ];

  const monthlyBreakdown = [
    {
      month: language === "vi" ? "T5/2026" : "May 2026",
      users: 850,
      volume: "2.8 tỷ ₫",
      transactions: 28400,
      ocrScans: 6200,
    },
    {
      month: language === "vi" ? "T6/2026" : "Jun 2026",
      users: 940,
      volume: "3.2 tỷ ₫",
      transactions: 31200,
      ocrScans: 7800,
    },
    {
      month: language === "vi" ? "T7/2026" : "Jul 2026",
      users: 1020,
      volume: "3.7 tỷ ₫",
      transactions: 36800,
      ocrScans: 9500,
    },
    {
      month: language === "vi" ? "T8/2026" : "Aug 2026",
      users: 1150,
      volume: "4.1 tỷ ₫",
      transactions: 41000,
      ocrScans: 11400,
    },
    {
      month: language === "vi" ? "T9/2026" : "Sep 2026",
      users: 1248,
      volume: "4.85 tỷ ₫",
      transactions: 45890,
      ocrScans: 14890,
    },
  ];

  const maxTx = Math.max(...monthlyBreakdown.map((m) => m.transactions), 1);

  return (
    <div className="flex-1 pb-12 font-sans transition-colors duration-200">
      <AdminHeader
        title={language === "vi" ? "Báo cáo & phân tích chuyên sâu" : "Reports & Deep Analytics"}
        subtitle={
          language === "vi"
            ? "Phân tích tăng trưởng người dùng, luồng tiền tài chính và xu hướng sử dụng AI toàn hệ thống"
            : "Analyze user growth, money flows, and AI utilization patterns"
        }
      />

      <div className="p-3.5 sm:p-6 lg:p-8 space-y-5 sm:space-y-8 max-w-7xl mx-auto">
        <div className="px-4 py-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 text-[11px] sm:text-xs text-amber-800 dark:text-amber-200">
          {language === "vi"
            ? "Chế độ xem giao diện: số liệu tăng trưởng dùng dữ liệu mẫu trong lúc chờ backend hoàn tất /api/v1/admin/reports."
            : "UI Preview Mode: report analytics use sample data while awaiting backend /api/v1/admin/reports."}
        </div>

        {/* Toast */}
        {toastMessage && (
          <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex items-center gap-2 px-4 py-3 bg-emerald-50 dark:bg-emerald-950 border border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300 rounded-xl shadow-lg text-xs font-medium max-w-[calc(100vw-2rem)]">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Header Toolbar */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 sm:p-4 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0 whitespace-nowrap">
              {language === "vi" ? "Khoảng thời gian:" : "Time period:"}
            </span>
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="min-w-[165px] flex-1 sm:flex-initial min-h-[40px] px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500 transition-colors"
            >
              <option value="7">{language === "vi" ? "7 ngày gần nhất" : "Last 7 days"}</option>
              <option value="30">{language === "vi" ? "30 ngày gần nhất" : "Last 30 days"}</option>
              <option value="90">{language === "vi" ? "Quý gần nhất (90 ngày)" : "Last Quarter (90 days)"}</option>
              <option value="365">{language === "vi" ? "Toàn bộ năm 2026" : "Full Year 2026"}</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                showNotification(
                  language === "vi"
                    ? "Đã chuẩn bị xuất PDF (chờ backend /admin/reports)"
                    : "PDF export UI ready (awaiting /admin/reports API)"
                )
              }
              className="flex-1 sm:flex-initial min-h-[40px] flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer active:scale-95"
            >
              <FileText className="w-4 h-4" />
              <span>{language === "vi" ? "Xuất PDF" : "Export PDF"}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                showNotification(
                  language === "vi"
                    ? "Đã chuẩn bị xuất Excel (chờ backend /admin/reports)"
                    : "Excel export UI ready (awaiting /admin/reports API)"
                )
              }
              className="flex-1 sm:flex-initial min-h-[40px] flex items-center justify-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 transition-all cursor-pointer active:scale-95"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{language === "vi" ? "Xuất Excel" : "Export Excel"}</span>
            </button>
          </div>
        </div>

        {/* Key Metrics Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
          {metrics.map((m, idx) => {
            const Icon = m.icon;
            return (
              <div
                key={idx}
                className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5 sm:p-5 shadow-xs relative overflow-hidden group transition-all min-w-0"
              >
                <div className="flex items-start justify-between gap-2 mb-2.5 sm:mb-3">
                  <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-semibold line-clamp-2">
                    {m.title}
                  </span>
                  <div className={`p-2 rounded-xl bg-gradient-to-tr ${m.color} text-white shrink-0`}>
                    <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                </div>
                <h3 className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight truncate tabular-nums">
                  {m.value}
                </h3>
                <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-1.5">
                  <TrendingUp className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  {m.growth}
                </span>
              </div>
            );
          })}
        </div>

        {/* Responsive Monthly Growth Chart */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {language === "vi"
                    ? "Biểu đồ tăng trưởng giao dịch & OCR"
                    : "Transactions & OCR Growth Chart"}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {language === "vi"
                  ? "So sánh khối lượng giao dịch và lượt quét AI qua các tháng"
                  : "Monthly transaction volume vs AI OCR scans"}
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                {language === "vi" ? "Giao dịch" : "Transactions"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-indigo-500 inline-block" />
                OCR
              </span>
            </div>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="h-52 flex items-end gap-4 sm:gap-6 pt-6 px-2 border-b border-slate-200 dark:border-slate-800 min-w-[320px]">
              {monthlyBreakdown.map((row) => {
                const txPct = Math.max((row.transactions / maxTx) * 100, 8);
                const ocrPct = Math.max((row.ocrScans / maxTx) * 100, 6);
                return (
                  <div
                    key={row.month}
                    className="flex-1 flex flex-col items-center h-full justify-end group"
                    title={`${row.month}: ${row.transactions.toLocaleString()} TX / ${row.ocrScans.toLocaleString()} OCR`}
                  >
                    <div className="w-full flex items-end justify-center gap-1.5 flex-1">
                      <div
                        className="w-4 sm:w-6 rounded-t-md bg-emerald-500/90 group-hover:bg-emerald-400 transition-all"
                        style={{ height: `${txPct}%` }}
                      />
                      <div
                        className="w-4 sm:w-6 rounded-t-md bg-indigo-500/90 group-hover:bg-indigo-400 transition-all"
                        style={{ height: `${ocrPct}%` }}
                      />
                    </div>
                    <span className="mt-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {row.month}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Mobile Monthly Breakdown Cards (md:hidden) */}
        <div className="md:hidden space-y-3">
          {monthlyBreakdown.map((row, idx) => (
            <div
              key={idx}
              className="p-4 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">{row.month}</h4>
                <span className="font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400">
                  {row.volume}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                <div>
                  <span className="text-slate-400 block">{language === "vi" ? "Người dùng" : "Users"}</span>
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                    {row.users.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">{language === "vi" ? "Giao dịch" : "Txs"}</span>
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                    {row.transactions.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">OCR</span>
                  <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                    {row.ocrScans.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Monthly Breakdown Table (hidden md:block) */}
        <div className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="p-6 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
              {language === "vi" ? "Bảng tổng hợp tăng trưởng hàng tháng" : "Monthly Growth Summary Table"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {language === "vi"
                ? "Chi tiết số người dùng, tổng tiền luân chuyển và lượt quét OCR theo từng tháng"
                : "Detailed active users, transaction volume, and OCR scans by month"}
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-4">{language === "vi" ? "Kỳ báo cáo" : "Reporting Period"}</th>
                  <th className="px-6 py-4">{language === "vi" ? "Người dùng" : "Users"}</th>
                  <th className="px-6 py-4">{language === "vi" ? "Tổng luồng tiền" : "Total Flow"}</th>
                  <th className="px-6 py-4">{language === "vi" ? "Số lượng giao dịch" : "Tx Count"}</th>
                  <th className="px-6 py-4">{language === "vi" ? "Lượt quét OCR" : "OCR Scans"}</th>
                  <th className="px-6 py-4 text-right">{language === "vi" ? "Đánh giá" : "Evaluation"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {monthlyBreakdown.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                    <td className="px-6 py-4 font-bold text-slate-900 dark:text-slate-100">{row.month}</td>
                    <td className="px-6 py-4 font-mono">{row.users.toLocaleString()}</td>
                    <td className="px-6 py-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">{row.volume}</td>
                    <td className="px-6 py-4 font-mono">{row.transactions.toLocaleString()} TX</td>
                    <td className="px-6 py-4 font-mono text-indigo-600 dark:text-indigo-400">{row.ocrScans.toLocaleString()}</td>
                    <td className="px-6 py-4 text-right">
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold text-xs">
                        <TrendingUp className="w-3.5 h-3.5" />
                        {language === "vi" ? "Tăng trưởng tốt" : "Strong growth"}
                      </span>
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

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import { useLanguage } from "@/context/LanguageContext";
import {
  api,
  AdminReportDays,
  ApiAdminReportSummary,
  getErrorMessage,
  toNumber,
} from "@/services/api";
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Calendar,
  Users,
  Receipt,
  Zap,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  AlertCircle,
  Loader2,
  Wallet,
} from "lucide-react";

function formatCompactMoney(value: number, language: string): string {
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(2)} ${language === "vi" ? "tỷ ₫" : "B ₫"}`;
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M ₫`;
  }
  return `${Math.round(value).toLocaleString("vi-VN")} ₫`;
}

function formatMonthLabel(monthKey: string, language: string): string {
  const [year, month] = monthKey.split("-");
  if (!year || !month) return monthKey;
  if (language === "vi") return `T${Number(month)}/${year}`;
  const names = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const idx = Number(month) - 1;
  return `${names[idx] ?? month} ${year}`;
}

export default function AdminReportsPage() {
  const { language, t } = useLanguage();
  const [timeRange, setTimeRange] = useState<AdminReportDays>(30);
  const [report, setReport] = useState<ApiAdminReportSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [exportingFormat, setExportingFormat] = useState<"pdf" | "excel" | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showNotification = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadReport = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .getAdminReports(timeRange)
      .then((res) => {
        if (!cancelled) {
          setReport(res.data);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            getErrorMessage(
              err,
              language === "vi"
                ? "Không thể tải báo cáo phân tích từ PostgreSQL."
                : "Could not load analytics report from PostgreSQL."
            )
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [timeRange, reloadKey, language]);

  const handleExport = async (format: "pdf" | "excel") => {
    setExportingFormat(format);
    setError(null);
    try {
      const blob = await api.exportAdminReport(timeRange, format);
      const ext = format === "pdf" ? "pdf" : "xlsx";
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `budgetly-admin-report-${timeRange}d.${ext}`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      showNotification(
        format === "pdf"
          ? language === "vi"
            ? `Đã xuất báo cáo PDF (${timeRange} ngày) thành công!`
            : `Exported ${timeRange}-day PDF report successfully!`
          : language === "vi"
          ? `Đã xuất báo cáo Excel (.xlsx, ${timeRange} ngày) thành công!`
          : `Exported ${timeRange}-day Excel (.xlsx) report successfully!`
      );
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          language === "vi"
            ? `Không thể xuất tệp ${format.toUpperCase()}.`
            : `Failed to export ${format.toUpperCase()} report.`
        )
      );
    } finally {
      setExportingFormat(null);
    }
  };

  const metrics = useMemo(() => {
    if (!report) return [];
    const totalVol = toNumber(report.total_volume);
    const avgBal = toNumber(report.average_balance_per_user);

    return [
      {
        title: language === "vi" ? "Tổng luân chuyển tiền tệ" : "Total money volume",
        value: formatCompactMoney(totalVol, language),
        growth: report.volume_growth_pct,
        subtext:
          language === "vi"
            ? `${report.transactions_count.toLocaleString("vi-VN")} giao dịch`
            : `${report.transactions_count.toLocaleString("en-US")} transactions`,
        icon: Receipt,
        color: "from-emerald-600 to-teal-600",
      },
      {
        title: language === "vi" ? "Tỷ lệ gói Premium" : "Premium tier share",
        value: `${report.premium_rate_pct}%`,
        growth: null as number | null,
        subtext:
          language === "vi"
            ? `${report.users_premium} Premium · ${report.users_free} Free`
            : `${report.users_premium} Premium · ${report.users_free} Free`,
        icon: Users,
        color: "from-indigo-600 to-purple-600",
      },
      {
        title: language === "vi" ? "Lượt quét hóa đơn AI" : "AI invoice scans",
        value: report.ocr_scans.toLocaleString("en-US"),
        growth: report.ocr_growth_pct,
        subtext:
          language === "vi"
            ? `Trong ${report.days} ngày qua`
            : `Last ${report.days} days`,
        icon: Zap,
        color: "from-purple-600 to-pink-600",
      },
      {
        title: language === "vi" ? "Khối lượng giao dịch kỳ" : "Period transactions",
        value: report.transactions_count.toLocaleString("en-US"),
        growth: report.transactions_growth_pct,
        subtext:
          language === "vi"
            ? `${report.users_active}/${report.users_total} tài khoản hoạt động`
            : `${report.users_active}/${report.users_total} active users`,
        icon: BarChart3,
        color: "from-amber-500 to-orange-600",
      },
      {
        title: language === "vi" ? "Số dư bình quân / user" : "Average Balance / User",
        value: formatCompactMoney(avgBal, language),
        growth: null as number | null,
        subtext:
          language === "vi"
            ? `Tổng ví: ${formatCompactMoney(toNumber(report.total_wallet_balance), language)}`
            : `Total: ${formatCompactMoney(toNumber(report.total_wallet_balance), language)}`,
        icon: Wallet,
        color: "from-blue-600 to-cyan-600",
      },
    ];
  }, [report, language]);

  const monthlyBreakdown = report?.monthly_breakdown ?? [];
  const maxBarCount = Math.max(
    ...monthlyBreakdown.map((m) => Math.max(m.transactions, m.ocr_scans)),
    1
  );

  return (
    <div className="flex-1 pb-12 font-sans transition-colors duration-200">
      <AdminHeader
        title={language === "vi" ? "Báo cáo & phân tích chuyên sâu" : "Reports & Deep Analytics"}
        subtitle={
          language === "vi"
            ? "Phân tích tăng trưởng người dùng, luồng tiền tài chính và xu hướng sử dụng AI từ PostgreSQL"
            : "Live user growth, financial volume, and AI utilization metrics from PostgreSQL"
        }
      />

      <div className="p-3.5 sm:p-6 lg:p-8 space-y-5 sm:space-y-8 max-w-7xl mx-auto">
        {/* Toast */}
        {toastMessage && (
          <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex items-center gap-2 px-4 py-3 bg-emerald-50 dark:bg-emerald-950 border border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300 rounded-xl shadow-lg text-xs font-medium max-w-[calc(100vw-2rem)]">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={loadReport}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer"
            >
              {t("retry")}
            </button>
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
              value={String(timeRange)}
              onChange={(e) => {
                setIsLoading(true);
                setTimeRange(Number(e.target.value) as AdminReportDays);
              }}
              aria-label={language === "vi" ? "Khoảng thời gian báo cáo" : "Report time period"}
              className="min-w-[165px] flex-1 sm:flex-initial min-h-[40px] px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500 transition-colors cursor-pointer"
            >
              <option value="7">{language === "vi" ? "7 ngày gần nhất" : "Last 7 days"}</option>
              <option value="30">{language === "vi" ? "30 ngày gần nhất" : "Last 30 days"}</option>
              <option value="90">{language === "vi" ? "Quý gần nhất (90 ngày)" : "Last Quarter (90 days)"}</option>
              <option value="365">{language === "vi" ? "365 ngày gần nhất" : "Last 365 days"}</option>
            </select>
            <button
              type="button"
              onClick={loadReport}
              disabled={isLoading}
              className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
              <span>{t("refresh")}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isLoading || exportingFormat !== null}
              onClick={() => handleExport("pdf")}
              className="flex-1 sm:flex-initial min-h-[40px] flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer active:scale-95"
            >
              {exportingFormat === "pdf" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileText className="w-4 h-4" />
              )}
              <span>{language === "vi" ? "Xuất PDF" : "Export PDF"}</span>
            </button>
            <button
              type="button"
              disabled={isLoading || exportingFormat !== null}
              onClick={() => handleExport("excel")}
              className="flex-1 sm:flex-initial min-h-[40px] flex items-center justify-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-60 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 transition-all cursor-pointer active:scale-95"
            >
              {exportingFormat === "excel" ? (
                <Loader2 className="w-4 h-4 animate-spin text-emerald-600 dark:text-emerald-400" />
              ) : (
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>{language === "vi" ? "Xuất Excel" : "Export Excel"}</span>
            </button>
          </div>
        </div>

        {/* Loading State */}
        {isLoading && !report ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="h-28 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 animate-pulse"
                />
              ))}
            </div>
            <div className="h-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 animate-pulse" />
          </div>
        ) : (
          <>
            {/* Key Metrics Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
              {metrics.map((m, idx) => {
                const Icon = m.icon;
                const isNegative = m.growth !== null && m.growth < 0;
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
                    <div className="mt-1.5 flex items-center justify-between gap-1 flex-wrap">
                      {m.growth !== null ? (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold tabular-nums ${
                            isNegative
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-emerald-600 dark:text-emerald-400"
                          }`}
                        >
                          {isNegative ? (
                            <TrendingDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                          ) : (
                            <TrendingUp className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                          )}
                          {m.growth > 0 ? `+${m.growth}%` : `${m.growth}%`}
                        </span>
                      ) : null}
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {m.subtext}
                      </span>
                    </div>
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
                      ? `Số liệu tổng hợp thực từ PostgreSQL trong ${timeRange} ngày gần nhất`
                      : `Live PostgreSQL aggregation across the last ${timeRange} days`}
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

              {monthlyBreakdown.length === 0 ? (
                <div className="h-44 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                  {language === "vi"
                    ? "Chưa có dữ liệu phát sinh trong khoảng thời gian này."
                    : "No transactions recorded in this time range."}
                </div>
              ) : (
                <div className="overflow-x-auto pb-1">
                  <div className="h-52 flex items-end gap-4 sm:gap-6 pt-6 px-2 border-b border-slate-200 dark:border-slate-800 min-w-[300px]">
                    {monthlyBreakdown.map((row) => {
                      const label = formatMonthLabel(row.month, language);
                      const txPct = row.transactions > 0 ? Math.max((row.transactions / maxBarCount) * 100, 10) : 4;
                      const ocrPct = row.ocr_scans > 0 ? Math.max((row.ocr_scans / maxBarCount) * 100, 8) : 4;
                      return (
                        <div
                          key={row.month}
                          className="flex-1 flex flex-col items-center h-full justify-end group"
                          title={`${label}: ${row.transactions.toLocaleString()} TX / ${row.ocr_scans.toLocaleString()} OCR`}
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
                            {label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Mobile Monthly Breakdown Cards (md:hidden) */}
            <div className="md:hidden space-y-3">
              {monthlyBreakdown.map((row) => (
                <div
                  key={row.month}
                  className="p-4 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                      {formatMonthLabel(row.month, language)}
                    </h4>
                    <span className="font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatCompactMoney(toNumber(row.volume), language)}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                    <div>
                      <span className="text-slate-400 block">
                        {language === "vi" ? "Người dùng" : "Users"}
                      </span>
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {row.users.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">
                        {language === "vi" ? "Giao dịch" : "Txs"}
                      </span>
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {row.transactions.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">OCR</span>
                      <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        {row.ocr_scans.toLocaleString()}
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
                    ? "Chi tiết số người dùng tích lũy, tổng tiền luân chuyển và lượt quét OCR theo từng tháng"
                    : "Cumulative user accounts, transaction volume, and OCR scans by month"}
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
                      <th className="px-6 py-4 text-right">{language === "vi" ? "Trạng thái" : "Status"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {monthlyBreakdown.map((row) => (
                      <tr
                        key={row.month}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                      >
                        <td className="px-6 py-4 font-bold text-slate-900 dark:text-slate-100">
                          {formatMonthLabel(row.month, language)}
                        </td>
                        <td className="px-6 py-4 font-mono tabular-nums">{row.users.toLocaleString()}</td>
                        <td className="px-6 py-4 font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {toNumber(row.volume).toLocaleString("vi-VN")} ₫
                        </td>
                        <td className="px-6 py-4 font-mono tabular-nums">
                          {row.transactions.toLocaleString()} TX
                        </td>
                        <td className="px-6 py-4 font-mono text-indigo-600 dark:text-indigo-400 tabular-nums">
                          {row.ocr_scans.toLocaleString()}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold text-xs">
                            <TrendingUp className="w-3.5 h-3.5" />
                            {row.transactions > 0
                              ? language === "vi"
                                ? "Có phát sinh"
                                : "Active"
                              : language === "vi"
                              ? "Ổn định"
                              : "Quiet"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import Card from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import SectionHeader from "@/components/ui/SectionHeader";
import StatusBadge from "@/components/ui/StatusBadge";
import EmptyState from "@/components/ui/EmptyState";
import Skeleton from "@/components/ui/Skeleton";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import { useLanguage } from "@/context/LanguageContext";
import { usePageLoadingGate } from "@/context/NavigationLoadingContext";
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
  usePageLoadingGate("admin-reports", isLoading);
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
          <Card className="p-4 bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-300">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              <Button variant="danger" size="sm" onClick={loadReport}>
                {t("retry")}
              </Button>
            </div>
          </Card>
        )}

        {/* Header Toolbar */}
        <Card className="p-3.5 sm:p-4">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0 whitespace-nowrap">
                {language === "vi" ? "Khoảng thời gian:" : "Time period:"}
              </span>
              <Select
                size="sm"
                value={String(timeRange)}
                onChange={(val) => {
                  setIsLoading(true);
                  setTimeRange(Number(val) as AdminReportDays);
                }}
                aria-label={language === "vi" ? "Khoảng thời gian báo cáo" : "Report time period"}
                className="min-w-[175px] flex-1 sm:flex-initial"
                options={[
                  { value: "7", label: language === "vi" ? "7 ngày gần nhất" : "Last 7 days" },
                  { value: "30", label: language === "vi" ? "30 ngày gần nhất" : "Last 30 days" },
                  {
                    value: "90",
                    label: language === "vi" ? "Quý gần nhất (90 ngày)" : "Last Quarter (90 days)",
                  },
                  { value: "365", label: language === "vi" ? "365 ngày gần nhất" : "Last 365 days" },
                ]}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={loadReport}
                disabled={isLoading}
                className="min-h-[40px]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
                <span>{t("refresh")}</span>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                size="sm"
                disabled={isLoading || exportingFormat !== null}
                onClick={() => handleExport("pdf")}
                className="flex-1 sm:flex-initial min-h-[40px] px-4"
              >
                {exportingFormat === "pdf" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileText className="w-4 h-4" />
                )}
                <span>{language === "vi" ? "Xuất PDF" : "Export PDF"}</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isLoading || exportingFormat !== null}
                onClick={() => handleExport("excel")}
                className="flex-1 sm:flex-initial min-h-[40px] px-4"
              >
                {exportingFormat === "excel" ? (
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                )}
                <span>{language === "vi" ? "Xuất Excel" : "Export Excel"}</span>
              </Button>
            </div>
          </div>
        </Card>

        {/* Loading State */}
        {isLoading && !report ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
              {[0, 1, 2, 3, 4].map((idx) => (
                <Skeleton key={idx} className="h-28 rounded-3xl" />
              ))}
            </div>
            <Skeleton className="h-64 rounded-3xl" />
          </div>
        ) : (
          <>
            {/* Key Metrics Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
              {metrics.map((m, idx) => {
                const growthPrefix =
                  m.growth !== null ? `${m.growth > 0 ? `+${m.growth}%` : `${m.growth}%`} · ` : "";
                return (
                  <StatCard
                    key={idx}
                    label={m.title}
                    value={m.value}
                    hint={`${growthPrefix}${m.subtext}`}
                    icon={m.icon}
                    tone={idx === 0 ? "dark" : idx === 1 ? "sage" : "default"}
                  />
                );
              })}
            </div>

            {/* Responsive Monthly Growth Chart */}
            <Card className="space-y-4">
              <SectionHeader
                className="mb-0"
                title={
                  language === "vi"
                    ? "Biểu đồ tăng trưởng giao dịch & OCR"
                    : "Transactions & OCR Growth Chart"
                }
                subtitle={
                  language === "vi"
                    ? `Số liệu tổng hợp thực từ PostgreSQL trong ${timeRange} ngày gần nhất`
                    : `Live PostgreSQL aggregation across the last ${timeRange} days`
                }
                action={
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
                }
              />

              {monthlyBreakdown.length === 0 ? (
                <EmptyState
                  icon={BarChart3}
                  title={
                    language === "vi"
                      ? "Chưa có dữ liệu phát sinh trong khoảng thời gian này."
                      : "No transactions recorded in this time range."
                  }
                />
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
            </Card>

            {/* Mobile Monthly Breakdown Cards (md:hidden) */}
            <div className="md:hidden space-y-3">
              {monthlyBreakdown.map((row) => (
                <Card key={row.month} className="p-4 space-y-2.5">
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
                </Card>
              ))}
            </div>

            {/* Desktop Monthly Breakdown Table (hidden md:block) */}
            <Card padded={false} className="hidden md:block overflow-hidden">
              <div className="p-6 border-b border-slate-100 dark:border-slate-800">
                <SectionHeader
                  className="mb-0"
                  title={
                    language === "vi" ? "Bảng tổng hợp tăng trưởng hàng tháng" : "Monthly Growth Summary Table"
                  }
                  subtitle={
                    language === "vi"
                      ? "Chi tiết số người dùng tích lũy, tổng tiền luân chuyển và lượt quét OCR theo từng tháng"
                      : "Cumulative user accounts, transaction volume, and OCR scans by month"
                  }
                />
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
                          <StatusBadge tone={row.transactions > 0 ? "success" : "neutral"}>
                            <TrendingUp className="w-3 h-3" />
                            {row.transactions > 0
                              ? language === "vi"
                                ? "Có phát sinh"
                                : "Active"
                              : language === "vi"
                              ? "Ổn định"
                              : "Quiet"}
                          </StatusBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}

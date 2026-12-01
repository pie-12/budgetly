"use client";

import { useCallback, useEffect, useState } from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import { useLanguage } from "@/context/LanguageContext";
import { api, ApiAdminOverview, ApiAuditLog, getErrorMessage } from "@/services/api";
import Link from "next/link";
import {
  Users,
  Receipt,
  Target,
  BarChart3,
  Bell,
  FileText,
  ShieldCheck,
  AlertTriangle,
  Database,
  ArrowUpRight,
  Zap,
  UserPlus,
  Send,
  PlusCircle,
  FileSpreadsheet,
  Tags,
  ArrowLeftRight,
  Settings,
  LayoutGrid,
  RefreshCw,
  AlertCircle,
  Loader2,
  Sparkles,
} from "lucide-react";

export default function AdminDashboardPage() {
  const { t, language } = useLanguage();
  const [overview, setOverview] = useState<ApiAdminOverview | null>(null);
  const [recentLogs, setRecentLogs] = useState<ApiAuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const loadData = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.getAdminOverview(),
      api.getAdminAuditLogs({ page: 1, page_size: 4 }).catch(() => null),
    ])
      .then(([overviewRes, logsRes]) => {
        if (cancelled) return;
        setOverview(overviewRes.data);
        setRecentLogs(logsRes?.data ?? []);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            getErrorMessage(
              err,
              language === "vi"
                ? "Không thể tải số liệu tổng quan từ backend."
                : "Could not load admin overview metrics."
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
  }, [reloadKey, language]);

  const handleDownloadTransactionsCsv = async () => {
    try {
      const blob = await api.exportAdminTransactionsCsv();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "budgetly-admin-transactions.csv");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể xuất CSV giao dịch." : "Could not export transactions CSV."
        )
      );
    }
  };

  const statCards = [
    {
      title: t("total_users_stat"),
      value: overview ? overview.users_total.toLocaleString("en-US") : "—",
      badgeText: overview
        ? `${overview.users_active.toLocaleString("en-US")} ${language === "vi" ? "hoạt động" : "active"}`
        : "...",
      isPositive: true,
      subtext: overview
        ? `${overview.users_total - overview.users_active} ${language === "vi" ? "đã khóa" : "suspended"}`
        : language === "vi"
        ? "Đang đồng bộ PostgreSQL"
        : "Syncing PostgreSQL",
      icon: Users,
      color: "from-blue-600 to-indigo-600",
    },
    {
      title: t("total_tx_stat"),
      value: overview ? overview.transactions_total.toLocaleString("en-US") : "—",
      badgeText: language === "vi" ? "Trực tiếp" : "Live",
      isPositive: true,
      subtext: overview
        ? `${overview.insights_total.toLocaleString("en-US")} ${language === "vi" ? "cảnh báo AI Insights" : "AI insights generated"}`
        : "...",
      icon: Receipt,
      color: "from-emerald-600 to-teal-600",
    },
    {
      title: t("fraud_alerts_stat"),
      value: overview ? overview.transactions_flagged.toLocaleString("en-US") : "—",
      badgeText:
        overview && overview.transactions_flagged > 0
          ? language === "vi"
            ? "Cần duyệt"
            : "Review"
          : language === "vi"
          ? "Ổn định"
          : "Clear",
      isPositive: !overview || overview.transactions_flagged === 0,
      subtext: t("requires_review"),
      icon: AlertTriangle,
      color: "from-rose-600 to-pink-600",
    },
    {
      title: t("ocr_scans_stat"),
      value: overview ? overview.ocr_transactions.toLocaleString("en-US") : "—",
      badgeText: "OCR / AI",
      isPositive: true,
      subtext: overview
        ? `DB: ${overview.database_dialect.toUpperCase()}`
        : language === "vi"
        ? "Giao dịch quét hóa đơn"
        : "Receipt OCR transactions",
      icon: Zap,
      color: "from-purple-600 to-amber-600",
    },
  ];

  const quickModules = [
    {
      title: t("admin_nav_users"),
      desc: language === "vi" ? "Quản lý tài khoản, khóa/mở và vai trò" : "Manage accounts, lock & roles",
      href: "/admin/users",
      count: overview ? overview.users_total.toLocaleString("en-US") : "...",
      icon: Users,
    },
    {
      title: t("admin_nav_categories"),
      desc: language === "vi" ? "Danh mục thu chi mặc định" : "Default categories preview",
      href: "/admin/categories",
      count: language === "vi" ? "Danh mục" : "Categories",
      icon: Tags,
    },
    {
      title: t("admin_nav_transactions"),
      desc: language === "vi" ? "Giám sát & gắn cờ giao dịch" : "Monitor & flag transactions",
      href: "/admin/transactions",
      count: overview ? overview.transactions_total.toLocaleString("en-US") : "...",
      icon: ArrowLeftRight,
    },
    {
      title: t("admin_nav_budgets"),
      desc: language === "vi" ? "Theo dõi cảnh báo hạn mức" : "Budget threshold alerts",
      href: "/admin/budgets",
      count: language === "vi" ? "Giám sát" : "Monitor",
      icon: Target,
    },
    {
      title: t("admin_nav_reports"),
      desc: language === "vi" ? "Báo cáo tổng hợp & chỉ số tăng trưởng" : "Aggregate metrics & growth",
      href: "/admin/reports",
      count: overview ? `${overview.insights_total}` : "...",
      icon: BarChart3,
    },
    {
      title: t("admin_nav_notifications"),
      desc: language === "vi" ? "Gửi thông báo & tin tức broadcast" : "Broadcast system messages",
      href: "/admin/notifications",
      count: "Live",
      icon: Bell,
    },
    {
      title: t("admin_nav_audit"),
      desc: language === "vi" ? "Lịch sử bảo mật & thao tác" : "Security & access audit logs",
      href: "/admin/audit-logs",
      count: language === "vi" ? "Trực tiếp" : "Live",
      icon: FileText,
    },
    {
      title: t("admin_nav_roles"),
      desc: language === "vi" ? "Vai trò & ma trận phân quyền RBAC" : "Admin RBAC permission matrix",
      href: "/admin/roles",
      count: "RBAC",
      icon: ShieldCheck,
    },
    {
      title: t("admin_nav_settings"),
      desc: language === "vi" ? "Cấu hình AI, SMTP & chế độ bảo trì" : "AI, SMTP & maintenance config",
      href: "/admin/settings",
      count: "Live",
      icon: Settings,
    },
  ];

  return (
    <div className="flex-1 pb-12 font-sans transition-colors duration-200">
      <AdminHeader title={t("admin_dashboard_title")} subtitle={t("admin_dashboard_sub")} />

      <div className="p-3.5 sm:p-6 lg:p-8 space-y-6 sm:space-y-8 max-w-7xl mx-auto">
        {/* Live Data Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/30 text-[11px] sm:text-xs text-emerald-800 dark:text-emerald-300">
          <div className="flex items-center gap-2 font-semibold">
            <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {language === "vi"
                ? `Dữ liệu trực tiếp từ ${overview ? overview.database_dialect.toUpperCase() : "PostgreSQL"}`
                : `Live metrics synchronized from ${overview ? overview.database_dialect.toUpperCase() : "PostgreSQL"}`}
            </span>
          </div>
          <button
            type="button"
            onClick={loadData}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/80 dark:bg-slate-900 border border-emerald-200 dark:border-emerald-500/30 font-semibold hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
          >
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>{t("refresh")}</span>
          </button>
        </div>

        {error && (
          <div className="p-4 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 rounded-2xl flex items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-400">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={loadData}
              className="px-3 py-1.5 bg-rose-600 text-white rounded-lg font-semibold cursor-pointer"
            >
              {t("retry")}
            </button>
          </div>
        )}

        {/* 1. Stat Indicator Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {statCards.map((card, idx) => {
            const Icon = card.icon;
            return (
              <div
                key={idx}
                className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5 sm:p-5 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-md transition-all duration-300 shadow-xs relative overflow-hidden group min-w-0"
              >
                <div className="flex items-start justify-between gap-2 mb-3 sm:mb-4">
                  <span className="text-[10px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider line-clamp-2">
                    {card.title}
                  </span>
                  <div
                    className={`p-2 sm:p-2.5 rounded-xl bg-gradient-to-tr ${card.color} text-white shadow-xs shrink-0`}
                  >
                    <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                </div>

                <div className="flex flex-wrap items-baseline gap-1.5 sm:gap-2 mb-1.5 sm:mb-2">
                  <h2 className="text-xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight tabular-nums">
                    {isLoading ? "..." : card.value}
                  </h2>
                  <span
                    className={`text-[10px] sm:text-xs font-bold px-1.5 sm:px-2 py-0.5 rounded-full ${
                      card.isPositive
                        ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20"
                        : "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20"
                    }`}
                  >
                    {card.badgeText}
                  </span>
                </div>

                <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                  {card.subtext}
                </p>
              </div>
            );
          })}
        </div>

        {/* 2. Quick Access Hub to all 9 modules */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <LayoutGrid className="w-4 h-4 text-emerald-500" />
                <span>{t("core_modules")}</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {language === "vi"
                  ? "Truy cập nhanh vào các tính năng quản lý và phân quyền"
                  : "Quick access to all management modules"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {quickModules.map((item, idx) => {
              const ItemIcon = item.icon;
              return (
                <Link
                  key={idx}
                  href={item.href}
                  className="p-5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-800 hover:border-emerald-500/40 rounded-2xl transition-all duration-200 group flex items-start justify-between shadow-xs hover:shadow-md"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/60 flex items-center justify-center text-slate-700 dark:text-slate-300 group-hover:text-emerald-500 transition-colors shrink-0">
                      <ItemIcon className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 text-sm">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{item.desc}</p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      {item.count}
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* 3. Live Audit Stream + Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xs min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl border border-emerald-200 dark:border-emerald-500/20 shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base truncate">
                    {t("recent_audit_stream")}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {language === "vi"
                      ? "Nhật ký thao tác quản trị mới nhất từ cơ sở dữ liệu"
                      : "Latest administrative actions recorded in PostgreSQL"}
                  </p>
                </div>
              </div>
              <Link
                href="/admin/audit-logs"
                className="self-start sm:self-auto text-[11px] font-semibold px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl transition-colors"
              >
                {language === "vi" ? "Xem tất cả" : "View all"}
              </Link>
            </div>

            {recentLogs.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 dark:text-slate-500">
                {language === "vi" ? "Chưa có nhật ký thao tác nào." : "No audit logs recorded yet."}
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200/60 dark:border-slate-800/60 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          log.status_code >= 400 ? "bg-rose-500" : "bg-emerald-500"
                        }`}
                      />
                      <span className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-mono text-[11px] border border-indigo-200 dark:border-indigo-500/20">
                        {log.action}
                      </span>
                      <span className="font-mono text-slate-700 dark:text-slate-300 truncate max-w-[240px] sm:max-w-none">
                        {log.path}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        HTTP {log.status_code}
                      </span>
                    </div>
                    <span className="text-slate-400 dark:text-slate-500 text-[11px] font-mono shrink-0">
                      {new Date(log.created_at).toLocaleString(
                        language === "vi" ? "vi-VN" : "en-US"
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Actions Panel */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between shadow-xs">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base mb-1">
                {t("quick_actions")}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
                {language === "vi"
                  ? "Thực hiện các tác vụ phổ biến với 1 nhấp chuột"
                  : "Perform routine admin tasks with one click"}
              </p>

              <div className="space-y-3">
                <Link
                  href="/admin/notifications"
                  className="w-full flex items-center gap-3 p-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-600/10 hover:bg-indigo-100 dark:hover:bg-indigo-600/20 border border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300 transition-all font-medium text-xs"
                >
                  <Send className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>{t("broadcast_btn")}</span>
                </Link>

                <Link
                  href="/admin/categories"
                  className="w-full flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 transition-all font-medium text-xs"
                >
                  <PlusCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>{t("add_category_btn")}</span>
                </Link>

                <Link
                  href="/admin/users"
                  className="w-full flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 transition-all font-medium text-xs"
                >
                  <UserPlus className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>{t("create_admin_acc")}</span>
                </Link>

                <button
                  type="button"
                  onClick={handleDownloadTransactionsCsv}
                  className="w-full flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 transition-all font-medium text-xs text-left cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span>
                    {language === "vi" ? "Xuất giao dịch CSV" : "Export Transactions CSV"}
                  </span>
                </button>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                {language === "vi"
                  ? "Hỗ trợ kỹ thuật: Liên hệ đội ngũ DevOps hạ tầng Budgetly"
                  : "Technical Support: Contact Budgetly Infrastructure Team"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

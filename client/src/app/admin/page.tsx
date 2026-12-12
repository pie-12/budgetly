"use client";

import { useCallback, useEffect, useState } from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import Card from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import SectionHeader from "@/components/ui/SectionHeader";
import StatusBadge from "@/components/ui/StatusBadge";
import EmptyState from "@/components/ui/EmptyState";
import Skeleton from "@/components/ui/Skeleton";
import Button from "@/components/ui/Button";
import { useLanguage } from "@/context/LanguageContext";
import { usePageLoadingGate } from "@/context/NavigationLoadingContext";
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
  RefreshCw,
  AlertCircle,
  Loader2,
} from "lucide-react";

export default function AdminDashboardPage() {
  const { t, language } = useLanguage();
  const [overview, setOverview] = useState<ApiAdminOverview | null>(null);
  const [recentLogs, setRecentLogs] = useState<ApiAuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  usePageLoadingGate("admin-dashboard", isLoading);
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
        <Card className="p-3.5 sm:p-4 bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200/80 dark:border-emerald-500/20">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-800 dark:text-emerald-200">
            <div className="flex items-center gap-2 font-semibold">
              <Database className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
              <span>
                {language === "vi"
                  ? `Dữ liệu trực tiếp từ ${overview ? overview.database_dialect.toUpperCase() : "PostgreSQL"}`
                  : `Live metrics synchronized from ${overview ? overview.database_dialect.toUpperCase() : "PostgreSQL"}`}
              </span>
            </div>
            <Button variant="secondary" size="sm" onClick={loadData} disabled={isLoading}>
              {isLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>{t("refresh")}</span>
            </Button>
          </div>
        </Card>

        {error && (
          <Card className="p-4 bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-300">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              <Button variant="danger" size="sm" onClick={loadData}>
                {t("retry")}
              </Button>
            </div>
          </Card>
        )}

        {/* 1. Stat Indicator Cards */}
        {isLoading && !overview ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {[0, 1, 2, 3].map((idx) => (
              <Skeleton key={idx} className="h-32 rounded-3xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {statCards.map((card, idx) => (
              <StatCard
                key={idx}
                label={card.title}
                value={isLoading ? "..." : card.value}
                hint={`${card.badgeText} · ${card.subtext}`}
                icon={card.icon}
                tone={idx === 0 ? "dark" : idx === 1 ? "sage" : "default"}
              />
            ))}
          </div>
        )}

        {/* 2. Quick Access Hub to all 9 modules */}
        <div>
          <SectionHeader
            title={t("core_modules")}
            subtitle={
              language === "vi"
                ? "Truy cập nhanh vào các tính năng quản lý và phân quyền"
                : "Quick access to all management modules"
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {quickModules.map((item, idx) => {
              const ItemIcon = item.icon;
              return (
                <Link key={idx} href={item.href} className="group block min-w-0">
                  <Card className="h-full p-4 sm:p-5 hover:border-emerald-500/40 hover:shadow-md transition-all flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/60 flex items-center justify-center text-slate-700 dark:text-slate-300 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors shrink-0">
                        <ItemIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 text-sm truncate">
                          {item.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <StatusBadge tone="neutral">{item.count}</StatusBadge>
                      <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        </div>

        {/* 3. Live Audit Stream + Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
          <Card className="lg:col-span-2 min-w-0">
            <SectionHeader
              title={t("recent_audit_stream")}
              subtitle={
                language === "vi"
                  ? "Nhật ký thao tác quản trị mới nhất từ cơ sở dữ liệu"
                  : "Latest administrative actions recorded in PostgreSQL"
              }
              action={
                <Link
                  href="/admin/audit-logs"
                  className="inline-flex items-center px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold transition-colors"
                >
                  {language === "vi" ? "Xem tất cả" : "View all"}
                </Link>
              }
            />

            {recentLogs.length === 0 ? (
              <EmptyState
                icon={FileText}
                title={language === "vi" ? "Chưa có nhật ký thao tác nào." : "No audit logs recorded yet."}
              />
            ) : (
              <div className="space-y-2.5">
                {recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200/60 dark:border-slate-800/60 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          log.status_code >= 400 ? "bg-rose-500" : "bg-emerald-500"
                        }`}
                      />
                      <StatusBadge tone="info" className="font-mono">
                        {log.action}
                      </StatusBadge>
                      <span className="font-mono text-slate-700 dark:text-slate-300 truncate max-w-[220px] sm:max-w-none">
                        {log.path}
                      </span>
                      <StatusBadge tone={log.status_code >= 400 ? "danger" : "neutral"} className="font-mono">
                        HTTP {log.status_code}
                      </StatusBadge>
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
          </Card>

          {/* Quick Actions Panel */}
          <Card className="flex flex-col justify-between">
            <div>
              <SectionHeader
                title={t("quick_actions")}
                subtitle={
                  language === "vi"
                    ? "Thực hiện các tác vụ phổ biến với 1 nhấp chuột"
                    : "Perform routine admin tasks with one click"
                }
              />

              <div className="space-y-3">
                <Link
                  href="/admin/notifications"
                  className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200 transition-all font-semibold text-xs"
                >
                  <Send className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                  <span>{t("broadcast_btn")}</span>
                </Link>

                <Link
                  href="/admin/categories"
                  className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 transition-all font-medium text-xs"
                >
                  <PlusCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>{t("add_category_btn")}</span>
                </Link>

                <Link
                  href="/admin/users"
                  className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 transition-all font-medium text-xs"
                >
                  <UserPlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>{t("create_admin_acc")}</span>
                </Link>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleDownloadTransactionsCsv}
                  className="w-full justify-start p-3.5 rounded-2xl text-xs"
                >
                  <FileSpreadsheet className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span>
                    {language === "vi" ? "Xuất giao dịch CSV" : "Export Transactions CSV"}
                  </span>
                </Button>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                {language === "vi"
                  ? "Hỗ trợ kỹ thuật: Liên hệ đội ngũ DevOps hạ tầng Budgetly"
                  : "Technical Support: Contact Budgetly Infrastructure Team"}
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

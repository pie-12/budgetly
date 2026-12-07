"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import CategoryIcon from "@/components/common/CategoryIcon";
import ResponsiveModal from "@/components/common/ResponsiveModal";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";
import { api, ApiAdminBudget, getErrorMessage, toNumber } from "@/services/api";
import {
  CheckCircle2,
  Settings,
  Send,
  Search,
  RefreshCw,
  AlertCircle,
  Loader2,
  PiggyBank,
  AlertTriangle,
  ShieldCheck,
  Flame,
} from "lucide-react";

type StatusFilter = "ALL" | "Exceeded" | "Warning" | "Normal";

export default function AdminBudgetsPage() {
  const { language, t } = useLanguage();
  const [budgets, setBudgets] = useState<ApiAdminBudget[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [freeTierLimit, setFreeTierLimit] = useState<number>(15000000);
  const [premiumTierLimit, setPremiumTierLimit] = useState<number>(100000000);
  const [isSavingLimits, setIsSavingLimits] = useState(false);
  const [limitsError, setLimitsError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [monthFilter, setMonthFilter] = useState<string>("ALL");

  const [nudgeTarget, setNudgeTarget] = useState<ApiAdminBudget | null>(null);
  const [nudgeTitle, setNudgeTitle] = useState("");
  const [nudgeMessage, setNudgeMessage] = useState("");
  const [isSendingNudge, setIsSendingNudge] = useState(false);
  const [nudgeError, setNudgeError] = useState<string | null>(null);
  const [nudgedIds, setNudgedIds] = useState<Record<string, boolean>>({});

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showNotification = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadData = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.getAdminBudgets({ page_size: 200 }),
      api.getAdminBudgetTierLimits(),
    ])
      .then(([budgetsRes, limitsRes]) => {
        if (cancelled) return;
        setBudgets(budgetsRes.data);
        setFreeTierLimit(limitsRes.data.free_tier_limit);
        setPremiumTierLimit(limitsRes.data.premium_tier_limit);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            getErrorMessage(
              err,
              language === "vi"
                ? "Không thể tải dữ liệu ngân sách hệ thống từ PostgreSQL."
                : "Could not load system budget monitoring data."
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

  const monthOptions = useMemo(() => {
    const months = Array.from(new Set(budgets.map((item) => item.month_year)));
    months.sort((a, b) => b.localeCompare(a));
    return months;
  }, [budgets]);

  const summary = useMemo(() => {
    let exceeded = 0;
    let warning = 0;
    let normal = 0;
    for (const item of budgets) {
      if (item.status === "Exceeded") exceeded += 1;
      else if (item.status === "Warning") warning += 1;
      else normal += 1;
    }
    return { total: budgets.length, exceeded, warning, normal };
  }, [budgets]);

  const filteredBudgets = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return budgets.filter((item) => {
      if (monthFilter !== "ALL" && item.month_year !== monthFilter) return false;
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (needle) {
        const owner = (item.user_name || "").toLowerCase();
        const email = item.user_email.toLowerCase();
        const cat = formatCategoryName(item.category_name, language).toLowerCase();
        const rawCat = item.category_name.toLowerCase();
        if (
          !owner.includes(needle) &&
          !email.includes(needle) &&
          !cat.includes(needle) &&
          !rawCat.includes(needle)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [budgets, monthFilter, statusFilter, search, language]);

  const handleSaveTierLimits = async (e: React.FormEvent) => {
    e.preventDefault();
    setLimitsError(null);

    if (!Number.isFinite(freeTierLimit) || freeTierLimit <= 0 || !Number.isFinite(premiumTierLimit) || premiumTierLimit <= 0) {
      setLimitsError(
        language === "vi"
          ? "Hạn mức gói Free và Premium phải là số dương lớn hơn 0."
          : "Free and Premium tier caps must be positive numbers."
      );
      return;
    }

    setIsSavingLimits(true);
    try {
      const res = await api.updateAdminBudgetTierLimits({
        free_tier_limit: Math.round(freeTierLimit),
        premium_tier_limit: Math.round(premiumTierLimit),
      });
      setFreeTierLimit(res.data.free_tier_limit);
      setPremiumTierLimit(res.data.premium_tier_limit);
      showNotification(
        language === "vi"
          ? "Đã lưu cấu hình trần ngân sách theo gói vào cơ sở dữ liệu."
          : "Saved tier budget limits to database."
      );
    } catch (err) {
      setLimitsError(
        getErrorMessage(
          err,
          language === "vi"
            ? "Không thể lưu cấu hình hạn mức."
            : "Could not save tier budget limits."
        )
      );
    } finally {
      setIsSavingLimits(false);
    }
  };

  const openNudgeModal = (item: ApiAdminBudget) => {
    const localizedCat = formatCategoryName(item.category_name, language);
    const spent = toNumber(item.spent_amount).toLocaleString("vi-VN");
    const allocated = toNumber(item.allocated_amount).toLocaleString("vi-VN");
    setNudgeTarget(item);
    setNudgeError(null);
    if (language === "vi") {
      setNudgeTitle(`Nhắc nhở ngân sách: ${localizedCat} (${item.month_year})`);
      setNudgeMessage(
        `Ngân sách "${localizedCat}" tháng ${item.month_year} của bạn đã đạt ${item.percentage_used}% (${spent} ₫ / ${allocated} ₫). Vui lòng kiểm tra và điều chỉnh chi tiêu hợp lý.`
      );
    } else {
      setNudgeTitle(`Budget alert: ${localizedCat} (${item.month_year})`);
      setNudgeMessage(
        `Your "${localizedCat}" budget for ${item.month_year} is at ${item.percentage_used}% (${spent} ₫ / ${allocated} ₫). Please review your spending plan.`
      );
    }
  };

  const handleConfirmSendNudge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nudgeTarget) return;
    setIsSendingNudge(true);
    setNudgeError(null);
    try {
      await api.sendAdminBudgetNudge(nudgeTarget.id, {
        title: nudgeTitle.trim() || undefined,
        message: nudgeMessage.trim() || undefined,
      });
      setNudgedIds((prev) => ({ ...prev, [nudgeTarget.id]: true }));
      const targetEmail = nudgeTarget.user_email;
      setNudgeTarget(null);
      showNotification(
        language === "vi"
          ? `Đã gửi thông báo nhắc nhở thực tới hộp thư của ${targetEmail}`
          : `Delivered budget alert to ${targetEmail}'s notification inbox`
      );
    } catch (err) {
      setNudgeError(
        getErrorMessage(
          err,
          language === "vi"
            ? "Không thể gửi thông báo nhắc nhở."
            : "Failed to deliver budget nudge."
        )
      );
    } finally {
      setIsSendingNudge(false);
    }
  };

  const renderStatusBadge = (status: string) => {
    const badgeClass =
      status === "Exceeded"
        ? "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/30"
        : status === "Warning"
        ? "bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-500/30"
        : "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20";
    const label =
      status === "Exceeded"
        ? language === "vi"
          ? "Vượt mức"
          : "Exceeded"
        : status === "Warning"
        ? t("warning")
        : language === "vi"
        ? "An toàn"
        : "Normal";

    return (
      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${badgeClass}`}>
        {label}
      </span>
    );
  };

  const getProgressColor = (pct: number) =>
    pct >= 100 ? "bg-rose-500" : pct >= 85 ? "bg-amber-500" : "bg-emerald-500";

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
            ? "Giám sát người dùng vượt hạn mức chi tiêu theo thời gian thực và cấu hình trần gói tài khoản"
            : "Monitor real-time spending threshold overruns and configure account tier caps"
        }
      />

      <div className="p-3.5 sm:p-6 lg:p-8 space-y-5 sm:space-y-6 max-w-7xl mx-auto">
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
              onClick={loadData}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer"
            >
              {t("retry")}
            </button>
          </div>
        )}

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {language === "vi" ? "Tổng ngân sách" : "Monitored"}
              </p>
              <PiggyBank className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {summary.total}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {language === "vi" ? "Vượt mức (≥100%)" : "Exceeded"}
              </p>
              <Flame className="w-4 h-4 text-rose-500" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
              {summary.exceeded}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {language === "vi" ? "Cảnh báo (≥85%)" : "Warning (≥85%)"}
              </p>
              <AlertTriangle className="w-4 h-4 text-amber-500" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
              {summary.warning}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {language === "vi" ? "Trong mức (<85%)" : "Normal (<85%)"}
              </p>
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {summary.normal}
            </p>
          </div>
        </div>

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
                  ? "Lưu trực tiếp cấu hình giới hạn ngân sách tối đa cho gói Free và Premium vào PostgreSQL"
                  : "Persist maximum monthly budget tier limits for Free and Premium accounts"}
              </p>
            </div>
          </div>

          {limitsError && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
              {limitsError}
            </div>
          )}

          <form onSubmit={handleSaveTierLimits} className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {language === "vi" ? "Gói miễn phí (Free tier)" : "Free Tier - Monthly Cap"}
              </label>
              <div className="relative">
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={freeTierLimit}
                  onChange={(e) => setFreeTierLimit(Number(e.target.value))}
                  className="w-full min-h-[42px] px-3.5 pr-12 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 font-mono focus:outline-none focus:border-emerald-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 font-bold">
                  VND
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                {(Number.isFinite(freeTierLimit) ? freeTierLimit : 0).toLocaleString("vi-VN")} ₫
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {language === "vi" ? "Gói nâng cao (Premium tier)" : "Premium Tier - Monthly Cap"}
              </label>
              <div className="relative">
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={premiumTierLimit}
                  onChange={(e) => setPremiumTierLimit(Number(e.target.value))}
                  className="w-full min-h-[42px] px-3.5 pr-12 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 font-mono focus:outline-none focus:border-emerald-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 font-bold">
                  VND
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                {(Number.isFinite(premiumTierLimit) ? premiumTierLimit : 0).toLocaleString("vi-VN")} ₫
              </p>
            </div>

            <div className="flex items-start md:items-end md:pb-5">
              <button
                type="submit"
                disabled={isSavingLimits || isLoading}
                className="w-full min-h-[42px] py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-2"
              >
                {isSavingLimits && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {language === "vi" ? "Lưu cấu hình hạn mức" : "Save Tier Limits"}
                </span>
              </button>
            </div>
          </form>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4 shadow-xs">
          <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  language === "vi"
                    ? "Tìm theo tên, email người dùng hoặc danh mục..."
                    : "Search by user name, email, or category..."
                }
                className="w-full min-h-[40px] pl-10 pr-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              aria-label={language === "vi" ? "Lọc theo tháng" : "Filter by month"}
              className="min-h-[40px] px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="ALL">
                {language === "vi" ? "Tất cả các tháng" : "All months"}
              </option>
              {monthOptions.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: "ALL", labelVi: "Tất cả", labelEn: "All" },
                { key: "Exceeded", labelVi: "Vượt mức", labelEn: "Exceeded" },
                { key: "Warning", labelVi: "Cảnh báo", labelEn: "Warning" },
                { key: "Normal", labelVi: "An toàn", labelEn: "Normal" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setStatusFilter(opt.key)}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                  statusFilter === opt.key
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                    : "bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {language === "vi" ? opt.labelVi : opt.labelEn}
              </button>
            ))}

            <button
              type="button"
              onClick={loadData}
              disabled={isLoading}
              className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
              <span>{t("refresh")}</span>
            </button>
          </div>
        </div>

        {/* Loading Skeleton */}
        {isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-24 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : filteredBudgets.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-8 text-center">
            <PiggyBank className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
              {language === "vi"
                ? "Không có ngân sách nào khớp bộ lọc"
                : "No budgets match the current filters"}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {language === "vi"
                ? "Thử xóa bộ lọc hoặc chờ người dùng thiết lập ngân sách chi tiêu."
                : "Try clearing filters or wait for users to configure monthly budgets."}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Budget Cards (md:hidden) */}
            <div className="md:hidden space-y-3">
              {filteredBudgets.map((b) => {
                const spent = toNumber(b.spent_amount);
                const allocated = toNumber(b.allocated_amount);
                const ownerLabel = b.user_name || b.user_email.split("@")[0];
                const isNudged = Boolean(nudgedIds[b.id]);

                return (
                  <div
                    key={b.id}
                    className="p-4 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/20">
                          <CategoryIcon
                            name={b.category_name}
                            icon={b.category_icon || undefined}
                            className="w-4 h-4"
                          />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                              {formatCategoryName(b.category_name, language)}
                            </h4>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {b.month_year}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                            {ownerLabel} ·{" "}
                            <span className="text-slate-400">{b.user_email}</span>
                          </p>
                        </div>
                      </div>
                      {renderStatusBadge(b.status)}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs font-mono tabular-nums">
                        <span className="text-slate-500 dark:text-slate-400">
                          {spent.toLocaleString("vi-VN")} ₫ / {allocated.toLocaleString("vi-VN")} ₫
                        </span>
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          {b.percentage_used}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${getProgressColor(b.percentage_used)}`}
                          style={{ width: `${Math.min(b.percentage_used, 100)}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                        {b.user_role}
                      </span>
                      <button
                        type="button"
                        onClick={() => openNudgeModal(b)}
                        className="min-h-[38px] px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>
                          {isNudged
                            ? language === "vi"
                              ? "Gửi lại nhắc nhở"
                              : "Nudge Again"
                            : language === "vi"
                            ? "Nhắc nhở"
                            : "Send Nudge"}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop User Budget Health Monitor Table (hidden md:block) */}
            <div className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
              <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
                    {language === "vi"
                      ? "Giám sát cảnh báo ngân sách toàn hệ thống"
                      : "System-wide Budget Health Monitor"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {language === "vi"
                      ? `Đang hiển thị ${filteredBudgets.length} ngân sách đồng bộ trực tiếp từ PostgreSQL (cảnh báo từ ≥85%)`
                      : `Showing ${filteredBudgets.length} live budgets from PostgreSQL (warning threshold ≥85%)`}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                  <thead className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-6 py-4">{language === "vi" ? "Người dùng" : "User"}</th>
                      <th className="px-6 py-4">{language === "vi" ? "Danh mục & Tháng" : "Category & Month"}</th>
                      <th className="px-6 py-4">{language === "vi" ? "Hạn mức đặt" : "Budget Cap"}</th>
                      <th className="px-6 py-4">{language === "vi" ? "Đã chi tiêu" : "Spent"}</th>
                      <th className="px-6 py-4">{language === "vi" ? "Tỷ lệ đã dùng" : "Usage Rate"}</th>
                      <th className="px-6 py-4">{t("status")}</th>
                      <th className="px-6 py-4 text-right">{t("actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {filteredBudgets.map((b) => {
                      const spent = toNumber(b.spent_amount);
                      const allocated = toNumber(b.allocated_amount);
                      const ownerLabel = b.user_name || b.user_email.split("@")[0];
                      const isNudged = Boolean(nudgedIds[b.id]);

                      return (
                        <tr
                          key={b.id}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-900 dark:text-slate-200">
                                {ownerLabel}
                              </span>
                              <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                                {b.user_role}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 dark:text-slate-500">
                              {b.user_email}
                            </p>
                          </td>

                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/20">
                                <CategoryIcon
                                  name={b.category_name}
                                  icon={b.category_icon || undefined}
                                  className="w-4 h-4"
                                />
                              </span>
                              <div>
                                <p className="font-semibold text-slate-800 dark:text-slate-200">
                                  {formatCategoryName(b.category_name, language)}
                                </p>
                                <p className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                                  {b.month_year}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-6 py-4 font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                            {allocated.toLocaleString("vi-VN")} ₫
                          </td>

                          <td className="px-6 py-4 font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                            {spent.toLocaleString("vi-VN")} ₫
                          </td>

                          <td className="px-6 py-4">
                            <div className="w-36 space-y-1">
                              <div className="flex justify-between text-[10px] font-bold tabular-nums">
                                <span
                                  className={
                                    b.percentage_used >= 100
                                      ? "text-rose-600 dark:text-rose-400"
                                      : b.percentage_used >= 85
                                      ? "text-amber-600 dark:text-amber-400"
                                      : "text-emerald-600 dark:text-emerald-400"
                                  }
                                >
                                  {b.percentage_used}%
                                </span>
                              </div>
                              <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${getProgressColor(b.percentage_used)}`}
                                  style={{ width: `${Math.min(b.percentage_used, 100)}%` }}
                                />
                              </div>
                            </div>
                          </td>

                          <td className="px-6 py-4">{renderStatusBadge(b.status)}</td>

                          <td className="px-6 py-4 text-right">
                            <button
                              type="button"
                              onClick={() => openNudgeModal(b)}
                              className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 transition-all inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>
                                {isNudged
                                  ? language === "vi"
                                    ? "Đã nhắc"
                                    : "Nudged"
                                  : language === "vi"
                                  ? "Nhắc nhở"
                                  : "Nudge"}
                              </span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Targeted Nudge Modal */}
      <ResponsiveModal
        isOpen={Boolean(nudgeTarget)}
        disableClose={isSendingNudge}
        onClose={() => !isSendingNudge && setNudgeTarget(null)}
        title={
          language === "vi"
            ? "Gửi thông báo nhắc nhở ngân sách"
            : "Send Budget Warning Nudge"
        }
        subtitle={
          nudgeTarget
            ? language === "vi"
              ? `Gửi trực tiếp tới hộp thư thông báo của ${nudgeTarget.user_email}`
              : `Deliver directly to ${nudgeTarget.user_email}'s notification bell`
            : undefined
        }
      >
        <form onSubmit={handleConfirmSendNudge} className="space-y-4">
          {nudgeError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
              {nudgeError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {language === "vi" ? "Tiêu đề thông báo" : "Notification Title"}
            </label>
            <input
              type="text"
              required
              maxLength={150}
              value={nudgeTitle}
              onChange={(e) => setNudgeTitle(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {language === "vi" ? "Nội dung nhắc nhở" : "Message"}
            </label>
            <textarea
              rows={4}
              required
              value={nudgeMessage}
              onChange={(e) => setNudgeMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={isSendingNudge}
              onClick={() => setNudgeTarget(null)}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={isSendingNudge}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSendingNudge ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>
                {language === "vi" ? "Gửi nhắc nhở ngay" : "Deliver Nudge"}
              </span>
            </button>
          </div>
        </form>
      </ResponsiveModal>
    </div>
  );
}

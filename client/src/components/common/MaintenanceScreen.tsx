"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Wrench,
  RefreshCw,
  ArrowLeft,
  ShieldCheck,
  Sun,
  Moon,
  Globe,
  Clock,
  LogOut,
  LogIn,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { api } from "@/services/api";

interface MaintenanceScreenProps {
  customTitle?: string;
  customDescription?: string;
  estimatedEnd?: string;
}

export default function MaintenanceScreen({
  customTitle,
  customDescription,
  estimatedEnd,
}: MaintenanceScreenProps) {
  const router = useRouter();
  const { isAuthenticated, isAdmin, logout } = useAuth();
  const { language, toggleLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const [isChecking, setIsChecking] = useState(false);
  const [isSystemOnline, setIsSystemOnline] = useState<boolean | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getSystemStatus()
      .then((res) => {
        if (cancelled) return;
        setIsSystemOnline(!res.data.maintenance_mode);
      })
      .catch(() => {
        // Ignore initial background check errors
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCheckConnection = async () => {
    setIsChecking(true);
    setStatusMessage(null);
    try {
      const res = await api.getSystemStatus();
      if (!res.data.maintenance_mode) {
        setIsSystemOnline(true);
        setStatusMessage(
          language === "vi"
            ? `Hệ thống (${res.data.service} v${res.data.version}) đã hoạt động trở lại bình thường.`
            : `System (${res.data.service} v${res.data.version}) is back online.`
        );
        router.push("/");
      } else {
        setIsSystemOnline(false);
        setStatusMessage(
          language === "vi"
            ? "Hệ thống hiện vẫn đang trong chế độ bảo trì."
            : "System is currently in maintenance mode."
        );
      }
    } catch {
      setIsSystemOnline(false);
      setStatusMessage(
        language === "vi"
          ? "Không thể kết nối máy chủ hệ thống. Vui lòng thử lại sau."
          : "Unable to reach system server. Please try again shortly."
      );
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-200">
      {/* Top Bar */}
      <header className="w-full max-w-4xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 flex items-center justify-between">
        <Link
          href="/"
          className="min-h-[38px] inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t("back_to_user_app")}</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLanguage}
            aria-label="Switch Language"
            className="min-h-[38px] flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span className="uppercase">{language === "vi" ? "EN" : "VI"}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle Theme"
            className="min-w-[38px] min-h-[38px] flex items-center justify-center p-2 rounded-xl text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs cursor-pointer"
          >
            {theme === "dark" ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-indigo-600" />
            )}
          </button>
        </div>
      </header>

      {/* Centered Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 sm:p-10 text-center shadow-xl space-y-6">
          {/* Icon Illustration */}
          <div className="relative mx-auto w-20 h-20 rounded-3xl bg-gradient-to-tr from-emerald-500/15 to-amber-500/15 dark:from-emerald-500/20 dark:to-amber-500/20 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center">
            <Wrench className="w-9 h-9 text-emerald-600 dark:text-emerald-400" strokeWidth={1.8} />
            <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-xl bg-amber-100 dark:bg-amber-900/80 border border-amber-300 dark:border-amber-500/40 flex items-center justify-center text-amber-600 dark:text-amber-300 shadow-xs">
              <Clock className="w-3.5 h-3.5" />
            </span>
          </div>

          <div className="space-y-2.5">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
                isSystemOnline
                  ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30"
                  : "bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {isSystemOnline
                  ? language === "vi"
                    ? "Hệ thống đã sẵn sàng"
                    : "System Back Online"
                  : "Budgetly System Status"}
              </span>
            </span>

            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {customTitle || t("maintenance_title")}
            </h1>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {customDescription || t("maintenance_desc")}
            </p>

            {estimatedEnd && (
              <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 pt-1">
                {language === "vi" ? "Dự kiến hoàn tất:" : "Estimated completion:"} {estimatedEnd}
              </p>
            )}
          </div>

          {statusMessage && (
            <div className="px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
              {statusMessage}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleCheckConnection}
              disabled={isChecking}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs sm:text-sm font-bold shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
            >
              <RefreshCw className={`w-4 h-4 ${isChecking ? "animate-spin" : ""}`} />
              <span>{t("maintenance_retry")}</span>
            </button>

            <Link
              href="/admin/settings"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold border border-slate-200 dark:border-slate-700 transition-all flex items-center justify-center"
            >
              <span>{t("admin_nav_settings")}</span>
            </Link>

            {isAuthenticated && !isAdmin ? (
              <button
                type="button"
                onClick={logout}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold border border-slate-200 dark:border-slate-700 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{language === "vi" ? "Đổi tài khoản" : "Switch Account"}</span>
              </button>
            ) : !isAuthenticated ? (
              <Link
                href="/login"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold border border-slate-200 dark:border-slate-700 transition-all flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                <span>{t("login")}</span>
              </Link>
            ) : null}
          </div>
        </div>
      </main>
    </div>
  );
}

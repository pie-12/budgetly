"use client";

import { useState } from "react";
import { Search, RefreshCw, CheckCircle2, Sun, Moon, Globe, Menu } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { useLanguage } from "@/context/LanguageContext";
import { useAdminShell } from "@/components/admin/AdminShellContext";
import NotificationBell from "@/components/common/NotificationBell";

interface AdminHeaderProps {
  title?: string;
  subtitle?: string;
}

export default function AdminHeader({
  title,
  subtitle,
}: AdminHeaderProps) {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { language, toggleLanguage, t } = useLanguage();
  const { openMobileMenu } = useAdminShell();

  const defaultTitle = t("admin_dashboard_title");
  const defaultSubtitle = t("admin_dashboard_sub");

  const displayTitle = title || defaultTitle;
  const displaySubtitle = subtitle || defaultSubtitle;

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);
    }, 800);
  };

  return (
    <header className="sticky top-0 z-30 shrink-0 bg-slate-50/85 dark:bg-slate-950/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-3 sm:px-5 lg:px-8 py-3 sm:py-3.5 flex items-center justify-between gap-2 transition-colors duration-200">
      {/* Title & Subtitle */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={openMobileMenu}
          aria-label="Open admin menu"
          className="md:hidden min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:text-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700/80 transition-colors cursor-pointer shrink-0"
        >
          <Menu className="w-4 h-4" strokeWidth={2} />
        </button>
        <div className="min-w-0">
          <h1 className="text-sm sm:text-lg lg:text-xl font-extrabold uppercase tracking-wide text-slate-900 dark:text-slate-100 truncate">
            {displayTitle}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate hidden lg:block">
            {displaySubtitle}
          </p>
        </div>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-1.5 sm:gap-2 lg:gap-3 shrink-0">
        {/* Global Search Bar */}
        <div className="relative w-44 lg:w-56 hidden xl:block">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" strokeWidth={1.8} />
          <input
            type="text"
            placeholder={t("search")}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
          />
        </div>

        {/* Language Switcher */}
        <button
          onClick={toggleLanguage}
          title={language === "vi" ? t("switch_lang_en") : t("switch_lang_vi")}
          className="min-w-[38px] min-h-[38px] sm:min-w-[60px] flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:text-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:hover:text-white border border-slate-200/80 dark:border-slate-700/80 transition-all duration-200 active:scale-95 cursor-pointer"
          aria-label="Switch Language"
        >
          <Globe className="hidden sm:block w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" strokeWidth={1.8} />
          <span className="uppercase text-[11px] font-extrabold tracking-wide leading-none">
            {language === "vi" ? "EN" : "VI"}
          </span>
        </button>

        {/* Theme Toggle */}
        <button
          onClick={toggleTheme}
          title={theme === "dark" ? t("switch_theme_light") : t("switch_theme_dark")}
          className="p-2 rounded-xl text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:text-slate-400 dark:bg-slate-800 dark:hover:text-slate-100 dark:hover:bg-slate-700/80 border border-slate-200/80 dark:border-slate-700/80 transition-all active:scale-95 cursor-pointer"
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4 text-amber-400" strokeWidth={1.8} />
          ) : (
            <Moon className="w-4 h-4 text-indigo-600" strokeWidth={1.8} />
          )}
        </button>

        {/* Refresh Action */}
        <button
          onClick={handleRefresh}
          disabled={isRefreshing}
          aria-label={t("refresh")}
          className="min-w-[38px] min-h-[38px] p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 dark:hover:text-white border border-slate-200 dark:border-slate-700/50 transition-all flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer"
          title={t("refresh")}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-indigo-500" : ""}`} strokeWidth={1.8} />
          <span className="hidden lg:inline">{t("refresh")}</span>
        </button>

        {/* System Notifications Quick Button */}
        <NotificationBell scope="admin" />

        {/* Admin Quick Profile Pill */}
        <div className="hidden lg:flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-xs shadow-emerald-500/50 animate-pulse"></span>
          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-500/20">
            {t("live")}
          </span>
        </div>
      </div>

      {/* Toast feedback */}
      {showToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40 rounded-2xl shadow-xl animate-fade-in text-xs font-bold">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span>{language === "vi" ? "Dữ liệu hệ thống đã được đồng bộ mới nhất!" : "System data synchronized successfully!"}</span>
        </div>
      )}
    </header>
  );
}

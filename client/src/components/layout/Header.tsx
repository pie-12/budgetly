"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useLanguage } from "@/context/LanguageContext";
import NotificationBell from "@/components/common/NotificationBell";
import { ScanLine, Plus, LogIn, LogOut, Sun, Moon, CalendarDays, Globe, Menu } from "lucide-react";

interface HeaderProps {
  title?: string;
  onOpenAddModal: () => void;
  onOpenOCRModal: () => void;
  onOpenMobileMenu?: () => void;
}

const ROUTE_TITLE_KEYS: Record<string, string> = {
  "/": "nav_dashboard",
  "/wallets": "nav_wallets",
  "/transactions": "nav_transactions",
  "/categories": "nav_categories",
  "/budgets": "nav_budgets",
  "/analytics": "nav_analytics",
  "/settings": "nav_settings",
};

export default function Header({
  title,
  onOpenAddModal,
  onOpenOCRModal,
  onOpenMobileMenu,
}: HeaderProps) {
  const pathname = usePathname();
  const { user, isAuthenticated, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { language, toggleLanguage, t } = useLanguage();

  const matchedKey =
    ROUTE_TITLE_KEYS[pathname] ||
    Object.entries(ROUTE_TITLE_KEYS).find(
      ([route]) => route !== "/" && pathname.startsWith(route)
    )?.[1] ||
    "nav_dashboard";
  const displayTitle = title || t(matchedKey);

  return (
    <header className="h-14 sm:h-16 bg-slate-50/85 dark:bg-slate-950/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-3 sm:px-8 flex items-center justify-between gap-2 sticky top-0 z-30 transition-colors duration-200">
      {/* Title / Context info */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open menu"
            className="md:hidden min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:text-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700/80 transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-4 h-4" strokeWidth={2} />
          </button>
        )}
        <h2 className="text-sm sm:text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight truncate">
          {displayTitle}
        </h2>
        <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 shrink-0">
          <CalendarDays className="w-3.5 h-3.5" strokeWidth={1.8} />
          <span>{language === "vi" ? "Năm 2026" : "Year 2026"}</span>
        </span>
      </div>

      {/* Header Actions */}
      <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
        {/* Language Switcher Button */}
        <button
          onClick={toggleLanguage}
          title={language === "vi" ? t("switch_lang_en") : t("switch_lang_vi")}
          className="min-h-[38px] flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:text-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:hover:text-white border border-slate-200/80 dark:border-slate-700/80 transition-all duration-200 active:scale-95 cursor-pointer"
          aria-label="Switch Language"
        >
          <Globe className="hidden sm:block w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" strokeWidth={1.8} />
          <span className="uppercase text-[11px] font-extrabold tracking-wide">
            {language === "vi" ? "EN" : "VI"}
          </span>
        </button>

        {/* Dark / Light Mode Toggle Button */}
        <button
          onClick={toggleTheme}
          title={theme === "dark" ? t("switch_theme_light") : t("switch_theme_dark")}
          className="min-w-[38px] min-h-[38px] flex items-center justify-center p-2 rounded-xl text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:text-slate-400 dark:bg-slate-800 dark:hover:text-slate-100 dark:hover:bg-slate-700/80 border border-slate-200/80 dark:border-slate-700/80 transition-all duration-200 active:scale-95 cursor-pointer"
          aria-label="Toggle Theme"
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4 text-amber-400 transition-transform duration-300 hover:rotate-45" strokeWidth={1.8} />
          ) : (
            <Moon className="w-4 h-4 text-indigo-600 transition-transform duration-300 hover:-rotate-12" strokeWidth={1.8} />
          )}
        </button>

        {/* Notifications Bell */}
        <NotificationBell scope="user" />

        {/* OCR Scan Button */}
        <button
          onClick={onOpenOCRModal}
          title={t("ocr_scan_btn")}
          aria-label={t("ocr_scan_btn")}
          className="min-w-[38px] min-h-[38px] flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:text-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:hover:text-white border border-slate-200/80 dark:border-slate-700/80 transition-all shadow-xs active:scale-95 cursor-pointer"
        >
          <ScanLine className="w-4 h-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.8} />
          <span className="hidden lg:inline">{t("ocr_scan_btn")}</span>
        </button>

        {/* Add Transaction Button (Desktop/Tablet - Mobile has center bottom nav CTA) */}
        <button
          onClick={onOpenAddModal}
          aria-label={t("add_tx_btn")}
          className="hidden sm:flex min-h-[38px] items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-all shadow-sm shadow-emerald-600/25 active:scale-95 cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={2} />
          <span className="hidden md:inline">{t("add_tx_btn")}</span>
        </button>

        {/* User Account / Auth status button */}
        <div className="pl-1.5 sm:pl-2 border-l border-slate-200 dark:border-slate-800 flex items-center gap-1.5 sm:gap-2">
          {isAuthenticated && user ? (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div
                title={user.email}
                className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white font-bold text-xs flex items-center justify-center shadow-xs shrink-0"
              >
                {user.full_name ? user.full_name.charAt(0).toUpperCase() : user.email.charAt(0).toUpperCase()}
              </div>
              <button
                onClick={logout}
                title={t("logout")}
                aria-label={t("logout")}
                className="hidden sm:flex min-w-[34px] min-h-[34px] items-center justify-center p-1.5 text-slate-500 hover:text-rose-500 rounded-lg transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.8} />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="min-h-[36px] flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" strokeWidth={1.8} />
              <span className="hidden sm:inline">{t("login")}</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

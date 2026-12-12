"use client";

import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import NotificationBell from "@/components/common/NotificationBell";
import { ScanLine, Plus, LogIn, LogOut, CalendarDays, Menu, Sparkles } from "lucide-react";

interface HeaderProps {
  title?: string;
  onOpenAddModal: () => void;
  onOpenOCRModal: () => void;
  onOpenAIModal?: () => void;
  onOpenMobileMenu?: () => void;
}

export default function Header({
  onOpenAddModal,
  onOpenOCRModal,
  onOpenAIModal,
  onOpenMobileMenu,
}: HeaderProps) {
  const { user, isAuthenticated, logout } = useAuth();
  const { language, t } = useLanguage();

  return (
    <header className="h-14 sm:h-16 shrink-0 bg-slate-50/85 dark:bg-slate-950/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-3 sm:px-8 flex items-center justify-between gap-2 sticky top-0 z-30 transition-colors duration-200">
      {/* Left: Mobile Menu Button + Desktop Year Badge */}
      <div className="flex items-center gap-2 min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open menu"
            className="md:hidden min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:text-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700/80 transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-4 h-4" strokeWidth={2} />
          </button>
        )}
        <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 shrink-0">
          <CalendarDays className="w-3.5 h-3.5" strokeWidth={1.8} />
          <span>{language === "vi" ? "Năm 2026" : "Year 2026"}</span>
        </span>
      </div>

      {/* Right: Prominent AI Smart Actions + Account Cluster (Notification Bell beside Avatar) */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {/* Prominent NLP Smart Input Button */}
        {onOpenAIModal && (
          <button
            type="button"
            onClick={onOpenAIModal}
            title={language === "vi" ? "Nhập liệu thông minh (NLP)" : "Smart NLP Input"}
            aria-label={language === "vi" ? "Nhập liệu thông minh NLP" : "Smart NLP Input"}
            className="min-h-[36px] sm:min-h-[38px] flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-extrabold uppercase tracking-wide bg-emerald-700 hover:bg-emerald-600 text-white border border-emerald-700 shadow-sm shadow-emerald-900/15 transition-all active:scale-95 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
            <span className="hidden lg:inline">
              {language === "vi" ? "Nhập nhanh NLP" : "AI NLP"}
            </span>
            <span className="lg:hidden">NLP</span>
          </button>
        )}

        {/* Prominent OCR Scan Button */}
        <button
          type="button"
          onClick={onOpenOCRModal}
          title={t("ocr_scan_btn")}
          aria-label={language === "vi" ? "Quét hóa đơn OCR" : "Scan Receipt OCR"}
          className="min-h-[36px] sm:min-h-[38px] flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-extrabold uppercase tracking-wide text-emerald-800 dark:text-emerald-200 bg-white hover:bg-emerald-50 dark:bg-slate-900 dark:hover:bg-emerald-500/15 border-2 border-emerald-600/70 dark:border-emerald-500/50 shadow-sm transition-all active:scale-95 cursor-pointer"
        >
          <ScanLine className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" strokeWidth={2.2} />
          <span className="hidden lg:inline">
            {language === "vi" ? "Quét OCR" : "Scan OCR"}
          </span>
          <span className="lg:hidden">OCR</span>
        </button>

        {/* Add Transaction Button (Desktop/Tablet - Mobile uses center bottom nav CTA) */}
        <button
          type="button"
          onClick={onOpenAddModal}
          aria-label={t("add_tx_btn")}
          className="hidden sm:flex min-h-[38px] items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wide bg-emerald-600 hover:bg-emerald-500 text-white transition-all shadow-sm shadow-emerald-600/25 active:scale-95 cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={2} />
          <span className="hidden md:inline">{t("add_tx_btn")}</span>
        </button>

        {/* Account Cluster: Notification Bell directly beside Avatar */}
        <div className="pl-1.5 sm:pl-2 border-l border-slate-200 dark:border-slate-800 flex items-center gap-1 sm:gap-1.5">
          {isAuthenticated && <NotificationBell scope="user" />}

          {isAuthenticated && user ? (
            <div className="flex items-center gap-1 sm:gap-1.5">
              <Link
                href="/settings"
                title={
                  language === "vi"
                    ? `${user.email} — Cài đặt & Hồ sơ`
                    : `${user.email} — Settings & Profile`
                }
                aria-label={t("nav_settings")}
                className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white font-bold text-xs flex items-center justify-center shadow-xs shrink-0 hover:ring-2 hover:ring-emerald-500/40 active:scale-95 transition-all cursor-pointer"
              >
                {user.full_name
                  ? user.full_name.charAt(0).toUpperCase()
                  : user.email.charAt(0).toUpperCase()}
              </Link>
              <button
                type="button"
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
              className="min-h-[36px] flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold uppercase tracking-wide dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors"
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

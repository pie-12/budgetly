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
    <header className="h-16 sm:h-[74px] shrink-0 bg-slate-50/85 dark:bg-slate-950/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-3.5 sm:px-8 flex items-center justify-between gap-2.5 sticky top-0 z-30 transition-colors duration-200">
      {/* Left: Mobile Menu Button + Desktop Year Badge */}
      <div className="flex items-center gap-2.5 min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open menu"
            className="md:hidden min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:text-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700/80 transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" strokeWidth={2} />
          </button>
        )}
        <span className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 shrink-0">
          <CalendarDays className="w-4 h-4" strokeWidth={1.8} />
          <span>{language === "vi" ? "Năm 2026" : "Year 2026"}</span>
        </span>
      </div>

      {/* Right: Prominent AI Smart Actions + Notifications / Account */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Prominent NLP Smart Input Button */}
        {onOpenAIModal && (
          <button
            type="button"
            onClick={onOpenAIModal}
            title={language === "vi" ? "Nhập liệu thông minh" : "Smart Input"}
            aria-label={language === "vi" ? "Nhập liệu thông minh" : "Smart Input"}
            className="min-h-[42px] sm:min-h-[44px] flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold uppercase tracking-wide bg-emerald-700 hover:bg-emerald-600 text-white border border-emerald-700 shadow-sm shadow-emerald-900/15 transition-all active:scale-95 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 shrink-0" strokeWidth={2.2} />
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
          className="min-h-[42px] sm:min-h-[44px] flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-200 bg-white hover:bg-emerald-50 dark:bg-slate-900 dark:hover:bg-emerald-500/15 border-2 border-emerald-600/70 dark:border-emerald-500/50 shadow-sm transition-all active:scale-95 cursor-pointer"
        >
          <ScanLine className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" strokeWidth={2.2} />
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
          className="hidden sm:flex min-h-[42px] sm:min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold uppercase tracking-wide bg-emerald-600 hover:bg-emerald-500 text-white transition-all shadow-sm shadow-emerald-600/25 active:scale-95 cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={2.2} />
          <span className="hidden md:inline">{t("add_tx_btn")}</span>
        </button>

        {/* Notification & Session Controls (without user avatar) */}
        <div className="pl-1.5 sm:pl-2.5 border-l border-slate-200 dark:border-slate-800 flex items-center gap-1.5">
          {isAuthenticated && <NotificationBell scope="user" />}

          {isAuthenticated && user ? (
            <button
              type="button"
              onClick={logout}
              title={t("logout")}
              aria-label={t("logout")}
              className="hidden sm:flex min-w-[42px] min-h-[42px] items-center justify-center p-2 text-slate-500 hover:text-rose-500 rounded-xl transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <LogOut className="w-4.5 h-4.5" strokeWidth={1.8} />
            </button>
          ) : (
            <Link
              href="/login"
              className="min-h-[42px] flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs sm:text-sm font-bold uppercase tracking-wide dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors"
            >
              <LogIn className="w-4 h-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.8} />
              <span className="hidden sm:inline">{t("login")}</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

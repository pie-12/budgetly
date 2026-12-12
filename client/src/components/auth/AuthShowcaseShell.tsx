"use client";

import type { ReactNode } from "react";
import { useTheme } from "@/context/ThemeContext";
import { useLanguage } from "@/context/LanguageContext";
import BrandLogo from "@/components/common/BrandLogo";
import Card from "@/components/ui/Card";
import {
  Sun,
  Moon,
  Globe,
  ShieldCheck,
  Sparkles,
  ScanLine,
  TrendingUp,
} from "lucide-react";

interface AuthShowcaseShellProps {
  mode: "login" | "register";
  mobileTitle: string;
  mobileSubtitle: ReactNode;
  cardTitle: string;
  cardSubtitle: string;
  footer: ReactNode;
  children: ReactNode;
}

/**
 * Shared Tr-Save Olive & Cream auth layout for /login and /register.
 * Renders a balanced Light/Dark showcase panel on desktop and a compact
 * zero-overflow card on mobile viewports.
 */
export default function AuthShowcaseShell({
  mode,
  mobileTitle,
  mobileSubtitle,
  cardTitle,
  cardSubtitle,
  footer,
  children,
}: AuthShowcaseShellProps) {
  const { theme, toggleTheme } = useTheme();
  const { language, toggleLanguage, t } = useLanguage();

  const featureHighlights = [
    {
      icon: Sparkles,
      title: language === "vi" ? "AI Smart Input & Giọng nói" : "AI Smart Input & Voice",
      desc:
        language === "vi"
          ? "Nhập tự nhiên “Ăn trưa 45k ví tiền mặt” để tự phân loại"
          : "Type or speak naturally for instant transaction categorization",
    },
    {
      icon: ScanLine,
      title: language === "vi" ? "Quét hóa đơn Gemini OCR" : "Gemini Vision Receipt OCR",
      desc:
        language === "vi"
          ? "Tự động đọc cửa hàng, ngày mua và tổng tiền từ ảnh"
          : "Extract merchant, date, and totals straight from receipt photos",
    },
    {
      icon: TrendingUp,
      title: language === "vi" ? "Ngân sách & Dự báo AI" : "Smart Budgets & Forecast",
      desc:
        language === "vi"
          ? "Cảnh báo chi tiêu bất thường Z-Score theo thời gian thực"
          : "Real-time spending pace alerts and Z-score anomaly detection",
    },
  ];

  const showcaseHeadline =
    mode === "login"
      ? language === "vi"
        ? "Kiểm soát dòng tiền thông minh, nhẹ nhàng mỗi ngày."
        : "Calm, intelligent personal finance powered by AI."
      : language === "vi"
      ? "Bắt đầu hành trình quản lý tài chính tinh gọn cùng AI."
      : "Start your calm, AI-assisted financial journey today.";

  const showcaseDesc =
    mode === "login"
      ? language === "vi"
        ? "Quản lý đa ví, nhập liệu tiếng Việt tự nhiên, quét hóa đơn tự động và theo dõi ngân sách trong một giao diện đồng bộ."
        : "Manage multi-currency wallets, capture expenses naturally, scan receipts with AI, and stay ahead of monthly budgets."
      : language === "vi"
      ? "Chỉ mất vài giây với Google hoặc Email để khởi tạo ngay ví tiền mặt và bộ danh mục thu chi tiêu chuẩn."
      : "Create your account in seconds with Google or Email and get a starter wallet with curated income/expense categories.";

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between py-4 sm:py-7 px-4 sm:px-6 lg:px-8 relative overflow-x-hidden font-sans transition-colors duration-200">
      {/* Ambient Tr-Save Olive & Cream decorative glows */}
      <div className="absolute -top-40 -left-32 w-96 h-96 bg-emerald-500/12 dark:bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-32 w-96 h-96 bg-amber-400/12 dark:bg-emerald-700/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Controls (Language & Theme) */}
      <header className="relative z-10 w-full max-w-5xl mx-auto flex items-center justify-end gap-2 pb-3 sm:pb-5">
        <button
          type="button"
          onClick={toggleLanguage}
          aria-label="Switch Language"
          className="min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 backdrop-blur-md shadow-xs cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span className="uppercase">{language === "vi" ? "EN" : "VI"}</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          title={theme === "dark" ? t("switch_theme_light") : t("switch_theme_dark")}
          aria-label="Toggle Theme"
          className="min-w-[38px] min-h-[38px] flex items-center justify-center p-2 rounded-xl bg-white/90 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white backdrop-blur-md shadow-xs transition-all active:scale-95 cursor-pointer"
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4 text-amber-400" strokeWidth={1.8} />
          ) : (
            <Moon className="w-4 h-4 text-indigo-600" strokeWidth={1.8} />
          )}
        </button>
      </header>

      {/* Main Responsive Split Container */}
      <main className="relative z-10 w-full max-w-5xl mx-auto my-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        {/* Desktop Editorial Brand Showcase (supports both Light Mode & Dark Mode) */}
        <section className="hidden lg:flex lg:col-span-6 flex-col justify-between rounded-[28px] bg-gradient-to-br from-emerald-50 via-white to-slate-100/90 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/60 text-slate-900 dark:text-slate-50 p-8 xl:p-9 border border-emerald-200/80 dark:border-slate-800/90 shadow-lg shadow-emerald-950/[0.04] dark:shadow-xl relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-emerald-400/20 dark:bg-emerald-500/20 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-amber-300/20 dark:bg-amber-400/10 blur-3xl pointer-events-none" />

          <div className="relative z-10 space-y-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <BrandLogo
                  size="lg"
                  className="ring-2 ring-emerald-500/15 dark:ring-white/15"
                />
                <div>
                  <span className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white block leading-none">
                    Budgetly
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-300 mt-1 block">
                    {t("app_subtitle")}
                  </span>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-emerald-100/90 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-200">
                AI Powered
              </span>
            </div>

            <div className="space-y-2.5 pt-1">
              <h1 className="text-3xl xl:text-[32px] font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.2]">
                {showcaseHeadline}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {showcaseDesc}
              </p>
            </div>

            <div className="space-y-3 pt-1">
              {featureHighlights.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/85 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/10 shadow-2xs backdrop-blur-xs transition-colors"
                  >
                    <div className="w-9 h-9 rounded-xl bg-emerald-100/90 dark:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-400/30 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shrink-0">
                      <Icon className="w-4 h-4" strokeWidth={2} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="relative z-10 pt-5 mt-6 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              {language === "vi"
                ? "Google OAuth 2.0 • 2FA TOTP • Cô lập dữ liệu"
                : "Google OAuth 2.0 • 2FA TOTP • Isolated user data"}
            </span>
          </div>
        </section>

        {/* Auth Form Column */}
        <section className="lg:col-span-6 w-full max-w-md mx-auto lg:max-w-none flex flex-col justify-center min-w-0">
          {/* Mobile / Tablet Compact Brand Header */}
          <div className="lg:hidden text-center mb-4">
            <BrandLogo size="lg" className="mb-2.5 shadow-lg shadow-emerald-900/15" />
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {mobileTitle}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {mobileSubtitle}
            </p>
          </div>

          <Card
            padded={false}
            className="p-5 sm:p-7 xl:p-8 shadow-xl relative h-full flex flex-col justify-between"
          >
            <div>
              {/* Desktop Card Heading */}
              <div className="hidden lg:block mb-5">
                <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {cardTitle}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  {cardSubtitle}
                </p>
              </div>

              {children}
            </div>

            {/* Footer Navigation */}
            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 text-center">
              {footer}
            </div>
          </Card>

          {/* Mobile Security Trust Badge */}
          <div className="mt-4 lg:hidden flex items-center justify-center gap-2 text-slate-400 dark:text-slate-500 text-[11px]">
            <ShieldCheck
              className="w-4 h-4 text-emerald-600 dark:text-emerald-500 shrink-0"
              strokeWidth={1.8}
            />
            <span>
              {language === "vi"
                ? "Bảo mật Google OAuth 2.0 & 2FA an toàn"
                : "Protected with Google OAuth 2.0 & 2FA"}
            </span>
          </div>
        </section>
      </main>

      {/* Subtle Bottom Spacer */}
      <div className="h-2 sm:h-3" aria-hidden="true" />
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import BrandLogo from "@/components/common/BrandLogo";
import UserAvatar from "@/components/common/UserAvatar";
import {
  LayoutDashboard,
  Wallet,
  ArrowLeftRight,
  Tags,
  Target,
  BarChart3,
  Settings,
  ShieldCheck,
  Sparkles,
  LogOut,
  LogIn,
  UserPlus,
  X,
} from "lucide-react";

interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export default function Sidebar({ mobileOpen = false, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { t } = useLanguage();

  const [prevMobileOpen, setPrevMobileOpen] = useState(mobileOpen);
  const [sheetRendered, setSheetRendered] = useState(mobileOpen);
  const [sheetClosing, setSheetClosing] = useState(false);

  if (mobileOpen !== prevMobileOpen) {
    setPrevMobileOpen(mobileOpen);
    if (mobileOpen) {
      setSheetRendered(true);
      setSheetClosing(false);
    } else if (sheetRendered) {
      setSheetClosing(true);
    }
  }

  useEffect(() => {
    if (!sheetClosing) return;
    const timer = window.setTimeout(() => {
      setSheetRendered(false);
      setSheetClosing(false);
    }, 230);
    return () => window.clearTimeout(timer);
  }, [sheetClosing]);

  const navItems = [
    {
      name: t("nav_dashboard"),
      href: "/",
      icon: LayoutDashboard,
      adminOnly: false,
    },
    {
      name: t("nav_wallets"),
      href: "/wallets",
      icon: Wallet,
      adminOnly: false,
    },
    {
      name: t("nav_transactions"),
      href: "/transactions",
      icon: ArrowLeftRight,
      adminOnly: false,
    },
    {
      name: t("nav_categories"),
      href: "/categories",
      icon: Tags,
      adminOnly: false,
    },
    {
      name: t("nav_budgets"),
      href: "/budgets",
      icon: Target,
      adminOnly: false,
    },
    {
      name: t("nav_analytics"),
      href: "/analytics",
      icon: BarChart3,
      adminOnly: false,
    },
    {
      name: t("nav_settings"),
      href: "/settings",
      icon: Settings,
      adminOnly: false,
    },
    {
      name: t("nav_admin"),
      href: "/admin",
      icon: ShieldCheck,
      adminOnly: true, // Only show for demo@budgetly.app and admin@budgetly.app
    },
  ];

  // Filter items based on admin status
  const visibleNavItems = navItems.filter((item) => !item.adminOnly || isAdmin);

  const userInitial = user?.full_name
    ? user.full_name.charAt(0).toUpperCase()
    : user?.email
    ? user.email.charAt(0).toUpperCase()
    : "U";

  const renderSidebarContent = (isMobileDrawer: boolean) => (
    <>
      <div className="flex-1 flex flex-col min-h-0">
        {/* Brand Logo */}
        <div className="h-16 flex items-center justify-between px-6 border-b border-slate-200/80 dark:border-white/10 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="md" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <div className="font-bold text-base uppercase tracking-wide text-slate-900 dark:text-white leading-none">
                  {t("app_name")}
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-white/10 dark:text-emerald-200 dark:border-white/10">
                  AI
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">{t("app_subtitle")}</p>
            </div>
          </div>

          {isMobileDrawer && onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label={t("close")}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Navigation Items */}
        <nav className="p-4 space-y-1 overflow-y-auto flex-1">
          <div className="px-3 pb-2 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            {t("main_menu")}
          </div>
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => {
                  if (isMobileDrawer) onCloseMobile?.();
                }}
                className={`group flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-xs sm:text-sm transition-all duration-200 ${
                  isActive
                    ? "bg-emerald-600 dark:bg-emerald-500 text-white font-semibold shadow-sm shadow-emerald-900/10"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/90 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10"
                }`}
              >
                <Icon
                  className={`w-4 h-4 transition-colors ${
                    isActive
                      ? "text-white"
                      : "text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white"
                  }`}
                  strokeWidth={isActive ? 2 : 1.75}
                />
                <span className="uppercase tracking-wide text-xs sm:text-[13px]">{item.name}</span>
                {item.adminOnly && (
                  <span
                    className={`ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase ${
                      isActive
                        ? "bg-white/20 text-white border-white/20"
                        : "bg-slate-100 text-slate-700 border-slate-200 dark:bg-white/10 dark:text-slate-200 dark:border-white/10"
                    }`}
                  >
                    Admin
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* AI Assistant Banner */}
      <div className="p-3.5 mx-3 mb-3 rounded-2xl bg-emerald-50/80 border border-emerald-200/80 dark:bg-white/5 dark:border-white/10">
        <div className="flex items-center gap-2 mb-1.5">
          <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-300" strokeWidth={1.8} />
          <span className="text-xs font-bold text-slate-900 dark:text-white">Budgetly Copilot</span>
        </div>
        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed mb-2.5">
          Tự động phân loại chi tiêu và dự báo tài chính theo thời gian thực.
        </p>
        <div className="flex items-center justify-between text-[10px] text-slate-700 dark:text-slate-300 font-medium bg-white/90 dark:bg-white/5 py-1.5 px-2.5 rounded-lg border border-emerald-200/70 dark:border-white/10">
          <span>AI Engine</span>
          <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse"></span>
            {t("active")}
          </span>
        </div>
      </div>

      {/* User Profile / Auth Footer */}
      <div className="p-3 border-t border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-black/20">
        {isAuthenticated && user ? (
          <div className="flex items-center justify-between gap-3 p-2 rounded-xl bg-white dark:bg-white/5 border border-slate-200/80 dark:border-white/10 shadow-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <UserAvatar
                src={user.avatar_url}
                name={user.full_name}
                email={user.email}
                fallbackText={userInitial}
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {user.full_name || "User"}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{user.email}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              title={t("logout")}
              className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-white/10 rounded-lg transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.8} />
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <Link
              href="/login"
              onClick={() => {
                if (isMobileDrawer) onCloseMobile?.();
              }}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wide shadow-xs transition-all"
            >
              <LogIn className="w-3.5 h-3.5" strokeWidth={1.8} />
              <span>{t("login")}</span>
            </Link>
            <Link
              href="/register"
              onClick={() => {
                if (isMobileDrawer) onCloseMobile?.();
              }}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold uppercase tracking-wide border border-slate-200 dark:border-slate-700/60 transition-all"
            >
              <UserPlus className="w-3.5 h-3.5" strokeWidth={1.8} />
              <span>{t("register")}</span>
            </Link>
          </div>
        )}
      </div>
    </>
  );

  return (
    <>
      {/* Desktop Sidebar (PC layout) */}
      <aside
        data-shell-sidebar
        className="w-64 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-r border-slate-200/80 dark:border-slate-800 flex-col justify-between hidden md:flex md:z-30 shrink-0 sticky top-0 h-screen overflow-y-auto transition-colors duration-200"
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Grid Navigation Sheet */}
      {sheetRendered && (
        <div className="fixed inset-0 z-50 flex items-end md:hidden">
          <div
            className={`fixed inset-0 bg-black/60 backdrop-blur-xs ${
              sheetClosing ? "animate-out fade-out" : "animate-in fade-in"
            }`}
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            data-shell-sidebar
            aria-label={t("main_menu")}
            className={`relative z-10 w-full max-h-[85vh] bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-t-3xl border-t border-slate-200/80 dark:border-white/10 flex flex-col shadow-2xl pb-[env(safe-area-inset-bottom)] overflow-hidden ${
              sheetClosing ? "animate-out slide-out-to-bottom" : "animate-in slide-in-from-bottom"
            }`}
          >
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/20 mx-auto mt-2.5 shrink-0" />

            {/* Compact Mobile Header */}
            <div className="px-5 py-3.5 flex items-center justify-between border-b border-slate-200/80 dark:border-white/10 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandLogo size="sm" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-sm uppercase tracking-wide text-slate-900 dark:text-white leading-none">
                      {t("app_name")}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-white/10 dark:text-emerald-200 dark:border-white/10">
                      AI
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">{t("main_menu")}</p>
                </div>
              </div>

              {onCloseMobile && (
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label={t("close")}
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 dark:bg-white/5 dark:hover:bg-white/10 dark:text-slate-300 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Grid Menu */}
            <nav className="p-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {visibleNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => onCloseMobile?.()}
                      className={`relative flex flex-col items-center justify-center text-center gap-2 p-3.5 min-h-[90px] rounded-2xl border transition-all active:scale-[0.98] ${
                        isActive
                          ? "bg-emerald-600 dark:bg-emerald-500 text-white border-emerald-500 dark:border-emerald-400/60 shadow-md"
                          : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200/80 dark:bg-white/5 dark:hover:bg-white/10 dark:text-slate-200 dark:border-white/10"
                      }`}
                    >
                      {item.adminOnly && (
                        <span
                          className={`absolute top-2 right-2 text-[9px] font-bold px-1.5 py-0.5 rounded-full border uppercase ${
                            isActive
                              ? "bg-black/20 text-white border-white/20"
                              : "bg-white text-emerald-700 border-emerald-200 dark:bg-black/25 dark:text-emerald-200 dark:border-white/10"
                          }`}
                        >
                          Admin
                        </span>
                      )}
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          isActive
                            ? "bg-white/20 text-white"
                            : "bg-emerald-50 text-emerald-700 dark:bg-white/10 dark:text-emerald-300"
                        }`}
                      >
                        <Icon className="w-5 h-5" strokeWidth={isActive ? 2.2 : 1.8} />
                      </div>
                      <span className="text-[11px] font-bold uppercase tracking-wide leading-tight line-clamp-2">
                        {item.name}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </nav>

            {/* Auth / User Profile Footer */}
            <div className="px-4 py-3 border-t border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-black/20 shrink-0">
              {isAuthenticated && user ? (
                <div className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-white dark:bg-white/5 border border-slate-200/80 dark:border-white/10">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatar
                      src={user.avatar_url}
                      name={user.full_name}
                      email={user.email}
                      fallbackText={userInitial}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {user.full_name || "User"}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{user.email}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onCloseMobile?.();
                      logout();
                    }}
                    title={t("logout")}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-300 dark:hover:text-rose-400 dark:hover:bg-white/10 rounded-xl transition-colors shrink-0 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" strokeWidth={1.8} />
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    href="/login"
                    onClick={() => onCloseMobile?.()}
                    className="min-h-[42px] flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wide"
                  >
                    <LogIn className="w-3.5 h-3.5" strokeWidth={1.8} />
                    <span>{t("login")}</span>
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => onCloseMobile?.()}
                    className="min-h-[42px] flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 dark:bg-white/10 dark:hover:bg-white/15 dark:text-slate-100 text-xs font-semibold uppercase tracking-wide dark:border-white/10"
                  >
                    <UserPlus className="w-3.5 h-3.5" strokeWidth={1.8} />
                    <span>{t("register")}</span>
                  </Link>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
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
        <div className="h-16 flex items-center justify-between px-6 border-b border-slate-200/80 dark:border-slate-800 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center shadow-sm shadow-emerald-500/20 text-white font-extrabold text-lg shrink-0">
              B
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="font-bold text-base tracking-tight text-slate-900 dark:text-white leading-none">
                  {t("app_name")}
                </h1>
                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60">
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
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-xs sm:text-sm transition-all duration-200 ${
                  isActive
                    ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 font-semibold shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800/60"
                }`}
              >
                <Icon
                  className={`w-4 h-4 transition-colors ${
                    isActive ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400 dark:text-slate-500"
                  }`}
                  strokeWidth={isActive ? 2 : 1.75}
                />
                <span>{item.name}</span>
                {item.adminOnly && (
                  <span className="ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 uppercase">
                    Admin
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* AI Assistant Banner */}
      <div className="p-3.5 mx-3 mb-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center gap-2 mb-1.5">
          <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.8} />
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Budgetly Copilot</span>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed mb-2.5">
          Tự động phân loại chi tiêu và dự báo tài chính theo thời gian thực.
        </p>
        <div className="flex items-center justify-between text-[10px] text-slate-600 dark:text-slate-300 font-medium bg-white dark:bg-slate-950/70 py-1.5 px-2.5 rounded-lg border border-slate-200/70 dark:border-slate-800">
          <span>AI Engine</span>
          <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            {t("active")}
          </span>
        </div>
      </div>

      {/* User Profile / Auth Footer */}
      <div className="p-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40">
        {isAuthenticated && user ? (
          <div className="flex items-center justify-between gap-3 p-2 rounded-xl bg-white dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60 shadow-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                {userInitial}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                  {user.full_name || "User"}
                </p>
                <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              title={t("logout")}
              className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors shrink-0 cursor-pointer"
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
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-xs transition-all"
            >
              <LogIn className="w-3.5 h-3.5" strokeWidth={1.8} />
              <span>{t("login")}</span>
            </Link>
            <Link
              href="/register"
              onClick={() => {
                if (isMobileDrawer) onCloseMobile?.();
              }}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold border border-slate-200 dark:border-slate-700/60 transition-all"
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
      <aside className="w-64 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 flex-col justify-between hidden md:flex shrink-0 min-h-screen transition-colors duration-200">
        {renderSidebarContent(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 flex flex-col justify-between shadow-2xl animate-in slide-in-from-left duration-200">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}

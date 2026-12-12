"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useAdminShell } from "@/components/admin/AdminShellContext";
import { api } from "@/services/api";
import UserAvatar from "@/components/common/UserAvatar";
import {
  LayoutDashboard,
  Users,
  FolderKanban,
  Receipt,
  Target,
  BarChart3,
  Bell,
  ScrollText,
  ShieldCheck,
  Settings,
  ArrowLeft,
  Sparkles,
  ShieldAlert,
  X,
} from "lucide-react";

export default function AdminSidebar() {
  const pathname = usePathname();
  const { user, isAdmin } = useAuth();
  const { t } = useLanguage();
  const { mobileMenuOpen, closeMobileMenu } = useAdminShell();
  const [usersCount, setUsersCount] = useState<number | null>(null);
  const [flaggedCount, setFlaggedCount] = useState<number | null>(null);
  const [prevMobileOpen, setPrevMobileOpen] = useState(mobileMenuOpen);
  const [sheetRendered, setSheetRendered] = useState(mobileMenuOpen);
  const [sheetClosing, setSheetClosing] = useState(false);

  if (mobileMenuOpen !== prevMobileOpen) {
    setPrevMobileOpen(mobileMenuOpen);
    if (mobileMenuOpen) {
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

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    api
      .getAdminOverview()
      .then((res) => {
        if (!cancelled) {
          setUsersCount(res.data.users_total);
          setFlaggedCount(res.data.transactions_flagged);
        }
      })
      .catch(() => {
        api
          .getAdminUsers()
          .then((res) => {
            if (!cancelled) {
              setUsersCount(res.data?.length ?? 0);
            }
          })
          .catch(() => {
            // Omit badge when count cannot be loaded
          });
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, pathname]);

  const adminNavItems = [
    {
      name: t("admin_nav_dashboard"),
      href: "/admin",
      icon: LayoutDashboard,
    },
    {
      name: t("admin_nav_users"),
      href: "/admin/users",
      icon: Users,
      badge: usersCount !== null ? usersCount.toLocaleString("en-US") : undefined,
      badgeColor:
        "bg-blue-50 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400 border-blue-200 dark:border-blue-500/30",
    },
    {
      name: t("admin_nav_categories"),
      href: "/admin/categories",
      icon: FolderKanban,
    },
    {
      name: t("admin_nav_transactions"),
      href: "/admin/transactions",
      icon: Receipt,
      badge: flaggedCount !== null && flaggedCount > 0 ? String(flaggedCount) : undefined,
      badgeColor:
        "bg-rose-50 text-rose-700 dark:bg-rose-500/20 dark:text-rose-400 border-rose-200 dark:border-rose-500/30",
    },
    {
      name: t("admin_nav_budgets"),
      href: "/admin/budgets",
      icon: Target,
    },
    {
      name: t("admin_nav_reports"),
      href: "/admin/reports",
      icon: BarChart3,
    },
    {
      name: t("admin_nav_notifications"),
      href: "/admin/notifications",
      icon: Bell,
    },
    {
      name: t("admin_nav_audit"),
      href: "/admin/audit-logs",
      icon: ScrollText,
    },
    {
      name: t("admin_nav_roles"),
      href: "/admin/roles",
      icon: ShieldCheck,
    },
    {
      name: t("admin_nav_settings"),
      href: "/admin/settings",
      icon: Settings,
    },
  ];

  const renderSidebarContent = (isMobileDrawer: boolean) => (
    <>
      {/* Brand Header */}
      <div className="p-5 flex items-center justify-between border-b border-slate-200/80 dark:border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 dark:bg-emerald-500 flex items-center justify-center text-white font-black text-xl shadow-md shadow-emerald-900/15 shrink-0">
            <ShieldAlert className="w-5 h-5" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="font-bold text-base uppercase tracking-wider text-slate-900 dark:text-white">
                Budgetly
              </h1>
              <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-white/10 dark:text-emerald-200 dark:border-white/10">
                Admin
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse"></span>
              {t("admin_portal")}
            </p>
          </div>
        </div>

        {isMobileDrawer && (
          <button
            type="button"
            onClick={closeMobileMenu}
            aria-label={t("close")}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
          {t("admin_portal")}
        </div>
        {adminNavItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => {
                if (isMobileDrawer) closeMobileMenu();
              }}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-all duration-200 group ${
                isActive
                  ? "bg-emerald-600 dark:bg-emerald-500 text-white font-semibold shadow-sm shadow-emerald-900/10"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/90 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10"
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon
                  className={`w-4 h-4 transition-colors ${
                    isActive
                      ? "text-white"
                      : "text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white"
                  }`}
                  strokeWidth={isActive ? 2 : 1.75}
                />
                <span className="uppercase tracking-wide text-xs">{item.name}</span>
              </div>
              {item.badge && item.badgeColor && (
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${item.badgeColor}`}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Exit to App & User Profile Footer */}
      <div className="p-3 border-t border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-black/20 space-y-2">
        <Link
          href="/"
          onClick={() => {
            if (isMobileDrawer) closeMobileMenu();
          }}
          className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-xl bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 hover:text-slate-900 dark:bg-white/5 dark:hover:bg-white/10 dark:text-slate-200 dark:hover:text-white transition-all border border-slate-200/80 dark:border-white/10 shadow-xs cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t("back_to_user_app")}</span>
        </Link>

        <div className="flex items-center gap-3 p-2 rounded-xl bg-white dark:bg-white/5 border border-slate-200/80 dark:border-white/10 shadow-xs">
          <UserAvatar
            src={user?.avatar_url}
            name={user?.full_name}
            email={user?.email}
            fallbackText={user?.email?.charAt(0).toUpperCase() || "A"}
            fallbackClassName="bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-white/10"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {user?.full_name || "Administrator"}
              </p>
              <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {user?.email || "admin@budgetly.app"}
            </p>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* Desktop Sidebar (PC layout) */}
      <aside
        data-shell-sidebar
        className="w-64 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hidden md:flex md:z-30 flex-col shrink-0 border-r border-slate-200/80 dark:border-slate-800 sticky top-0 h-screen overflow-y-auto transition-colors duration-200"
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
            onClick={closeMobileMenu}
            aria-hidden="true"
          />
          <aside
            data-shell-sidebar
            aria-label={t("admin_portal")}
            className={`relative z-10 w-full max-h-[85vh] bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-t-3xl border-t border-slate-200/80 dark:border-white/10 flex flex-col shadow-2xl pb-[env(safe-area-inset-bottom)] overflow-hidden ${
              sheetClosing ? "animate-out slide-out-to-bottom" : "animate-in slide-in-from-bottom"
            }`}
          >
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/20 mx-auto mt-2.5 shrink-0" />

            {/* Compact Mobile Admin Header */}
            <div className="px-5 py-3.5 flex items-center justify-between border-b border-slate-200/80 dark:border-white/10 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-emerald-600 dark:bg-emerald-500 flex items-center justify-center text-white font-black shrink-0">
                  <ShieldAlert className="w-4 h-4" strokeWidth={2} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-sm uppercase tracking-wider text-slate-900 dark:text-white leading-none">Budgetly</span>
                    <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-white/10 dark:text-emerald-200 dark:border-white/10">
                      Admin
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">{t("admin_portal")}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeMobileMenu}
                aria-label={t("close")}
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 dark:bg-white/5 dark:hover:bg-white/10 dark:text-slate-300 dark:hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Grid Admin Modules */}
            <nav className="p-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {adminNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.href === "/admin"
                      ? pathname === "/admin"
                      : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={closeMobileMenu}
                      className={`relative flex flex-col items-center justify-center text-center gap-2 p-3.5 min-h-[90px] rounded-2xl border transition-all active:scale-[0.98] ${
                        isActive
                          ? "bg-emerald-600 dark:bg-emerald-500 text-white border-emerald-500 dark:border-emerald-400/60 shadow-md"
                          : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200/80 dark:bg-white/5 dark:hover:bg-white/10 dark:text-slate-200 dark:border-white/10"
                      }`}
                    >
                      {item.badge && (
                        <span
                          className={`absolute top-2 right-2 text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${
                            isActive
                              ? "bg-black/20 text-white border-white/20"
                              : "bg-white text-emerald-700 border-emerald-200 dark:bg-black/30 dark:text-emerald-200 dark:border-white/10"
                          }`}
                        >
                          {item.badge}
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

            {/* Return to User App + Admin Profile */}
            <div className="px-4 py-3 border-t border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-black/20 flex items-center justify-between gap-2.5 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200 flex items-center justify-center font-bold text-xs dark:border-white/10 shrink-0">
                  {user?.email?.charAt(0).toUpperCase() || "A"}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {user?.full_name || "Administrator"}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {user?.email || "admin@budgetly.app"}
                  </p>
                </div>
              </div>

              <Link
                href="/"
                onClick={closeMobileMenu}
                className="min-h-[38px] shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 border border-slate-200/80 dark:bg-white/10 dark:hover:bg-white/15 dark:text-white dark:border-white/10"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t("back_to_user_app")}</span>
              </Link>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

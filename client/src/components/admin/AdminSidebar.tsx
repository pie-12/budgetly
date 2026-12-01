"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useAdminShell } from "@/components/admin/AdminShellContext";
import { api } from "@/services/api";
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
      <div className="p-5 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-500 flex items-center justify-center text-white font-black text-xl shadow-md shadow-indigo-500/20 shrink-0">
            <ShieldAlert className="w-5 h-5" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="font-bold text-base tracking-wide text-slate-900 dark:text-white">
                Budgetly
              </h1>
              <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/30">
                Admin
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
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
                  ? "bg-indigo-50 dark:bg-indigo-600/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/40 font-semibold shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800/60"
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon
                  className={`w-4 h-4 transition-colors ${
                    isActive
                      ? "text-indigo-600 dark:text-indigo-400"
                      : "text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-200"
                  }`}
                  strokeWidth={isActive ? 2 : 1.75}
                />
                <span>{item.name}</span>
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
      <div className="p-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 space-y-2">
        <Link
          href="/"
          onClick={() => {
            if (isMobileDrawer) closeMobileMenu();
          }}
          className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-xl bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-all border border-slate-200 dark:border-slate-700/50 shadow-xs cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t("back_to_user_app")}</span>
        </Link>

        <div className="flex items-center gap-3 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-400 flex items-center justify-center font-bold text-xs border border-indigo-200 dark:border-indigo-500/30 shrink-0">
            {user?.email?.charAt(0).toUpperCase() || "A"}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                {user?.full_name || "Administrator"}
              </p>
              <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              {user?.email || "admin@budgetly.app"}
            </p>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <>
      <aside className="w-64 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hidden md:flex flex-col shrink-0 border-r border-slate-200/80 dark:border-slate-800 min-h-screen sticky top-0 h-screen transition-colors duration-200">
        {renderSidebarContent(false)}
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={closeMobileMenu}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-r border-slate-200/80 dark:border-slate-800 flex flex-col shadow-2xl animate-in slide-in-from-left duration-200">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}

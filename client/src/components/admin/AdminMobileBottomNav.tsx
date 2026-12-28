"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";
import { useAdminShell } from "@/components/admin/AdminShellContext";
import {
  LayoutDashboard,
  Users,
  Receipt,
  ScrollText,
  LayoutGrid,
} from "lucide-react";

export default function AdminMobileBottomNav() {
  const pathname = usePathname();
  const { language, t } = useLanguage();
  const { openMobileMenu } = useAdminShell();

  const items = [
    {
      key: "dashboard",
      label: t("admin_nav_dashboard"),
      href: "/admin",
      icon: LayoutDashboard,
      active: pathname === "/admin",
    },
    {
      key: "users",
      label: t("admin_nav_users"),
      href: "/admin/users",
      icon: Users,
      active: pathname.startsWith("/admin/users"),
    },
    {
      key: "transactions",
      label: t("admin_nav_transactions"),
      href: "/admin/transactions",
      icon: Receipt,
      active: pathname.startsWith("/admin/transactions"),
    },
    {
      key: "audit",
      label: language === "vi" ? "Nhật ký" : "Audit",
      href: "/admin/audit-logs",
      icon: ScrollText,
      active: pathname.startsWith("/admin/audit-logs"),
    },
  ];

  const isOtherActive =
    pathname.startsWith("/admin/roles") ||
    pathname.startsWith("/admin/categories") ||
    pathname.startsWith("/admin/budgets") ||
    pathname.startsWith("/admin/reports") ||
    pathname.startsWith("/admin/notifications") ||
    pathname.startsWith("/admin/settings");

  return (
    <nav
      aria-label={language === "vi" ? "Điều hướng quản trị" : "Admin mobile navigation"}
      style={{ paddingBottom: "var(--mobile-nav-safe-bottom)" }}
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800 shadow-[0_-4px_20px_rgba(31,31,26,0.06)] dark:shadow-[0_-4px_20px_rgba(0,0,0,0.35)]"
    >
      <div
        style={{ height: "var(--mobile-nav-height)" }}
        className="grid grid-cols-5 items-center px-1"
      >
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.key}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 min-h-[56px] rounded-xl transition-colors font-bold ${
                item.active
                  ? "text-indigo-600 dark:text-indigo-400"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <Icon className="w-[21px] h-[21px]" strokeWidth={item.active ? 2.2 : 1.8} />
              <span className="text-[11px] uppercase font-bold leading-tight truncate max-w-full px-1">
                {item.label}
              </span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={openMobileMenu}
          aria-label={language === "vi" ? "Tất cả phân hệ" : "All admin modules"}
          className={`flex flex-col items-center justify-center gap-0.5 py-2 min-h-[56px] rounded-xl transition-colors font-bold cursor-pointer ${
            isOtherActive
              ? "text-indigo-600 dark:text-indigo-400"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
          }`}
        >
          <LayoutGrid className="w-[21px] h-[21px]" strokeWidth={isOtherActive ? 2.2 : 1.8} />
          <span className="text-[11px] uppercase font-bold leading-tight truncate max-w-full px-1">
            {language === "vi" ? "Phân hệ" : "Modules"}
          </span>
        </button>
      </div>
    </nav>
  );
}

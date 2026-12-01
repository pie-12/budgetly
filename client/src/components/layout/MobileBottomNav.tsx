"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Plus,
  Target,
  LayoutGrid,
} from "lucide-react";

interface MobileBottomNavProps {
  onOpenAddModal: () => void;
  onOpenMoreMenu: () => void;
}

export default function MobileBottomNav({
  onOpenAddModal,
  onOpenMoreMenu,
}: MobileBottomNavProps) {
  const pathname = usePathname();
  const { language, t } = useLanguage();

  const isMoreActive =
    pathname.startsWith("/wallets") ||
    pathname.startsWith("/categories") ||
    pathname.startsWith("/analytics") ||
    pathname.startsWith("/settings");

  const items = [
    {
      key: "home",
      label: language === "vi" ? "Tổng quan" : "Home",
      href: "/",
      icon: LayoutDashboard,
      active: pathname === "/",
    },
    {
      key: "transactions",
      label: t("nav_transactions"),
      href: "/transactions",
      icon: ArrowLeftRight,
      active: pathname.startsWith("/transactions"),
    },
  ];

  const rightItems = [
    {
      key: "budgets",
      label: t("nav_budgets"),
      href: "/budgets",
      icon: Target,
      active: pathname.startsWith("/budgets"),
    },
  ];

  return (
    <nav
      aria-label={language === "vi" ? "Điều hướng di động" : "Mobile navigation"}
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(31,31,26,0.06)] dark:shadow-[0_-4px_20px_rgba(0,0,0,0.35)]"
    >
      <div className="grid grid-cols-5 items-end h-16 px-1">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.key}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 min-h-[52px] rounded-xl transition-colors ${
                item.active
                  ? "text-emerald-600 dark:text-emerald-400 font-bold"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-medium"
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={item.active ? 2.2 : 1.8} />
              <span className="text-[10px] leading-tight truncate max-w-full px-1">
                {item.label}
              </span>
            </Link>
          );
        })}

        {/* Raised Center Add CTA (inspired by mobile expense tracker reference) */}
        <div className="flex flex-col items-center justify-end pb-1.5">
          <button
            type="button"
            onClick={onOpenAddModal}
            aria-label={t("add_tx_btn")}
            className="-mt-5 w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white shadow-lg shadow-emerald-600/30 border-4 border-white dark:border-slate-900 flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
          >
            <Plus className="w-6 h-6" strokeWidth={2.5} />
          </button>
          <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 mt-0.5 leading-tight">
            {language === "vi" ? "Ghi chép" : "Record"}
          </span>
        </div>

        {rightItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.key}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 min-h-[52px] rounded-xl transition-colors ${
                item.active
                  ? "text-emerald-600 dark:text-emerald-400 font-bold"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-medium"
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={item.active ? 2.2 : 1.8} />
              <span className="text-[10px] leading-tight truncate max-w-full px-1">
                {item.label}
              </span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={onOpenMoreMenu}
          aria-label={language === "vi" ? "Mở thêm tính năng" : "More menu"}
          className={`flex flex-col items-center justify-center gap-0.5 py-2 min-h-[52px] rounded-xl transition-colors cursor-pointer ${
            isMoreActive
              ? "text-emerald-600 dark:text-emerald-400 font-bold"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-medium"
          }`}
        >
          <LayoutGrid className="w-5 h-5" strokeWidth={isMoreActive ? 2.2 : 1.8} />
          <span className="text-[10px] leading-tight truncate max-w-full px-1">
            {language === "vi" ? "Tiện ích" : "More"}
          </span>
        </button>
      </div>
    </nav>
  );
}

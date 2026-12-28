"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Plus,
  Target,
  BarChart3,
} from "lucide-react";

interface MobileBottomNavProps {
  onOpenAddModal: () => void;
}

export default function MobileBottomNav({
  onOpenAddModal,
}: MobileBottomNavProps) {
  const pathname = usePathname();
  const { language, t } = useLanguage();
  const navRef = useRef<HTMLElement | null>(null);

  // Sync actual rendered nav bar height (including device-specific safe-area & curved bump)
  // so main content bottom padding adapts to screen aspect ratio and resolution cleanly.
  useEffect(() => {
    const el = navRef.current;
    if (!el || typeof window === "undefined") return;

    const updateMetrics = () => {
      const rect = el.getBoundingClientRect();
      if (rect.height <= 0) return;
      const root = document.documentElement;
      const ratio = window.innerHeight / Math.max(1, window.innerWidth);
      const extraBumpMargin = ratio >= 1.9 ? 26 : 24;
      root.style.setProperty("--mobile-nav-total", `${Math.ceil(rect.height)}px`);
      root.style.setProperty(
        "--mobile-nav-clearance",
        `${Math.ceil(rect.height + extraBumpMargin)}px`
      );
    };

    updateMetrics();
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateMetrics) : null;
    observer?.observe(el);
    window.addEventListener("resize", updateMetrics);
    window.visualViewport?.addEventListener("resize", updateMetrics);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateMetrics);
      window.visualViewport?.removeEventListener("resize", updateMetrics);
    };
  }, []);

  const leftItems = [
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
    {
      key: "reports",
      label: language === "vi" ? "Báo cáo" : "Reports",
      href: "/analytics",
      icon: BarChart3,
      active: pathname.startsWith("/analytics"),
    },
  ];

  return (
    <nav
      ref={navRef}
      aria-label={language === "vi" ? "Điều hướng di động" : "Mobile navigation"}
      style={{ paddingBottom: "var(--mobile-nav-safe-bottom)" }}
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-slate-50 dark:bg-slate-950 border-t border-slate-200/90 dark:border-slate-800 shadow-[0_-4px_20px_rgba(31,31,26,0.06)] dark:shadow-[0_-4px_20px_rgba(0,0,0,0.35)]"
    >
      {/* Curved upward arch cradling the center GHI CHÉP button */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-[21px] left-1/2 -translate-x-1/2 w-[120px] h-[23px] [filter:drop-shadow(0_-3px_6px_rgba(31,31,26,0.05))] dark:[filter:drop-shadow(0_-3px_6px_rgba(0,0,0,0.3))]"
      >
        <svg
          viewBox="0 0 116 22"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full block"
        >
          <path
            d="M 0 22 L 0 20.5 C 18 20.5 26 19.5 35 10.5 C 42 3.5 49 1.5 58 1.5 C 67 1.5 74 3.5 81 10.5 C 90 19.5 98 20.5 116 20.5 L 116 22 Z"
            className="fill-slate-50 dark:fill-slate-950"
          />
          <path
            d="M 0 20.5 C 18 20.5 26 19.5 35 10.5 C 42 3.5 49 1.5 58 1.5 C 67 1.5 74 3.5 81 10.5 C 90 19.5 98 20.5 116 20.5"
            strokeWidth="1"
            className="stroke-slate-200/90 dark:stroke-slate-800"
          />
        </svg>
      </div>

      <div
        style={{ height: "var(--mobile-nav-height)" }}
        className="relative z-10 grid grid-cols-[1fr_1fr_1.15fr_1fr_1fr] items-end px-1"
      >
        {leftItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.key}
              href={item.href}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[52px] rounded-xl transition-colors font-bold ${
                item.active
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <Icon className="w-[21px] h-[21px]" strokeWidth={item.active ? 2.2 : 1.8} />
              <span className="text-[10.5px] uppercase font-bold tracking-wide leading-tight truncate max-w-full px-1">
                {item.label}
              </span>
            </Link>
          );
        })}

        {/* Raised Center Add CTA nestled in curved arch + highlighted pill label */}
        <div className="flex flex-col items-center justify-end pb-1">
          <button
            type="button"
            onClick={onOpenAddModal}
            aria-label={t("add_tx_btn")}
            className="-mt-5 w-[46px] h-[46px] rounded-full bg-gradient-to-tr from-emerald-700 to-emerald-500 hover:from-emerald-600 hover:to-emerald-400 text-white shadow-md shadow-emerald-700/30 flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
          >
            <Plus className="w-[25px] h-[25px]" strokeWidth={2.5} />
          </button>
          <span className="mt-1 px-2.5 py-[2px] rounded-full bg-emerald-600 dark:bg-emerald-500 text-white text-[10px] uppercase tracking-wide font-extrabold leading-tight shadow-xs whitespace-nowrap">
            {language === "vi" ? "Ghi chép" : "Record"}
          </span>
        </div>

        {rightItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.key}
              href={item.href}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[52px] rounded-xl transition-colors font-bold ${
                item.active
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <Icon className="w-[21px] h-[21px]" strokeWidth={item.active ? 2.2 : 1.8} />
              <span className="text-[10.5px] uppercase font-bold tracking-wide leading-tight truncate max-w-full px-1">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import SpendingLoader from "@/components/common/SpendingLoader";
import { useLanguage } from "@/context/LanguageContext";

/**
 * Global route-transition indicator: listens for internal navigation clicks and
 * shows a sleek top progress bar + coin/wallet spending loader until the next
 * route settles.
 */
export default function PageTransitionLoader() {
  const pathname = usePathname();
  const { language } = useLanguage();
  const [prevPathname, setPrevPathname] = useState(pathname);
  const [isNavigating, setIsNavigating] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const safetyTimerRef = useRef<number | null>(null);
  const fadeTimerRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
  };

  // When pathname changes, smoothly dismiss the active transition loader.
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    if (isNavigating) {
      setIsFadingOut(true);
    }
  }

  useEffect(() => {
    if (!isFadingOut) return;
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current);
    }
    fadeTimerRef.current = window.setTimeout(() => {
      setIsNavigating(false);
      setIsFadingOut(false);
    }, 180);
    return () => {
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }
    };
  }, [isFadingOut]);

  useEffect(() => {
    const startNavigation = () => {
      clearTimers();
      setIsFadingOut(false);
      setIsNavigating(true);
      safetyTimerRef.current = window.setTimeout(() => {
        setIsFadingOut(true);
      }, 5000);
    };

    const handleClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        anchor.hasAttribute("download") ||
        anchor.getAttribute("target") === "_blank"
      ) {
        return;
      }

      try {
        const dest = new URL(anchor.href, window.location.origin);
        if (dest.origin !== window.location.origin) return;
        if (dest.pathname === window.location.pathname && dest.search === window.location.search) {
          return;
        }
        startNavigation();
      } catch {
        // Ignore malformed URLs
      }
    };

    const handleRouteStart = () => startNavigation();

    document.addEventListener("click", handleClick, true);
    window.addEventListener("popstate", handleRouteStart);
    window.addEventListener("budgetly:route-start", handleRouteStart);

    return () => {
      clearTimers();
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("popstate", handleRouteStart);
      window.removeEventListener("budgetly:route-start", handleRouteStart);
    };
  }, []);

  if (!isNavigating) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] pointer-events-none transition-opacity duration-200 ${
        isFadingOut ? "opacity-0" : "opacity-100"
      }`}
      aria-live="polite"
    >
      {/* Top animated accent bar */}
      <div className="fixed top-0 inset-x-0 h-1 bg-emerald-500/15 overflow-hidden">
        <div
          className="h-full w-1/3 bg-gradient-to-r from-emerald-500 via-amber-400 to-emerald-500 rounded-full"
          style={{ animation: "progressIndeterminate 1.1s ease-in-out infinite" }}
        />
      </div>

      {/* Subtle backdrop + Centered Coin/Wallet Loader */}
      <div className="fixed inset-0 bg-slate-950/15 dark:bg-black/35 backdrop-blur-[1.5px] flex items-center justify-center p-4">
        <div className="px-6 py-5 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-emerald-200/80 dark:border-emerald-500/30 shadow-2xl animate-in fade-in sm:zoom-in-95">
          <SpendingLoader
            size="md"
            label={language === "vi" ? "Đang chuyển trang..." : "Switching page..."}
            sublabel={
              language === "vi"
                ? "Đang đồng bộ dữ liệu tài chính"
                : "Syncing financial data"
            }
          />
        </div>
      </div>
    </div>
  );
}

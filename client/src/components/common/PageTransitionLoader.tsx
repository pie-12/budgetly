"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import SpendingLoader from "@/components/common/SpendingLoader";

/**
 * Global route-transition indicator: listens for internal navigation clicks and
 * blurs the screen while showing a centered animated wallet/coin loader until
 * the next route settles.
 */
export default function PageTransitionLoader() {
  const pathname = usePathname();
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

  const isStandaloneAuthRoute =
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/maintenance");

  const isAdminRoute = pathname.startsWith("/admin");

  const boundsClass = isStandaloneAuthRoute
    ? "inset-0 z-[100]"
    : isAdminRoute
    ? "z-20 top-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-0 left-0 md:left-64 right-0"
    : "z-20 top-16 sm:top-[74px] bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-0 left-0 md:left-64 right-0";

  return (
    <div
      className={`fixed ${boundsClass} bg-slate-50/50 dark:bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4 transition-opacity duration-200 ${
        isFadingOut ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
      aria-live="polite"
      aria-busy="true"
    >
      {/* Top animated accent bar */}
      <div className="absolute top-0 inset-x-0 h-1 bg-emerald-500/15 overflow-hidden">
        <div
          className="h-full w-1/3 bg-gradient-to-r from-emerald-500 via-amber-400 to-emerald-500 rounded-full"
          style={{ animation: "progressIndeterminate 1.1s ease-in-out infinite" }}
        />
      </div>

      <SpendingLoader size="lg" />
    </div>
  );
}

"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";

interface NavigationLoadingContextValue {
  isNavigating: boolean;
  isRouteReady: boolean;
  isOverlayActive: boolean;
  isFadingOut: boolean;
  pendingCount: number;
  beginNavigation: () => void;
  acquireGate: (gateId: string) => void;
  releaseGate: (gateId: string) => void;
}

const NavigationLoadingContext = createContext<NavigationLoadingContextValue>({
  isNavigating: false,
  isRouteReady: true,
  isOverlayActive: false,
  isFadingOut: false,
  pendingCount: 0,
  beginNavigation: () => {},
  acquireGate: () => {},
  releaseGate: () => {},
});

export function isStandalonePublicRoute(pathname: string): boolean {
  return (
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/maintenance")
  );
}

/**
 * Coordinates route transitions and per-page/widget initial database fetches so
 * the loading overlay mounts immediately before any route swap and holds steady
 * until every registered data fetch for the active route completes.
 */
export function NavigationLoadingProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isPublicRoute = isStandalonePublicRoute(pathname);

  const activeGatesRef = useRef<Set<string>>(new Set());
  const [pendingCount, setPendingCount] = useState(0);
  const [isNavigating, setIsNavigating] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [settledPathname, setSettledPathname] = useState<string | null>(null);

  const navClickPathnameRef = useRef<string | null>(null);
  const navTimeoutRef = useRef<number | null>(null);
  const loadTimeoutRef = useRef<number | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const settleRafRef = useRef<number | null>(null);

  const clearTimer = (ref: React.MutableRefObject<number | null>) => {
    if (ref.current !== null) {
      window.clearTimeout(ref.current);
      ref.current = null;
    }
  };

  const clearSettleSchedule = useCallback(() => {
    if (settleRafRef.current !== null) {
      window.cancelAnimationFrame(settleRafRef.current);
      settleRafRef.current = null;
    }
    clearTimer(settleTimerRef);
  }, []);

  const startFadeOut = useCallback(() => {
    clearTimer(navTimeoutRef);
    clearTimer(loadTimeoutRef);
    clearTimer(fadeTimerRef);
    setIsFadingOut(true);
    fadeTimerRef.current = window.setTimeout(() => {
      setIsNavigating(false);
      setIsFadingOut(false);
    }, 180);
  }, []);

  const beginNavigation = useCallback(() => {
    clearSettleSchedule();
    clearTimer(fadeTimerRef);
    clearTimer(navTimeoutRef);
    clearTimer(loadTimeoutRef);

    navClickPathnameRef.current = window.location.pathname;
    setIsFadingOut(false);
    setIsNavigating(true);

    // If Next.js ends up not changing the pathname (cancelled or no-op navigation),
    // dismiss cleanly instead of keeping the loader stuck.
    navTimeoutRef.current = window.setTimeout(() => {
      if (window.location.pathname === navClickPathnameRef.current) {
        startFadeOut();
      }
    }, 1800);

    // Hard safety cap so an unreachable backend cannot permanently block UI navigation.
    loadTimeoutRef.current = window.setTimeout(() => {
      setSettledPathname(window.location.pathname);
      startFadeOut();
    }, 10000);
  }, [clearSettleSchedule, startFadeOut]);

  const acquireGate = useCallback((gateId: string) => {
    if (!activeGatesRef.current.has(gateId)) {
      activeGatesRef.current.add(gateId);
      setPendingCount(activeGatesRef.current.size);
    }
  }, []);

  const releaseGate = useCallback((gateId: string) => {
    if (activeGatesRef.current.delete(gateId)) {
      setPendingCount(activeGatesRef.current.size);
    }
  }, []);

  // Listen globally for internal link clicks, browser back/forward, and programmatic nav events.
  useEffect(() => {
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
      if (anchor.getAttribute("aria-disabled") === "true") return;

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
        beginNavigation();
      } catch {
        // Ignore malformed URLs
      }
    };

    const handleRouteStart = () => beginNavigation();

    document.addEventListener("click", handleClick, true);
    window.addEventListener("popstate", handleRouteStart);
    window.addEventListener("budgetly:route-start", handleRouteStart);

    return () => {
      clearSettleSchedule();
      clearTimer(navTimeoutRef);
      clearTimer(loadTimeoutRef);
      clearTimer(fadeTimerRef);
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("popstate", handleRouteStart);
      window.removeEventListener("budgetly:route-start", handleRouteStart);
    };
  }, [beginNavigation, clearSettleSchedule]);

  // Whenever the pathname updates or active gates change, check whether the route can reveal.
  useEffect(() => {
    clearSettleSchedule();

    if (isPublicRoute) {
      if (settledPathname !== pathname) {
        clearTimer(navTimeoutRef);
        settleRafRef.current = window.requestAnimationFrame(() => {
          setSettledPathname(pathname);
          if (isNavigating && !isFadingOut) {
            startFadeOut();
          }
        });
      } else if (isNavigating && !isFadingOut) {
        settleTimerRef.current = window.setTimeout(() => {
          startFadeOut();
        }, 40);
      }
      return;
    }

    if (navClickPathnameRef.current !== null && navClickPathnameRef.current !== pathname) {
      // Navigation succeeded and pathname switched; cancel the stale-click timeout.
      clearTimer(navTimeoutRef);
    }

    // Wait while any page or initial widget DB fetch gate is active.
    if (activeGatesRef.current.size > 0) {
      // Ensure the safety timeout runs even on initial hard reload without a click event.
      if (loadTimeoutRef.current === null) {
        loadTimeoutRef.current = window.setTimeout(() => {
          setSettledPathname(pathname);
          startFadeOut();
        }, 10000);
      }
      return;
    }

    if (settledPathname === pathname && (!isNavigating || isFadingOut)) {
      return;
    }

    // Give React one animation frame + tiny settle tick so lazy children/effects register before reveal.
    const settleDelay = settledPathname === pathname ? 20 : 50;
    settleTimerRef.current = window.setTimeout(() => {
      settleRafRef.current = window.requestAnimationFrame(() => {
        if (activeGatesRef.current.size > 0) return;

        const wasUnsettled = settledPathname !== pathname;
        if (wasUnsettled) {
          setSettledPathname(pathname);
        }

        if ((isNavigating || wasUnsettled) && !isFadingOut) {
          startFadeOut();
        }
      });
    }, settleDelay);

    return () => {
      clearSettleSchedule();
    };
  }, [pathname, pendingCount, isNavigating, isFadingOut, isPublicRoute, settledPathname, startFadeOut, clearSettleSchedule]);

  const isRouteReady = isPublicRoute || settledPathname === pathname;
  const isOverlayActive =
    isNavigating || isFadingOut || (!isPublicRoute && !isRouteReady);

  return (
    <NavigationLoadingContext.Provider
      value={{
        isNavigating,
        isRouteReady,
        isOverlayActive,
        isFadingOut,
        pendingCount,
        beginNavigation,
        acquireGate,
        releaseGate,
      }}
    >
      {children}
    </NavigationLoadingContext.Provider>
  );
}

export function useNavigationLoading() {
  return useContext(NavigationLoadingContext);
}

/**
 * Registers a loading blocker with NavigationLoadingProvider before paint
 * so the route transition loader stays active until all initial DB calls settle.
 */
export function usePageLoadingGate(gateKey: string, isPending: boolean) {
  const { acquireGate, releaseGate } = useNavigationLoading();
  const instanceId = useId();
  const fullId = `${gateKey}:${instanceId}`;

  useLayoutEffect(() => {
    if (!isPending) return;
    acquireGate(fullId);
    return () => {
      releaseGate(fullId);
    };
  }, [acquireGate, releaseGate, fullId, isPending]);
}

/**
 * Dispatches a global navigation start event for imperative router.push() calls.
 */
export function notifyRouteTransitionStart() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("budgetly:route-start"));
  }
}

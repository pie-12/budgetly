"use client";

import { usePathname } from "next/navigation";
import SpendingLoader from "@/components/common/SpendingLoader";
import {
  isStandalonePublicRoute,
  useNavigationLoading,
} from "@/context/NavigationLoadingContext";

/**
 * Global route-transition indicator: renders the loading veil immediately on
 * navigation start (with zero fade-in delay) and holds steady until every DB
 * fetch gate on the destination route settles before fading out cleanly.
 */
export default function PageTransitionLoader() {
  const pathname = usePathname();
  const { isOverlayActive, isFadingOut } = useNavigationLoading();

  if (!isOverlayActive) return null;

  const isStandaloneAuthRoute = isStandalonePublicRoute(pathname);
  const isAdminRoute = pathname.startsWith("/admin");

  const boundsClass = isStandaloneAuthRoute
    ? "inset-0 z-[100]"
    : isAdminRoute
    ? "z-20 top-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-0 left-0 md:left-64 right-0"
    : "z-20 top-16 sm:top-[74px] bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-0 left-0 md:left-64 right-0";

  return (
    <div
      className={`fixed ${boundsClass} bg-slate-50/75 dark:bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 ${
        isFadingOut
          ? "opacity-0 pointer-events-none transition-opacity duration-200 ease-out"
          : "opacity-100 transition-none"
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

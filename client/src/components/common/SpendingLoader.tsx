"use client";

import React from "react";
import { useLanguage } from "@/context/LanguageContext";
import { useNavigationLoading, usePageLoadingGate } from "@/context/NavigationLoadingContext";

interface SpendingLoaderProps {
  size?: "sm" | "md" | "lg";
  label?: string;
  className?: string;
}

const SIZE_MAP = {
  sm: "w-12 h-12",
  md: "w-16 h-16",
  lg: "w-24 h-24",
};

/**
 * Animated wallet & coin SVG loader with uppercase label and animated 3-dot ellipsis.
 */
export default function SpendingLoader({
  size = "lg",
  label,
  className = "",
}: SpendingLoaderProps) {
  const { language } = useLanguage();
  const displayLabel = label ?? (language === "vi" ? "ĐANG TẢI" : "LOADING");
  const cls = SIZE_MAP[size];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center text-center gap-3 select-none ${className}`}
    >
      <div className={`relative shrink-0 ${cls}`} aria-hidden="true">
        <svg
          viewBox="0 0 80 80"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full overflow-visible drop-shadow-md"
        >
          {/* Ground shadow */}
          <ellipse
            cx="40"
            cy="70"
            rx="22"
            ry="4.5"
            className="fill-slate-900/20 dark:fill-black/50"
            style={{
              transformOrigin: "40px 70px",
              animation: "walletShadowPulse 1.4s ease-in-out infinite",
            }}
          />

          {/* Twinkling accent sparkles */}
          <path
            d="M16 24L17.6 27.6L21.2 29.2L17.6 30.8L16 34.4L14.4 30.8L10.8 29.2L14.4 27.6L16 24Z"
            className="fill-amber-400"
            style={{
              transformOrigin: "16px 29px",
              animation: "sparkleTwinkle 1.6s ease-in-out infinite",
            }}
          />
          <path
            d="M64 20L65.2 22.8L68 24L65.2 25.2L64 28L62.8 25.2L60 24L62.8 22.8L64 20Z"
            className="fill-emerald-400"
            style={{
              transformOrigin: "64px 24px",
              animation: "sparkleTwinkle 1.6s ease-in-out 0.6s infinite",
            }}
          />

          {/* Dropping & spinning Gold Coin (₫) */}
          <g
            style={{
              transformOrigin: "40px 22px",
              animation: "coinDropBounce 1.4s cubic-bezier(0.34, 1.56, 0.64, 1) infinite",
            }}
          >
            <circle cx="40" cy="22" r="11" fill="#F59E0B" />
            <circle cx="40" cy="22" r="8.5" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="1.2" />
            <path
              d="M41.8 17.5V25M41.8 22.1C41.8 20.8 40.8 19.9 39.5 19.9C38.1 19.9 37.2 21 37.2 22.5C37.2 24 38.1 25 39.5 25C40.8 25 41.8 24.1 41.8 22.8M40.1 18.9H43.4M37.3 26.8H42.6"
              stroke="#92400E"
              strokeWidth="1.45"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          {/* Wallet Body */}
          <g
            style={{
              transformOrigin: "40px 54px",
              animation: "walletNudge 1.4s ease-in-out infinite",
            }}
          >
            {/* Wallet back flap */}
            <rect
              x="16"
              y="34"
              width="48"
              height="30"
              rx="8"
              className="fill-emerald-800 dark:fill-emerald-700"
            />
            {/* Subtle inner card peeking out */}
            <rect
              x="21"
              y="30"
              width="28"
              height="10"
              rx="3.5"
              className="fill-amber-200 dark:fill-amber-300/90"
            />
            {/* Wallet front body */}
            <rect
              x="14"
              y="38"
              width="52"
              height="28"
              rx="8"
              className="fill-emerald-600 dark:fill-emerald-500"
            />
            {/* Stitching accent */}
            <rect
              x="17.5"
              y="41.5"
              width="45"
              height="21"
              rx="5.5"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="1.2"
              strokeDasharray="3 2.5"
            />
            {/* Wallet clasp */}
            <rect
              x="49"
              y="47"
              width="19"
              height="10"
              rx="5"
              className="fill-emerald-900 dark:fill-emerald-950"
            />
            <circle cx="54.5" cy="52" r="2.4" fill="#FBBF24" />
          </g>
        </svg>
      </div>

      <p className="text-xs sm:text-sm font-extrabold uppercase tracking-[0.2em] text-slate-800 dark:text-slate-100 flex items-baseline justify-center">
        <span>{displayLabel}</span>
        <span className="inline-flex ml-0.5 gap-[1px]" aria-hidden="true">
          <span
            className="inline-block"
            style={{ animation: "loadingDotPulse 1.2s ease-in-out 0s infinite" }}
          >
            .
          </span>
          <span
            className="inline-block"
            style={{ animation: "loadingDotPulse 1.2s ease-in-out 0.2s infinite" }}
          >
            .
          </span>
          <span
            className="inline-block"
            style={{ animation: "loadingDotPulse 1.2s ease-in-out 0.4s infinite" }}
          >
            .
          </span>
        </span>
      </p>
    </div>
  );
}

/**
 * Centered blurred loading overlay scoped strictly to the main page content
 * area so the topbar, bottom bar, and sidebar remain unblurred and interactive.
 * On initial route load / route transitions, registers a loading gate so the
 * global PageTransitionLoader holds steady until data resolves.
 */
export function PageLoadingOverlay({
  show,
  scope = "user",
}: {
  show: boolean;
  scope?: "user" | "admin";
}) {
  const { isRouteReady } = useNavigationLoading();
  usePageLoadingGate(`page-loading-overlay:${scope}`, show);

  // During route transition or initial mount, PageTransitionLoader owns the single overlay.
  if (!show || !isRouteReady) return null;

  const boundsClass =
    scope === "admin"
      ? "top-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-0 left-0 md:left-64 right-0"
      : "top-16 sm:top-[74px] bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-0 left-0 md:left-64 right-0";

  return (
    <div
      className={`fixed z-20 ${boundsClass} bg-slate-50/70 dark:bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4`}
      aria-busy="true"
    >
      <SpendingLoader size="lg" />
    </div>
  );
}

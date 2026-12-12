"use client";

import React from "react";
import { useLanguage } from "@/context/LanguageContext";

interface SpendingLoaderProps {
  size?: "sm" | "md" | "lg";
  label?: string;
  sublabel?: string;
  inline?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 44, cls: "w-11 h-11" },
  md: { box: 64, cls: "w-16 h-16" },
  lg: { box: 84, cls: "w-21 h-21" },
};

/**
 * Animated wallet & coin SVG loader representing personal finance and spending.
 */
export default function SpendingLoader({
  size = "md",
  label,
  sublabel,
  inline = false,
  className = "",
}: SpendingLoaderProps) {
  const { language } = useLanguage();
  const displayLabel =
    label ?? (language === "vi" ? "Đang tải dữ liệu..." : "Loading data...");
  const { cls } = SIZE_MAP[size];

  const graphic = (
    <div className={`relative shrink-0 ${cls}`} aria-hidden="true">
      <svg
        viewBox="0 0 80 80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full overflow-visible"
      >
        {/* Ground shadow */}
        <ellipse
          cx="40"
          cy="70"
          rx="22"
          ry="4.5"
          className="fill-slate-900/15 dark:fill-black/45"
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
          <text
            x="40"
            y="26"
            textAnchor="middle"
            fill="#92400E"
            fontSize="11.5"
            fontWeight="800"
            fontFamily="system-ui, sans-serif"
          >
            ₫
          </text>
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
  );

  if (inline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`flex items-center gap-3.5 px-4 py-3 rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-emerald-200/80 dark:border-emerald-500/30 shadow-xs ${className}`}
      >
        {graphic}
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
            {displayLabel}
          </p>
          {sublabel && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {sublabel}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center text-center gap-2.5 ${className}`}
    >
      {graphic}
      <div className="space-y-0.5">
        <p className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200">
          {displayLabel}
        </p>
        {sublabel && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{sublabel}</p>
        )}
      </div>
    </div>
  );
}

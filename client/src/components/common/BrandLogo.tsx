"use client";

import React, { useId } from "react";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps["size"]>, string> = {
  sm: "w-8 h-8 rounded-xl",
  md: "w-9 h-9 rounded-xl",
  lg: "w-14 h-14 rounded-2xl",
  xl: "w-16 h-16 rounded-2xl",
};

/**
 * Budgetly brand emblem: a clean cream wallet with a golden ₫ coin
 * set against a rich sage-emerald gradient.
 */
export default function BrandLogo({ size = "md", className = "" }: BrandLogoProps) {
  const uid = useId().replace(/:/g, "");
  const bgId = `budgetly-bg-${uid}`;
  const glowId = `budgetly-glow-${uid}`;
  const walletId = `budgetly-wallet-${uid}`;
  const coinId = `budgetly-coin-${uid}`;

  return (
    <div
      className={`relative inline-flex items-center justify-center overflow-hidden shadow-md shadow-emerald-950/15 shrink-0 select-none ${SIZE_CLASSES[size]} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        <defs>
          <linearGradient id={bgId} x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6f8758" />
            <stop offset="55%" stopColor="#526840" />
            <stop offset="100%" stopColor="#384a2b" />
          </linearGradient>
          <radialGradient id={glowId} cx="28%" cy="22%" r="70%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={walletId} x1="22" y1="42" x2="96" y2="98" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fcfaf3" />
            <stop offset="100%" stopColor="#eae4d3" />
          </linearGradient>
          <linearGradient id={coinId} x1="58" y1="18" x2="88" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="50%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#d97706" />
          </linearGradient>
        </defs>

        {/* Full-bleed background */}
        <rect width="120" height="120" fill={`url(#${bgId})`} />
        <rect width="120" height="120" fill={`url(#${glowId})`} />

        {/* Subtle card peeking out of wallet back */}
        <rect x="30" y="34" width="42" height="20" rx="6" fill="#9eb587" />
        <rect x="30" y="40" width="42" height="4" fill="#445834" opacity="0.45" />

        {/* Gold Coin (₫) rising from wallet */}
        <g>
          <circle cx="75" cy="36" r="17" fill={`url(#${coinId})`} />
          <circle cx="75" cy="36" r="13.2" stroke="#fef3c7" strokeWidth="1.8" strokeOpacity="0.85" />
          {/* Vector ₫ glyph */}
          <path
            d="M78.2 27.5V40.2M78.2 35.2C78.2 33 76.5 31.6 74.3 31.6C72 31.6 70.4 33.4 70.4 35.9C70.4 38.4 72 40.2 74.3 40.2C76.5 40.2 78.2 38.6 78.2 36.4M75.4 29.8H81M70.6 43.4H79.6"
            stroke="#78350f"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Wallet Back Rim */}
        <rect x="22" y="44" width="74" height="50" rx="14" fill="#2c3a22" />

        {/* Wallet Front Body */}
        <rect x="22" y="49" width="74" height="47" rx="14" fill={`url(#${walletId})`} />

        {/* Soft inner stitching */}
        <rect
          x="27.5"
          y="54.5"
          width="63"
          height="36"
          rx="10"
          stroke="#7c8e64"
          strokeOpacity="0.32"
          strokeWidth="1.5"
          strokeDasharray="3.5 3"
        />

        {/* Wallet Clasp */}
        <rect x="74" y="63" width="26" height="19" rx="9.5" fill="#2e3d23" />
        <circle cx="83" cy="72.5" r="4.2" fill="#fbbf24" />
        <circle cx="83" cy="72.5" r="1.8" fill="#fef3c7" />

        {/* Sparkle accents */}
        <path
          d="M27 28L28.8 32L32.8 33.8L28.8 35.6L27 39.6L25.2 35.6L21.2 33.8L25.2 32L27 28Z"
          fill="#fde68a"
          opacity="0.9"
        />
      </svg>
    </div>
  );
}

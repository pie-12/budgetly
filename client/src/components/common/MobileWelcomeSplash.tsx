"use client";

import { useEffect, useState } from "react";
import BrandLogo from "@/components/common/BrandLogo";
import { useLanguage } from "@/context/LanguageContext";

const SPLASH_HOLD_MS = 1650;
const SPLASH_FADE_MS = 350;

/**
 * Mobile-only welcome splash screen displayed for ~2 seconds on initial visit
 * with animated Budgetly emblem, wordmark, and subtle progress accent.
 */
export default function MobileWelcomeSplash() {
  const { t } = useLanguage();
  const [phase, setPhase] = useState<"visible" | "exiting" | "done">("visible");

  useEffect(() => {
    const exitTimer = window.setTimeout(() => {
      setPhase("exiting");
    }, SPLASH_HOLD_MS);

    const doneTimer = window.setTimeout(() => {
      setPhase("done");
    }, SPLASH_HOLD_MS + SPLASH_FADE_MS);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (phase === "done") return null;

  return (
    <div
      data-mobile-welcome
      aria-label="Budgetly Welcome"
      className={`md:hidden fixed inset-0 z-[120] bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center px-6 select-none overflow-hidden transition-all duration-300 ease-out ${
        phase === "exiting"
          ? "opacity-0 scale-[1.02] pointer-events-none"
          : "opacity-100 scale-100"
      }`}
    >
      {/* Soft ambient background glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-20 w-72 h-72 rounded-full bg-emerald-300/25 dark:bg-emerald-500/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-20 w-72 h-72 rounded-full bg-amber-300/20 dark:bg-amber-500/10 blur-3xl"
      />

      <div className="relative flex flex-col items-center text-center">
        {/* Expanding pulse halo + Pop-in Logo */}
        <div className="relative flex items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute w-28 h-28 rounded-[32px] border-2 border-emerald-500/40 dark:border-emerald-400/35"
            style={{ animation: "welcomePulseRing 1.7s cubic-bezier(0.22, 1, 0.36, 1) infinite" }}
          />
          <div style={{ animation: "welcomeLogoPop 650ms cubic-bezier(0.22, 1, 0.36, 1) both" }}>
            <BrandLogo className="!w-24 !h-24 !rounded-[28px] shadow-xl shadow-emerald-950/20 ring-4 ring-white/80 dark:ring-slate-900/80" />
          </div>
        </div>

        {/* App Name & Tagline */}
        <div
          className="mt-6 space-y-1.5"
          style={{ animation: "welcomeTextReveal 520ms cubic-bezier(0.22, 1, 0.36, 1) 180ms both" }}
        >
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Budgetly
          </h1>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
            {t("app_subtitle")}
          </p>
        </div>

        {/* Smooth 2-second progress accent */}
        <div
          className="mt-8 w-36 h-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
          style={{ animation: "welcomeTextReveal 450ms ease-out 260ms both" }}
        >
          <div
            className="h-full w-full origin-left rounded-full bg-gradient-to-r from-emerald-600 via-emerald-400 to-amber-400"
            style={{ animation: `welcomeBarFill ${SPLASH_HOLD_MS}ms cubic-bezier(0.4, 0, 0.2, 1) forwards` }}
          />
        </div>
      </div>
    </div>
  );
}

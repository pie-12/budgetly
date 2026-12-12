"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

const emptySubscribe = () => () => {};
const useIsClient = () =>
  useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

export interface ResponsiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  maxWidthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  disableClose?: boolean;
  mobileTextBoost?: boolean;
  verticalAlign?: "center" | "top";
}

const EXIT_DURATION_MS = 230;
const DISMISS_DRAG_THRESHOLD_PX = 85;

export default function ResponsiveModal({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  maxWidthClass = "sm:max-w-md",
  children,
  footer,
  disableClose = false,
  mobileTextBoost = false,
  verticalAlign = "center",
}: ResponsiveModalProps) {
  const { t } = useLanguage();
  const isClient = useIsClient();
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  const [isRendered, setIsRendered] = useState(isOpen);
  const [isClosing, setIsClosing] = useState(false);

  // Mobile drag-to-push-down state
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartTimeRef = useRef<number>(0);

  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setIsRendered(true);
      setIsClosing(false);
      setDragOffsetY(0);
      setIsDragging(false);
    } else if (isRendered) {
      setIsClosing(true);
      setDragOffsetY(0);
      setIsDragging(false);
    }
  }

  useEffect(() => {
    if (!isClosing) return;
    const timer = window.setTimeout(() => {
      setIsRendered(false);
      setIsClosing(false);
    }, EXIT_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [isClosing]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !disableClose) {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose, disableClose]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (disableClose || isClosing) return;
    if (e.touches.length !== 1) return;
    touchStartYRef.current = e.touches[0].clientY;
    touchStartTimeRef.current = Date.now();
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || touchStartYRef.current === null || disableClose) return;
    const deltaY = e.touches[0].clientY - touchStartYRef.current;
    if (deltaY > 0) {
      setDragOffsetY(deltaY);
    } else {
      setDragOffsetY(0);
    }
  };

  const handleTouchEnd = () => {
    if (!isDragging) return;
    const elapsed = Math.max(1, Date.now() - touchStartTimeRef.current);
    const velocity = dragOffsetY / elapsed;
    setIsDragging(false);
    touchStartYRef.current = null;

    if (!disableClose && (dragOffsetY >= DISMISS_DRAG_THRESHOLD_PX || (dragOffsetY > 32 && velocity > 0.5))) {
      setDragOffsetY(0);
      onClose();
    } else {
      setDragOffsetY(0);
    }
  };

  if (!isClient || !isRendered) return null;

  const panelMotionClass = isClosing
    ? "animate-out slide-out-to-bottom sm:zoom-out-95"
    : "animate-in slide-in-from-bottom sm:zoom-in-95";

  const backdropMotionClass = isClosing ? "animate-out fade-out" : "animate-in fade-in";

  return createPortal(
    <div
      className={`fixed inset-0 z-50 bg-black/60 dark:bg-black/75 backdrop-blur-xs flex ${
        verticalAlign === "top"
          ? "items-start pt-[6vh] sm:pt-8 px-3 sm:p-4"
          : "items-end sm:items-center p-0 sm:p-4"
      } justify-center ${backdropMotionClass}`}
      role="dialog"
      aria-modal="true"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0"
        onClick={() => {
          if (!disableClose && !isClosing) onClose();
        }}
        aria-hidden="true"
      />

      {/* Modal / Bottom Sheet Panel */}
      <div
        style={
          dragOffsetY > 0
            ? {
                transform: `translate3d(0, ${dragOffsetY}px, 0)`,
                transition: isDragging ? "none" : "transform 200ms cubic-bezier(0.22, 1, 0.36, 1)",
              }
            : undefined
        }
        className={`relative z-10 w-full ${maxWidthClass} bg-white dark:bg-slate-900 ${
          verticalAlign === "top"
            ? "border border-slate-200 dark:border-slate-800 rounded-3xl max-h-[88dvh] sm:max-h-[90vh]"
            : "border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl max-h-[92dvh] sm:max-h-[90vh]"
        } shadow-2xl flex flex-col overflow-hidden transition-colors duration-200 ${
          mobileTextBoost ? "mobile-text-boost" : ""
        } ${panelMotionClass}`}
      >
        {/* Mobile drag handle indicator (touch drag down to push sheet closed) */}
        <div
          className="sm:hidden flex justify-center pt-3 pb-1.5 shrink-0 touch-none cursor-grab active:cursor-grabbing"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div className="w-11 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Sticky Header */}
        <div
          className="flex items-start justify-between gap-3 px-5 sm:px-6 pt-2.5 sm:pt-5 pb-3.5 border-b border-slate-200/80 dark:border-slate-800 shrink-0 touch-pan-x"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            {icon && <div className="shrink-0 mt-0.5">{icon}</div>}
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold uppercase tracking-wide text-slate-900 dark:text-slate-100 leading-snug">
                {title}
              </h3>
              {subtitle && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={disableClose || isClosing}
            aria-label={t("close")}
            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer disabled:opacity-40"
          >
            <X className="w-4.5 h-4.5" strokeWidth={2} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-4">
          {children}
        </div>

        {/* Optional Sticky Footer */}
        {footer && (
          <div className="shrink-0 px-5 sm:px-6 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

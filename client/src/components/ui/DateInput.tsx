"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

export interface DateInputProps {
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  size?: "sm" | "md";
  id?: string;
  "aria-label"?: string;
  className?: string;
}

interface PopoverPos {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  inBoostedContainer: boolean;
}

function getTodayStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

function formatDisplayDate(value: string): string {
  if (!value) return "";
  const [y, m, d] = value.split("-");
  if (!y || !m || !d) return value;
  return `${d}/${m}/${y}`;
}

function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const dt = new Date(y || new Date().getFullYear(), (m || 1) - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}

export default function DateInput({
  value,
  onChange,
  placeholder,
  disabled = false,
  size = "md",
  id,
  "aria-label": ariaLabel,
  className = "",
}: DateInputProps) {
  const { language } = useLanguage();
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(() =>
    value && /^\d{4}-\d{2}/.test(value) ? value.slice(0, 7) : getTodayStr().slice(0, 7)
  );
  const [pos, setPos] = useState<PopoverPos | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const popoverId = useId();

  const computePos = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(Math.max(rect.width, 280), vw - 24);
    const left = Math.max(12, Math.min(rect.left, vw - width - 12));
    const spaceBelow = vh - rect.bottom - 12;
    const spaceAbove = rect.top - 12;

    const inBoostedContainer = Boolean(trigger.closest(".mobile-text-boost"));

    if (spaceBelow < 290 && spaceAbove > spaceBelow) {
      setPos({
        left,
        width,
        bottom: vh - rect.top + 6,
        inBoostedContainer,
      });
    } else {
      setPos({
        left,
        width,
        top: rect.bottom + 6,
        inBoostedContainer,
      });
    }
  };

  useEffect(() => {
    if (!open) return;
    computePos();

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleViewport = (e: Event) => {
      if (popoverRef.current && e.target instanceof Node && popoverRef.current.contains(e.target)) {
        return;
      }
      setOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleViewport);
    window.addEventListener("scroll", handleViewport, true);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleViewport);
      window.removeEventListener("scroll", handleViewport, true);
    };
  }, [open]);

  const [year, month] = useMemo(() => {
    const [y, m] = viewMonth.split("-").map(Number);
    return [y || new Date().getFullYear(), m || 1];
  }, [viewMonth]);

  const daysInMonth = new Date(year, month, 0).getDate();
  const firstWeekday = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  const leadingBlanks = Array.from({ length: firstWeekday });
  const days = Array.from({ length: daysInMonth }, (_, idx) => idx + 1);
  const todayStr = getTodayStr();

  const weekdays =
    language === "vi"
      ? ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]
      : ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

  const sizeClasses =
    size === "sm"
      ? "min-h-[38px] sm:min-h-[40px] px-3 py-2 text-xs rounded-xl"
      : "min-h-[44px] px-3.5 py-2.5 text-xs sm:text-sm rounded-xl";

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={popoverId}
        aria-haspopup="dialog"
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          if (!open) {
            if (value && /^\d{4}-\d{2}/.test(value)) {
              setViewMonth(value.slice(0, 7));
            }
            computePos();
          }
          setOpen((prev) => !prev);
        }}
        className={`w-full flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 hover:border-emerald-400/70 dark:hover:border-emerald-500/50 hover:bg-white dark:hover:bg-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${sizeClasses} ${
          open ? "border-emerald-500 ring-2 ring-emerald-500/15" : ""
        }`}
      >
        <span className={value ? "" : "text-slate-400 dark:text-slate-500 font-sans"}>
          {value
            ? formatDisplayDate(value)
            : placeholder || (language === "vi" ? "Chọn ngày" : "Select date")}
        </span>
        <CalendarDays
          className={`w-4 h-4 shrink-0 transition-colors ${
            open
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-slate-400 dark:text-slate-500"
          }`}
          strokeWidth={1.9}
        />
      </button>

      {open &&
        pos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            id={popoverId}
            role="dialog"
            aria-label={language === "vi" ? "Chọn ngày" : "Choose date"}
            style={{
              position: "fixed",
              left: `${pos.left}px`,
              width: `${pos.width}px`,
              top: pos.top !== undefined ? `${pos.top}px` : undefined,
              bottom: pos.bottom !== undefined ? `${pos.bottom}px` : undefined,
            }}
            className={`z-[95] rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-3 shadow-xl animate-in fade-in duration-100 ${
              pos.inBoostedContainer ? "mobile-text-boost" : ""
            }`}
          >
            {/* Month / Year Switcher */}
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <button
                type="button"
                onClick={() => setViewMonth((m) => shiftMonth(m, -1))}
                aria-label={language === "vi" ? "Tháng trước" : "Previous month"}
                className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold uppercase tracking-wider font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {language === "vi" ? `Tháng ${String(month).padStart(2, "0")}/${year}` : `${String(month).padStart(2, "0")}/${year}`}
              </span>
              <button
                type="button"
                onClick={() => setViewMonth((m) => shiftMonth(m, 1))}
                aria-label={language === "vi" ? "Tháng sau" : "Next month"}
                className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Weekdays */}
            <div className="grid grid-cols-7 gap-1 mb-1">
              {weekdays.map((w) => (
                <div
                  key={w}
                  className="text-center text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 py-1"
                >
                  {w}
                </div>
              ))}
            </div>

            {/* Day Grid */}
            <div className="grid grid-cols-7 gap-1">
              {leadingBlanks.map((_, idx) => (
                <div key={`blank-${idx}`} className="h-8" aria-hidden="true" />
              ))}
              {days.map((day) => {
                const dateStr = `${viewMonth}-${String(day).padStart(2, "0")}`;
                const isSelected = value === dateStr;
                const isToday = todayStr === dateStr;

                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => {
                      onChange(dateStr);
                      setOpen(false);
                      triggerRef.current?.focus();
                    }}
                    aria-pressed={isSelected}
                    className={`h-8 rounded-xl text-xs font-mono tabular-nums flex items-center justify-center transition-all cursor-pointer ${
                      isSelected
                        ? "bg-emerald-600 text-white font-bold shadow-xs hover:bg-emerald-500"
                        : isToday
                        ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-400/70 hover:bg-emerald-100 dark:hover:bg-emerald-500/25"
                        : "text-slate-700 dark:text-slate-200 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-300 font-medium"
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>

            {/* Footer Shortcuts */}
            <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  const today = getTodayStr();
                  setViewMonth(today.slice(0, 7));
                  onChange(today);
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 transition-colors cursor-pointer"
              >
                {language === "vi" ? "Hôm nay" : "Today"}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {language === "vi" ? "Đóng" : "Close"}
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

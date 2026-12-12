"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  emptyLabel?: string;
  disabled?: boolean;
  size?: "sm" | "md";
  id?: string;
  "aria-label"?: string;
  className?: string;
  triggerClassName?: string;
}

interface MenuPosition {
  left: number;
  width: number;
  maxHeight: number;
  top?: number;
  bottom?: number;
  inBoostedContainer: boolean;
}

export default function Select({
  value,
  onChange,
  options,
  placeholder,
  emptyLabel,
  disabled = false,
  size = "md",
  id,
  "aria-label": ariaLabel,
  className = "",
  triggerClassName = "",
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value);
  const displayText =
    selectedOption?.label ?? placeholder ?? emptyLabel ?? options[0]?.label ?? "";

  const computePosition = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const spaceBelow = viewportH - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const width = Math.min(Math.max(rect.width, 150), viewportW - 24);
    const left = Math.max(12, Math.min(rect.left, viewportW - width - 12));

    const inBoostedContainer = Boolean(trigger.closest(".mobile-text-boost"));

    if (spaceBelow < 180 && spaceAbove > spaceBelow) {
      setMenuPos({
        left,
        width,
        bottom: viewportH - rect.top + 6,
        maxHeight: Math.max(120, Math.min(260, spaceAbove)),
        inBoostedContainer,
      });
    } else {
      setMenuPos({
        left,
        width,
        top: rect.bottom + 6,
        maxHeight: Math.max(120, Math.min(260, spaceBelow)),
        inBoostedContainer,
      });
    }
  };

  useEffect(() => {
    if (!open) return;
    computePosition();

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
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

    const handleViewportChange = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      setOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [open]);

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
        aria-controls={listboxId}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          if (!open) computePosition();
          setOpen((prev) => !prev);
        }}
        className={`w-full flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-sans font-medium text-slate-900 dark:text-slate-100 hover:border-slate-300 dark:hover:border-slate-700 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${sizeClasses} ${
          open ? "border-emerald-500 ring-2 ring-emerald-500/15" : ""
        } ${triggerClassName}`}
      >
        <span className={`truncate text-left ${!selectedOption ? "text-slate-400 dark:text-slate-500" : ""}`}>
          {displayText}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-slate-400 dark:text-slate-500 transition-transform duration-150 ${
            open ? "rotate-180 text-emerald-600 dark:text-emerald-400" : ""
          }`}
          strokeWidth={2}
        />
      </button>

      {open &&
        menuPos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            style={{
              position: "fixed",
              left: `${menuPos.left}px`,
              width: `${menuPos.width}px`,
              top: menuPos.top !== undefined ? `${menuPos.top}px` : undefined,
              bottom: menuPos.bottom !== undefined ? `${menuPos.bottom}px` : undefined,
              maxHeight: `${menuPos.maxHeight}px`,
            }}
            className={`z-[90] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-1.5 shadow-xl font-sans animate-in fade-in duration-100 ${
              menuPos.inBoostedContainer ? "mobile-text-boost" : ""
            }`}
          >
            {options.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-slate-400 dark:text-slate-500 text-center">
                {emptyLabel || "—"}
              </div>
            ) : (
              options.map((option) => {
                const isSelected = option.value === value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={option.disabled}
                    onClick={() => {
                      if (option.disabled) return;
                      onChange(option.value);
                      setOpen(false);
                      triggerRef.current?.focus();
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs sm:text-sm font-sans transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      isSelected
                        ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-semibold"
                        : "text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 font-medium"
                    }`}
                  >
                    <span className="truncate">{option.label}</span>
                    {isSelected && (
                      <Check
                        className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                        strokeWidth={2.5}
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>,
          document.body
        )}
    </div>
  );
}

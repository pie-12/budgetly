"use client";

import React, { useRef } from "react";

/** Formats numeric digit string (optional leading `-`) with `.` every 3 digits (`1500000` -> `1.500.000`). */
export function formatDotNumber(raw: string): string {
  if (!raw) return "";
  const isNeg = raw.startsWith("-");
  const digits = raw.replace(/[^0-9]/g, "");
  if (!digits) return isNeg ? "-" : "";
  const formatted = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return isNeg ? `-${formatted}` : formatted;
}

/** Normalizes any pasted/typed numeric text into clean digits (`"1.500.000"` -> `"1500000"`). */
export function sanitizeNumericString(input: string, allowNegative = false): string {
  const trimmed = input.trim();
  const isNeg = allowNegative && trimmed.startsWith("-");
  const digits = trimmed.replace(/[^0-9]/g, "");
  if (!digits) return isNeg ? "-" : "";
  const normalized = digits.replace(/^0+(?=\d)/, "");
  return isNeg ? `-${normalized}` : normalized;
}

export interface AmountInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    "type" | "value" | "onChange"
  > {
  value: string;
  onValueChange: (rawNumeric: string) => void;
  allowNegative?: boolean;
}

export default function AmountInput({
  value,
  onValueChange,
  allowNegative = false,
  className = "",
  placeholder = "0",
  ...props
}: AmountInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const displayValue = formatDotNumber(value);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawEntered = e.target.value;
    const caret = e.target.selectionStart ?? rawEntered.length;

    // Count meaningful numeric characters before the cursor so formatting preserves caret placement.
    const prefix = rawEntered.slice(0, caret);
    const meaningfulBeforeCaret = prefix.replace(
      allowNegative ? /[^0-9-]/g : /[^0-9]/g,
      ""
    ).length;

    const nextRaw = sanitizeNumericString(rawEntered, allowNegative);
    onValueChange(nextRaw);

    const nextFormatted = formatDotNumber(nextRaw);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el || document.activeElement !== el) return;
      let count = 0;
      let nextPos = nextFormatted.length;
      if (meaningfulBeforeCaret === 0) {
        nextPos = 0;
      } else {
        for (let i = 0; i < nextFormatted.length; i += 1) {
          const ch = nextFormatted[i];
          if (/[0-9]/.test(ch) || (allowNegative && ch === "-")) {
            count += 1;
          }
          if (count >= meaningfulBeforeCaret) {
            nextPos = i + 1;
            break;
          }
        }
      }
      el.setSelectionRange(nextPos, nextPos);
    });
  };

  return (
    <input
      ref={inputRef}
      type="text"
      inputMode={allowNegative ? "text" : "numeric"}
      value={displayValue}
      onChange={handleChange}
      placeholder={placeholder}
      className={`font-mono tabular-nums ${className}`}
      {...props}
    />
  );
}

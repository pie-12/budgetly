import type { ReactNode } from "react";

export default function Pill({
  children,
  active = false,
  onClick,
  className = "",
}: {
  children: ReactNode;
  active?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  const shared =
    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold uppercase tracking-wide border transition-colors";

  if (!onClick) {
    return (
      <span
        className={`${shared} ${
          active
            ? "bg-emerald-600 text-white border-emerald-600"
            : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
        } ${className}`}
      >
        {children}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`${shared} cursor-pointer ${
        active
          ? "bg-emerald-600 text-white border-emerald-600"
          : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-700"
      } ${className}`}
    >
      {children}
    </button>
  );
}

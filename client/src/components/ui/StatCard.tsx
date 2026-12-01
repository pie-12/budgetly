import type { LucideIcon } from "lucide-react";

type Tone = "default" | "dark" | "sage";

const TONES: Record<Tone, { card: string; label: string; value: string; hint: string; icon: string }> = {
  default: {
    card: "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800",
    label: "text-slate-500 dark:text-slate-400",
    value: "text-slate-900 dark:text-white",
    hint: "text-slate-500 dark:text-slate-400",
    icon: "bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-slate-700/60",
  },
  dark: {
    card: "bg-emerald-900 dark:bg-emerald-950 border-emerald-800",
    label: "text-emerald-100",
    value: "text-white",
    hint: "text-emerald-200/80",
    icon: "bg-white/10 text-white border-white/10",
  },
  sage: {
    card: "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200/70 dark:border-emerald-500/20",
    label: "text-emerald-800 dark:text-emerald-300",
    value: "text-emerald-900 dark:text-white",
    hint: "text-emerald-700/80 dark:text-emerald-300/80",
    icon: "bg-white/70 dark:bg-white/10 text-emerald-700 dark:text-emerald-200 border-emerald-200/70 dark:border-white/10",
  },
};

export default function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  className = "",
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;
  tone?: Tone;
  className?: string;
}) {
  const styles = TONES[tone];

  return (
    <div
      className={`rounded-3xl border p-4 sm:p-5 shadow-sm shadow-black/[0.03] transition-shadow hover:shadow-md ${styles.card} ${className}`}
    >
      <div className="flex items-start justify-between gap-2 mb-3">
        <span className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.08em] leading-snug ${styles.label}`}>
          {label}
        </span>
        {Icon && (
          <span className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${styles.icon}`}>
            <Icon className="w-4 h-4" strokeWidth={1.9} />
          </span>
        )}
      </div>
      <p className={`text-xl sm:text-2xl font-extrabold tracking-tight tabular-nums truncate ${styles.value}`}>
        {value}
      </p>
      {hint && <p className={`text-[11px] font-medium truncate mt-1 ${styles.hint}`}>{hint}</p>}
    </div>
  );
}

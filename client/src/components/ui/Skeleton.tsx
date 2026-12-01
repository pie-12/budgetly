export default function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70 ${className}`}
    />
  );
}

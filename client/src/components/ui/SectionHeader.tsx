import type { ReactNode } from "react";

export default function SectionHeader({
  title,
  subtitle,
  action,
  size = "section",
  className = "",
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  size?: "section" | "page";
  className?: string;
}) {
  const isPage = size === "page";
  const TitleTag = isPage ? "h1" : "h2";

  return (
    <div
      className={`flex ${
        isPage
          ? "flex-col sm:flex-row sm:items-start sm:justify-between gap-3"
          : "items-start justify-between gap-3 mb-4"
      } ${className}`}
    >
      <div className="min-w-0">
        <TitleTag
          className={`uppercase tracking-wide text-slate-900 dark:text-white ${
            isPage
              ? "text-xl sm:text-2xl font-extrabold"
              : "text-base sm:text-lg font-bold"
          }`}
        >
          {title}
        </TitleTag>
        {subtitle && (
          <p
            className={`text-slate-500 dark:text-slate-400 ${
              isPage ? "text-xs sm:text-sm mt-1" : "text-xs mt-0.5"
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>
      {action && (
        <div className={isPage ? "w-full sm:w-auto sm:shrink-0" : "shrink-0"}>
          {action}
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useState } from "react";
import Image from "next/image";

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  email?: string | null;
  fallbackText?: string;
  sizeClass?: string;
  roundedClass?: string;
  fallbackClassName?: string;
  textClassName?: string;
}

/**
 * Renders the user's Google profile photo when available, automatically
 * falling back to an initial-letter badge on missing or broken image URLs.
 */
export default function UserAvatar({
  src,
  name,
  email,
  fallbackText,
  sizeClass = "w-8 h-8",
  roundedClass = "rounded-lg",
  fallbackClassName = "bg-emerald-600 dark:bg-emerald-500 text-white",
  textClassName = "text-xs font-bold",
}: UserAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const cleanSrc = src?.trim() || "";
  const showImage = Boolean(cleanSrc && failedSrc !== cleanSrc);
  const label = (name || email || "User").trim();
  const initial = fallbackText || label.charAt(0).toUpperCase() || "U";

  if (showImage) {
    return (
      <div
        className={`relative overflow-hidden shrink-0 shadow-xs bg-slate-200 dark:bg-slate-800 ${sizeClass} ${roundedClass}`}
      >
        <Image
          src={cleanSrc}
          alt={label}
          fill
          unoptimized
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(cleanSrc)}
          className="object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center shrink-0 shadow-xs select-none ${sizeClass} ${roundedClass} ${fallbackClassName} ${textClassName}`}
      aria-hidden="true"
    >
      {initial}
    </div>
  );
}

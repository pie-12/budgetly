"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { api, getErrorMessage } from "@/services/api";

interface GoogleSignInButtonProps {
  disabled?: boolean;
  label?: string;
  onError?: (message: string) => void;
  className?: string;
}

/** Official 4-color Google "G" brand mark rendered inline as crisp SVG. */
function GoogleGlyph() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

/**
 * Initiates the backend-protected Google OAuth 2.0 flow and redirects back to /login.
 */
export default function GoogleSignInButton({
  disabled = false,
  label,
  onError,
  className = "",
}: GoogleSignInButtonProps) {
  const { language } = useLanguage();
  const [isRedirecting, setIsRedirecting] = useState(false);

  const handleClick = async () => {
    if (disabled || isRedirecting || typeof window === "undefined") return;
    setIsRedirecting(true);

    try {
      const redirectUri = `${window.location.origin}/login`;
      const res = await api.getGoogleAuthUrl(redirectUri);
      window.location.href = res.data.auth_url;
    } catch (err) {
      setIsRedirecting(false);
      onError?.(
        getErrorMessage(
          err,
          language === "vi"
            ? "Không thể khởi tạo đăng nhập bằng Google. Vui lòng thử lại."
            : "Could not start Google Sign-In. Please try again."
        )
      );
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || isRedirecting}
      className={`w-full min-h-[46px] px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950/90 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-bold tracking-wide shadow-xs transition-all active:scale-[0.99] flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${className}`}
    >
      {isRedirecting ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin text-emerald-600 dark:text-emerald-400" />
          <span>
            {language === "vi" ? "Đang chuyển đến Google..." : "Connecting to Google..."}
          </span>
        </>
      ) : (
        <>
          <GoogleGlyph />
          <span>
            {label ||
              (language === "vi" ? "Tiếp tục với Google" : "Continue with Google")}
          </span>
        </>
      )}
    </button>
  );
}

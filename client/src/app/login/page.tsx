"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import Button from "@/components/ui/Button";
import QrCodeSvg from "@/components/ui/QrCodeSvg";
import SpendingLoader from "@/components/common/SpendingLoader";
import GoogleSignInButton from "@/components/auth/GoogleSignInButton";
import AuthShowcaseShell from "@/components/auth/AuthShowcaseShell";
import { api } from "@/services/api";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Loader2,
  CheckCircle2,
} from "lucide-react";

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    login,
    loginWithGoogleCallback,
    completeTwoFactorLogin,
    isAuthenticated,
    isAdmin,
    isLoading: authLoading,
  } = useAuth();
  const { language } = useLanguage();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleAuthenticating, setIsGoogleAuthenticating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // 2FA challenge state when user has TOTP enabled or Admin two_factor_required policy is on
  const [twoFactorStep, setTwoFactorStep] = useState(false);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [setupSecret, setSetupSecret] = useState<string | null>(null);
  const [setupUri, setSetupUri] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const handledOAuthCodeRef = useRef<string | null>(null);

  // Redirect already-signed-in users unless maintenance mode requires Admin sign-in override
  useEffect(() => {
    if (!isAuthenticated || authLoading) return;
    let cancelled = false;
    api
      .getSystemStatus()
      .then((res) => {
        if (cancelled) return;
        if (!res.data.maintenance_mode || isAdmin) {
          router.push("/");
        }
      })
      .catch(() => {
        if (!cancelled) router.push("/");
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, isAdmin, authLoading, router]);

  const handleLoginResult = async (
    result: Awaited<ReturnType<typeof login>>,
    successLabel: string
  ) => {
    if (result.success) {
      setSuccessMessage(successLabel);
      setTimeout(() => {
        router.push("/");
      }, 600);
      return;
    }

    if (result.requires2FA && result.challengeToken) {
      setChallengeToken(result.challengeToken);
      setTwoFactorStep(true);
      setOtpCode("");
      setErrorMessage(null);

      if (result.twoFactorSetupRequired) {
        try {
          const setupRes = await api.setupTwoFactor(result.challengeToken);
          setSetupSecret(setupRes.data.secret);
          setSetupUri(setupRes.data.otpauth_uri);
        } catch (err) {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : language === "vi"
              ? "Không thể khởi tạo cấu hình 2FA."
              : "Could not initialize 2FA enrollment."
          );
        }
      } else {
        setSetupSecret(null);
        setSetupUri(null);
      }
      return;
    }

    setErrorMessage(
      result.message ||
        (language === "vi"
          ? "Email hoặc mật khẩu không chính xác."
          : "Incorrect email or password.")
    );
  };

  // Handle Google OAuth 2.0 redirect callback (?code=...&state=... or ?error=...)
  useEffect(() => {
    const oauthError = searchParams.get("error");
    const oauthCode = searchParams.get("code");
    const oauthState = searchParams.get("state");

    if (oauthError) {
      let cancelled = false;
      void Promise.resolve().then(() => {
        if (cancelled) return;
        setErrorMessage(
          oauthError === "access_denied"
            ? language === "vi"
              ? "Bạn đã hủy quá trình đăng nhập bằng Google."
              : "Google sign-in was cancelled."
            : language === "vi"
            ? "Đăng nhập Google không thành công. Vui lòng thử lại."
            : "Google sign-in failed. Please try again."
        );
        router.replace("/login");
      });
      return () => {
        cancelled = true;
      };
    }

    if (!oauthCode || !oauthState) return;
    if (handledOAuthCodeRef.current === oauthCode) return;
    handledOAuthCodeRef.current = oauthCode;

    let cancelled = false;
    const finishGoogleLogin = async () => {
      setIsGoogleAuthenticating(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      const redirectUri = `${window.location.origin}/login`;
      const result = await loginWithGoogleCallback(oauthCode, oauthState, redirectUri);
      if (cancelled) return;

      setIsGoogleAuthenticating(false);
      router.replace("/login");
      await handleLoginResult(
        result,
        language === "vi"
          ? "Đăng nhập bằng Google thành công! Đang chuyển hướng..."
          : "Signed in with Google! Redirecting..."
      );
    };

    void Promise.resolve().then(finishGoogleLogin);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email.trim()) {
      setErrorMessage(
        language === "vi" ? "Vui lòng nhập địa chỉ email" : "Please enter your email address"
      );
      return;
    }
    if (!password) {
      setErrorMessage(
        language === "vi" ? "Vui lòng nhập mật khẩu" : "Please enter your password"
      );
      return;
    }

    setIsSubmitting(true);
    const result = await login(email, password);
    await handleLoginResult(
      result,
      language === "vi"
        ? "Đăng nhập thành công! Đang chuyển hướng..."
        : "Signed in successfully! Redirecting..."
    );
    setIsSubmitting(false);
  };

  const handleVerifyTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const cleanCode = otpCode.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleanCode)) {
      setErrorMessage(
        language === "vi"
          ? "Vui lòng nhập đủ 6 chữ số mã OTP"
          : "Please enter a valid 6-digit OTP code"
      );
      return;
    }
    if (!challengeToken) {
      setErrorMessage(
        language === "vi"
          ? "Phiên xác thực 2FA đã hết hạn, vui lòng đăng nhập lại."
          : "2FA session expired, please sign in again."
      );
      setTwoFactorStep(false);
      return;
    }

    setIsSubmitting(true);
    const res = await completeTwoFactorLogin(cleanCode, challengeToken);
    setIsSubmitting(false);

    if (res.success) {
      setSuccessMessage(
        language === "vi"
          ? "Xác thực 2FA thành công! Đang chuyển hướng..."
          : "2FA verified! Redirecting..."
      );
      setTimeout(() => {
        router.push("/");
      }, 500);
    } else {
      setErrorMessage(
        res.message ||
          (language === "vi"
            ? "Mã OTP không hợp lệ hoặc đã hết hạn"
            : "Invalid or expired OTP code")
      );
    }
  };

  const handleCopySecret = async () => {
    if (!setupSecret || typeof navigator === "undefined" || !navigator.clipboard) return;
    await navigator.clipboard.writeText(setupSecret);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  return (
    <AuthShowcaseShell
      mode="login"
      mobileTitle={language === "vi" ? "Chào mừng trở lại!" : "Welcome back!"}
      mobileSubtitle={
        language === "vi" ? (
          <>
            Đăng nhập tài khoản{" "}
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
              Budgetly
            </span>{" "}
            để quản lý chi tiêu thông minh
          </>
        ) : (
          <>
            Sign in to{" "}
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
              Budgetly
            </span>{" "}
            for smart expense management
          </>
        )
      }
      cardTitle={
        twoFactorStep
          ? language === "vi"
            ? "Xác thực bảo mật 2 lớp"
            : "Two-Factor Verification"
          : language === "vi"
          ? "Đăng nhập tài khoản"
          : "Sign in to Budgetly"
      }
      cardSubtitle={
        twoFactorStep
          ? language === "vi"
            ? "Hoàn tất bước xác minh OTP để bảo vệ tài khoản của bạn."
            : "Complete the OTP step to secure your session."
          : language === "vi"
          ? "Tiếp tục nhanh với Google hoặc đăng nhập bằng email của bạn."
          : "Continue quickly with Google or sign in using your email."
      }
      footer={
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {language === "vi"
            ? "Chưa có tài khoản Budgetly? "
            : "Don't have a Budgetly account? "}
          <Link
            href="/register"
            className="font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 dark:hover:text-emerald-300 transition-colors"
          >
            {language === "vi" ? "Đăng ký miễn phí" : "Sign up for free"}
          </Link>
        </p>
      }
    >
      {/* Google Callback Processing Banner */}
      {isGoogleAuthenticating && (
        <div className="mb-4 p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2.5">
          <Loader2 className="w-4 h-4 animate-spin shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span className="font-semibold">
            {language === "vi"
              ? "Đang hoàn tất xác thực với Google..."
              : "Completing Google sign-in..."}
          </span>
        </div>
      )}

      {/* Alert Messages */}
      {errorMessage && (
        <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-200 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
          <AlertCircle
            className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
            strokeWidth={1.8}
          />
          <span className="leading-relaxed font-medium">{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div className="mb-4 p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-200 text-xs flex items-center gap-2.5 animate-in fade-in duration-200">
          <CheckCircle2
            className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
            strokeWidth={1.8}
          />
          <span className="leading-relaxed font-medium">{successMessage}</span>
        </div>
      )}

      {twoFactorStep ? (
        <form onSubmit={handleVerifyTwoFactor} className="space-y-4">
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-500/30 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-900 dark:text-emerald-300">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                {setupSecret
                  ? language === "vi"
                    ? "Thiết lập 2FA bắt buộc cho Quản trị viên"
                    : "Mandatory Administrator 2FA Enrollment"
                  : language === "vi"
                  ? "Xác thực Hai Yếu Tố (2FA)"
                  : "Two-Factor Authentication"}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {setupSecret
                ? language === "vi"
                  ? "Hệ thống đang yêu cầu 2FA. Thêm khóa bí mật bên dưới vào ứng dụng Authenticator rồi nhập mã 6 số để hoàn tất đăng nhập."
                  : "System 2FA policy is active. Add the secret key below to your Authenticator app and enter the 6-digit OTP to finish signing in."
                : language === "vi"
                ? "Nhập mã xác thực 6 chữ số từ ứng dụng Authenticator để nhận phiên làm việc đầy đủ quyền."
                : "Enter the 6-digit OTP code from your Authenticator app to receive a full session token."}
            </p>

            {setupSecret && (
              <div className="pt-2 space-y-3">
                {setupUri && (
                  <div className="flex flex-col items-center gap-2 pt-1">
                    <QrCodeSvg
                      value={setupUri}
                      size={156}
                      label={
                        language === "vi"
                          ? "Mã QR thiết lập 2FA"
                          : "2FA Setup QR Code"
                      }
                    />
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
                      {language === "vi"
                        ? "Quét bằng Google Authenticator hoặc Authy"
                        : "Scan with Google Authenticator or Authy"}
                    </p>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <code className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200 break-all">
                    {setupSecret}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleCopySecret}
                    className="shrink-0"
                  >
                    {copiedSecret
                      ? language === "vi"
                        ? "Đã chép"
                        : "Copied"
                      : language === "vi"
                      ? "Sao chép"
                      : "Copy"}
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Mã OTP (6 chữ số)" : "6-Digit OTP Code"}
            </label>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="123456"
              className="block w-full px-4 py-3 text-center tracking-[0.4em] text-lg font-mono font-bold bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setTwoFactorStep(false);
                setChallengeToken(null);
                setSetupSecret(null);
                setSetupUri(null);
                setOtpCode("");
                setErrorMessage(null);
              }}
              className="w-full sm:w-auto min-h-[44px]"
            >
              {language === "vi" ? "Quay lại" : "Back"}
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 min-h-[44px] font-bold"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{language === "vi" ? "Đang xác thực..." : "Verifying..."}</span>
                </>
              ) : (
                <>
                  <span>
                    {language === "vi" ? "Xác thực & Đăng nhập" : "Verify & Sign In"}
                  </span>
                  <ArrowRight className="w-4 h-4" strokeWidth={2} />
                </>
              )}
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          {/* Google OAuth 2.0 Sign-In */}
          <GoogleSignInButton
            disabled={isSubmitting || isGoogleAuthenticating}
            onError={(msg) => {
              setSuccessMessage(null);
              setErrorMessage(msg);
            }}
          />

          {/* Divider */}
          <div className="relative flex items-center py-0.5">
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            <span className="shrink-0 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {language === "vi" ? "Hoặc tiếp tục với email" : "Or continue with email"}
            </span>
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
          </div>

          {/* Email & Password Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* Email Field */}
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                {language === "vi" ? "Địa chỉ Email" : "Email Address"}
              </label>
              <div className="relative rounded-2xl shadow-xs">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" strokeWidth={1.8} />
                </div>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="block w-full pl-10 pr-4 py-2.5 sm:py-3 bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                  {language === "vi" ? "Mật khẩu" : "Password"}
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 dark:hover:text-emerald-300 transition-colors"
                >
                  {language === "vi" ? "Quên mật khẩu?" : "Forgot password?"}
                </Link>
              </div>
              <div className="relative rounded-2xl shadow-xs">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" strokeWidth={1.8} />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="block w-full pl-10 pr-10 py-2.5 sm:py-3 bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all font-mono"
                />
                <button
                  type="button"
                  aria-label={
                    showPassword
                      ? language === "vi"
                        ? "Ẩn mật khẩu"
                        : "Hide password"
                      : language === "vi"
                      ? "Hiện mật khẩu"
                      : "Show password"
                  }
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" strokeWidth={1.8} />
                  ) : (
                    <Eye className="w-4 h-4" strokeWidth={1.8} />
                  )}
                </button>
              </div>
            </div>

            {/* Remember Me Option */}
            <div className="flex items-center justify-between pt-0.5">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-emerald-600 focus:ring-emerald-500/30 accent-emerald-600 cursor-pointer"
                />
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300 select-none">
                  {language === "vi"
                    ? "Lưu phiên đăng nhập (30 ngày)"
                    : "Keep me signed in (30 days)"}
                </span>
              </label>
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              disabled={isSubmitting || isGoogleAuthenticating}
              className="w-full min-h-[46px] font-bold mt-1 shadow-md shadow-emerald-900/15"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{language === "vi" ? "Đang xác thực..." : "Signing in..."}</span>
                </>
              ) : (
                <>
                  <span>{language === "vi" ? "Đăng nhập" : "Sign In"}</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={2} />
                </>
              )}
            </Button>
          </form>
        </div>
      )}
    </AuthShowcaseShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
          <SpendingLoader size="lg" />
        </div>
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}

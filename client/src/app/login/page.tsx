"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useLanguage } from "@/context/LanguageContext";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import StatusBadge from "@/components/ui/StatusBadge";
import QrCodeSvg from "@/components/ui/QrCodeSvg";
import { api } from "@/services/api";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  AlertCircle,
  Loader2,
  CheckCircle2,
  ArrowLeft,
  Sun,
  Moon,
  Globe,
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { login, completeTwoFactorLogin, isAuthenticated, isAdmin, isLoading: authLoading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { language, toggleLanguage, t } = useLanguage();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // 2FA challenge state when user has TOTP enabled or Admin two_factor_required policy is on
  const [twoFactorStep, setTwoFactorStep] = useState(false);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [setupSecret, setSetupSecret] = useState<string | null>(null);
  const [setupUri, setSetupUri] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Tự động chuyển hướng nếu đã đăng nhập (nhưng giữ /login mở nếu đang bảo trì với tài khoản thường để Admin vẫn đổi tài khoản đăng nhập được)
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

  const handleLoginResult = async (result: Awaited<ReturnType<typeof login>>, successLabel: string) => {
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

    setErrorMessage(result.message || "Email hoặc mật khẩu không chính xác");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email.trim()) {
      setErrorMessage("Vui lòng nhập địa chỉ email");
      return;
    }
    if (!password) {
      setErrorMessage("Vui lòng nhập mật khẩu");
      return;
    }

    setIsSubmitting(true);
    const result = await login(email, password);
    await handleLoginResult(result, "Đăng nhập thành công! Đang chuyển hướng...");
    setIsSubmitting(false);
  };

  // Nút đăng nhập 1-click cho tài khoản demo
  const handleUseDemoAccount = async () => {
    setEmail("demo@budgetly.app");
    setPassword("123456");
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);
    const result = await login("demo@budgetly.app", "123456");
    await handleLoginResult(result, "Đăng nhập tài khoản Demo thành công!");
    setIsSubmitting(false);
  };

  const handleVerifyTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const cleanCode = otpCode.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleanCode)) {
      setErrorMessage(
        language === "vi" ? "Vui lòng nhập đủ 6 chữ số mã OTP" : "Please enter a valid 6-digit OTP code"
      );
      return;
    }
    if (!challengeToken) {
      setErrorMessage(
        language === "vi" ? "Phiên xác thực 2FA đã hết hạn, vui lòng đăng nhập lại." : "2FA session expired, please sign in again."
      );
      setTwoFactorStep(false);
      return;
    }

    setIsSubmitting(true);
    const res = await completeTwoFactorLogin(cleanCode, challengeToken);
    setIsSubmitting(false);

    if (res.success) {
      setSuccessMessage(
        language === "vi" ? "Xác thực 2FA thành công! Đang chuyển hướng..." : "2FA verified! Redirecting..."
      );
      setTimeout(() => {
        router.push("/");
      }, 500);
    } else {
      setErrorMessage(res.message || (language === "vi" ? "Mã OTP không hợp lệ hoặc đã hết hạn" : "Invalid or expired OTP code"));
    }
  };

  const handleCopySecret = async () => {
    if (!setupSecret || typeof navigator === "undefined" || !navigator.clipboard) return;
    await navigator.clipboard.writeText(setupSecret);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between py-5 sm:py-8 px-4 sm:px-6 lg:px-8 relative overflow-hidden font-sans transition-colors duration-200">
      {/* Background ambient decorative glows */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-emerald-500/10 dark:bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-emerald-500/10 dark:bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>

      {/* Non-overlapping Top Controls */}
      <div className="relative z-10 w-full max-w-md mx-auto flex items-center justify-between gap-2 pb-4">
        <Link
          href="/"
          className="min-h-[38px] inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white px-3.5 py-2 rounded-xl bg-white/85 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 backdrop-blur-md transition-all shadow-xs"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{language === "vi" ? "Về trang chủ" : "Home"}</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLanguage}
            aria-label="Switch Language"
            className="min-h-[38px] flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/85 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 backdrop-blur-md shadow-xs cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span className="uppercase">{language === "vi" ? "EN" : "VI"}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            title={theme === "dark" ? t("switch_theme_light") : t("switch_theme_dark")}
            aria-label="Toggle Theme"
            className="min-w-[38px] min-h-[38px] flex items-center justify-center p-2 rounded-xl bg-white/85 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white backdrop-blur-md shadow-xs transition-all active:scale-95 cursor-pointer"
          >
            {theme === "dark" ? (
              <Sun className="w-4 h-4 text-amber-400" strokeWidth={1.8} />
            ) : (
              <Moon className="w-4 h-4 text-indigo-600" strokeWidth={1.8} />
            )}
          </button>
        </div>
      </div>

      <div className="relative z-10 sm:mx-auto sm:w-full sm:max-w-md my-auto">
        {/* Brand Header */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 text-white font-extrabold text-2xl shadow-lg shadow-emerald-500/25 mb-3">
            B
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {language === "vi" ? "Chào mừng trở lại!" : "Welcome back!"}
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {language === "vi" ? (
              <>
                Đăng nhập tài khoản <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Budgetly</span> để quản lý chi tiêu thông minh
              </>
            ) : (
              <>
                Sign in to <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Budgetly</span> for smart expense management
              </>
            )}
          </p>
        </div>

        {/* Card Form */}
        <Card padded={false} className="mt-6 py-6 px-5 sm:py-8 sm:px-9 shadow-xl relative">
          {/* Quick Demo Login Pill */}
          <div className="mb-6 p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" strokeWidth={2} />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-bold text-emerald-900 dark:text-emerald-300 truncate">
                    Dùng thử nhanh
                  </p>
                  <StatusBadge tone="info">DEMO</StatusBadge>
                </div>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  demo@budgetly.app / 123456
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={handleUseDemoAccount}
              disabled={isSubmitting}
              className="shrink-0 font-bold"
            >
              1-Click Login
            </Button>
          </div>

          {/* Alert Messages */}
          {errorMessage && (
            <div className="mb-5 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-200 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" strokeWidth={1.8} />
              <span className="leading-relaxed font-medium">{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="mb-5 p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-200 text-xs flex items-center gap-2.5 animate-in fade-in duration-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" strokeWidth={1.8} />
              <span className="leading-relaxed font-medium">{successMessage}</span>
            </div>
          )}

          {twoFactorStep ? (
            <form onSubmit={handleVerifyTwoFactor} className="space-y-4 sm:space-y-5">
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
                        {copiedSecret ? (language === "vi" ? "Đã chép" : "Copied") : (language === "vi" ? "Sao chép" : "Copy")}
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-2">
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
                      <span>{language === "vi" ? "Xác thực & Đăng nhập" : "Verify & Sign In"}</span>
                      <ArrowRight className="w-4 h-4" strokeWidth={2} />
                    </>
                  )}
                </Button>
              </div>
            </form>
          ) : (
          <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
            {/* Email Field */}
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-2">
                Địa chỉ Email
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
                  className="block w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <div className="flex items-center justify-between mb-2">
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
                  className="block w-full pl-10 pr-10 py-3 bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.8} /> : <Eye className="w-4 h-4" strokeWidth={1.8} />}
                </button>
              </div>
            </div>

            {/* Remember Me Option */}
            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-emerald-600 focus:ring-emerald-500/30 accent-emerald-600 cursor-pointer"
                />
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300 select-none">
                  Lưu phiên đăng nhập (30 ngày)
                </span>
              </label>
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[46px] font-bold mt-2 shadow-md shadow-emerald-900/15"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang xác thực...</span>
                </>
              ) : (
                <>
                  <span>Đăng nhập</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={2} />
                </>
              )}
            </Button>
          </form>
          )}

          {/* Footer Navigation */}
          <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 text-center">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chưa có tài khoản Budgetly?{" "}
              <Link
                href="/register"
                className="font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 dark:hover:text-emerald-300 transition-colors"
              >
                Đăng ký miễn phí
              </Link>
            </p>
          </div>
        </Card>

        {/* Security Trust Badge */}
        <div className="mt-6 flex items-center justify-center gap-2 text-slate-400 dark:text-slate-500 text-[11px]">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-500" strokeWidth={1.8} />
          <span>Mã hóa bảo mật Bcrypt & Cơ sở dữ liệu PostgreSQL</span>
        </div>
      </div>
    </div>
  );
}

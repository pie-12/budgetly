"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Moon,
  Send,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { useLanguage } from "@/context/LanguageContext";
import { api, getErrorMessage } from "@/services/api";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import SpendingLoader from "@/components/common/SpendingLoader";

function ForgotPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { theme, toggleTheme } = useTheme();
  const { language, toggleLanguage, t } = useLanguage();

  const initialToken = searchParams.get("token") || "";
  const [step, setStep] = useState<"request" | "reset">(initialToken ? "reset" : "request");

  const [email, setEmail] = useState("");
  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [smtpNotice, setSmtpNotice] = useState<string | null>(null);
  const [resetCompleted, setResetCompleted] = useState(false);

  const handleRequestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setSmtpNotice(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMessage(
        language === "vi" ? "Vui lòng nhập địa chỉ email" : "Please enter your email address"
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.forgotPassword({ email: cleanEmail });
      const { delivery_mode, expires_in_minutes } = res.data;

      setSuccessMessage(
        language === "vi"
          ? `Nếu email ${cleanEmail} tồn tại trên hệ thống, liên kết và mã đặt lại mật khẩu (hiệu lực ${expires_in_minutes} phút) đã được gửi.`
          : `If an account exists for ${cleanEmail}, reset instructions (valid for ${expires_in_minutes} minutes) have been sent.`
      );

      if (delivery_mode === "skipped") {
        setSmtpNotice(
          language === "vi"
            ? "Hệ thống gửi email hiện chưa được kích hoạt. Vui lòng liên hệ quản trị viên để được hỗ trợ đặt lại mật khẩu."
            : "Email delivery is currently unavailable. Please contact an administrator for password reset assistance."
        );
      }
      setStep("reset");
    } catch (err) {
      setErrorMessage(
        getErrorMessage(
          err,
          language === "vi"
            ? "Không thể gửi yêu cầu khôi phục mật khẩu."
            : "Could not send password recovery request."
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setSmtpNotice(null);

    if (!token.trim()) {
      setErrorMessage(
        language === "vi"
          ? "Vui lòng nhập mã token khôi phục từ email"
          : "Please enter the reset token from your email"
      );
      return;
    }
    if (newPassword.length < 6) {
      setErrorMessage(
        language === "vi"
          ? "Mật khẩu mới phải có tối thiểu 6 ký tự"
          : "New password must be at least 6 characters"
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage(
        language === "vi"
          ? "Mật khẩu xác nhận không trùng khớp"
          : "Password confirmation does not match"
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await api.resetPassword({ token: token.trim(), new_password: newPassword });
      setResetCompleted(true);
      setSuccessMessage(
        language === "vi"
          ? "Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ."
          : "Password reset successfully! You can now sign in with your new password."
      );
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setErrorMessage(
        getErrorMessage(
          err,
          language === "vi"
            ? "Mã token không hợp lệ hoặc đã hết hạn."
            : "Reset token is invalid or has expired."
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between py-5 sm:py-8 px-4 sm:px-6 lg:px-8 relative overflow-hidden font-sans transition-colors duration-200">
      {/* Subtle decorative ambient blobs matching auth screens */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Navigation */}
      <div className="relative z-10 w-full max-w-md mx-auto flex items-center justify-between gap-2 pb-4">
        <Link
          href="/login"
          className="min-h-[38px] inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white px-3.5 py-2 rounded-xl bg-white/85 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 backdrop-blur-md transition-all shadow-xs"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{language === "vi" ? "Quay lại đăng nhập" : "Back to Sign In"}</span>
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

      {/* Main Content */}
      <div className="relative z-10 w-full sm:mx-auto sm:max-w-md my-auto">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 text-white shadow-lg shadow-emerald-500/25 mb-3">
            <KeyRound className="w-6 h-6" strokeWidth={2} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {language === "vi" ? "Quên mật khẩu" : "Forgot Password"}
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {language === "vi"
              ? "Khôi phục quyền truy cập tài khoản Budgetly qua email SMTP"
              : "Recover your Budgetly account access via SMTP email verification"}
          </p>
        </div>

        <Card className="mt-6 py-6 px-5 sm:py-7 sm:px-8 shadow-xl backdrop-blur-xl">
          {/* Step Switcher Pills */}
          <div className="grid grid-cols-2 gap-2 mb-5">
            <Pill
              active={step === "request"}
              onClick={() => {
                setStep("request");
                setErrorMessage(null);
                setResetCompleted(false);
              }}
              className="justify-center w-full"
            >
              <Send className="w-3.5 h-3.5 shrink-0" />
              <span>{language === "vi" ? "1. Gửi Email" : "1. Send Email"}</span>
            </Pill>
            <Pill
              active={step === "reset"}
              onClick={() => {
                setStep("reset");
                setErrorMessage(null);
              }}
              className="justify-center w-full"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>{language === "vi" ? "2. Đặt lại MK" : "2. Reset Pass"}</span>
            </Pill>
          </div>

          {errorMessage && (
            <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-200 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span className="leading-relaxed font-medium">{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="mb-4 p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-200 text-xs flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span className="leading-relaxed font-medium">{successMessage}</span>
            </div>
          )}

          {smtpNotice && (
            <div className="mb-4 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-500/40 text-amber-800 dark:text-amber-200 text-[11px] leading-relaxed">
              {smtpNotice}
            </div>
          )}

          {step === "request" ? (
            <form onSubmit={handleRequestEmail} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-2">
                  {language === "vi" ? "Email đăng ký" : "Registered Email"}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="block w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[44px] py-3 rounded-2xl text-sm"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{language === "vi" ? "Đang gửi..." : "Sending..."}</span>
                  </>
                ) : (
                  <>
                    <span>{language === "vi" ? "Gửi hướng dẫn đặt lại" : "Send Reset Link"}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </form>
          ) : resetCompleted ? (
            <div className="space-y-3 pt-1">
              <Button
                type="button"
                onClick={() => router.push("/login")}
                className="w-full min-h-[44px] py-3 rounded-2xl text-sm"
              >
                <span>{language === "vi" ? "Đăng nhập ngay" : "Sign In Now"}</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          ) : (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-2">
                  {language === "vi" ? "Mã khôi phục (Token)" : "Reset Token"}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder={
                      language === "vi"
                        ? "Dán mã token nhận được qua email..."
                        : "Paste the reset token from your email..."
                    }
                    className="block w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-2">
                  {t("new_password")}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="block w-full pl-10 pr-10 py-3 bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs sm:text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label="Toggle password visibility"
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-2">
                  {t("confirm_new_password")}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="block w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs sm:text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[44px] py-3 rounded-2xl text-sm"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{language === "vi" ? "Đang cập nhật..." : "Updating..."}</span>
                  </>
                ) : (
                  <>
                    <span>{t("change_password_btn")}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 text-center">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {language === "vi" ? "Đã nhớ lại mật khẩu? " : "Remembered your password? "}
              <Link
                href="/login"
                className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                {t("login")}
              </Link>
            </p>
          </div>
        </Card>

        <div className="mt-6 flex items-center justify-center gap-2 text-slate-400 dark:text-slate-500 text-[11px]">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-500" />
          <span>
            {language === "vi"
              ? "Token giới hạn thời gian & chỉ sử dụng 1 lần"
              : "Time-limited & single-use recovery token"}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
          <SpendingLoader size="lg" />
        </div>
      }
    >
      <ForgotPasswordContent />
    </Suspense>
  );
}

"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import Button from "@/components/ui/Button";
import GoogleSignInButton from "@/components/auth/GoogleSignInButton";
import AuthShowcaseShell from "@/components/auth/AuthShowcaseShell";
import {
  User as UserIcon,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  Loader2,
  CheckCircle2,
} from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const { register, isAuthenticated, isLoading: authLoading } = useAuth();
  const { language } = useLanguage();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthenticated && !authLoading) {
      router.push("/");
    }
  }, [isAuthenticated, authLoading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!fullName.trim()) {
      setErrorMessage(
        language === "vi" ? "Vui lòng nhập họ và tên của bạn" : "Please enter your full name"
      );
      return;
    }
    if (!email.trim()) {
      setErrorMessage(
        language === "vi" ? "Vui lòng nhập địa chỉ email" : "Please enter your email address"
      );
      return;
    }
    if (!password) {
      setErrorMessage(
        language === "vi" ? "Vui lòng nhập mật khẩu" : "Please enter a password"
      );
      return;
    }
    if (password.length < 6) {
      setErrorMessage(
        language === "vi"
          ? "Mật khẩu phải có tối thiểu 6 ký tự"
          : "Password must be at least 6 characters long"
      );
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage(
        language === "vi"
          ? "Mật khẩu xác nhận không khớp với mật khẩu đã nhập"
          : "Password confirmation does not match"
      );
      return;
    }
    if (!agreeTerms) {
      setErrorMessage(
        language === "vi"
          ? "Vui lòng đồng ý với Điều khoản sử dụng & Chính sách bảo mật"
          : "Please agree to the Terms of Service and Privacy Policy"
      );
      return;
    }

    setIsSubmitting(true);
    const result = await register(email, password, fullName);
    setIsSubmitting(false);

    if (result.success) {
      setSuccessMessage(
        language === "vi"
          ? "Đăng ký tài khoản thành công! Đang chuyển hướng..."
          : "Account created successfully! Redirecting..."
      );
      setTimeout(() => {
        router.push("/");
      }, 700);
    } else {
      setErrorMessage(
        result.message ||
          (language === "vi" ? "Đăng ký không thành công" : "Registration failed")
      );
    }
  };

  return (
    <AuthShowcaseShell
      mode="register"
      mobileTitle={language === "vi" ? "Tạo tài khoản mới" : "Create Account"}
      mobileSubtitle={
        language === "vi" ? (
          <>
            Khởi đầu quản lý tài chính thông minh cùng{" "}
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
              Budgetly AI
            </span>
          </>
        ) : (
          <>
            Start smart financial tracking with{" "}
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
              Budgetly AI
            </span>
          </>
        )
      }
      cardTitle={language === "vi" ? "Tạo tài khoản mới" : "Create your account"}
      cardSubtitle={
        language === "vi"
          ? "Đăng ký nhanh với Google hoặc điền thông tin cá nhân bên dưới."
          : "Sign up quickly with Google or fill in your details below."
      }
      footer={
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {language === "vi" ? "Đã có tài khoản Budgetly? " : "Already have a Budgetly account? "}
          <Link
            href="/login"
            className="font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 dark:hover:text-emerald-300 transition-colors"
          >
            {language === "vi" ? "Đăng nhập ngay" : "Sign in now"}
          </Link>
        </p>
      }
    >
      {/* Alert Messages */}
      {errorMessage && (
        <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-200 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
          <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" strokeWidth={1.8} />
          <span className="leading-relaxed font-medium">{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div className="mb-4 p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-200 text-xs flex items-center gap-2.5 animate-in fade-in duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" strokeWidth={1.8} />
          <span className="leading-relaxed font-medium">{successMessage}</span>
        </div>
      )}

      <div className="space-y-4">
        <GoogleSignInButton
          disabled={isSubmitting}
          label={language === "vi" ? "Đăng ký nhanh với Google" : "Continue with Google"}
          onError={(msg) => {
            setSuccessMessage(null);
            setErrorMessage(msg);
          }}
        />

        <div className="relative flex items-center py-0.5">
          <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
          <span className="shrink-0 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {language === "vi" ? "Hoặc đăng ký bằng email" : "Or register with email"}
          </span>
          <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Full Name & Email grid on sm+ for compact balanced card */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                {language === "vi" ? "Họ và Tên" : "Full Name"}
              </label>
              <div className="relative rounded-2xl shadow-xs">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <UserIcon className="w-4 h-4" strokeWidth={1.8} />
                </div>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nguyễn Văn A"
                  className="block w-full pl-10 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
                />
              </div>
            </div>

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
                  className="block w-full pl-10 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
                />
              </div>
            </div>
          </div>

          {/* Password Field */}
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Mật khẩu (Tối thiểu 6 ký tự)" : "Password (Min 6 characters)"}
            </label>
            <div className="relative rounded-2xl shadow-xs">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Lock className="w-4 h-4" strokeWidth={1.8} />
              </div>
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="block w-full pl-10 pr-10 py-2.5 bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all font-mono"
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
                {showPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.8} /> : <Eye className="w-4 h-4" strokeWidth={1.8} />}
              </button>
            </div>
          </div>

          {/* Confirm Password Field */}
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Xác nhận Mật khẩu" : "Confirm Password"}
            </label>
            <div className="relative rounded-2xl shadow-xs">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Lock className="w-4 h-4" strokeWidth={1.8} />
              </div>
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="block w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all font-mono"
              />
            </div>
          </div>

          {/* Terms Agreement */}
          <div className="pt-0.5">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-emerald-600 focus:ring-emerald-500/30 accent-emerald-600 cursor-pointer shrink-0"
              />
              <span className="text-xs text-slate-500 dark:text-slate-400 select-none leading-relaxed">
                {language === "vi" ? (
                  <>
                    Tôi đồng ý với{" "}
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      Điều khoản dịch vụ
                    </span>{" "}
                    và{" "}
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      Chính sách bảo mật
                    </span>{" "}
                    của Budgetly
                  </>
                ) : (
                  <>
                    I agree to Budgetly&apos;s{" "}
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      Terms of Service
                    </span>{" "}
                    and{" "}
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      Privacy Policy
                    </span>
                  </>
                )}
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
                <span>
                  {language === "vi" ? "Đang đăng ký tài khoản..." : "Creating account..."}
                </span>
              </>
            ) : (
              <>
                <span>{language === "vi" ? "Tạo tài khoản mới" : "Create Account"}</span>
                <ArrowRight className="w-4 h-4" strokeWidth={2} />
              </>
            )}
          </Button>
        </form>
      </div>
    </AuthShowcaseShell>
  );
}

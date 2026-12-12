"use client";

import { useState, useEffect } from "react";
import UserShell from "@/components/layout/UserShell";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useLanguage } from "@/context/LanguageContext";
import { api, getErrorMessage } from "@/services/api";
import Card from "@/components/ui/Card";
import SectionHeader from "@/components/ui/SectionHeader";
import Button from "@/components/ui/Button";
import StatusBadge from "@/components/ui/StatusBadge";
import QrCodeSvg from "@/components/ui/QrCodeSvg";
import { PageLoadingOverlay } from "@/components/common/SpendingLoader";
import UserAvatar from "@/components/common/UserAvatar";
import {
  User,
  Moon,
  Sun,
  Sparkles,
  Bell,
  Shield,
  Save,
  Check,
  LogOut,
  Mail,
  Palette,
  Bot,
  Globe,
  Lock,
  KeyRound,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Copy,
} from "lucide-react";

export default function SettingsPage() {
  const { user, logout, refreshUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();

  const [fullNameOverride, setFullNameOverride] = useState<string | null>(null);
  const fullName = fullNameOverride ?? (user?.full_name || "");
  const email = user?.email || "";

  const [nlpEnabled, setNlpEnabled] = useState(true);
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [ocrAutoTag, setOcrAutoTag] = useState(true);
  const [isLoadingPrefs, setIsLoadingPrefs] = useState(true);
  const [savingPrefKey, setSavingPrefKey] = useState<
    "nlp_enabled" | "alerts_enabled" | "ocr_auto_tag" | null
  >(null);
  const [prefsError, setPrefsError] = useState<string | null>(null);
  const [prefsSavedMessage, setPrefsSavedMessage] = useState<string | null>(null);
  const [prefsReloadKey, setPrefsReloadKey] = useState(0);

  // Profile save state
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Two-Factor Authentication (TOTP 2FA) state
  const [totpEnabled, setTotpEnabled] = useState(false);
  const [twoFactorRequiredPolicy, setTwoFactorRequiredPolicy] = useState(false);
  const [isLoading2FA, setIsLoading2FA] = useState(true);
  const [isProcessing2FA, setIsProcessing2FA] = useState(false);
  const [twoFactorSecret, setTwoFactorSecret] = useState<string | null>(null);
  const [twoFactorUri, setTwoFactorUri] = useState<string | null>(null);
  const [twoFactorOtp, setTwoFactorOtp] = useState("");
  const [twoFactorError, setTwoFactorError] = useState<string | null>(null);
  const [twoFactorSuccess, setTwoFactorSuccess] = useState<string | null>(null);
  const [copiedTwoFactorSecret, setCopiedTwoFactorSecret] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .getPreferences()
      .then((res) => {
        if (!cancelled) {
          setNlpEnabled(res.data.nlp_enabled);
          setAlertsEnabled(res.data.alerts_enabled);
          setOcrAutoTag(res.data.ocr_auto_tag);
          setPrefsError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setPrefsError(
            getErrorMessage(
              err,
              language === "vi"
                ? "Không thể tải tùy chọn AI từ máy chủ."
                : "Could not load AI preferences from server."
            )
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingPrefs(false);
      });

    return () => {
      cancelled = true;
    };
  }, [prefsReloadKey, language]);

  useEffect(() => {
    let cancelled = false;
    api
      .getTwoFactorStatus()
      .then((res) => {
        if (cancelled) return;
        setTotpEnabled(Boolean(res.data.totp_enabled));
        setTwoFactorRequiredPolicy(Boolean(res.data.two_factor_required));
      })
      .catch(() => {
        // Fallback to user profile claim if status lookup fails
        if (!cancelled) {
          setTotpEnabled(Boolean(user?.totp_enabled));
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading2FA(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.totp_enabled]);

  const handleTogglePreference = async (
    key: "nlp_enabled" | "alerts_enabled" | "ocr_auto_tag",
    nextValue: boolean
  ) => {
    const previous = {
      nlp_enabled: nlpEnabled,
      alerts_enabled: alertsEnabled,
      ocr_auto_tag: ocrAutoTag,
    };

    setPrefsError(null);
    setPrefsSavedMessage(null);
    setSavingPrefKey(key);

    if (key === "nlp_enabled") setNlpEnabled(nextValue);
    if (key === "alerts_enabled") setAlertsEnabled(nextValue);
    if (key === "ocr_auto_tag") setOcrAutoTag(nextValue);

    try {
      const res = await api.updatePreferences({ [key]: nextValue });
      setNlpEnabled(res.data.nlp_enabled);
      setAlertsEnabled(res.data.alerts_enabled);
      setOcrAutoTag(res.data.ocr_auto_tag);
      setPrefsSavedMessage(
        language === "vi" ? "Đã lưu tùy chọn AI." : "AI preference saved."
      );
      setTimeout(() => setPrefsSavedMessage(null), 2500);
    } catch (err) {
      // Rollback UI state if backend update fails
      setNlpEnabled(previous.nlp_enabled);
      setAlertsEnabled(previous.alerts_enabled);
      setOcrAutoTag(previous.ocr_auto_tag);
      setPrefsError(
        getErrorMessage(
          err,
          language === "vi"
            ? "Không thể lưu tùy chọn AI. Đã khôi phục trạng thái trước đó."
            : "Failed to save preference. Reverted to previous value."
        )
      );
    } finally {
      setSavingPrefKey(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setIsSavingProfile(true);

    try {
      await api.updateProfile({ full_name: fullName.trim() });
      await refreshUser();
      setFullNameOverride(null);
      setIsSaved(true);
      setTimeout(() => {
        setIsSaved(false);
      }, 3000);
    } catch (err) {
      setProfileError(getErrorMessage(err, "Không thể cập nhật hồ sơ người dùng."));
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    const requiresCurrentPassword = user?.has_password !== false;
    if (requiresCurrentPassword && !currentPassword) {
      setPasswordError(language === "vi" ? "Vui lòng nhập mật khẩu hiện tại." : "Please enter your current password.");
      return;
    }

    if (newPassword.length < 6) {
      setPasswordError(t("password_min_length"));
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError(t("password_mismatch"));
      return;
    }

    setIsSavingPassword(true);
    try {
      await api.changePassword({
        current_password: requiresCurrentPassword ? currentPassword : undefined,
        new_password: newPassword,
      });

      await refreshUser();
      setPasswordSuccess(t("change_password_success"));
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      setTimeout(() => {
        setPasswordSuccess(null);
      }, 5000);
    } catch (err) {
      setPasswordError(getErrorMessage(err, language === "vi" ? "Đổi mật khẩu thất bại. Vui lòng kiểm tra lại mật khẩu hiện tại." : "Failed to change password. Please verify current password."));
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleSetupTwoFactor = async () => {
    setTwoFactorError(null);
    setTwoFactorSuccess(null);
    setIsProcessing2FA(true);
    try {
      const res = await api.setupTwoFactor();
      setTwoFactorSecret(res.data.secret);
      setTwoFactorUri(res.data.otpauth_uri);
      setTwoFactorOtp("");
    } catch (err) {
      setTwoFactorError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể khởi tạo mã bí mật 2FA." : "Could not generate 2FA secret."
        )
      );
    } finally {
      setIsProcessing2FA(false);
    }
  };

  const handleVerifyTwoFactorSetup = async () => {
    setTwoFactorError(null);
    setTwoFactorSuccess(null);
    const clean = twoFactorOtp.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(clean)) {
      setTwoFactorError(
        language === "vi" ? "Vui lòng nhập đủ 6 chữ số mã OTP." : "Please enter a valid 6-digit OTP code."
      );
      return;
    }

    setIsProcessing2FA(true);
    try {
      await api.verifyTwoFactor({ code: clean });
      setTotpEnabled(true);
      setTwoFactorSecret(null);
      setTwoFactorUri(null);
      setTwoFactorOtp("");
      await refreshUser();
      setTwoFactorSuccess(
        language === "vi"
          ? "Đã kích hoạt xác thực hai yếu tố (2FA) thành công!"
          : "Two-factor authentication (2FA) enabled successfully!"
      );
    } catch (err) {
      setTwoFactorError(
        getErrorMessage(
          err,
          language === "vi" ? "Mã OTP không hợp lệ hoặc đã hết hạn." : "Invalid or expired OTP code."
        )
      );
    } finally {
      setIsProcessing2FA(false);
    }
  };

  const handleDisableTwoFactor = async () => {
    setTwoFactorError(null);
    setTwoFactorSuccess(null);
    const clean = twoFactorOtp.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(clean)) {
      setTwoFactorError(
        language === "vi"
          ? "Nhập mã OTP 6 số hiện tại để tắt 2FA."
          : "Enter your current 6-digit OTP code to disable 2FA."
      );
      return;
    }

    setIsProcessing2FA(true);
    try {
      await api.disableTwoFactor(clean);
      setTotpEnabled(false);
      setTwoFactorOtp("");
      await refreshUser();
      setTwoFactorSuccess(
        language === "vi"
          ? "Đã tắt xác thực hai yếu tố (2FA)."
          : "Two-factor authentication disabled."
      );
    } catch (err) {
      setTwoFactorError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể tắt 2FA." : "Could not disable 2FA."
        )
      );
    } finally {
      setIsProcessing2FA(false);
    }
  };

  const handleCopyTwoFactorSecret = async () => {
    if (!twoFactorSecret || typeof navigator === "undefined" || !navigator.clipboard) return;
    await navigator.clipboard.writeText(twoFactorSecret);
    setCopiedTwoFactorSecret(true);
    setTimeout(() => setCopiedTwoFactorSecret(false), 2000);
  };

  return (
    <UserShell>
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[1400px] flex flex-col gap-5 p-3.5 sm:gap-6 sm:p-6 lg:p-8">
          <SectionHeader
            size="page"
            title={t("settings_title")}
            subtitle={t("settings_subtitle")}
          />

          <div className="w-full space-y-5 sm:space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6 items-stretch">
              {/* Row 1 Left: User Profile Card */}
              <form onSubmit={handleSave} className="h-full">
                <Card className="h-full flex flex-col justify-between gap-5">
                  <div className="space-y-5">
                    <div className="flex items-center justify-between gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/60 dark:border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                          <User className="w-4 h-4" strokeWidth={2} />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                            {t("profile_info")}
                          </h3>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {language === "vi"
                              ? "Cập nhật tên hiển thị và thông tin tài khoản cá nhân"
                              : "Update your display name and account details"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {user?.google_linked && (
                          <StatusBadge tone="success">GOOGLE</StatusBadge>
                        )}
                        <StatusBadge tone={user?.role === "admin" ? "info" : "neutral"}>
                          {(user?.role || "user").toUpperCase()}
                        </StatusBadge>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800/70">
                      <UserAvatar
                        src={user?.avatar_url}
                        name={user?.full_name}
                        email={user?.email}
                        sizeClass="w-10 h-10"
                        roundedClass="rounded-xl"
                        textClassName="text-sm font-extrabold"
                      />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                          {fullName.trim() || user?.email || "Budgetly User"}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {email || "—"}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {t("full_name")}
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={fullName}
                            onChange={(e) => setFullNameOverride(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500 transition-colors"
                            placeholder={language === "vi" ? "Nhập họ và tên..." : "Enter full name..."}
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {t("email")}
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="email"
                            value={email}
                            disabled
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400 cursor-not-allowed"
                          />
                        </div>
                      </div>
                    </div>

                    {profileError && (
                      <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{profileError}</span>
                      </div>
                    )}

                    {isSaved && (
                      <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2">
                        <Check className="w-4 h-4 shrink-0" />
                        <span>{t("profile_updated_success")}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800/80">
                    <Button
                      type="submit"
                      disabled={isSavingProfile}
                      className="w-full sm:w-auto min-h-[42px]"
                    >
                      {isSavingProfile ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{language === "vi" ? "Đang lưu..." : "Saving..."}</span>
                        </>
                      ) : isSaved ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>{language === "vi" ? "Đã lưu thay đổi" : "Profile saved"}</span>
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" />
                          <span>{t("save_settings")}</span>
                        </>
                      )}
                    </Button>
                  </div>
                </Card>
              </form>

              {/* Row 1 Right: Security & Change Password Card */}
              <Card className="h-full flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200/60 dark:border-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                      <KeyRound className="w-4 h-4" strokeWidth={2} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                        {t("security_settings")}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {t("security_desc")}
                      </p>
                    </div>
                  </div>

                  {passwordError && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{passwordError}</span>
                    </div>
                  )}

                  {passwordSuccess && (
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2">
                      <Check className="w-4 h-4 shrink-0" />
                      <span>{passwordSuccess}</span>
                    </div>
                  )}

                  <div className="space-y-3.5">
                    {user?.has_password === false ? (
                      <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-500/25 text-xs text-emerald-800 dark:text-emerald-200 leading-relaxed">
                        {language === "vi"
                          ? "Tài khoản này đăng nhập bằng Google và chưa có mật khẩu riêng. Bạn có thể đặt mật khẩu bên dưới để đăng nhập thêm bằng email."
                          : "This account signs in via Google without a local password yet. Set one below if you also want email/password login."}
                      </div>
                    ) : (
                    /* Current Password */
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t("current_password")}
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={showCurrentPassword ? "text" : "password"}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500 transition-colors"
                          placeholder="••••••••"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                        >
                          {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    )}

                    {/* New Password & Confirm */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {t("new_password")}
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type={showNewPassword ? "text" : "password"}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500 transition-colors"
                            placeholder={language === "vi" ? "Tối thiểu 6 ký tự..." : "Minimum 6 characters..."}
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword(!showNewPassword)}
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                          >
                            {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {t("confirm_new_password")}
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type={showConfirmPassword ? "text" : "password"}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500 transition-colors"
                            placeholder={language === "vi" ? "Nhập lại mật khẩu mới..." : "Re-enter new password..."}
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                          >
                            {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800/80">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleChangePassword}
                    disabled={
                      isSavingPassword ||
                      (user?.has_password !== false && !currentPassword) ||
                      !newPassword
                    }
                    className="w-full sm:w-auto min-h-[42px] border-amber-300 dark:border-amber-500/30 bg-amber-50 hover:bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
                  >
                    {isSavingPassword ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{language === "vi" ? "Đang xử lý..." : "Updating..."}</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>{t("change_password_btn")}</span>
                      </>
                    )}
                  </Button>
                </div>
              </Card>

              {/* Row 2 Left: Theme & Appearance Card */}
              <Card className="h-full flex flex-col justify-between gap-5">
                <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-200/60 dark:border-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                    <Palette className="w-4 h-4" strokeWidth={2} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                      {t("appearance_mode")}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {language === "vi" ? "Tùy chọn phong cách hiển thị ứng dụng phù hợp với môi trường làm việc" : "Display styling and color scheme preferences"}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
                  {/* Light Mode Button */}
                  <button
                    type="button"
                    onClick={() => setTheme("light")}
                    className={`p-4 min-h-[116px] rounded-xl border flex flex-col items-center justify-center gap-3 transition-all cursor-pointer ${
                      theme === "light"
                        ? "bg-emerald-50/80 dark:bg-emerald-950/70 border-emerald-500 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-500/20 shadow-xs"
                        : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="w-9 h-9 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center">
                      <Sun className="w-4 h-4" />
                    </div>
                    <div className="text-center">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{t("light_mode")}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {language === "vi" ? "Sạch sẽ, dịu mắt ban ngày" : "Clean daylight contrast"}
                      </div>
                    </div>
                  </button>

                  {/* Dark Mode Button */}
                  <button
                    type="button"
                    onClick={() => setTheme("dark")}
                    className={`p-4 min-h-[116px] rounded-xl border flex flex-col items-center justify-center gap-3 transition-all cursor-pointer ${
                      theme === "dark"
                        ? "bg-emerald-50/80 dark:bg-emerald-950/70 border-emerald-500 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-500/20 shadow-xs"
                        : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="w-9 h-9 rounded-full bg-slate-800 text-slate-200 flex items-center justify-center">
                      <Moon className="w-4 h-4" />
                    </div>
                    <div className="text-center">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{t("dark_mode")}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {language === "vi" ? "Fintech hiện đại, tập trung cao" : "Modern sleek fintech aesthetics"}
                      </div>
                    </div>
                  </button>
                </div>
              </Card>

              {/* Row 2 Right: Language Selection Card */}
              <Card className="h-full flex flex-col justify-between gap-5">
                <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/60 dark:border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                    <Globe className="w-4 h-4" strokeWidth={2} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                      {language === "vi" ? "Ngôn ngữ hệ thống (Language)" : "System Language"}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {language === "vi" ? "Đồng bộ ngôn ngữ hiển thị trên toàn bộ trang người dùng và trang quản trị" : "Synchronize language across both user portal and admin side"}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
                  {/* Vietnamese */}
                  <button
                    type="button"
                    onClick={() => setLanguage("vi")}
                    className={`p-4 min-h-[116px] rounded-xl border flex flex-col items-center justify-center gap-3 transition-all cursor-pointer ${
                      language === "vi"
                        ? "bg-emerald-50/80 dark:bg-emerald-950/70 border-emerald-500 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-500/20 shadow-xs"
                        : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="w-9 h-9 rounded-full bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 font-extrabold text-xs flex items-center justify-center shrink-0">
                      VN
                    </div>
                    <div className="text-center">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">Tiếng Việt</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Mặc định hệ thống</div>
                    </div>
                  </button>

                  {/* English */}
                  <button
                    type="button"
                    onClick={() => setLanguage("en")}
                    className={`p-4 min-h-[116px] rounded-xl border flex flex-col items-center justify-center gap-3 transition-all cursor-pointer ${
                      language === "en"
                        ? "bg-emerald-50/80 dark:bg-emerald-950/70 border-emerald-500 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-500/20 shadow-xs"
                        : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-extrabold text-xs flex items-center justify-center shrink-0">
                      EN
                    </div>
                    <div className="text-center">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">English</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Global language</div>
                    </div>
                  </button>
                </div>
              </Card>

              {/* Row 3 Left: AI & Automation Configuration */}
              <Card className="h-full flex flex-col gap-5">
                <div className="flex items-center justify-between gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/60 dark:border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                      <Bot className="w-4 h-4" strokeWidth={2} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                        {t("ai_config")}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {language === "vi" ? "Thiết lập xử lý ngôn ngữ tự nhiên và cảnh báo chi tiêu" : "NLP transaction parsing and smart budget anomaly rules"}
                      </p>
                    </div>
                  </div>
                  {(isLoadingPrefs || savingPrefKey) && (
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                      <span>{language === "vi" ? "Đang đồng bộ..." : "Syncing..."}</span>
                    </span>
                  )}
                </div>

                {prefsError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{prefsError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsLoadingPrefs(true);
                        setPrefsError(null);
                        setPrefsReloadKey((k) => k + 1);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-rose-100 dark:bg-rose-500/20 font-semibold hover:bg-rose-200 dark:hover:bg-rose-500/30 cursor-pointer shrink-0"
                    >
                      {t("retry")}
                    </button>
                  </div>
                )}

                {prefsSavedMessage && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{prefsSavedMessage}</span>
                  </div>
                )}

                <div className="flex-1 flex flex-col justify-between gap-3.5">
                  <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800/70">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                          {language === "vi" ? "Phân tích tự động bằng NLP" : "Automatic NLP categorization"}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 pl-6 leading-relaxed">
                        {language === "vi" ? "Tự động trích xuất số tiền, tên ví và danh mục chi tiêu từ câu nhập tự nhiên hoặc giọng nói" : "Extract amounts, wallets, and categories from natural voice or text"}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={nlpEnabled}
                      aria-label={language === "vi" ? "Phân tích tự động bằng NLP" : "Automatic NLP categorization"}
                      disabled={isLoadingPrefs || savingPrefKey !== null}
                      onClick={() => void handleTogglePreference("nlp_enabled", !nlpEnabled)}
                      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border-2 border-transparent transition-colors duration-200 cursor-pointer disabled:opacity-50 ${
                        nlpEnabled ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700"
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                          nlpEnabled ? "translate-x-5.5" : "translate-x-0.5"
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800/70">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Bell className="w-4 h-4 text-amber-500 shrink-0" />
                        <span className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                          {language === "vi" ? "Cảnh báo vượt hạn mức thông minh" : "Smart overspending alerts"}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 pl-6 leading-relaxed">
                        {language === "vi" ? "Kích hoạt cảnh báo khi dự báo chi tiêu trong tháng vượt quá 90% giới hạn ngân sách" : "Trigger warnings when projected spend exceeds 90% of budget cap"}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={alertsEnabled}
                      aria-label={language === "vi" ? "Cảnh báo vượt hạn mức thông minh" : "Smart overspending alerts"}
                      disabled={isLoadingPrefs || savingPrefKey !== null}
                      onClick={() => void handleTogglePreference("alerts_enabled", !alertsEnabled)}
                      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border-2 border-transparent transition-colors duration-200 cursor-pointer disabled:opacity-50 ${
                        alertsEnabled ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700"
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                          alertsEnabled ? "translate-x-5.5" : "translate-x-0.5"
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800/70">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Shield className="w-4 h-4 text-blue-500 shrink-0" />
                        <span className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                          {language === "vi" ? "Tự động phân loại sau OCR" : "Auto-tagging after OCR"}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 pl-6 leading-relaxed">
                        {language === "vi" ? "Tự động gắn thẻ danh mục thông minh dựa trên nội dung hàng hóa sau khi quét hóa đơn" : "Automatically assign category based on invoice item contents"}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={ocrAutoTag}
                      aria-label={language === "vi" ? "Tự động phân loại sau OCR" : "Auto-tagging after OCR"}
                      disabled={isLoadingPrefs || savingPrefKey !== null}
                      onClick={() => void handleTogglePreference("ocr_auto_tag", !ocrAutoTag)}
                      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border-2 border-transparent transition-colors duration-200 cursor-pointer disabled:opacity-50 ${
                        ocrAutoTag ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700"
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                          ocrAutoTag ? "translate-x-5.5" : "translate-x-0.5"
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </Card>

              {/* Row 3 Right: Two-Factor Authentication (2FA) Card */}
              <Card className="h-full flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/60 dark:border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                        <ShieldCheck className="w-4 h-4" strokeWidth={2} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                          {language === "vi" ? "Xác thực Hai Yếu Tố (2FA / TOTP)" : "Two-Factor Authentication (2FA / TOTP)"}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {language === "vi"
                            ? "Bảo vệ tài khoản bằng mã OTP 6 chữ số thay đổi mỗi 30 giây"
                            : "Protect your account with a time-based 6-digit authenticator code"}
                        </p>
                      </div>
                    </div>
                    <StatusBadge tone={totpEnabled ? "success" : "neutral"}>
                      {isLoading2FA
                        ? "..."
                        : totpEnabled
                        ? language === "vi"
                          ? "Đã bật 2FA"
                          : "2FA Enabled"
                        : language === "vi"
                        ? "Chưa bật"
                        : "Not Enabled"}
                    </StatusBadge>
                  </div>

                  {twoFactorRequiredPolicy && (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-200 text-[11px] leading-relaxed">
                      {language === "vi"
                        ? "Chính sách hệ thống đang bật bắt buộc 2FA (`two_factor_required = true`) cho tài khoản Quản trị viên khi đăng nhập."
                        : "System policy currently enforces 2FA (`two_factor_required = true`) on Administrator sign-ins."}
                    </div>
                  )}

                  {twoFactorError && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{twoFactorError}</span>
                    </div>
                  )}

                  {twoFactorSuccess && (
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2">
                      <Check className="w-4 h-4 shrink-0" />
                      <span>{twoFactorSuccess}</span>
                    </div>
                  )}

                  {!totpEnabled && !twoFactorSecret && (
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800/70 space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                      <p className="font-semibold text-slate-800 dark:text-slate-100">
                        {language === "vi"
                          ? "Tăng cường lớp bảo vệ đăng nhập:"
                          : "Add an extra layer of sign-in security:"}
                      </p>
                      <ul className="space-y-1.5 text-[11px] text-slate-500 dark:text-slate-400 list-disc pl-4">
                        <li>
                          {language === "vi"
                            ? "Sinh mã QR nội bộ chuẩn TOTP để quét bằng Google Authenticator hoặc Authy."
                            : "Generates an offline TOTP QR code compatible with Google Authenticator or Authy."}
                        </li>
                        <li>
                          {language === "vi"
                            ? "Khóa bí mật được lưu an toàn và không gửi qua dịch vụ tạo QR bên ngoài."
                            : "Secret key is rendered locally without calling third-party QR endpoints."}
                        </li>
                      </ul>
                    </div>
                  )}

                  {!totpEnabled && twoFactorSecret && (
                    <div className="flex flex-col gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800/80">
                      {twoFactorUri && (
                        <div className="flex flex-col items-center justify-center gap-2">
                          <QrCodeSvg
                            value={twoFactorUri}
                            size={160}
                            label={language === "vi" ? "Mã QR thiết lập 2FA" : "2FA Setup QR Code"}
                          />
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
                            {language === "vi"
                              ? "Quét bằng Google Authenticator / Authy"
                              : "Scan with Google Authenticator / Authy"}
                          </span>
                        </div>
                      )}

                      <div className="min-w-0 space-y-3">
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {language === "vi"
                            ? "Bước 1: Quét mã QR bên trên hoặc sao chép khóa bí mật:"
                            : "Step 1: Scan the QR code above or copy this secret key:"}
                        </p>
                        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                          <code className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100 break-all">
                            {twoFactorSecret}
                          </code>
                          <Button
                            type="button"
                            size="sm"
                            onClick={handleCopyTwoFactorSecret}
                            className="shrink-0"
                          >
                            <Copy className="w-3 h-3" />
                            <span>{copiedTwoFactorSecret ? (language === "vi" ? "Đã chép" : "Copied") : (language === "vi" ? "Sao chép" : "Copy")}</span>
                          </Button>
                        </div>

                        <div className="pt-1 space-y-2">
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {language === "vi"
                              ? "Bước 2: Nhập mã OTP 6 chữ số để kích hoạt:"
                              : "Step 2: Enter the 6-digit OTP code to activate:"}
                          </label>
                          <div className="flex flex-col sm:flex-row gap-2.5">
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              value={twoFactorOtp}
                              onChange={(e) => setTwoFactorOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                              placeholder="123456"
                              className="flex-1 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono tracking-widest text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                            />
                            <Button
                              type="button"
                              onClick={handleVerifyTwoFactorSetup}
                              disabled={isProcessing2FA}
                              className="min-h-[42px]"
                            >
                              {language === "vi" ? "Xác nhận & Bật 2FA" : "Verify & Enable 2FA"}
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {totpEnabled && (
                    <div className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800/80">
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        {language === "vi"
                          ? "Tài khoản đang được bảo vệ bởi xác thực hai yếu tố (TOTP)."
                          : "Your account is protected with two-factor authentication (TOTP)."}
                      </p>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {language === "vi"
                          ? "Nhập mã OTP hiện tại nếu bạn muốn tắt 2FA:"
                          : "Enter a current OTP code if you wish to disable 2FA:"}
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={twoFactorOtp}
                          onChange={(e) => setTwoFactorOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                          placeholder="123456"
                          className="flex-1 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono tracking-widest text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                        />
                        <Button
                          type="button"
                          variant="danger"
                          onClick={handleDisableTwoFactor}
                          disabled={isProcessing2FA}
                          className="min-h-[42px]"
                        >
                          {language === "vi" ? "Tắt 2FA" : "Disable 2FA"}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {!totpEnabled && !twoFactorSecret && (
                  <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800/80">
                    <Button
                      type="button"
                      onClick={handleSetupTwoFactor}
                      disabled={isLoading2FA || isProcessing2FA}
                      className="w-full sm:w-auto min-h-[42px]"
                    >
                      {isProcessing2FA ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                      <span>{language === "vi" ? "Thiết lập 2FA ngay" : "Set up 2FA"}</span>
                    </Button>
                  </div>
                )}
              </Card>
            </div>

            {/* Session / Logout Strip */}
            <Card className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {language === "vi" ? "Phiên đăng nhập hiện tại" : "Current Sign-in Session"}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {email
                    ? language === "vi"
                      ? `Đang hoạt động với tài khoản ${email}`
                      : `Signed in as ${email}`
                    : language === "vi"
                    ? "Phiên làm việc cục bộ"
                    : "Local session"}
                </p>
              </div>
              <Button
                type="button"
                variant="danger"
                onClick={logout}
                className="w-full sm:w-auto min-h-[42px]"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t("logout")}</span>
              </Button>
            </Card>
          </div>
        </div>
      </main>
      <PageLoadingOverlay show={isLoadingPrefs || isLoading2FA} />
    </UserShell>
  );
}

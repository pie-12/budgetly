"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminHeader from "@/components/admin/AdminHeader";
import { useLanguage } from "@/context/LanguageContext";
import { api, getErrorMessage } from "@/services/api";
import {
  Cpu,
  Mail,
  ShieldAlert,
  CheckCircle2,
  Save,
  Globe,
  Lock,
  ExternalLink,
  RefreshCw,
  AlertCircle,
  Loader2,
} from "lucide-react";

export default function AdminSettingsPage() {
  const { language, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<"general" | "ai" | "email" | "security">("general");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [aiModel, setAiModel] = useState("gemini-2.5-flash");
  const [aiConfidence, setAiConfidence] = useState(75);
  const [smtpHost, setSmtpHost] = useState("smtp.gmail.com");
  const [smtpPort, setSmtpPort] = useState(587);
  const [smtpUser, setSmtpUser] = useState("");
  const [twoFactorRequired, setTwoFactorRequired] = useState(false);

  const showNotification = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadSettings = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .getAdminSettings()
      .then((res) => {
        if (cancelled) return;
        const s = res.data.settings || {};
        setMaintenanceMode(s.maintenance_mode === "true");
        if (s.ai_model) setAiModel(s.ai_model);
        if (s.ocr_confidence_threshold) {
          const parsed = parseFloat(s.ocr_confidence_threshold);
          if (Number.isFinite(parsed)) {
            setAiConfidence(Math.round(parsed <= 1 ? parsed * 100 : parsed));
          }
        }
        if (s.smtp_host !== undefined) setSmtpHost(s.smtp_host);
        if (s.smtp_port !== undefined) {
          const p = parseInt(s.smtp_port, 10);
          if (Number.isFinite(p)) setSmtpPort(p);
        }
        if (s.smtp_user !== undefined) setSmtpUser(s.smtp_user);
        setTwoFactorRequired(s.two_factor_required === "true");
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            getErrorMessage(
              err,
              language === "vi"
                ? "Không thể tải cấu hình hệ thống."
                : "Could not load system settings."
            )
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey, language]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      await api.updateAdminSettings({
        maintenance_mode: maintenanceMode,
        ai_model: aiModel,
        ocr_confidence_threshold: (aiConfidence / 100).toFixed(2),
        smtp_host: smtpHost.trim(),
        smtp_port: String(smtpPort),
        smtp_user: smtpUser.trim(),
        two_factor_required: twoFactorRequired,
      });
      showNotification(
        language === "vi"
          ? "Đã lưu cấu hình hệ thống vào PostgreSQL!"
          : "System settings saved to PostgreSQL!"
      );
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          language === "vi"
            ? "Không thể lưu cấu hình hệ thống."
            : "Failed to update system settings."
        )
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex-1 pb-12 font-sans transition-colors duration-200">
      <AdminHeader
        title={
          language === "vi"
            ? "Cấu hình hệ thống & quản trị trung tâm"
            : "System Settings & Configuration"
        }
        subtitle={
          language === "vi"
            ? "Đồng bộ trực tiếp với PostgreSQL: chế độ bảo trì, AI Engine OCR, máy chủ SMTP và bảo mật 2FA"
            : "PostgreSQL-backed system flags: maintenance mode, AI Engine OCR, SMTP relay and 2FA"
        }
      />

      <div className="p-3.5 sm:p-6 lg:p-8 space-y-5 sm:space-y-6 max-w-7xl mx-auto">
        {toastMessage && (
          <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex items-center gap-2 px-4 py-3 bg-emerald-50 dark:bg-emerald-950 border border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300 rounded-xl shadow-lg text-xs font-medium max-w-[calc(100vw-2rem)]">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {error && (
          <div className="p-4 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 rounded-2xl flex items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-400">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={loadSettings}
              className="px-3 py-1.5 bg-rose-600 text-white rounded-lg font-semibold cursor-pointer"
            >
              {t("retry")}
            </button>
          </div>
        )}

        {/* Maintenance Banner Warning */}
        {maintenanceMode && (
          <div className="p-4 bg-rose-50 dark:bg-rose-950/80 border border-rose-200 dark:border-rose-500/40 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-800 dark:text-rose-200 text-xs shadow-xs">
            <div className="flex items-start sm:items-center gap-2 font-semibold">
              <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>
                {language === "vi"
                  ? "CẢNH BÁO: Chế độ bảo trì đang BẬT. Nhấn Lưu cấu hình để áp dụng trạng thái này lên toàn hệ thống."
                  : "WARNING: Maintenance mode is ON. Click Save configuration to apply globally."}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/maintenance"
                className="min-h-[36px] px-3 py-1.5 bg-white/80 dark:bg-slate-900 border border-rose-200 dark:border-rose-500/30 rounded-lg text-xs font-semibold inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{language === "vi" ? "Xem màn hình bảo trì" : "Preview screen"}</span>
              </Link>
              <button
                type="button"
                onClick={() => setMaintenanceMode(false)}
                className="min-h-[36px] px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-bold cursor-pointer"
              >
                {language === "vi" ? "Tắt nhanh" : "Turn Off"}
              </button>
            </div>
          </div>
        )}

        {/* Tab Selection Navigation */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5 overflow-x-auto">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("general")}
              className={`min-h-[40px] shrink-0 whitespace-nowrap flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "general"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <Globe className="w-4 h-4" />
              <span>{language === "vi" ? "Bảo trì hệ thống" : "Maintenance"}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("ai")}
              className={`min-h-[40px] shrink-0 whitespace-nowrap flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "ai"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <Cpu className="w-4 h-4" />
              <span>AI Engine & OCR</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("email")}
              className={`min-h-[40px] shrink-0 whitespace-nowrap flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "email"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <Mail className="w-4 h-4" />
              <span>{language === "vi" ? "Máy chủ email SMTP" : "SMTP Email Server"}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("security")}
              className={`min-h-[40px] shrink-0 whitespace-nowrap flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "security"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <Lock className="w-4 h-4" />
              <span>{language === "vi" ? "Bảo mật & 2FA" : "Security & 2FA"}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={loadSettings}
            disabled={isLoading}
            aria-label={t("refresh")}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
          </button>
        </div>

        {isLoading ? (
          <div className="h-56 flex flex-col items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs gap-2 animate-pulse">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            <span>{t("loading")}</span>
          </div>
        ) : (
          <form
            onSubmit={handleSaveSettings}
            className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xs space-y-6"
          >
            {/* TAB 1: General & Maintenance */}
            {activeTab === "general" && (
              <div className="space-y-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {language === "vi"
                    ? "Trạng thái vận hành & bảo trì"
                    : "Operations & Maintenance Mode"}
                </h3>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4 max-w-2xl">
                  <div className="space-y-1">
                    <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 block">
                      {language === "vi"
                        ? "Chế độ bảo trì hệ thống (Maintenance mode)"
                        : "System Maintenance Mode"}
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>
                        {language === "vi"
                          ? "Bật để đưa hệ thống vào trạng thái bảo trì máy chủ."
                          : "Enable to put the system into maintenance state."}
                      </span>
                      <Link
                        href="/maintenance"
                        className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold hover:underline"
                      >
                        <span>
                          {language === "vi" ? "Xem trước màn hình bảo trì" : "Preview screen"}
                        </span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={maintenanceMode}
                    aria-label="Maintenance mode"
                    onClick={() => setMaintenanceMode((prev) => !prev)}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border-2 border-transparent transition-colors duration-200 cursor-pointer ${
                      maintenanceMode ? "bg-rose-600" : "bg-slate-300 dark:bg-slate-700"
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                        maintenanceMode ? "translate-x-5.5" : "translate-x-0.5"
                      }`}
                    />
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: AI */}
            {activeTab === "ai" && (
              <div className="space-y-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {language === "vi"
                    ? "Cấu hình AI Engine & nhận diện OCR"
                    : "AI Engine & OCR Configuration"}
                </h3>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    {language === "vi" ? "Mô hình AI mặc định" : "Default AI Model"}
                  </label>
                  <input
                    type="text"
                    value={aiModel}
                    onChange={(e) => setAiModel(e.target.value)}
                    placeholder="gemini-2.5-flash"
                    className="w-full max-w-md min-h-[42px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm font-mono text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    {language === "vi"
                      ? `Ngưỡng tin cậy nhận diện hóa đơn tối thiểu (${aiConfidence}%)`
                      : `Minimum OCR Invoice Confidence Threshold (${aiConfidence}%)`}
                  </label>
                  <input
                    type="range"
                    min="50"
                    max="99"
                    value={aiConfidence}
                    onChange={(e) => setAiConfidence(Number(e.target.value))}
                    className="w-full max-w-md accent-emerald-600 cursor-pointer h-2"
                  />
                </div>
              </div>
            )}

            {/* TAB 3: Email */}
            {activeTab === "email" && (
              <div className="space-y-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {language === "vi"
                    ? "Cấu hình máy chủ email SMTP"
                    : "SMTP Email Server Configuration"}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      SMTP Host
                    </label>
                    <input
                      type="text"
                      value={smtpHost}
                      onChange={(e) => setSmtpHost(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      SMTP Port
                    </label>
                    <input
                      type="number"
                      value={smtpPort}
                      onChange={(e) => setSmtpPort(Number(e.target.value))}
                      className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      SMTP User
                    </label>
                    <input
                      type="text"
                      value={smtpUser}
                      onChange={(e) => setSmtpUser(e.target.value)}
                      placeholder="noreply@budgetly.app"
                      className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: Security */}
            {activeTab === "security" && (
              <div className="space-y-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {language === "vi"
                    ? "Chính sách xác thực bảo mật"
                    : "Security & Authentication Policy"}
                </h3>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800/70 flex items-center justify-between gap-4 max-w-2xl">
                  <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {language === "vi"
                      ? "Bắt buộc xác thực hai yếu tố (2FA) cho tất cả quản trị viên"
                      : "Require Two-Factor Authentication (2FA) for all Administrators"}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={twoFactorRequired}
                    aria-label="Require 2FA"
                    onClick={() => setTwoFactorRequired((prev) => !prev)}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border-2 border-transparent transition-colors duration-200 cursor-pointer ${
                      twoFactorRequired ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700"
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                        twoFactorRequired ? "translate-x-5.5" : "translate-x-0.5"
                      }`}
                    />
                  </button>
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                type="submit"
                disabled={isSaving}
                className="w-full sm:w-auto min-h-[44px] flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer active:scale-95"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>
                  {language === "vi" ? "Lưu cấu hình" : "Save configuration"}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

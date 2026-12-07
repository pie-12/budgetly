"use client";

import { useCallback, useEffect, useState } from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import ResponsiveModal from "@/components/common/ResponsiveModal";
import { useLanguage } from "@/context/LanguageContext";
import { api, ApiAdminNotification, getErrorMessage } from "@/services/api";
import {
  Bell,
  Send,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  AlertCircle,
  Loader2,
} from "lucide-react";

export default function AdminNotificationsPage() {
  const { language, t } = useLanguage();
  const [notifications, setNotifications] = useState<ApiAdminNotification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [audience, setAudience] = useState<"ALL" | "ADMIN">("ALL");

  const showNotification = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadData = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .getAdminNotifications(1, 50)
      .then((res) => {
        if (!cancelled) {
          setNotifications(res.data);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            getErrorMessage(
              err,
              language === "vi"
                ? "Không thể tải lịch sử thông báo."
                : "Could not load system notifications."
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

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;

    setIsSending(true);
    setError(null);
    try {
      const res = await api.createAdminNotification({
        title: title.trim(),
        message: message.trim(),
        audience,
      });
      setNotifications((prev) => [res.data, ...prev]);
      setIsBroadcastModalOpen(false);
      setTitle("");
      setMessage("");
      setAudience("ALL");
      showNotification(
        language === "vi"
          ? "Đã phát thông báo tới hệ thống và lưu vào PostgreSQL!"
          : "Broadcast notification sent and saved to PostgreSQL!"
      );
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          language === "vi"
            ? "Không thể gửi thông báo."
            : "Failed to send broadcast notification."
        )
      );
    } finally {
      setIsSending(false);
    }
  };

  const formatAudienceLabel = (aud: string) => {
    if (aud === "ADMIN") {
      return language === "vi" ? "Quản trị viên (ADMIN)" : "Administrators (ADMIN)";
    }
    if (aud === "USER") {
      return language === "vi" ? "Người dùng cụ thể (USER)" : "Targeted User (USER)";
    }
    return language === "vi" ? "Tất cả người dùng (ALL)" : "All Users (ALL)";
  };

  return (
    <div className="flex-1 pb-12 font-sans transition-colors duration-200">
      <AdminHeader
        title={
          language === "vi"
            ? "Quản lý thông báo & phát tin hệ thống"
            : "System Notifications & Broadcasts"
        }
        subtitle={
          language === "vi"
            ? "Gửi thông báo trực tiếp tới chuông thông báo của người dùng và quản trị viên"
            : "Deliver real-time notifications directly to user and admin notification bells"
        }
      />

      <div className="p-3.5 sm:p-6 lg:p-8 space-y-5 sm:space-y-8 max-w-7xl mx-auto">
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
              onClick={loadData}
              className="px-3 py-1.5 bg-rose-600 text-white rounded-lg font-semibold cursor-pointer"
            >
              {t("retry")}
            </button>
          </div>
        )}

        {/* Action Header */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 sm:p-6 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs">
          <div>
            <h3 className="text-sm sm:text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {language === "vi"
                  ? "Trung tâm phát tin & thông báo hàng loạt"
                  : "Broadcast & Notification Center"}
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {language === "vi"
                ? "Gửi thông báo cập nhật hệ thống hoặc cảnh báo bảo trì tới người dùng"
                : "Send system updates or announcements directly to active accounts"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadData}
              disabled={isLoading}
              aria-label={t("refresh")}
              className="min-h-[42px] px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            </button>

            <button
              type="button"
              onClick={() => setIsBroadcastModalOpen(true)}
              className="min-h-[42px] flex-1 sm:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer active:scale-95 shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>{language === "vi" ? "Tạo bản tin mới" : "New Broadcast"}</span>
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="h-56 flex flex-col items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs gap-2 animate-pulse">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            <span>{t("loading")}</span>
          </div>
        ) : notifications.length === 0 ? (
          <div className="h-44 flex flex-col items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 text-slate-400 text-xs gap-2">
            <Bell className="w-6 h-6 opacity-40" />
            <span>
              {language === "vi"
                ? "Chưa có thông báo nào được phát."
                : "No broadcast notifications sent yet."}
            </span>
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className="p-4 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        {n.id.slice(0, 8)}
                      </span>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100 mt-0.5">
                        {n.title}
                      </h4>
                    </div>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20 shrink-0">
                      {language === "vi" ? "Đã phát" : "Sent"}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {n.message}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded font-medium">
                      {formatAudienceLabel(n.audience)}
                    </span>
                    <span className="font-mono">
                      {new Date(n.created_at).toLocaleString(
                        language === "vi" ? "vi-VN" : "en-US"
                      )}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
              <div className="p-6 border-b border-slate-100 dark:border-slate-800">
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
                  {language === "vi" ? "Lịch sử phát tin" : "Broadcast History"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {language === "vi"
                    ? "Danh sách thông báo đã phát lưu trên PostgreSQL"
                    : "Published system notifications persisted in PostgreSQL"}
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                  <thead className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-6 py-4">
                        {language === "vi" ? "Mã & tiêu đề" : "ID & Title"}
                      </th>
                      <th className="px-6 py-4">
                        {language === "vi" ? "Nội dung" : "Content"}
                      </th>
                      <th className="px-6 py-4">
                        {language === "vi" ? "Đối tượng nhận" : "Audience"}
                      </th>
                      <th className="px-6 py-4">{t("time")}</th>
                      <th className="px-6 py-4 text-right">{t("status")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {notifications.map((n) => (
                      <tr
                        key={n.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                      >
                        <td className="px-6 py-4">
                          <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold text-[11px]">
                            {n.id.slice(0, 8)}
                          </span>
                          <p className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                            {n.title}
                          </p>
                        </td>

                        <td className="px-6 py-4 text-slate-600 dark:text-slate-300 max-w-sm">
                          {n.message}
                        </td>

                        <td className="px-6 py-4">
                          <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded text-[10px] font-medium">
                            {formatAudienceLabel(n.audience)}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-slate-400 dark:text-slate-500 font-mono text-[11px]">
                          {new Date(n.created_at).toLocaleString(
                            language === "vi" ? "vi-VN" : "en-US"
                          )}
                        </td>

                        <td className="px-6 py-4 text-right">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20">
                            {language === "vi" ? "Đã phát" : "Sent"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Broadcast Modal */}
      <ResponsiveModal
        isOpen={isBroadcastModalOpen}
        onClose={() => setIsBroadcastModalOpen(false)}
        disableClose={isSending}
        maxWidthClass="sm:max-w-lg"
        title={language === "vi" ? "Phát thông báo toàn hệ thống" : "System Broadcast Message"}
        subtitle={
          language === "vi"
            ? "Nội dung sẽ hiển thị trực tiếp trên chuông thông báo của người dùng"
            : "Message will be delivered directly to notification bells"
        }
        icon={<Bell className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setIsBroadcastModalOpen(false)}
              disabled={isSending}
              className="w-1/3 min-h-[44px] py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              form="broadcast-form"
              disabled={isSending}
              className="w-2/3 min-h-[44px] py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white shadow-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
            >
              {isSending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{language === "vi" ? "Gửi thông báo ngay" : "Send Broadcast Now"}</span>
            </button>
          </div>
        }
      >
        <form id="broadcast-form" onSubmit={handleSendBroadcast} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {language === "vi" ? "Tiêu đề thông báo *" : "Notification Title *"}
            </label>
            <input
              type="text"
              required
              placeholder={
                language === "vi"
                  ? "Ví dụ: Nâng cấp trợ lý AI hoàn tất"
                  : "e.g. System upgrade completed"
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {language === "vi" ? "Đối tượng nhận tin" : "Target Audience"}
            </label>
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value as "ALL" | "ADMIN")}
              className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">
                {language === "vi"
                  ? "Tất cả người dùng (ALL)"
                  : "All Users (ALL)"}
              </option>
              <option value="ADMIN">
                {language === "vi"
                  ? "Chỉ quản trị viên (ADMIN)"
                  : "Administrators Only (ADMIN)"}
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {language === "vi" ? "Nội dung bản tin *" : "Broadcast Message *"}
            </label>
            <textarea
              rows={4}
              required
              placeholder={
                language === "vi"
                  ? "Nhập nội dung cần gửi..."
                  : "Enter message to send..."
              }
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </form>
      </ResponsiveModal>
    </div>
  );
}

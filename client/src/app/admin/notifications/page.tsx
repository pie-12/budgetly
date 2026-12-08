"use client";

import { useCallback, useEffect, useState } from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import ResponsiveModal from "@/components/common/ResponsiveModal";
import Card from "@/components/ui/Card";
import SectionHeader from "@/components/ui/SectionHeader";
import StatusBadge from "@/components/ui/StatusBadge";
import EmptyState from "@/components/ui/EmptyState";
import Skeleton from "@/components/ui/Skeleton";
import Button from "@/components/ui/Button";
import { useLanguage } from "@/context/LanguageContext";
import { api, ApiAdminNotification, getErrorMessage } from "@/services/api";
import {
  Bell,
  Send,
  CheckCircle2,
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
          <Card className="p-4 bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-300">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              <Button variant="danger" size="sm" onClick={loadData}>
                {t("retry")}
              </Button>
            </div>
          </Card>
        )}

        {/* Action Header */}
        <Card>
          <SectionHeader
            className="mb-0"
            title={
              language === "vi"
                ? "Trung tâm phát tin & thông báo hàng loạt"
                : "Broadcast & Notification Center"
            }
            subtitle={
              language === "vi"
                ? "Gửi thông báo cập nhật hệ thống hoặc cảnh báo bảo trì tới người dùng"
                : "Send system updates or announcements directly to active accounts"
            }
            action={
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={loadData}
                  disabled={isLoading}
                  aria-label={t("refresh")}
                  className="min-h-[40px] px-3"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
                </Button>

                <Button
                  type="button"
                  size="sm"
                  onClick={() => setIsBroadcastModalOpen(true)}
                  className="min-h-[40px] px-4 shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span>{language === "vi" ? "Tạo bản tin mới" : "New Broadcast"}</span>
                </Button>
              </div>
            }
          />
        </Card>

        {isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((idx) => (
              <Skeleton key={idx} className="h-24 rounded-3xl" />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <Card>
            <EmptyState
              icon={Bell}
              title={
                language === "vi"
                  ? "Chưa có thông báo nào được phát."
                  : "No broadcast notifications sent yet."
              }
            />
          </Card>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
              {notifications.map((n) => (
                <Card key={n.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        {n.id.slice(0, 8)}
                      </span>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100 mt-0.5">
                        {n.title}
                      </h4>
                    </div>
                    <StatusBadge tone="success">
                      {language === "vi" ? "Đã phát" : "Sent"}
                    </StatusBadge>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {n.message}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                    <StatusBadge tone="neutral">{formatAudienceLabel(n.audience)}</StatusBadge>
                    <span className="font-mono">
                      {new Date(n.created_at).toLocaleString(
                        language === "vi" ? "vi-VN" : "en-US"
                      )}
                    </span>
                  </div>
                </Card>
              ))}
            </div>

            {/* Desktop Table */}
            <Card padded={false} className="hidden md:block overflow-hidden">
              <div className="p-6 border-b border-slate-100 dark:border-slate-800">
                <SectionHeader
                  className="mb-0"
                  title={language === "vi" ? "Lịch sử phát tin" : "Broadcast History"}
                  subtitle={
                    language === "vi"
                      ? "Danh sách thông báo đã phát lưu trên PostgreSQL"
                      : "Published system notifications persisted in PostgreSQL"
                  }
                />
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
                          <StatusBadge tone="neutral">{formatAudienceLabel(n.audience)}</StatusBadge>
                        </td>

                        <td className="px-6 py-4 text-slate-400 dark:text-slate-500 font-mono text-[11px]">
                          {new Date(n.created_at).toLocaleString(
                            language === "vi" ? "vi-VN" : "en-US"
                          )}
                        </td>

                        <td className="px-6 py-4 text-right">
                          <StatusBadge tone="success">
                            {language === "vi" ? "Đã phát" : "Sent"}
                          </StatusBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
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

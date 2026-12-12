"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Loader2, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { api, ApiNotification, getErrorMessage } from "@/services/api";
import NotificationDetailModal, {
  NotificationDetailItem,
} from "@/components/common/NotificationDetailModal";

interface NotificationBellProps {
  scope?: "user" | "admin";
}

export default function NotificationBell({ scope = "user" }: NotificationBellProps) {
  const { language, t } = useLanguage();
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<ApiNotification[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedNotification, setSelectedNotification] =
    useState<NotificationDetailItem | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    api
      .getUnreadNotificationsCount()
      .then((res) => {
        if (!cancelled) setUnreadCount(res.data.unread);
      })
      .catch(() => {
        // Non-blocking background count
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!isOpen || !user) return;
    let cancelled = false;

    Promise.all([api.getNotifications(30), api.getUnreadNotificationsCount()])
      .then(([listRes, countRes]) => {
        if (cancelled) return;
        setNotifications(listRes.data);
        setUnreadCount(countRes.data.unread);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            getErrorMessage(
              err,
              language === "vi" ? "Không thể tải thông báo." : "Could not load notifications."
            )
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      cancelled = true;
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [isOpen, user, language]);

  const handleToggleOpen = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next && user) {
        setIsLoading(true);
        setError(null);
      }
      return next;
    });
  };

  const handleMarkRead = async (notif: ApiNotification) => {
    if (notif.is_read) return;
    try {
      await api.markNotificationRead(notif.id);
      setNotifications((prev) =>
        prev.map((item) => (item.id === notif.id ? { ...item, is_read: true } : item))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Ignore transient error
    }
  };

  const handleOpenNotification = (notif: ApiNotification) => {
    void handleMarkRead(notif);
    setSelectedNotification({ ...notif, is_read: true });
    setIsOpen(false);
  };

  const handleMarkAllRead = async () => {
    const unreadItems = notifications.filter((item) => !item.is_read);
    if (unreadItems.length === 0) return;
    await Promise.allSettled(unreadItems.map((item) => api.markNotificationRead(item.id)));
    setNotifications((prev) => prev.map((item) => ({ ...item, is_read: true })));
    setUnreadCount(0);
  };

  return (
    <>
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={handleToggleOpen}
          aria-label={t("notifications_label")}
          aria-expanded={isOpen}
          title={t("notifications_label")}
          className={`relative p-2 rounded-xl border transition-all flex items-center justify-center cursor-pointer active:scale-95 ${
            scope === "admin"
              ? "min-w-[42px] min-h-[42px] bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 dark:hover:text-white border-slate-200 dark:border-slate-700/50"
              : "min-w-[42px] min-h-[42px] text-slate-600 hover:text-slate-900 bg-transparent hover:bg-slate-200/70 dark:text-slate-300 dark:hover:text-slate-100 dark:hover:bg-slate-800 border-transparent"
          }`}
        >
          <Bell className="w-5 h-5" strokeWidth={1.9} />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>

        {isOpen && (
          <div className="fixed inset-x-3 top-[70px] sm:inset-x-auto sm:absolute sm:right-0 sm:top-full sm:mt-2 sm:w-[420px] z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in duration-150">
            <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Bell
                  className={`w-4.5 h-4.5 ${
                    scope === "admin"
                      ? "text-indigo-600 dark:text-indigo-400"
                      : "text-emerald-600 dark:text-emerald-400"
                  }`}
                />
                <span className="text-[15px] sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  {t("notifications_label")}
                </span>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30">
                    {unreadCount}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {notifications.some((n) => !n.is_read) && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[13px] font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 cursor-pointer"
                  >
                    <CheckCheck className="w-4 h-4" />
                    <span>{language === "vi" ? "Đã đọc hết" : "Mark all"}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label={t("close")}
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="max-h-[68dvh] sm:max-h-[420px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
              {isLoading ? (
                <div className="p-7 flex flex-col items-center justify-center gap-2.5 text-sm text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin text-emerald-600 dark:text-emerald-400" />
                  <span>{t("loading")}</span>
                </div>
              ) : error ? (
                <div className="p-6 text-center text-sm text-rose-600 dark:text-rose-400">{error}</div>
              ) : notifications.length === 0 ? (
                <div className="p-7 text-center space-y-2.5">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center mx-auto text-slate-400 dark:text-slate-500">
                    <Bell className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {t("no_notifications_title")}
                  </p>
                </div>
              ) : (
                notifications.map((notif) => (
                  <button
                    key={notif.id}
                    type="button"
                    data-no-uppercase
                    onClick={() => handleOpenNotification(notif)}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                      notif.is_read
                        ? "bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        : "bg-emerald-50/50 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/35"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2 min-w-0">
                        {!notif.is_read && (
                          <span className="w-2.5 h-2.5 mt-1.5 rounded-full bg-emerald-500 shrink-0" />
                        )}
                        <p className="text-[14.5px] sm:text-[15px] font-bold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">
                          {notif.title}
                        </p>
                      </div>
                      <span className="text-xs font-mono text-slate-400 shrink-0 pt-0.5">
                        {new Date(notif.created_at).toLocaleDateString(
                          language === "vi" ? "vi-VN" : "en-US"
                        )}
                      </span>
                    </div>
                    <p className="text-[13.5px] sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed line-clamp-2">
                      {notif.message}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      <NotificationDetailModal
        notification={selectedNotification}
        onClose={() => setSelectedNotification(null)}
        scope={scope}
      />
    </>
  );
}

"use client";

import React from "react";
import { Bell } from "lucide-react";
import ResponsiveModal from "@/components/common/ResponsiveModal";
import Button from "@/components/ui/Button";
import StatusBadge from "@/components/ui/StatusBadge";
import { useLanguage } from "@/context/LanguageContext";

export interface NotificationDetailItem {
  id: string;
  title: string;
  message: string;
  audience?: string;
  created_at: string;
  is_read?: boolean;
}

interface NotificationDetailModalProps {
  notification: NotificationDetailItem | null;
  onClose: () => void;
  scope?: "user" | "admin";
}

function formatAudienceBadge(audience: string | undefined, language: string): string | null {
  if (!audience) return null;
  if (audience === "ADMIN") {
    return language === "vi" ? "Quản trị viên" : "Administrators";
  }
  if (audience === "USER") {
    return language === "vi" ? "Cá nhân" : "Personal";
  }
  return language === "vi" ? "Toàn hệ thống" : "All users";
}

/**
 * Shared modal showing the complete, unclamped title, message, and metadata
 * when a user or admin clicks a notification item.
 */
export default function NotificationDetailModal({
  notification,
  onClose,
  scope = "user",
}: NotificationDetailModalProps) {
  const { language, t } = useLanguage();

  const formattedDate = notification
    ? new Date(notification.created_at).toLocaleString(
        language === "vi" ? "vi-VN" : "en-US",
        {
          dateStyle: "medium",
          timeStyle: "short",
        }
      )
    : "";

  const audienceLabel = formatAudienceBadge(notification?.audience, language);

  return (
    <ResponsiveModal
      isOpen={Boolean(notification)}
      onClose={onClose}
      mobileTextBoost
      maxWidthClass="sm:max-w-lg"
      title={language === "vi" ? "Chi tiết thông báo" : "Notification Details"}
      subtitle={formattedDate}
      icon={
        <div
          className={`w-8 h-8 rounded-xl border flex items-center justify-center ${
            scope === "admin"
              ? "bg-indigo-100 dark:bg-indigo-500/20 border-indigo-200 dark:border-indigo-500/30 text-indigo-600 dark:text-indigo-300"
              : "bg-emerald-100 dark:bg-emerald-500/20 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
          }`}
        >
          <Bell className="w-4 h-4" strokeWidth={2} />
        </div>
      }
      footer={
        <Button type="button" onClick={onClose} className="w-full min-h-[44px]">
          {t("close")}
        </Button>
      }
    >
      {notification && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {notification.is_read !== undefined && (
              <StatusBadge tone={notification.is_read ? "neutral" : "success"}>
                {notification.is_read
                  ? language === "vi"
                    ? "Đã đọc"
                    : "Read"
                  : language === "vi"
                  ? "Thông báo mới"
                  : "Unread"}
              </StatusBadge>
            )}
            {audienceLabel && <StatusBadge tone="info">{audienceLabel}</StatusBadge>}
          </div>

          <h4 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
            {notification.title}
          </h4>

          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-4">
            <p className="text-sm sm:text-[15px] text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line break-words">
              {notification.message}
            </p>
          </div>
        </div>
      )}
    </ResponsiveModal>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import { useLanguage } from "@/context/LanguageContext";
import { api, ApiRoleMatrix, getErrorMessage } from "@/services/api";
import {
  ShieldCheck,
  CheckCircle2,
  Check,
  X,
  ChevronDown,
  Lock,
  Save,
  RefreshCw,
  AlertCircle,
  Loader2,
  RotateCcw,
} from "lucide-react";

const ROLE_META: Record<
  string,
  { nameVi: string; nameEn: string; descVi: string; descEn: string }
> = {
  user: {
    nameVi: "Người dùng chuẩn (user)",
    nameEn: "Standard User (user)",
    descVi: "Quyền sử dụng các tính năng quản lý tài chính cá nhân",
    descEn: "Standard personal finance user capabilities",
  },
  premium: {
    nameVi: "Người dùng Premium (premium)",
    nameEn: "Premium User (premium)",
    descVi: "Quyền sử dụng đầy đủ tính năng nâng cao & AI Insights",
    descEn: "Enhanced features and AI Insights capabilities",
  },
  admin: {
    nameVi: "Quản trị viên (admin)",
    nameEn: "Administrator (admin)",
    descVi: "Toàn quyền quản trị người dùng, giao dịch, RBAC và cấu hình hệ thống",
    descEn: "Full administrative privileges across users, transactions, RBAC and settings",
  },
};

const PERMISSION_META: Record<string, { labelVi: string; labelEn: string }> = {
  "users:read": {
    labelVi: "Xem danh sách người dùng",
    labelEn: "Read user accounts",
  },
  "users:write": {
    labelVi: "Tạo, sửa, khóa & phân vai trò người dùng",
    labelEn: "Create, edit, lock & assign user roles",
  },
  "transactions:read": {
    labelVi: "Xem giám sát giao dịch toàn hệ thống",
    labelEn: "View system-wide transactions",
  },
  "transactions:flag": {
    labelVi: "Gắn cờ & kiểm duyệt giao dịch rủi ro",
    labelEn: "Flag & review suspicious transactions",
  },
  "reports:read": {
    labelVi: "Xem báo cáo tổng quan & xuất CSV",
    labelEn: "View admin overview & export CSV",
  },
  "audit:read": {
    labelVi: "Xem nhật ký kiểm toán hệ thống",
    labelEn: "View audit logs",
  },
  "notifications:send": {
    labelVi: "Phát thông báo toàn hệ thống",
    labelEn: "Send system-wide notifications",
  },
  "roles:manage": {
    labelVi: "Quản lý ma trận phân quyền RBAC",
    labelEn: "Manage RBAC permission matrix",
  },
  "settings:read": {
    labelVi: "Xem cấu hình hệ thống",
    labelEn: "Read system settings",
  },
  "settings:write": {
    labelVi: "Thay đổi cấu hình hệ thống & bảo trì",
    labelEn: "Update system & maintenance settings",
  },
};

export default function AdminRolesPage() {
  const { language, t } = useLanguage();
  const [roleData, setRoleData] = useState<ApiRoleMatrix | null>(null);
  const [matrix, setMatrix] = useState<Record<string, Record<string, boolean>>>({});
  const [savedMatrix, setSavedMatrix] = useState<Record<string, Record<string, boolean>>>({});
  const [roleCounts, setRoleCounts] = useState<Record<string, number>>({});
  const [expandedRole, setExpandedRole] = useState<string>("admin");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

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
    Promise.all([api.getAdminRoles(), api.getAdminUsers().catch(() => null)])
      .then(([rolesRes, usersRes]) => {
        if (cancelled) return;
        setRoleData(rolesRes.data);
        setMatrix(rolesRes.data.matrix);
        setSavedMatrix(rolesRes.data.matrix);
        if (rolesRes.data.roles.length > 0 && !rolesRes.data.roles.includes("admin")) {
          setExpandedRole(rolesRes.data.roles[0]);
        }

        if (usersRes?.data) {
          const counts: Record<string, number> = { user: 0, premium: 0, admin: 0 };
          for (const u of usersRes.data) {
            if (u.role === "Super Admin" || u.role === "Admin") counts.admin += 1;
            else if (u.role === "Premium User") counts.premium += 1;
            else counts.user += 1;
          }
          setRoleCounts(counts);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            getErrorMessage(
              err,
              language === "vi"
                ? "Không thể tải ma trận phân quyền RBAC."
                : "Could not load RBAC permission matrix."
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

  const handleTogglePermission = (roleKey: string, permKey: string) => {
    if (roleKey === "admin" && permKey === "roles:manage") {
      showNotification(
        language === "vi"
          ? "Không thể gỡ quyền quản lý RBAC khỏi vai trò Admin!"
          : "Cannot revoke RBAC management permission from Admin!"
      );
      return;
    }

    setMatrix((prev) => ({
      ...prev,
      [roleKey]: {
        ...(prev[roleKey] || {}),
        [permKey]: !(prev[roleKey]?.[permKey] ?? false),
      },
    }));
  };

  const handleSaveMatrix = async () => {
    setIsSaving(true);
    setError(null);
    try {
      const res = await api.updateAdminRoles(matrix);
      setRoleData(res.data);
      setMatrix(res.data.matrix);
      setSavedMatrix(res.data.matrix);
      showNotification(
        language === "vi"
          ? "Đã lưu ma trận phân quyền RBAC vào cơ sở dữ liệu PostgreSQL!"
          : "RBAC permission matrix saved to PostgreSQL!"
      );
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          language === "vi"
            ? "Không thể lưu ma trận phân quyền."
            : "Failed to save RBAC matrix."
        )
      );
    } finally {
      setIsSaving(false);
    }
  };

  const isDirty = JSON.stringify(matrix) !== JSON.stringify(savedMatrix);
  const roles = roleData?.roles ?? [];
  const permissions = roleData?.permissions ?? [];

  return (
    <div className="flex-1 pb-12 font-sans transition-colors duration-200">
      <AdminHeader
        title={
          language === "vi"
            ? "Quản lý vai trò & phân quyền RBAC"
            : "RBAC Roles & Permissions Management"
        }
        subtitle={
          language === "vi"
            ? "Đồng bộ trực tiếp với bảng phân quyền backend trên PostgreSQL"
            : "Synchronized directly with backend RBAC permission matrix in PostgreSQL"
        }
      />

      <div className="p-3.5 sm:p-6 lg:p-8 space-y-5 sm:space-y-8 max-w-7xl mx-auto">
        {/* Toast */}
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

        {/* Roles overview header */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>{language === "vi" ? "Ma trận vai trò hệ thống" : "System RBAC Matrix"}</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {language === "vi"
                ? `${roles.length} vai trò & ${permissions.length} quyền hạn đang kích hoạt`
                : `${roles.length} roles & ${permissions.length} permissions active`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {isDirty && (
              <button
                type="button"
                onClick={() => setMatrix(savedMatrix)}
                disabled={isSaving}
                className="min-h-[42px] flex items-center justify-center gap-1.5 px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{language === "vi" ? "Hoàn tác" : "Discard"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSaveMatrix}
              disabled={isSaving || isLoading || !isDirty}
              className="min-h-[42px] flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer active:scale-95"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{language === "vi" ? "Đang lưu..." : "Saving..."}</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>
                    {language === "vi" ? "Lưu ma trận phân quyền" : "Save Permissions Matrix"}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={loadData}
              disabled={isLoading}
              aria-label={t("refresh")}
              className="min-h-[42px] px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="h-56 flex flex-col items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs gap-2 animate-pulse">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            <span>{t("loading")}</span>
          </div>
        ) : (
          <>
            {/* Mobile Role Permission Accordion (md:hidden) */}
            <div className="md:hidden space-y-3">
              {roles.map((roleKey) => {
                const isExpanded = expandedRole === roleKey;
                const rolePerms = matrix[roleKey] || {};
                const enabledCount = permissions.filter((p) => Boolean(rolePerms[p])).length;
                const meta = ROLE_META[roleKey];
                const title = meta
                  ? language === "vi"
                    ? meta.nameVi
                    : meta.nameEn
                  : roleKey;
                const desc = meta ? (language === "vi" ? meta.descVi : meta.descEn) : "";
                const count = roleCounts[roleKey];

                return (
                  <div
                    key={roleKey}
                    className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedRole(isExpanded ? "" : roleKey)}
                      aria-expanded={isExpanded}
                      className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                            {title}
                          </span>
                          {roleKey === "admin" && (
                            <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          )}
                          {count !== undefined && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              {count} {language === "vi" ? "tài khoản" : "accounts"}
                            </span>
                          )}
                        </div>
                        {desc && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                            {desc}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                          {enabledCount}/{permissions.length}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                        />
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-4 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5 bg-slate-50/50 dark:bg-slate-950/30">
                        {permissions.map((permKey) => {
                          const isAllowed = Boolean(rolePerms[permKey]);
                          const pMeta = PERMISSION_META[permKey];
                          const label = pMeta
                            ? language === "vi"
                              ? pMeta.labelVi
                              : pMeta.labelEn
                            : permKey;
                          return (
                            <div
                              key={permKey}
                              className="flex items-center justify-between gap-3 py-1.5"
                            >
                              <div className="min-w-0">
                                <span className="text-xs font-medium text-slate-700 dark:text-slate-200 block">
                                  {label}
                                </span>
                                <span className="text-[10px] font-mono text-slate-400">
                                  {permKey}
                                </span>
                              </div>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={isAllowed}
                                aria-label={`${roleKey}: ${label}`}
                                onClick={() => handleTogglePermission(roleKey, permKey)}
                                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-transparent transition-colors duration-200 cursor-pointer ${
                                  isAllowed ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700"
                                }`}
                              >
                                <span
                                  className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                                    isAllowed ? "translate-x-5" : "translate-x-0.5"
                                  }`}
                                />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop Permission Matrix Table (hidden md:block) */}
            <div className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
              <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
                    {language === "vi" ? "Ma trận phân quyền chi tiết" : "Granular Permission Matrix"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {language === "vi"
                      ? "Nhấp vào ô để bật/tắt quyền hạn, sau đó nhấn Lưu ma trận phân quyền"
                      : "Click toggles to update role permissions, then click Save Permissions Matrix"}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                  <thead className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-6 py-4">
                        {language === "vi" ? "Quyền hạn" : "Permission"}
                      </th>
                      {roles.map((roleKey) => {
                        const meta = ROLE_META[roleKey];
                        const count = roleCounts[roleKey];
                        return (
                          <th key={roleKey} className="px-6 py-4 text-center">
                            <div className="font-bold text-slate-900 dark:text-slate-200">
                              {meta ? (language === "vi" ? meta.nameVi : meta.nameEn) : roleKey}
                            </div>
                            {count !== undefined && (
                              <span className="text-[10px] text-slate-400 font-normal">
                                ({count} {language === "vi" ? "tài khoản" : "accounts"})
                              </span>
                            )}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {permissions.map((permKey) => {
                      const pMeta = PERMISSION_META[permKey];
                      const label = pMeta
                        ? language === "vi"
                          ? pMeta.labelVi
                          : pMeta.labelEn
                        : permKey;
                      return (
                        <tr
                          key={permKey}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                        >
                          <td className="px-6 py-4">
                            <div className="font-semibold text-slate-800 dark:text-slate-200">
                              {label}
                            </div>
                            <div className="text-[10px] font-mono text-slate-400">{permKey}</div>
                          </td>

                          {roles.map((roleKey) => {
                            const isAllowed = Boolean(matrix[roleKey]?.[permKey]);
                            return (
                              <td key={roleKey} className="px-6 py-4 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleTogglePermission(roleKey, permKey)}
                                  aria-label={`${roleKey}: ${label}`}
                                  className={`w-8 h-8 rounded-lg inline-flex items-center justify-center transition-all cursor-pointer ${
                                    isAllowed
                                      ? "bg-emerald-50 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/40 hover:bg-emerald-100 dark:hover:bg-emerald-500/30"
                                      : "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 border border-slate-200 dark:border-slate-700 hover:text-slate-600 dark:hover:text-slate-400"
                                  }`}
                                >
                                  {isAllowed ? (
                                    <Check className="w-4 h-4 stroke-[3]" />
                                  ) : (
                                    <X className="w-4 h-4" />
                                  )}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

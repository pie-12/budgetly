"use client";

import { useCallback, useEffect, useState } from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import ResponsiveModal from "@/components/common/ResponsiveModal";
import Card from "@/components/ui/Card";
import StatusBadge from "@/components/ui/StatusBadge";
import EmptyState from "@/components/ui/EmptyState";
import Skeleton from "@/components/ui/Skeleton";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import { useLanguage } from "@/context/LanguageContext";
import { usePageLoadingGate } from "@/context/NavigationLoadingContext";
import { api, ApiAuditLog, ApiPaginationMeta, getErrorMessage } from "@/services/api";
import {
  Search,
  CheckCircle2,
  FileSpreadsheet,
  Eye,
  RefreshCw,
  AlertCircle,
  FileText,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

type SeverityLevel = "Info" | "Warning" | "Danger" | "Critical";

const getSeverity = (log: ApiAuditLog): SeverityLevel => {
  if (log.status_code >= 500) return "Critical";
  if (log.status_code >= 400) return "Danger";
  if (log.action === "DELETE" || log.action === "PATCH" || log.action === "PUT") return "Warning";
  return "Info";
};

const SEVERITY_TONES: Record<SeverityLevel, "danger" | "warning" | "info"> = {
  Critical: "danger",
  Danger: "danger",
  Warning: "warning",
  Info: "info",
};

export default function AdminAuditLogsPage() {
  const { language, t } = useLanguage();
  const [logs, setLogs] = useState<ApiAuditLog[]>([]);
  const [meta, setMeta] = useState<ApiPaginationMeta | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  usePageLoadingGate("admin-audit-logs", isLoading);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [pathFilter, setPathFilter] = useState("");
  const [severityFilter, setSeverityFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState<ApiAuditLog | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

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
      .getAdminAuditLogs({
        path: pathFilter.trim() || undefined,
        page: currentPage,
        page_size: 25,
      })
      .then((res) => {
        if (!cancelled) {
          setLogs(res.data);
          setMeta(res.meta ?? null);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLogs([]);
          setMeta(null);
          setError(
            getErrorMessage(
              err,
              language === "vi"
                ? "Không thể tải nhật ký kiểm toán."
                : "Could not load audit logs."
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
  }, [pathFilter, currentPage, reloadKey, language]);

  const filteredLogs = logs.filter((log) => {
    if (severityFilter === "All") return true;
    return getSeverity(log) === severityFilter;
  });

  const handleExportCsv = () => {
    const header = ["ID", "Timestamp", "UserId", "Action", "Path", "Status", "IP"];
    const rows = filteredLogs.map((l) => [
      l.id,
      l.created_at,
      l.user_id || "anonymous",
      l.action,
      l.path,
      String(l.status_code),
      l.client_ip || "",
    ]);
    const csv = "\uFEFF" + [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "budgetly-audit-logs.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotification(
      language === "vi" ? "Đã trích xuất tệp nhật ký (.csv)" : "Exported audit logs (.csv)"
    );
  };

  return (
    <div className="flex-1 pb-12 font-sans transition-colors duration-200">
      <AdminHeader
        title={
          language === "vi"
            ? "Nhật ký hoạt động & kiểm toán bảo mật"
            : "Security & Audit Logs"
        }
        subtitle={
          language === "vi"
            ? "Theo dõi trực tiếp các yêu cầu API quản trị và bảo mật từ PostgreSQL"
            : "Live trace of administrative requests and security events recorded in PostgreSQL"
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

        {/* Toolbar */}
        <Card className="p-3.5 sm:p-4">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder={
                    language === "vi"
                      ? "Lọc theo endpoint path (ví dụ: /admin)..."
                      : "Filter by endpoint path (e.g. /admin)..."
                  }
                  value={pathFilter}
                  onChange={(e) => {
                    setCurrentPage(1);
                    setPathFilter(e.target.value);
                  }}
                  className="w-full min-h-[40px] pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>

              <Select
                size="sm"
                value={severityFilter}
                onChange={setSeverityFilter}
                className="sm:w-44"
                options={[
                  { value: "All", label: language === "vi" ? "Tất cả mức độ" : "All severities" },
                  { value: "Info", label: "Info" },
                  { value: "Warning", label: "Warning" },
                  { value: "Danger", label: "Danger" },
                  { value: "Critical", label: "Critical" },
                ]}
                aria-label={language === "vi" ? "Lọc theo mức độ" : "Filter by severity"}
              />
            </div>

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
                variant="secondary"
                size="sm"
                onClick={handleExportCsv}
                className="flex-1 md:flex-initial min-h-[40px] px-4 shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{language === "vi" ? "Xuất CSV" : "Export CSV"}</span>
              </Button>
            </div>
          </div>
        </Card>

        {isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((idx) => (
              <Skeleton key={idx} className="h-20 rounded-3xl" />
            ))}
          </div>
        ) : filteredLogs.length === 0 ? (
          <Card>
            <EmptyState
              icon={FileText}
              title={
                language === "vi"
                  ? "Không có nhật ký kiểm toán phù hợp."
                  : "No matching audit logs found."
              }
            />
          </Card>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
              {filteredLogs.map((log) => {
                const severity = getSeverity(log);
                return (
                  <Card key={log.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                            {log.action}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            HTTP {log.status_code}
                          </span>
                        </div>
                        <p className="font-mono text-xs text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                          {log.path}
                        </p>
                      </div>
                      <StatusBadge tone={SEVERITY_TONES[severity]}>{severity}</StatusBadge>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                      <span className="font-mono text-slate-400">
                        {log.client_ip || "—"} ·{" "}
                        {new Date(log.created_at).toLocaleTimeString(
                          language === "vi" ? "vi-VN" : "en-US"
                        )}
                      </span>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelectedLog(log)}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{language === "vi" ? "Chi tiết" : "Details"}</span>
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>

            {/* Desktop Table */}
            <Card padded={false} className="hidden md:block overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                  <thead className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-6 py-4">
                        {language === "vi" ? "Thời gian" : "Timestamp"}
                      </th>
                      <th className="px-6 py-4">
                        {language === "vi" ? "Người dùng ID" : "User ID"}
                      </th>
                      <th className="px-6 py-4">
                        {language === "vi" ? "Hành động" : "Action"}
                      </th>
                      <th className="px-6 py-4">Path</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">
                        {language === "vi" ? "Địa chỉ IP" : "IP Address"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono text-[11px]">
                    {filteredLogs.map((log) => {
                      const severity = getSeverity(log);
                      return (
                        <tr
                          key={log.id}
                          onClick={() => setSelectedLog(log)}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                        >
                          <td className="px-6 py-4 text-slate-500 dark:text-slate-400">
                            {new Date(log.created_at).toLocaleString(
                              language === "vi" ? "vi-VN" : "en-US"
                            )}
                          </td>
                          <td className="px-6 py-4 text-slate-700 dark:text-slate-300">
                            {log.user_id ? log.user_id.slice(0, 8) : "anonymous"}
                          </td>
                          <td className="px-6 py-4">
                            <StatusBadge tone="neutral" className="font-mono">
                              {log.action}
                            </StatusBadge>
                          </td>
                          <td className="px-6 py-4 text-slate-800 dark:text-slate-200">
                            {log.path}
                          </td>
                          <td className="px-6 py-4">
                            <StatusBadge tone={SEVERITY_TONES[severity]}>
                              {log.status_code} · {severity}
                            </StatusBadge>
                          </td>
                          <td className="px-6 py-4 text-slate-500 dark:text-slate-400">
                            {log.client_ip || "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>

            {meta && meta.pages > 1 && (
              <Card className="p-3.5">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage <= 1}
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>{t("previous_page")}</span>
                  </Button>
                  <span className="font-mono text-slate-500">
                    {t("page_label")} {meta.page} / {meta.pages} ({meta.total})
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.min(meta.pages, p + 1))}
                    disabled={currentPage >= meta.pages}
                  >
                    <span>{t("next_page")}</span>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </Card>
            )}
          </>
        )}
      </div>

      {/* Audit Detail Modal */}
      <ResponsiveModal
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title={selectedLog?.action || ""}
        subtitle={
          selectedLog
            ? `${selectedLog.id} · ${new Date(selectedLog.created_at).toLocaleString(
                language === "vi" ? "vi-VN" : "en-US"
              )}`
            : undefined
        }
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setSelectedLog(null)}
              className="w-full sm:w-auto min-h-[42px] px-5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {t("close")}
            </button>
          </div>
        }
      >
        {selectedLog && (
          <div className="space-y-3 bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
            <div className="flex justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              <span className="text-slate-500 dark:text-slate-400">User ID</span>
              <span className="font-mono text-slate-900 dark:text-slate-200 text-right break-all">
                {selectedLog.user_id || "anonymous"}
              </span>
            </div>
            <div className="flex justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              <span className="text-slate-500 dark:text-slate-400">Endpoint Path</span>
              <span className="font-mono text-slate-800 dark:text-slate-200 text-right break-all">
                {selectedLog.path}
              </span>
            </div>
            <div className="flex justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              <span className="text-slate-500 dark:text-slate-400">HTTP Status</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                {selectedLog.status_code}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">IP Address</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                {selectedLog.client_ip || "—"}
              </span>
            </div>
          </div>
        )}
      </ResponsiveModal>
    </div>
  );
}

"use client";

import React from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import StatusBadge from "@/components/ui/StatusBadge";
import { ShieldAlert, ArrowLeft, Loader2, LogIn, LogOut } from "lucide-react";

export default function AdminGuard({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, isAdmin, isLoading, logout } = useAuth();
  const { t, language } = useLanguage();

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
        <p className="text-sm font-medium">{t("loading")}</p>
      </div>
    );
  }

  // Not logged in
  if (!isAuthenticated || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950 font-sans">
        <Card className="max-w-md w-full shadow-xl text-center space-y-3 animate-in fade-in sm:zoom-in-95">
          <div className="flex justify-center">
            <StatusBadge tone="warning">401 · AUTH REQUIRED</StatusBadge>
          </div>
          <EmptyState
            icon={ShieldAlert}
            title={language === "vi" ? "Yêu cầu đăng nhập" : "Authentication Required"}
            description={
              language === "vi"
                ? "Vui lòng đăng nhập với tài khoản quản trị viên (demo@budgetly.app hoặc admin@budgetly.app) để tiếp tục."
                : "Please sign in with an Administrator account (demo@budgetly.app or admin@budgetly.app) to access the system portal."
            }
            className="py-4"
            action={
              <div className="pt-2 flex flex-col sm:flex-row gap-2.5 justify-center">
                <Link
                  href="/"
                  className="inline-flex min-h-[38px] items-center justify-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{t("back_to_user_app")}</span>
                </Link>
                <Link
                  href="/login"
                  className="inline-flex min-h-[38px] items-center justify-center gap-2 px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold shadow-sm transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{t("login")}</span>
                </Link>
              </div>
            }
          />
        </Card>
      </div>
    );
  }

  // Logged in but not in allowed admin emails
  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950 font-sans">
        <Card className="max-w-md w-full shadow-xl text-center space-y-3 animate-in fade-in sm:zoom-in-95">
          <div className="flex justify-center">
            <StatusBadge tone="danger">403 · FORBIDDEN</StatusBadge>
          </div>
          <EmptyState
            icon={ShieldAlert}
            title={language === "vi" ? "Từ chối quyền truy cập (403)" : "Access Denied (403)"}
            description={
              language === "vi"
                ? `Tài khoản (${user.email}) không có quyền truy cập trang quản trị. Chức năng này chỉ cấp quyền cho demo@budgetly.app và admin@budgetly.app.`
                : `Account (${user.email}) does not have admin permissions. Restricted to demo@budgetly.app and admin@budgetly.app.`
            }
            className="py-4"
            action={
              <div className="pt-2 flex flex-col sm:flex-row gap-2.5 justify-center">
                <Link
                  href="/"
                  className="inline-flex min-h-[38px] items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold transition-colors shadow-xs"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{t("back_to_user_app")}</span>
                </Link>
                <Button type="button" variant="secondary" onClick={logout}>
                  <LogOut className="w-4 h-4" />
                  <span>{language === "vi" ? "Đổi tài khoản" : "Switch Account"}</span>
                </Button>
              </div>
            }
          />
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}

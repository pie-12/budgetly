"use client";

import { useState, useEffect, useCallback } from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import ResponsiveModal from "@/components/common/ResponsiveModal";
import UserAvatar from "@/components/common/UserAvatar";
import Card from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import StatusBadge from "@/components/ui/StatusBadge";
import EmptyState from "@/components/ui/EmptyState";
import Skeleton from "@/components/ui/Skeleton";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import { useLanguage } from "@/context/LanguageContext";
import { usePageLoadingGate } from "@/context/NavigationLoadingContext";
import { api, getErrorMessage, AdminUser } from "@/services/api";
import {
  Users as UsersIcon,
  Search,
  UserCheck,
  UserX,
  Plus,
  Lock,
  Unlock,
  Pencil,
  CheckCircle2,
  Mail,
  Trash2,
  Eye,
  Crown,
  RefreshCw,
  AlertCircle,
  Loader2,
  Filter,
} from "lucide-react";

interface UserViewModel {
  id: string;
  name: string;
  email: string;
  role: "Super Admin" | "Admin" | "Premium User" | "Free User";
  status: "Active" | "Suspended" | "Pending";
  balance: number;
  wallets_count: number;
  transactions_count: number;
  joinedDate: string;
  avatarUrl?: string | null;
  avatarColor: string;
}

const AVATAR_COLORS = [
  "bg-indigo-600",
  "bg-emerald-600",
  "bg-purple-600",
  "bg-blue-600",
  "bg-pink-600",
  "bg-amber-600",
  "bg-teal-600",
];

export default function AdminUsersPage() {
  const { t, language } = useLanguage();
  const [users, setUsers] = useState<UserViewModel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  usePageLoadingGate("admin-users", isLoading);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [draftRoleFilter, setDraftRoleFilter] = useState("All");
  const [draftStatusFilter, setDraftStatusFilter] = useState("All");
  const [selectedUser, setSelectedUser] = useState<UserViewModel | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  // New user form state
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("123456");
  const [newRole, setNewRole] = useState<UserViewModel["role"]>("Free User");
  const [isCreating, setIsCreating] = useState(false);

  // Edit user modal state
  const [editingUser, setEditingUser] = useState<UserViewModel | null>(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState<UserViewModel["role"]>("Free User");
  const [editPassword, setEditPassword] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [lockingUserId, setLockingUserId] = useState<string | null>(null);
  const [userToDelete, setUserToDelete] = useState<UserViewModel | null>(null);
  const [userToToggleLock, setUserToToggleLock] = useState<UserViewModel | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const mapUiRoleToBackendRole = (role: UserViewModel["role"]): "user" | "premium" | "admin" => {
    if (role === "Super Admin" || role === "Admin") return "admin";
    if (role === "Premium User") return "premium";
    return "user";
  };

  const handleConfirmToggleLockUser = async () => {
    if (!userToToggleLock) return;
    const target = userToToggleLock;
    const nextIsActive = target.status !== "Active";
    setLockingUserId(target.id);
    try {
      const res = await api.updateAdminUserStatus(target.id, nextIsActive);
      const nextStatus: UserViewModel["status"] = res.data.is_active ? "Active" : "Suspended";
      setUsers((prev) =>
        prev.map((u) => (u.id === target.id ? { ...u, status: nextStatus } : u))
      );
      setUserToToggleLock(null);
      showNotification(
        res.data.is_active
          ? language === "vi"
            ? `Đã mở khóa tài khoản ${target.email}.`
            : `Unlocked account ${target.email}.`
          : language === "vi"
          ? `Đã khóa tài khoản ${target.email}.`
          : `Suspended account ${target.email}.`
      );
    } catch (err) {
      setUserToToggleLock(null);
      showNotification(
        getErrorMessage(
          err,
          language === "vi"
            ? "Không thể thay đổi trạng thái khóa tài khoản."
            : "Failed to change account lock status."
        ),
        true
      );
    } finally {
      setLockingUserId(null);
    }
  };

  const showNotification = (msg: string, isError = false) => {
    setToastMessage({ text: msg, isError });
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadUsersFromDatabase = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .getAdminUsers()
      .then((res) => {
        if (cancelled) return;
        const mapped: UserViewModel[] = (res.data || []).map((u: AdminUser, idx: number) => ({
          id: u.id,
          name: u.full_name || u.email.split("@")[0],
          email: u.email,
          role: (u.role as UserViewModel["role"]) || "Free User",
          status: (u.status as UserViewModel["status"]) || "Active",
          balance: u.balance || 0,
          wallets_count: u.wallets_count || 0,
          transactions_count: u.transactions_count || 0,
          joinedDate: u.joined_date || u.created_at?.slice(0, 10) || "2026-01-01",
          avatarUrl: u.avatar_url ?? null,
          avatarColor: AVATAR_COLORS[idx % AVATAR_COLORS.length],
        }));
        setUsers(mapped);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            getErrorMessage(
              err,
              language === "vi"
                ? "Không thể tải danh sách người dùng từ PostgreSQL. Vui lòng thử lại."
                : "Could not load user accounts from PostgreSQL database."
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

  const openEditModal = (user: UserViewModel) => {
    setEditingUser(user);
    setEditName(user.name);
    setEditRole(user.role);
    setEditPassword("");
    setEditError(null);
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    const cleanName = editName.trim();
    if (!cleanName) {
      setEditError(
        language === "vi" ? "Vui lòng nhập họ và tên." : "Full name is required."
      );
      return;
    }

    if (editPassword && editPassword.length < 6) {
      setEditError(
        language === "vi"
          ? "Mật khẩu mới phải có tối thiểu 6 ký tự."
          : "New password must be at least 6 characters."
      );
      return;
    }

    setIsUpdating(true);
    setEditError(null);
    try {
      const res = await api.updateAdminUser(editingUser.id, {
        full_name: cleanName,
        ...(editPassword ? { password: editPassword } : {}),
      });

      let resolvedRole = (res.data.role as UserViewModel["role"]) || editingUser.role;
      if (editRole !== editingUser.role) {
        const backendRole = mapUiRoleToBackendRole(editRole);
        const roleRes = await api.updateAdminUserRole(editingUser.id, backendRole);
        resolvedRole =
          roleRes.data.role === "admin"
            ? "Admin"
            : roleRes.data.role === "premium"
            ? "Premium User"
            : "Free User";
      }

      setUsers((prev) =>
        prev.map((u) =>
          u.id === editingUser.id
            ? {
                ...u,
                name: res.data.full_name || cleanName,
                role: resolvedRole,
                balance: res.data.balance ?? u.balance,
                wallets_count: res.data.wallets_count ?? u.wallets_count,
                transactions_count: res.data.transactions_count ?? u.transactions_count,
              }
            : u
        )
      );
      const updatedEmail = editingUser.email;
      setEditingUser(null);
      showNotification(
        language === "vi"
          ? `Đã cập nhật thông tin tài khoản ${updatedEmail} trong PostgreSQL.`
          : `Updated account ${updatedEmail} in PostgreSQL.`
      );
    } catch (err) {
      setEditError(
        getErrorMessage(
          err,
          language === "vi"
            ? "Không thể cập nhật thông tin người dùng."
            : "Could not update user."
        )
      );
    } finally {
      setIsUpdating(false);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!userToDelete) return;
    const target = userToDelete;
    setDeletingUserId(target.id);
    try {
      await api.deleteAdminUser(target.id);
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
      setUserToDelete(null);
      showNotification(
        language === "vi"
          ? `Đã xóa người dùng ${target.email} thành công.`
          : `User ${target.email} deleted successfully.`
      );
    } catch (err) {
      setUserToDelete(null);
      showNotification(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể xóa người dùng này." : "Failed to delete user."
        ),
        true
      );
    } finally {
      setDeletingUserId(null);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;

    setIsCreating(true);
    try {
      const res = await api.createAdminUser({
        email: newEmail.trim(),
        full_name: newName.trim() || undefined,
        password: newPassword || "123456",
        role: newRole,
      });

      const newUser: UserViewModel = {
        id: res.data.id,
        name: res.data.full_name || res.data.email.split("@")[0],
        email: res.data.email,
        role: (res.data.role as UserViewModel["role"]) || newRole,
        status: (res.data.status as UserViewModel["status"]) || "Active",
        balance: res.data.balance || 0,
        wallets_count: res.data.wallets_count || 1,
        transactions_count: 0,
        joinedDate: res.data.joined_date || new Date().toISOString().slice(0, 10),
        avatarUrl: res.data.avatar_url ?? null,
        avatarColor: AVATAR_COLORS[users.length % AVATAR_COLORS.length],
      };

      setUsers([newUser, ...users]);
      setIsAddModalOpen(false);
      setNewName("");
      setNewEmail("");
      setNewPassword("123456");
      showNotification(
        language === "vi"
          ? `Tài khoản ${res.data.email} đã được lưu vào cơ sở dữ liệu PostgreSQL.`
          : `Account ${res.data.email} has been saved to PostgreSQL database.`
      );
    } catch (err) {
      showNotification(
        getErrorMessage(
          err,
          language === "vi" ? "Lỗi khi tạo người dùng mới." : "Error creating user."
        ),
        true
      );
    } finally {
      setIsCreating(false);
    }
  };

  // Filtered users
  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.id.toLowerCase().includes(search.toLowerCase());

    const matchesRole = roleFilter === "All" || u.role === roleFilter;
    const matchesStatus = statusFilter === "All" || u.status === statusFilter;

    return matchesSearch && matchesRole && matchesStatus;
  });

  const activeFilterCount = (roleFilter !== "All" ? 1 : 0) + (statusFilter !== "All" ? 1 : 0);

  return (
    <div className="flex-1 pb-12 font-sans transition-colors duration-200">
      <AdminHeader
        title={language === "vi" ? "Quản lý người dùng hệ thống" : "System User Management"}
        subtitle={
          language === "vi"
            ? "Đồng bộ trực tiếp với cơ sở dữ liệu PostgreSQL: tài khoản, số dư thực tế, phân quyền vai trò"
            : "Directly synchronized with PostgreSQL database: accounts, live balances, role administration"
        }
      />

      <div className="p-3.5 sm:p-6 lg:p-8 space-y-5 sm:space-y-6 max-w-7xl mx-auto">
        {/* Toast Notification */}
        {toastMessage && (
          <div
            className={`fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-xs font-medium border max-w-[calc(100vw-2rem)] ${
              toastMessage.isError
                ? "bg-rose-50 dark:bg-rose-950 border-rose-300 dark:border-rose-500/40 text-rose-800 dark:text-rose-300"
                : "bg-emerald-50 dark:bg-emerald-950 border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300"
            }`}
          >
            {toastMessage.isError ? (
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            )}
            <span>{toastMessage.text}</span>
          </div>
        )}

        {/* Error state */}
        {error && (
          <Card className="p-4 bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-300">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              <Button variant="danger" size="sm" onClick={loadUsersFromDatabase} className="self-start sm:self-auto">
                {t("retry")}
              </Button>
            </div>
          </Card>
        )}

        {/* Stats Summary Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard
            label={language === "vi" ? "Tổng người dùng" : "Total Users"}
            value={isLoading ? "..." : String(users.length)}
            icon={UsersIcon}
            tone="dark"
          />
          <StatCard
            label={language === "vi" ? "Đang hoạt động" : "Active Users"}
            value={isLoading ? "..." : String(users.filter((u) => u.status === "Active").length)}
            icon={UserCheck}
            tone="sage"
          />
          <StatCard
            label={language === "vi" ? "Quản trị viên" : "Administrators"}
            value={
              isLoading
                ? "..."
                : String(users.filter((u) => u.role === "Super Admin" || u.role === "Admin").length)
            }
            icon={Crown}
          />
          <StatCard
            label={language === "vi" ? "Tài khoản đang khóa" : "Suspended"}
            value={isLoading ? "..." : String(users.filter((u) => u.status === "Suspended").length)}
            icon={UserX}
          />
        </div>

        {/* Search & Filter Toolbar */}
        <Card className="p-3.5 sm:p-4">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder={language === "vi" ? "Tìm theo tên, email, UUID..." : "Search name, email, UUID..."}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full min-h-[40px] pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>

              {/* Desktop selects */}
              <div className="hidden md:flex items-center gap-2.5">
                <Select
                  size="sm"
                  value={roleFilter}
                  onChange={setRoleFilter}
                  className="w-40"
                  options={[
                    { value: "All", label: language === "vi" ? "Tất cả vai trò" : "All roles" },
                    { value: "Super Admin", label: "Super Admin" },
                    { value: "Admin", label: "Admin" },
                    { value: "Premium User", label: "Premium User" },
                    { value: "Free User", label: "Free User" },
                  ]}
                  aria-label={language === "vi" ? "Vai trò" : "Role"}
                />

                <Select
                  size="sm"
                  value={statusFilter}
                  onChange={setStatusFilter}
                  className="w-40"
                  options={[
                    { value: "All", label: language === "vi" ? "Tất cả trạng thái" : "All statuses" },
                    { value: "Active", label: language === "vi" ? "Hoạt động" : "Active" },
                    { value: "Suspended", label: language === "vi" ? "Bị khóa" : "Suspended" },
                  ]}
                  aria-label={t("status")}
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setDraftRoleFilter(roleFilter);
                  setDraftStatusFilter(statusFilter);
                  setIsMobileFilterOpen(true);
                }}
                className="md:hidden min-h-[40px]"
              >
                <Filter className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{t("filter_btn")}</span>
                {activeFilterCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                    {activeFilterCount}
                  </span>
                )}
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={loadUsersFromDatabase}
                disabled={isLoading}
                aria-label={t("refresh")}
                className="min-w-[40px] min-h-[40px] px-3"
                title={t("refresh")}
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={() => setIsAddModalOpen(true)}
                className="flex-1 md:flex-initial min-h-[40px] px-4 shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{language === "vi" ? "Thêm người dùng" : "Add New User"}</span>
              </Button>
            </div>
          </div>
        </Card>

        {/* Mobile Card List (md:hidden) */}
        <div className="md:hidden space-y-3">
          {isLoading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((idx) => (
                <Skeleton key={idx} className="h-32 rounded-3xl" />
              ))}
            </div>
          ) : filteredUsers.length === 0 ? (
            <Card>
              <EmptyState
                icon={UsersIcon}
                title={language === "vi" ? "Không tìm thấy người dùng phù hợp." : "No users match the current filters."}
              />
            </Card>
          ) : (
            filteredUsers.map((u) => (
              <Card key={u.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar
                      src={u.avatarUrl}
                      name={u.name}
                      email={u.email}
                      sizeClass="w-10 h-10"
                      roundedClass="rounded-full"
                      fallbackClassName={`${u.avatarColor} text-white`}
                      textClassName="font-bold text-sm"
                    />
                    <div className="min-w-0">
                      <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                        {u.name}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1 mt-0.5">
                        <Mail className="w-3 h-3 shrink-0" />
                        <span className="truncate">{u.email}</span>
                      </p>
                    </div>
                  </div>
                  <StatusBadge tone={u.status === "Active" ? "success" : "danger"}>
                    {u.status === "Active" ? (language === "vi" ? "Hoạt động" : "Active") : (language === "vi" ? "Bị khóa" : "Suspended")}
                  </StatusBadge>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                  <StatusBadge
                    tone={
                      u.role === "Super Admin"
                        ? "info"
                        : u.role === "Admin"
                        ? "warning"
                        : "neutral"
                    }
                  >
                    {u.role}
                  </StatusBadge>

                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    {u.balance.toLocaleString("vi-VN")} ₫
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    {u.wallets_count} ví · {u.transactions_count} GD
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedUser(u)}
                      aria-label={language === "vi" ? `Xem ${u.name}` : `View ${u.name}`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600 cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(u)}
                      aria-label={language === "vi" ? `Sửa ${u.name}` : `Edit ${u.name}`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-600 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={lockingUserId === u.id}
                      onClick={() => setUserToToggleLock(u)}
                      aria-label={
                        u.status === "Active"
                          ? language === "vi"
                            ? `Khóa ${u.name}`
                            : `Lock ${u.name}`
                          : language === "vi"
                          ? `Mở khóa ${u.name}`
                          : `Unlock ${u.name}`
                      }
                      title={
                        u.status === "Active"
                          ? language === "vi"
                            ? "Khóa tài khoản"
                            : "Lock account"
                          : language === "vi"
                          ? "Mở khóa tài khoản"
                          : "Unlock account"
                      }
                      className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl transition-colors disabled:opacity-40 cursor-pointer ${
                        u.status === "Active"
                          ? "bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400"
                          : "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {lockingUserId === u.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : u.status === "Active" ? (
                        <Lock className="w-4 h-4" />
                      ) : (
                        <Unlock className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={deletingUserId === u.id}
                      onClick={() => setUserToDelete(u)}
                      aria-label={language === "vi" ? `Xóa ${u.name}` : `Delete ${u.name}`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 disabled:opacity-40 cursor-pointer"
                    >
                      {deletingUserId === u.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>

        {/* Desktop Users Table (hidden md:block) */}
        <Card padded={false} className="hidden md:block overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-4">{language === "vi" ? "Người dùng & email" : "User & Email"}</th>
                  <th className="px-6 py-4">{language === "vi" ? "Vai trò" : "Role"}</th>
                  <th className="px-6 py-4">{language === "vi" ? "Trạng thái" : "Status"}</th>
                  <th className="px-6 py-4">{language === "vi" ? "Tổng số dư" : "Total Balance"}</th>
                  <th className="px-6 py-4">{language === "vi" ? "Số ví / giao dịch" : "Wallets / Txs"}</th>
                  <th className="px-6 py-4">{language === "vi" ? "Ngày đăng ký" : "Joined Date"}</th>
                  <th className="px-6 py-4 text-right">{language === "vi" ? "Thao tác" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="text-center py-16 text-slate-400 dark:text-slate-500 text-xs">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
                        <span>{language === "vi" ? "Đang tải dữ liệu từ PostgreSQL..." : "Loading accounts from PostgreSQL..."}</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6">
                      <EmptyState
                        icon={UsersIcon}
                        title={language === "vi" ? "Không tìm thấy người dùng phù hợp." : "No users match the current filters."}
                      />
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => (
                    <tr
                      key={u.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors group"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <UserAvatar
                            src={u.avatarUrl}
                            name={u.name}
                            email={u.email}
                            sizeClass="w-9 h-9"
                            roundedClass="rounded-full"
                            fallbackClassName={`${u.avatarColor} text-white`}
                            textClassName="font-bold text-xs"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900 dark:text-slate-100 truncate">{u.name}</span>
                            </div>
                            <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                              <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="truncate">{u.email}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <StatusBadge
                          tone={
                            u.role === "Super Admin"
                              ? "info"
                              : u.role === "Admin"
                              ? "warning"
                              : "neutral"
                          }
                        >
                          {u.role}
                        </StatusBadge>
                      </td>

                      <td className="px-6 py-4">
                        <StatusBadge tone={u.status === "Active" ? "success" : "danger"}>
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              u.status === "Active" ? "bg-emerald-500" : "bg-rose-500"
                            }`}
                          />
                          {u.status === "Active"
                            ? (language === "vi" ? "Hoạt động" : "Active")
                            : (language === "vi" ? "Bị khóa" : "Suspended")}
                        </StatusBadge>
                      </td>

                      <td className="px-6 py-4 font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                        {u.balance.toLocaleString("vi-VN")} ₫
                      </td>

                      <td className="px-6 py-4 text-slate-600 dark:text-slate-400 font-mono text-[11px]">
                        <span className="font-semibold text-slate-900 dark:text-slate-200">{u.wallets_count} ví</span>
                        <span className="text-slate-400"> / </span>
                        <span>{u.transactions_count} GD</span>
                      </td>

                      <td className="px-6 py-4 text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                        {u.joinedDate}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedUser(u)}
                            className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 rounded-lg transition-colors cursor-pointer"
                            title={language === "vi" ? "Xem chi tiết" : "View details"}
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg transition-colors cursor-pointer"
                            title={language === "vi" ? "Chỉnh sửa tài khoản" : "Edit user"}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            disabled={lockingUserId === u.id}
                            onClick={() => setUserToToggleLock(u)}
                            className={`p-1.5 rounded-lg transition-colors disabled:opacity-40 cursor-pointer ${
                              u.status === "Active"
                                ? "hover:bg-amber-50 dark:hover:bg-amber-500/10 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400"
                                : "hover:bg-emerald-50 dark:hover:bg-emerald-500/10 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400"
                            }`}
                            title={
                              u.status === "Active"
                                ? language === "vi"
                                  ? "Khóa tài khoản"
                                  : "Lock account"
                                : language === "vi"
                                ? "Mở khóa tài khoản"
                                : "Unlock account"
                            }
                          >
                            {lockingUserId === u.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : u.status === "Active" ? (
                              <Lock className="w-4 h-4" />
                            ) : (
                              <Unlock className="w-4 h-4" />
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={deletingUserId === u.id}
                            onClick={() => setUserToDelete(u)}
                            className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-rose-600 disabled:opacity-40 rounded-lg transition-colors cursor-pointer"
                            title={language === "vi" ? "Xóa khỏi PostgreSQL" : "Delete from PostgreSQL"}
                          >
                            {deletingUserId === u.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Mobile Filter Bottom Sheet */}
      <ResponsiveModal
        isOpen={isMobileFilterOpen}
        onClose={() => setIsMobileFilterOpen(false)}
        title={language === "vi" ? "Lọc người dùng" : "Filter Users"}
        icon={<Filter className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => {
                setRoleFilter("All");
                setStatusFilter("All");
                setIsMobileFilterOpen(false);
              }}
              className="w-1/3 min-h-[44px] py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {t("reset_filters")}
            </button>
            <button
              type="button"
              onClick={() => {
                setRoleFilter(draftRoleFilter);
                setStatusFilter(draftStatusFilter);
                setIsMobileFilterOpen(false);
              }}
              className="w-2/3 min-h-[44px] py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
            >
              {t("apply_filters")}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {language === "vi" ? "Vai trò" : "Role"}
            </label>
            <Select
              value={draftRoleFilter}
              onChange={setDraftRoleFilter}
              options={[
                { value: "All", label: language === "vi" ? "Tất cả vai trò" : "All roles" },
                { value: "Super Admin", label: "Super Admin" },
                { value: "Admin", label: "Admin" },
                { value: "Premium User", label: "Premium User" },
                { value: "Free User", label: "Free User" },
              ]}
              aria-label={language === "vi" ? "Vai trò" : "Role"}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {t("status")}
            </label>
            <Select
              value={draftStatusFilter}
              onChange={setDraftStatusFilter}
              options={[
                { value: "All", label: language === "vi" ? "Tất cả trạng thái" : "All statuses" },
                { value: "Active", label: language === "vi" ? "Hoạt động" : "Active" },
                { value: "Suspended", label: language === "vi" ? "Bị khóa" : "Suspended" },
              ]}
              aria-label={t("status")}
            />
          </div>
        </div>
      </ResponsiveModal>

      {/* Add User Modal */}
      <ResponsiveModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        disableClose={isCreating}
        title={language === "vi" ? "Thêm tài khoản vào PostgreSQL" : "Add New User to PostgreSQL"}
        subtitle={
          language === "vi"
            ? "Tài khoản sẽ được tạo trực tiếp vào DB kèm bộ danh mục và ví tiền mặt mặc định."
            : "User record will be persisted directly to PostgreSQL with default wallet and categories."
        }
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              disabled={isCreating}
              className="w-1/3 min-h-[44px] py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              form="admin-add-user-form"
              disabled={isCreating}
              className="w-2/3 min-h-[44px] flex items-center justify-center gap-2 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white shadow-xs cursor-pointer active:scale-95"
            >
              {isCreating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{language === "vi" ? "Đang lưu DB..." : "Saving..."}</span>
                </>
              ) : (
                <span>{language === "vi" ? "Lưu vào PostgreSQL" : "Save to Database"}</span>
              )}
            </button>
          </div>
        }
      >
        <form id="admin-add-user-form" onSubmit={handleCreateUser} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t("full_name")}
            </label>
            <input
              type="text"
              placeholder={language === "vi" ? "Ví dụ: Nguyễn Văn A" : "e.g. Jane Doe"}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t("email")} <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              required
              placeholder="user@example.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t("password")} <span className="text-rose-500">*</span>
            </label>
            <input
              type="password"
              required
              minLength={6}
              placeholder={language === "vi" ? "Tối thiểu 6 ký tự" : "Minimum 6 characters"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {language === "vi" ? "Vai trò" : "Role"}
            </label>
            <Select
              value={newRole}
              onChange={(val) => setNewRole(val as UserViewModel["role"])}
              options={[
                { value: "Free User", label: "Free User" },
                { value: "Premium User", label: "Premium User" },
                { value: "Admin", label: "Admin" },
                { value: "Super Admin", label: "Super Admin" },
              ]}
              aria-label={language === "vi" ? "Vai trò" : "Role"}
            />
          </div>
        </form>
      </ResponsiveModal>

      {/* Edit User Modal */}
      <ResponsiveModal
        isOpen={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        disableClose={isUpdating}
        title={language === "vi" ? "Chỉnh sửa thông tin người dùng" : "Edit User Account"}
        subtitle={editingUser?.email}
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setEditingUser(null)}
              disabled={isUpdating}
              className="w-1/2 min-h-[44px] py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              form="admin-edit-user-form"
              disabled={isUpdating}
              className="w-1/2 min-h-[44px] flex items-center justify-center gap-2 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white shadow-xs cursor-pointer active:scale-95"
            >
              {isUpdating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{language === "vi" ? "Đang cập nhật..." : "Updating..."}</span>
                </>
              ) : (
                <span>{t("save")}</span>
              )}
            </button>
          </div>
        }
      >
        <form id="admin-edit-user-form" onSubmit={handleUpdateUser} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t("full_name")} <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {language === "vi" ? "Vai trò" : "Role"}
            </label>
            <Select
              value={editRole}
              onChange={(val) => setEditRole(val as UserViewModel["role"])}
              options={[
                { value: "Free User", label: "Free User" },
                { value: "Premium User", label: "Premium User" },
                { value: "Admin", label: "Admin" },
                { value: "Super Admin", label: "Super Admin" },
              ]}
              aria-label={language === "vi" ? "Vai trò" : "Role"}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {language === "vi" ? "Mật khẩu mới (để trống nếu giữ nguyên)" : "New password (leave blank to keep current)"}
            </label>
            <input
              type="password"
              minLength={6}
              placeholder={language === "vi" ? "Tối thiểu 6 ký tự" : "Minimum 6 characters"}
              value={editPassword}
              onChange={(e) => setEditPassword(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {editError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{editError}</span>
            </div>
          )}
        </form>
      </ResponsiveModal>

      {/* User Detail Modal */}
      <ResponsiveModal
        isOpen={Boolean(selectedUser)}
        onClose={() => setSelectedUser(null)}
        maxWidthClass="sm:max-w-lg"
        title={selectedUser?.name || ""}
        subtitle={selectedUser?.email}
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setSelectedUser(null)}
              className="w-full sm:w-auto min-h-[42px] px-5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {t("close")}
            </button>
          </div>
        }
      >
        {selectedUser && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <UserAvatar
                src={selectedUser.avatarUrl}
                name={selectedUser.name}
                email={selectedUser.email}
                sizeClass="w-12 h-12"
                roundedClass="rounded-2xl"
                fallbackClassName={`${selectedUser.avatarColor} text-white`}
                textClassName="font-bold text-lg"
              />
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
                  {selectedUser.role}
                </span>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                  {selectedUser.status}
                </span>
              </div>
            </div>

            <div className="space-y-3 bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1 border-b border-slate-200 dark:border-slate-800 pb-2">
                <span className="text-slate-500 dark:text-slate-400">PostgreSQL UUID</span>
                <span className="font-mono text-[11px] text-slate-900 dark:text-slate-200 select-all break-all">
                  {selectedUser.id}
                </span>
              </div>
              <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-2">
                <span className="text-slate-500 dark:text-slate-400">
                  {language === "vi" ? "Tổng số dư thực tế" : "Actual PostgreSQL Balance"}
                </span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {selectedUser.balance.toLocaleString("vi-VN")} ₫
                </span>
              </div>
              <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-2">
                <span className="text-slate-500 dark:text-slate-400">
                  {language === "vi" ? "Số lượng ví & giao dịch" : "Wallets & Transactions"}
                </span>
                <span className="font-mono text-slate-900 dark:text-slate-200">
                  {selectedUser.wallets_count} ví · {selectedUser.transactions_count} giao dịch
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 dark:text-slate-400">
                  {language === "vi" ? "Ngày tạo tài khoản" : "Created At"}
                </span>
                <span className="font-mono text-slate-900 dark:text-slate-200">{selectedUser.joinedDate}</span>
              </div>
            </div>
          </div>
        )}
      </ResponsiveModal>

      {/* Lock / Unlock Account Confirmation Modal */}
      <ResponsiveModal
        isOpen={Boolean(userToToggleLock)}
        onClose={() => setUserToToggleLock(null)}
        disableClose={Boolean(lockingUserId)}
        title={
          userToToggleLock?.status === "Active"
            ? language === "vi"
              ? "Xác nhận khóa tài khoản"
              : "Confirm Lock Account"
            : language === "vi"
            ? "Xác nhận mở khóa tài khoản"
            : "Confirm Unlock Account"
        }
        icon={
          userToToggleLock?.status === "Active" ? (
            <Lock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          ) : (
            <Unlock className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          )
        }
        footer={
          <div className="flex gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setUserToToggleLock(null)}
              disabled={Boolean(lockingUserId)}
              className="w-1/2 min-h-[44px]"
            >
              {t("cancel")}
            </Button>
            <Button
              type="button"
              variant={userToToggleLock?.status === "Active" ? "danger" : "primary"}
              onClick={handleConfirmToggleLockUser}
              disabled={Boolean(lockingUserId)}
              className="w-1/2 min-h-[44px]"
            >
              {lockingUserId ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{language === "vi" ? "Đang xử lý..." : "Processing..."}</span>
                </>
              ) : userToToggleLock?.status === "Active" ? (
                <span>{language === "vi" ? "Xác nhận khóa" : "Confirm Lock"}</span>
              ) : (
                <span>{language === "vi" ? "Xác nhận mở" : "Confirm Unlock"}</span>
              )}
            </Button>
          </div>
        }
      >
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {userToToggleLock?.status === "Active"
            ? language === "vi"
              ? `Bạn có chắc chắn muốn khóa tài khoản "${userToToggleLock?.email}"? Người dùng sẽ không thể đăng nhập cho đến khi được mở khóa.`
              : `Are you sure you want to suspend account "${userToToggleLock?.email}"? The user will not be able to sign in until unlocked.`
            : language === "vi"
            ? `Bạn có chắc chắn muốn mở khóa tài khoản "${userToToggleLock?.email}" để người dùng đăng nhập trở lại?`
            : `Are you sure you want to unlock account "${userToToggleLock?.email}"?`}
        </p>
      </ResponsiveModal>

      {/* Delete User Confirmation Modal */}
      <ResponsiveModal
        isOpen={Boolean(userToDelete)}
        onClose={() => setUserToDelete(null)}
        disableClose={Boolean(deletingUserId)}
        title={language === "vi" ? "Xác nhận xóa tài khoản" : "Confirm Delete Account"}
        icon={<Trash2 className="w-5 h-5 text-rose-600 dark:text-rose-400" />}
        footer={
          <div className="flex gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setUserToDelete(null)}
              disabled={Boolean(deletingUserId)}
              className="w-1/2 min-h-[44px]"
            >
              {t("cancel")}
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleConfirmDeleteUser}
              disabled={Boolean(deletingUserId)}
              className="w-1/2 min-h-[44px] !bg-rose-600 hover:!bg-rose-500 !text-white !border-rose-600"
            >
              {deletingUserId ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{language === "vi" ? "Đang xóa..." : "Deleting..."}</span>
                </>
              ) : (
                <span>{language === "vi" ? "Xác nhận xóa" : "Confirm Delete"}</span>
              )}
            </Button>
          </div>
        }
      >
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {language === "vi"
            ? `Bạn có chắc chắn muốn xóa vĩnh viễn tài khoản "${userToDelete?.email}" và toàn bộ dữ liệu liên quan không? Thao tác này không thể hoàn tác.`
            : `Are you sure you want to permanently delete user "${userToDelete?.email}" and all associated data? This action cannot be undone.`}
        </p>
      </ResponsiveModal>
    </div>
  );
}

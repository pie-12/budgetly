"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import UserShell from "@/components/layout/UserShell";
import ResponsiveModal from "@/components/common/ResponsiveModal";
import {
  api,
  ApiWallet,
  getErrorMessage,
  toNumber,
} from "@/services/api";
import {
  Wallet,
  CreditCard,
  Smartphone,
  Banknote,
  Plus,
  AlertCircle,
  RefreshCw,
  Loader2,
  ArrowRight,
  ArrowLeftRight,
  Trash2,
  Pencil,
  CheckCircle2,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

const getWalletLucideIcon = (name: string) => {
  const lower = name.toLowerCase();
  if (lower.includes("cash") || lower.includes("tiền mặt")) return Banknote;
  if (
    lower.includes("momo") ||
    lower.includes("zalopay") ||
    lower.includes("e-wallet") ||
    lower.includes("điện tử")
  )
    return Smartphone;
  if (lower.includes("bank") || lower.includes("atm") || lower.includes("ngân hàng"))
    return CreditCard;
  return Wallet;
};

export default function WalletsPage() {
  const router = useRouter();
  const { language, t } = useLanguage();
  const [wallets, setWallets] = useState<ApiWallet[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add wallet state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newWalletName, setNewWalletName] = useState("");
  const [newWalletBalance, setNewWalletBalance] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Edit wallet state (PUT /wallets/{id})
  const [editingWallet, setEditingWallet] = useState<ApiWallet | null>(null);
  const [editWalletName, setEditWalletName] = useState("");
  const [editWalletBalance, setEditWalletBalance] = useState("");
  const [editWalletCurrency, setEditWalletCurrency] = useState("VND");
  const [editError, setEditError] = useState<string | null>(null);
  const [isUpdatingWallet, setIsUpdatingWallet] = useState(false);

  // Transfer wallet state (POST /wallets/transfer)
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [fromWalletId, setFromWalletId] = useState("");
  const [toWalletId, setToWalletId] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [transferError, setTransferError] = useState<string | null>(null);
  const [isTransferring, setIsTransferring] = useState(false);

  // Delete wallet state
  const [walletToDelete, setWalletToDelete] = useState<ApiWallet | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const showToast = (msg: string) => {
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
      .getWallets()
      .then((response) => {
        if (!cancelled) {
          setWallets(response.data);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            getErrorMessage(
              err,
              language === "vi" ? "Không thể tải danh sách ví" : "Could not load wallets"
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

  const handleAddWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWalletName.trim() || !newWalletBalance) return;

    setIsSaving(true);
    setFormError(null);
    try {
      await api.createWallet({
        name: newWalletName.trim(),
        balance: parseFloat(newWalletBalance),
        currency: "VND",
      });
      setNewWalletName("");
      setNewWalletBalance("");
      setShowAddModal(false);
      loadData();
      showToast(language === "vi" ? "Đã tạo ví tài chính mới." : "Wallet created successfully.");
    } catch (err) {
      setFormError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể tạo ví mới" : "Failed to create wallet"
        )
      );
    } finally {
      setIsSaving(false);
    }
  };

  const openEditWalletModal = (wallet: ApiWallet) => {
    setEditingWallet(wallet);
    setEditWalletName(wallet.name);
    setEditWalletBalance(String(toNumber(wallet.balance)));
    setEditWalletCurrency(wallet.currency || "VND");
    setEditError(null);
  };

  const handleUpdateWalletSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWallet) return;
    if (!editWalletName.trim()) {
      setEditError(
        language === "vi" ? "Tên ví không được để trống." : "Wallet name is required."
      );
      return;
    }
    const parsedBalance = parseFloat(editWalletBalance);
    if (!Number.isFinite(parsedBalance)) {
      setEditError(
        language === "vi" ? "Số dư không hợp lệ." : "Invalid wallet balance."
      );
      return;
    }

    setIsUpdatingWallet(true);
    setEditError(null);
    try {
      await api.updateWallet(editingWallet.id, {
        name: editWalletName.trim(),
        balance: parsedBalance,
        currency: editWalletCurrency,
      });
      setEditingWallet(null);
      loadData();
      showToast(
        language === "vi" ? "Đã cập nhật thông tin ví." : "Wallet updated successfully."
      );
    } catch (err) {
      setEditError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể cập nhật ví." : "Failed to update wallet."
        )
      );
    } finally {
      setIsUpdatingWallet(false);
    }
  };

  const openTransferModal = () => {
    setFromWalletId(wallets[0]?.id || "");
    setToWalletId(wallets[1]?.id || "");
    setTransferAmount("");
    setTransferError(null);
    setShowTransferModal(true);
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTransferError(null);

    if (!fromWalletId || !toWalletId) {
      setTransferError(
        language === "vi"
          ? "Vui lòng chọn đầy đủ ví nguồn và ví đích."
          : "Please select both source and destination wallets."
      );
      return;
    }
    if (fromWalletId === toWalletId) {
      setTransferError(
        language === "vi"
          ? "Ví nguồn và ví đích không được trùng nhau."
          : "Source and destination wallets cannot be the same."
      );
      return;
    }
    const parsedAmount = parseFloat(transferAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setTransferError(
        language === "vi"
          ? "Số tiền chuyển phải lớn hơn 0."
          : "Transfer amount must be greater than 0."
      );
      return;
    }

    setIsTransferring(true);
    try {
      await api.transferWallet({
        from_wallet_id: fromWalletId,
        to_wallet_id: toWalletId,
        amount: parsedAmount,
      });
      setShowTransferModal(false);
      loadData();
      showToast(
        language === "vi"
          ? "Chuyển tiền giữa các ví thành công."
          : "Wallet transfer completed successfully."
      );
    } catch (err) {
      setTransferError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể thực hiện chuyển tiền." : "Failed to transfer funds."
        )
      );
    } finally {
      setIsTransferring(false);
    }
  };

  const handleConfirmDeleteWallet = async () => {
    if (!walletToDelete) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteWallet(walletToDelete.id);
      setWallets((prev) => prev.filter((item) => item.id !== walletToDelete.id));
      const deletedName = walletToDelete.name;
      setWalletToDelete(null);
      showToast(
        language === "vi"
          ? `Đã xóa ví "${deletedName}" thành công.`
          : `Deleted wallet "${deletedName}" successfully.`
      );
    } catch (err) {
      setDeleteError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể xóa ví này." : "Failed to delete wallet."
        )
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <UserShell wallets={wallets} onTransactionCreated={loadData}>
      <main className="flex-1 p-3.5 sm:p-6 lg:p-8 space-y-5 sm:space-y-8">
        {toastMessage && (
          <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex items-center gap-2 px-4 py-3 bg-emerald-50 dark:bg-emerald-950 border border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300 rounded-xl shadow-lg text-xs font-medium max-w-[calc(100vw-2rem)]">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h2 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
              {language === "vi" ? "Ví tài chính & tài khoản" : "Wallets & Accounts"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {language === "vi"
                ? "Quản lý nguồn tiền, tài khoản ngân hàng và theo dõi số dư theo thời gian thực"
                : "Manage money sources, bank accounts, and track real-time balances"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {wallets.length >= 2 && (
              <button
                type="button"
                onClick={openTransferModal}
                className="flex-1 sm:flex-initial min-h-[42px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-xs transition-all active:scale-95 cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{language === "vi" ? "Chuyển tiền" : "Transfer"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="flex-1 sm:flex-initial min-h-[42px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-all active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{language === "vi" ? "Thêm ví mới" : "Add New Wallet"}</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" strokeWidth={2} />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={loadData}
              className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-rose-100 dark:bg-rose-500/20 border border-rose-300 dark:border-rose-500/40 font-bold hover:bg-rose-200 dark:hover:bg-rose-500/30 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t("retry")}</span>
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="h-48 flex flex-col items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-sm gap-2 animate-pulse">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600 dark:text-emerald-400" />
            <span>{t("loading")}</span>
          </div>
        ) : wallets.length === 0 ? (
          <div className="h-48 flex flex-col items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-sm gap-2 px-4 text-center">
            <Wallet className="w-7 h-7 opacity-40" />
            <span>
              {language === "vi" ? "Bạn chưa có ví tài chính nào." : "No financial wallets found."}
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {wallets.map((wallet) => {
              const IconComponent = getWalletLucideIcon(wallet.name);
              return (
                <div
                  key={wallet.id}
                  onClick={() => router.push(`/transactions?wallet_id=${wallet.id}`)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      router.push(`/transactions?wallet_id=${wallet.id}`);
                    }
                  }}
                  className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-500/40 shadow-xs hover:shadow-md transition-all duration-200 sm:hover:-translate-y-0.5 relative overflow-hidden cursor-pointer group"
                >
                  <div className="flex items-center justify-between mb-3.5 sm:mb-4 gap-2">
                    <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center border border-slate-200 dark:border-slate-700 shrink-0">
                      <IconComponent className="w-5 h-5 text-emerald-600 dark:text-emerald-400" strokeWidth={1.8} />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        {wallet.currency}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditWalletModal(wallet);
                        }}
                        title={language === "vi" ? "Sửa ví" : "Edit wallet"}
                        aria-label={`${t("edit")} ${wallet.name}`}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" strokeWidth={1.8} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteError(null);
                          setWalletToDelete(wallet);
                        }}
                        title={language === "vi" ? "Xóa ví" : "Delete wallet"}
                        aria-label={`${t("delete")} ${wallet.name}`}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.8} />
                      </button>
                    </div>
                  </div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-slate-100 mb-1 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate">
                    {wallet.name}
                  </h3>
                  <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mb-4 font-mono tabular-nums">
                    {toNumber(wallet.balance).toLocaleString("vi-VN")} ₫
                  </div>
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                      {t("active")}
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                      {language === "vi" ? "Xem giao dịch" : "Transactions"} <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Add Wallet Modal */}
      <ResponsiveModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        disableClose={isSaving}
        title={language === "vi" ? "Thêm ví tài chính mới" : "Add New Financial Wallet"}
        icon={<Plus className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              disabled={isSaving}
              className="w-1/2 min-h-[44px] py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              form="add-wallet-form"
              disabled={isSaving}
              className="w-1/2 min-h-[44px] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-xs font-bold text-white shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{language === "vi" ? "Đang tạo..." : "Creating..."}</span>
                </>
              ) : (
                <span>{language === "vi" ? "Tạo ví mới" : "Create Wallet"}</span>
              )}
            </button>
          </div>
        }
      >
        <form id="add-wallet-form" onSubmit={handleAddWallet} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Tên ví / tài khoản *" : "Wallet / Account Name *"}
            </label>
            <input
              type="text"
              required
              value={newWalletName}
              onChange={(e) => setNewWalletName(e.target.value)}
              placeholder={language === "vi" ? "Ví dụ: Tài khoản Vietcombank" : "e.g. Cash or Bank Account"}
              className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Số dư ban đầu (VNĐ) *" : "Initial Balance (VND) *"}
            </label>
            <input
              type="number"
              required
              inputMode="decimal"
              value={newWalletBalance}
              onChange={(e) => setNewWalletBalance(e.target.value)}
              placeholder={language === "vi" ? "Ví dụ: 5000000" : "e.g. 5000000"}
              className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500 font-mono"
            />
          </div>

          {formError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}
        </form>
      </ResponsiveModal>

      {/* Edit Wallet Modal (Prepared for PUT /api/v1/wallets/{id}) */}
      <ResponsiveModal
        isOpen={Boolean(editingWallet)}
        onClose={() => setEditingWallet(null)}
        disableClose={isUpdatingWallet}
        title={language === "vi" ? "Chỉnh sửa thông tin ví" : "Edit Wallet"}
        icon={<Pencil className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />}
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setEditingWallet(null)}
              disabled={isUpdatingWallet}
              className="w-1/2 min-h-[44px] py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              form="edit-wallet-form"
              disabled={isUpdatingWallet}
              className="w-1/2 min-h-[44px] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-bold text-white shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isUpdatingWallet ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{language === "vi" ? "Đang lưu..." : "Saving..."}</span>
                </>
              ) : (
                <span>{t("save")}</span>
              )}
            </button>
          </div>
        }
      >
        <form id="edit-wallet-form" onSubmit={handleUpdateWalletSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Tên ví *" : "Wallet Name *"}
            </label>
            <input
              type="text"
              required
              value={editWalletName}
              onChange={(e) => setEditWalletName(e.target.value)}
              className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Số dư hiện tại (VNĐ)" : "Current Balance (VND)"}
            </label>
            <input
              type="number"
              required
              step="any"
              inputMode="decimal"
              value={editWalletBalance}
              onChange={(e) => setEditWalletBalance(e.target.value)}
              className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500 font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Đơn vị tiền tệ" : "Currency"}
            </label>
            <select
              value={editWalletCurrency}
              onChange={(e) => setEditWalletCurrency(e.target.value)}
              className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
            >
              <option value="VND">VND (₫)</option>
              <option value="USD">USD ($)</option>
            </select>
          </div>

          {editError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{editError}</span>
            </div>
          )}
        </form>
      </ResponsiveModal>

      {/* Transfer Between Wallets Modal */}
      <ResponsiveModal
        isOpen={showTransferModal}
        onClose={() => setShowTransferModal(false)}
        disableClose={isTransferring}
        title={language === "vi" ? "Chuyển tiền giữa các ví" : "Transfer Between Wallets"}
        icon={<ArrowLeftRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setShowTransferModal(false)}
              disabled={isTransferring}
              className="w-1/3 min-h-[44px] py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              form="transfer-wallet-form"
              disabled={isTransferring}
              className="w-2/3 min-h-[44px] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-bold text-white shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isTransferring ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{language === "vi" ? "Đang xử lý..." : "Transferring..."}</span>
                </>
              ) : (
                <span>{language === "vi" ? "Xác nhận chuyển tiền" : "Confirm Transfer"}</span>
              )}
            </button>
          </div>
        }
      >
        <form id="transfer-wallet-form" onSubmit={handleTransferSubmit} className="space-y-4">

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Ví nguồn *" : "From Wallet *"}
            </label>
            <select
              value={fromWalletId}
              onChange={(e) => setFromWalletId(e.target.value)}
              className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({toNumber(w.balance).toLocaleString("vi-VN")} ₫)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Ví đích *" : "To Wallet *"}
            </label>
            <select
              value={toWalletId}
              onChange={(e) => setToWalletId(e.target.value)}
              className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({toNumber(w.balance).toLocaleString("vi-VN")} ₫)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Số tiền chuyển (VNĐ) *" : "Amount (VND) *"}
            </label>
            <input
              type="number"
              min="1"
              step="any"
              inputMode="decimal"
              value={transferAmount}
              onChange={(e) => setTransferAmount(e.target.value)}
              placeholder="500000"
              className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500 font-mono"
            />
          </div>

          {transferError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{transferError}</span>
            </div>
          )}
        </form>
      </ResponsiveModal>

      {/* Delete Wallet Confirmation Modal */}
      <ResponsiveModal
        isOpen={Boolean(walletToDelete)}
        onClose={() => setWalletToDelete(null)}
        disableClose={isDeleting}
        title={language === "vi" ? "Xác nhận xóa ví" : "Confirm Delete Wallet"}
        icon={<Trash2 className="w-5 h-5 text-rose-600 dark:text-rose-400" />}
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setWalletToDelete(null)}
              disabled={isDeleting}
              className="w-1/2 min-h-[44px] py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              onClick={handleConfirmDeleteWallet}
              disabled={isDeleting}
              className="w-1/2 min-h-[44px] py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-xs font-bold text-white shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{language === "vi" ? "Đang xóa..." : "Deleting..."}</span>
                </>
              ) : (
                <span>{language === "vi" ? "Xóa ví" : "Delete Wallet"}</span>
              )}
            </button>
          </div>
        }
      >
        {walletToDelete && (
          <div className="space-y-4">
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {language === "vi" ? (
                <>
                  Bạn có chắc chắn muốn xóa ví{" "}
                  <strong className="text-slate-900 dark:text-white">{walletToDelete.name}</strong> (số dư{" "}
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {toNumber(walletToDelete.balance).toLocaleString("vi-VN")} ₫
                  </strong>
                  ) không? Thao tác này không thể hoàn tác.
                </>
              ) : (
                <>
                  Are you sure you want to delete wallet{" "}
                  <strong className="text-slate-900 dark:text-white">{walletToDelete.name}</strong> (balance{" "}
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {toNumber(walletToDelete.balance).toLocaleString("vi-VN")} ₫
                  </strong>
                  )? This action cannot be undone.
                </>
              )}
            </p>

            {deleteError && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}
          </div>
        )}
      </ResponsiveModal>
    </UserShell>
  );
}

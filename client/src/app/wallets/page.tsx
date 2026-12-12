"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import UserShell from "@/components/layout/UserShell";
import ResponsiveModal from "@/components/common/ResponsiveModal";
import SectionHeader from "@/components/ui/SectionHeader";
import Button from "@/components/ui/Button";
import AmountInput from "@/components/ui/AmountInput";
import Select from "@/components/ui/Select";
import EmptyState from "@/components/ui/EmptyState";
import Skeleton from "@/components/ui/Skeleton";
import { PageLoadingOverlay } from "@/components/common/SpendingLoader";
import { notifyRouteTransitionStart } from "@/context/NavigationLoadingContext";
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

type WalletCardTone = {
  card: string;
  glow: string;
  iconTile: string;
  pill: string;
  name: string;
  eyebrow: string;
  balance: string;
  divider: string;
  status: string;
  dot: string;
  action: string;
  danger: string;
  detail: string;
};

/**
 * Presentation-only palette for the wallet cards: the first card is the
 * deep-green hero, the second is the soft sage step, and every remaining card
 * falls back to the neutral surface.
 */
const WALLET_CARD_TONES: WalletCardTone[] = [
  {
    card: "bg-emerald-900 dark:bg-emerald-950 border-emerald-800/80 shadow-sm hover:shadow-lg",
    glow: "bg-white/[0.06]",
    iconTile: "bg-white/10 border-white/15 text-white",
    pill: "bg-white/10 border-white/15 text-white",
    name: "text-white",
    eyebrow: "text-emerald-200/80",
    balance: "text-white",
    divider: "border-white/10",
    status: "text-emerald-100/80",
    dot: "bg-emerald-300",
    action:
      "text-emerald-100/75 hover:text-white hover:bg-white/10 focus-visible:ring-white/40",
    danger:
      "text-emerald-100/75 hover:text-rose-200 hover:bg-white/10 focus-visible:ring-rose-200/50",
    detail:
      "bg-white/10 text-white hover:bg-white/20 focus-visible:ring-white/40",
  },
  {
    card: "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200/80 dark:border-emerald-500/20 shadow-sm hover:shadow-md",
    glow: "bg-white/50 dark:bg-white/[0.04]",
    iconTile:
      "bg-white/80 dark:bg-white/10 border-emerald-200/80 dark:border-white/10 text-emerald-700 dark:text-emerald-200",
    pill: "bg-white/70 dark:bg-white/10 border-emerald-200/80 dark:border-white/10 text-emerald-800 dark:text-emerald-200",
    name: "text-emerald-900 dark:text-white",
    eyebrow: "text-emerald-700/70 dark:text-emerald-300/80",
    balance: "text-emerald-900 dark:text-white",
    divider: "border-emerald-200/70 dark:border-emerald-500/20",
    status: "text-emerald-700/80 dark:text-emerald-300/80",
    dot: "bg-emerald-500 dark:bg-emerald-400",
    action:
      "text-emerald-700/75 hover:text-emerald-900 hover:bg-white/80 dark:text-emerald-300/80 dark:hover:text-white dark:hover:bg-white/10 focus-visible:ring-emerald-500/40",
    danger:
      "text-emerald-700/75 hover:text-rose-600 hover:bg-white/80 dark:text-emerald-300/80 dark:hover:text-rose-300 dark:hover:bg-white/10 focus-visible:ring-rose-400/40",
    detail:
      "bg-white/80 text-emerald-800 hover:bg-white dark:bg-white/10 dark:text-emerald-200 dark:hover:bg-white/20 focus-visible:ring-emerald-500/40",
  },
  {
    card: "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-emerald-300 dark:hover:border-emerald-500/40",
    glow: "bg-emerald-100/40 dark:bg-emerald-500/[0.04]",
    iconTile:
      "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-100 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300",
    pill: "bg-slate-100 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300",
    name: "text-slate-900 dark:text-white",
    eyebrow: "text-slate-500 dark:text-slate-400",
    balance: "text-slate-900 dark:text-white",
    divider: "border-slate-100 dark:border-slate-800",
    status: "text-slate-500 dark:text-slate-400",
    dot: "bg-emerald-500",
    action:
      "text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:text-emerald-300 dark:hover:bg-emerald-500/10 focus-visible:ring-emerald-500/40",
    danger:
      "text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-400 dark:hover:bg-rose-500/10 focus-visible:ring-rose-400/40",
    detail:
      "bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-emerald-500/10 dark:hover:text-emerald-300 focus-visible:ring-emerald-500/40",
  },
];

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

  const openAddModal = () => {
    setFormError(null);
    setNewWalletName("");
    setNewWalletBalance("");
    setShowAddModal(true);
  };

  const handleAddWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newWalletName.trim();
    if (!cleanName) {
      setFormError(
        language === "vi" ? "Vui lòng nhập tên ví." : "Please enter a wallet name."
      );
      return;
    }

    const parsedBalance = newWalletBalance === "" ? 0 : parseFloat(newWalletBalance);
    if (!Number.isFinite(parsedBalance) || parsedBalance < 0) {
      setFormError(
        language === "vi"
          ? "Số dư ban đầu phải là số hợp lệ lớn hơn hoặc bằng 0."
          : "Initial balance must be a valid number greater than or equal to 0."
      );
      return;
    }
    if (parsedBalance > 9_999_999_999_999) {
      setFormError(
        language === "vi"
          ? "Số dư ban đầu vượt quá giới hạn cho phép."
          : "Initial balance exceeds the maximum allowed amount."
      );
      return;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      await api.createWallet({
        name: cleanName,
        balance: parsedBalance,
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
    setEditWalletBalance(String(Math.round(toNumber(wallet.balance))));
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

  const totalBalance = wallets.reduce(
    (sum, wallet) => sum + toNumber(wallet.balance),
    0
  );

  return (
    <UserShell wallets={wallets} onTransactionCreated={loadData}>
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[1400px] flex flex-col gap-5 p-3.5 sm:gap-6 sm:p-6 lg:p-8">
        {toastMessage && (
          <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex items-center gap-2 px-4 py-3 bg-emerald-50 dark:bg-emerald-950 border border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300 rounded-xl shadow-lg text-xs font-medium max-w-[calc(100vw-2rem)]">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        <header className="flex flex-col gap-4">
          <SectionHeader
            size="page"
            title={language === "vi" ? "Ví tài chính & tài khoản" : "Wallets & Accounts"}
            subtitle={
              language === "vi"
                ? "Quản lý nguồn tiền, tài khoản ngân hàng và theo dõi số dư theo thời gian thực"
                : "Manage money sources, bank accounts, and track real-time balances"
            }
            action={
              <Button
                type="button"
                size="sm"
                onClick={openAddModal}
                className="sm:min-h-[38px]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{language === "vi" ? "Thêm ví mới" : "Add New Wallet"}</span>
              </Button>
            }
          />

          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">
                {t("total_balance")}
              </p>
              {isLoading ? (
                <Skeleton className="mt-2 h-9 w-44 sm:h-11 sm:w-56" />
              ) : (
                <p className="mt-1 truncate text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white">
                  {totalBalance.toLocaleString("vi-VN")}{" "}
                  <span className="text-2xl sm:text-3xl font-bold">₫</span>
                </p>
              )}
              {!isLoading && (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {language === "vi"
                    ? `${wallets.length} ví đang hoạt động`
                    : `${wallets.length} active ${wallets.length === 1 ? "wallet" : "wallets"}`}
                </p>
              )}
            </div>

            {wallets.length >= 2 && (
              <Button
                type="button"
                variant="secondary"
                onClick={openTransferModal}
                className="self-start sm:self-auto"
              >
                <ArrowLeftRight className="w-4 h-4" />
                {language === "vi" ? "Chuyển tiền" : "Transfer"}
              </Button>
            )}
          </div>
        </header>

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
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
            {[0, 1, 2].map((key) => (
              <div
                key={key}
                className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <Skeleton className="h-11 w-11" />
                  <Skeleton className="h-6 w-16" />
                </div>
                <Skeleton className="mt-6 h-3 w-24" />
                <Skeleton className="mt-2 h-8 w-40" />
                <Skeleton className="mt-2 h-3 w-14" />
                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-8 w-28" />
                </div>
              </div>
            ))}
          </div>
        ) : wallets.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <EmptyState
              icon={Wallet}
              title={language === "vi" ? "Bạn chưa có ví tài chính nào" : "No financial wallets yet"}
              description={
                language === "vi"
                  ? "Tạo ví đầu tiên để bắt đầu theo dõi số dư và giao dịch."
                  : "Create your first wallet to start tracking balances and transactions."
              }
              action={
                <Button type="button" onClick={openAddModal}>
                  <Plus className="w-4 h-4" />
                  {language === "vi" ? "Thêm ví mới" : "Add New Wallet"}
                </Button>
              }
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
            {wallets.map((wallet, index) => {
              const IconComponent = getWalletLucideIcon(wallet.name);
              const tone = WALLET_CARD_TONES[Math.min(index, WALLET_CARD_TONES.length - 1)];
              const openTransactions = () => {
                notifyRouteTransitionStart();
                router.push(`/transactions?wallet_id=${wallet.id}`);
              };

              return (
                <article
                  key={wallet.id}
                  onClick={openTransactions}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openTransactions();
                    }
                  }}
                  className={`group relative overflow-hidden rounded-3xl border p-4 sm:p-5 cursor-pointer transition-all duration-200 hover:shadow-md sm:hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 ${tone.card}`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full ${tone.glow}`}
                  />

                  <div className="relative flex items-start justify-between gap-2">
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${tone.iconTile}`}
                    >
                      <IconComponent className="w-5 h-5" strokeWidth={1.8} />
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] ${tone.pill}`}
                    >
                      {wallet.currency}
                    </span>
                  </div>

                  <div className="relative mt-5 min-w-0">
                    <h3 className={`truncate text-sm font-bold ${tone.name}`}>
                      {wallet.name}
                    </h3>
                    <p
                      className={`mt-0.5 text-[10px] font-bold uppercase tracking-[0.08em] ${tone.eyebrow}`}
                    >
                      {language === "vi" ? "Số dư hiện tại" : "Current balance"}
                    </p>
                    <p
                      className={`mt-1 truncate text-2xl sm:text-[26px] font-extrabold tracking-tight tabular-nums ${tone.balance}`}
                      title={`${toNumber(wallet.balance).toLocaleString("vi-VN")} ₫`}
                    >
                      {toNumber(wallet.balance).toLocaleString("vi-VN")}{" "}
                      <span className="text-lg font-bold">₫</span>
                    </p>
                  </div>

                  <div
                    className={`relative mt-4 flex items-center justify-between gap-2 border-t pt-3 ${tone.divider}`}
                  >
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${tone.status}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
                      {t("active")}
                    </span>

                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditWalletModal(wallet);
                        }}
                        title={language === "vi" ? "Sửa ví" : "Edit wallet"}
                        aria-label={`${t("edit")} ${wallet.name}`}
                        className={`inline-flex min-w-[36px] min-h-[36px] items-center justify-center rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${tone.action}`}
                      >
                        <Pencil className="w-4 h-4" strokeWidth={1.8} />
                      </button>

                      {wallets.length >= 2 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openTransferModal();
                          }}
                          title={language === "vi" ? "Chuyển tiền" : "Transfer"}
                          aria-label={`${
                            language === "vi" ? "Chuyển tiền" : "Transfer"
                          } ${wallet.name}`}
                          className={`inline-flex min-w-[36px] min-h-[36px] items-center justify-center rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${tone.action}`}
                        >
                          <ArrowLeftRight className="w-4 h-4" strokeWidth={1.8} />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteError(null);
                          setWalletToDelete(wallet);
                        }}
                        title={language === "vi" ? "Xóa ví" : "Delete wallet"}
                        aria-label={`${t("delete")} ${wallet.name}`}
                        className={`inline-flex min-w-[36px] min-h-[36px] items-center justify-center rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${tone.danger}`}
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.8} />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openTransactions();
                        }}
                        title={language === "vi" ? "Xem giao dịch" : "View transactions"}
                        aria-label={`${
                          language === "vi" ? "Xem giao dịch" : "View transactions"
                        } ${wallet.name}`}
                        className={`inline-flex min-w-[36px] min-h-[36px] items-center justify-center rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${tone.detail}`}
                      >
                        <ArrowRight className="w-4 h-4" strokeWidth={1.8} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        </div>
      </main>

      {/* Add Wallet Modal */}
      <ResponsiveModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        disableClose={isSaving}
        mobileTextBoost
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
              className="w-full min-h-[46px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-within:border-emerald-500 transition-colors">
            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
              {language === "vi" ? "Số dư ban đầu (VNĐ)" : "Initial Balance (VND)"}
            </label>
            <div className="flex items-baseline gap-2">
              <AmountInput
                value={newWalletBalance}
                onValueChange={setNewWalletBalance}
                placeholder={language === "vi" ? "0 (hoặc VD: 5.000.000)" : "0 (e.g. 5.000.000)"}
                className="w-full bg-transparent text-[20px] font-extrabold text-slate-900 dark:text-white focus:outline-none"
              />
              <span className="text-[20px] font-bold text-slate-400 shrink-0 font-mono">
                ₫
              </span>
            </div>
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
        mobileTextBoost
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

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-within:border-emerald-500 transition-colors">
            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
              {language === "vi" ? "Số dư hiện tại (VNĐ)" : "Current Balance (VND)"}
            </label>
            <div className="flex items-baseline gap-2">
              <AmountInput
                required
                allowNegative
                value={editWalletBalance}
                onValueChange={setEditWalletBalance}
                className="w-full bg-transparent text-[20px] font-extrabold text-slate-900 dark:text-white focus:outline-none"
              />
              <span className="text-[20px] font-bold text-slate-400 shrink-0 font-mono">
                ₫
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Đơn vị tiền tệ" : "Currency"}
            </label>
            <Select
              value={editWalletCurrency}
              onChange={setEditWalletCurrency}
              options={[
                { value: "VND", label: "VND (₫)" },
                { value: "USD", label: "USD ($)" },
              ]}
              aria-label={language === "vi" ? "Đơn vị tiền tệ" : "Currency"}
            />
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
        mobileTextBoost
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
            <Select
              value={fromWalletId}
              onChange={setFromWalletId}
              options={wallets.map((w) => ({
                value: w.id,
                label: `${w.name} (${toNumber(w.balance).toLocaleString("vi-VN")} ₫)`,
              }))}
              aria-label={language === "vi" ? "Ví nguồn" : "From Wallet"}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Ví đích *" : "To Wallet *"}
            </label>
            <Select
              value={toWalletId}
              onChange={setToWalletId}
              options={wallets.map((w) => ({
                value: w.id,
                label: `${w.name} (${toNumber(w.balance).toLocaleString("vi-VN")} ₫)`,
              }))}
              aria-label={language === "vi" ? "Ví đích" : "To Wallet"}
            />
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-within:border-emerald-500 transition-colors">
            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
              {language === "vi" ? "Số tiền chuyển (VNĐ) *" : "Amount (VND) *"}
            </label>
            <div className="flex items-baseline gap-2">
              <AmountInput
                required
                value={transferAmount}
                onValueChange={setTransferAmount}
                placeholder="500.000"
                className="w-full bg-transparent text-[20px] font-extrabold text-slate-900 dark:text-white focus:outline-none"
              />
              <span className="text-[20px] font-bold text-slate-400 shrink-0 font-mono">
                ₫
              </span>
            </div>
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
        mobileTextBoost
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
      <PageLoadingOverlay show={isLoading} />
    </UserShell>
  );
}

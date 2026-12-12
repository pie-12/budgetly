"use client";

import { useState } from "react";
import {
  api,
  ApiCategory,
  ApiWallet,
  getErrorMessage,
  TransactionPayload,
  UiTransaction,
} from "@/services/api";
import { Plus, Pencil, AlertCircle, Loader2, Trash2 } from "lucide-react";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";
import ResponsiveModal from "@/components/common/ResponsiveModal";
import AmountInput from "@/components/ui/AmountInput";
import Button from "@/components/ui/Button";
import DateInput from "@/components/ui/DateInput";
import Select from "@/components/ui/Select";

interface TransactionFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: () => void;
  wallets: ApiWallet[];
  categories: ApiCategory[];
  editingTransaction?: UiTransaction | null;
}

function TransactionFormModalInner({
  isOpen,
  onClose,
  onSaved,
  wallets,
  categories,
  editingTransaction,
}: TransactionFormModalProps) {
  const { language, t } = useLanguage();
  const isEdit = Boolean(editingTransaction);

  const [description, setDescription] = useState(
    () => editingTransaction?.description ?? ""
  );
  const [amount, setAmount] = useState(() =>
    editingTransaction ? String(Math.round(editingTransaction.amount)) : ""
  );
  const [type, setType] = useState<"expense" | "income">(
    () => editingTransaction?.type ?? "expense"
  );
  const [walletId, setWalletId] = useState(
    () => editingTransaction?.wallet_id ?? ""
  );
  const [categoryId, setCategoryId] = useState(
    () => editingTransaction?.category_id ?? ""
  );
  const [date, setDate] = useState(
    () => editingTransaction?.date || new Date().toISOString().split("T")[0]
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveWalletId = walletId || wallets[0]?.id || "";
  const filteredCategories = categories.filter(
    (category) => category.type === (type === "income" ? "INCOME" : "EXPENSE")
  );
  const selectableCategories =
    filteredCategories.length > 0 ? filteredCategories : categories;
  const effectiveCategoryId =
    (categoryId && selectableCategories.some((c) => c.id === categoryId)
      ? categoryId
      : isEdit && categoryId === ""
      ? ""
      : selectableCategories[0]?.id) || "";

  const handleTypeChange = (nextType: "expense" | "income") => {
    setType(nextType);
    const preferred = categories.find(
      (category) => category.type === (nextType === "income" ? "INCOME" : "EXPENSE")
    );
    setCategoryId(preferred?.id ?? "");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || !amount || !effectiveWalletId) return;

    const parsedAmount = parseFloat(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError(
        language === "vi"
          ? "Số tiền phải lớn hơn 0."
          : "Amount must be greater than 0."
      );
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      const payload: TransactionPayload = {
        wallet_id: effectiveWalletId,
        category_id: effectiveCategoryId || null,
        amount: parsedAmount,
        transaction_type: type === "income" ? "INCOME" : "EXPENSE",
        description: description.trim(),
        transaction_date: `${date}T00:00:00`,
        input_method: isEdit ? undefined : "MANUAL",
      };

      if (editingTransaction) {
        await api.updateTransaction(editingTransaction.id, payload);
      } else {
        await api.createTransaction(payload);
        setDescription("");
        setAmount("");
      }

      onSaved?.();
      onClose();
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          isEdit
            ? language === "vi"
              ? "Không thể cập nhật giao dịch"
              : "Could not update transaction"
            : language === "vi"
            ? "Không thể lưu giao dịch"
            : "Failed to save transaction"
        )
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!editingTransaction) return;
    setIsDeleting(true);
    setError(null);
    try {
      await api.deleteTransaction(editingTransaction.id);
      setShowDeleteConfirm(false);
      onSaved?.();
      onClose();
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể xóa giao dịch" : "Could not delete transaction"
        )
      );
      setShowDeleteConfirm(false);
    } finally {
      setIsDeleting(false);
    }
  };

  const formId = isEdit ? "edit-transaction-form" : "add-transaction-form";

  const categoryOptions = [
    ...(isEdit
      ? [
          {
            value: "",
            label: language === "vi" ? "Chưa phân loại" : "Uncategorized",
          },
        ]
      : []),
    ...selectableCategories.map((category) => ({
      value: category.id,
      label: formatCategoryName(category.name, language),
    })),
  ];

  const walletOptions = wallets.map((wallet) => ({
    value: wallet.id,
    label: wallet.name,
  }));

  return (
    <>
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      disableClose={isSaving || isDeleting}
      mobileTextBoost
      title={
        isEdit
          ? language === "vi"
            ? "Chỉnh sửa giao dịch"
            : "Edit Transaction"
          : language === "vi"
          ? "Ghi chép giao dịch"
          : "Record Transaction"
      }
      icon={
        isEdit ? (
          <Pencil className="w-5 h-5 text-emerald-600 dark:text-emerald-400" strokeWidth={2} />
        ) : (
          <Plus className="w-5 h-5 text-emerald-600 dark:text-emerald-400" strokeWidth={2} />
        )
      }
      footer={
        <div className="flex items-center gap-3">
          {isEdit ? (
            <Button
              type="button"
              variant="danger"
              onClick={() => setShowDeleteConfirm(true)}
              disabled={isSaving || isDeleting}
              className="w-1/2 min-h-[44px]"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {language === "vi" ? "Xóa giao dịch" : "Delete Tx"}
              </span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={isSaving}
              className="w-1/3 min-h-[44px]"
            >
              {t("cancel")}
            </Button>
          )}
          <Button
            type="submit"
            form={formId}
            disabled={isSaving || isDeleting || wallets.length === 0}
            className={`${isEdit ? "w-1/2" : "w-2/3"} min-h-[44px] font-bold ${
              type === "expense"
                ? "!bg-rose-600 hover:!bg-rose-500 !border-rose-600 shadow-rose-600/20"
                : ""
            }`}
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{language === "vi" ? "Đang lưu..." : "Saving..."}</span>
              </>
            ) : isEdit ? (
              <span>
                {type === "expense"
                  ? language === "vi"
                    ? "Lưu thay đổi chi"
                    : "Save Expense"
                  : language === "vi"
                  ? "Lưu thay đổi thu"
                  : "Save Income"}
              </span>
            ) : (
              <span>
                {type === "expense"
                  ? language === "vi"
                    ? "Thêm giao dịch chi"
                    : "Save Expense"
                  : language === "vi"
                  ? "Thêm giao dịch thu"
                  : "Save Income"}
              </span>
            )}
          </Button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-4">
        {/* Transaction Type Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-950 rounded-2xl border border-slate-200/80 dark:border-slate-800">
          <button
            type="button"
            onClick={() => handleTypeChange("expense")}
            className={`min-h-[42px] sm:min-h-[40px] py-2 text-sm sm:text-xs font-bold rounded-xl transition-all cursor-pointer ${
              type === "expense"
                ? "bg-rose-500 text-white shadow-xs shadow-rose-500/25"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            {t("expense")}
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange("income")}
            className={`min-h-[42px] sm:min-h-[40px] py-2 text-sm sm:text-xs font-bold rounded-xl transition-all cursor-pointer ${
              type === "income"
                ? "bg-emerald-600 text-white shadow-xs shadow-emerald-600/25"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            {t("income")}
          </button>
        </div>

        {/* Prominent Amount Field with automatic dot separator */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-within:border-emerald-500 transition-colors">
          <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
            {language === "vi" ? "Số tiền (VNĐ) *" : "Amount (VND) *"}
          </label>
          <div className="flex items-baseline gap-2">
            <AmountInput
              required
              value={amount}
              onValueChange={setAmount}
              placeholder="0"
              aria-label={language === "vi" ? "Số tiền" : "Amount"}
              className="w-full bg-transparent text-[20px] font-extrabold text-slate-900 dark:text-white focus:outline-none"
            />
            <span className="text-[20px] font-bold text-slate-400 shrink-0 font-mono">₫</span>
          </div>
        </div>

        {/* Category & Wallet */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Danh mục *" : "Category *"}
            </label>
            <Select
              value={effectiveCategoryId}
              onChange={setCategoryId}
              options={categoryOptions}
              emptyLabel={language === "vi" ? "Không có danh mục" : "No categories"}
              aria-label={language === "vi" ? "Danh mục" : "Category"}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Nguồn tiền / Ví *" : "Wallet *"}
            </label>
            <Select
              value={effectiveWalletId}
              onChange={setWalletId}
              options={walletOptions}
              emptyLabel={language === "vi" ? "Không có ví" : "No wallets"}
              aria-label={language === "vi" ? "Nguồn tiền / Ví" : "Wallet"}
            />
          </div>
        </div>

        {/* Date */}
        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
            {language === "vi" ? "Ngày giao dịch *" : "Transaction Date *"}
          </label>
          <DateInput
            value={date}
            onChange={setDate}
            aria-label={language === "vi" ? "Ngày giao dịch" : "Transaction Date"}
          />
        </div>

        {/* Description / Note */}
        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
            {language === "vi" ? "Nội dung / Ghi chú *" : "Description / Note *"}
          </label>
          <input
            type="text"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={
              language === "vi"
                ? "Ví dụ: Cà phê sáng với bạn bè"
                : "e.g. Morning coffee with friends"
            }
            className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
          />
        </div>

        {error && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.8} />
            <span>{error}</span>
          </div>
        )}
      </form>
    </ResponsiveModal>

    {/* Delete Transaction Confirmation Modal */}
    <ResponsiveModal
      isOpen={showDeleteConfirm}
      onClose={() => setShowDeleteConfirm(false)}
      disableClose={isDeleting}
      mobileTextBoost
      title={language === "vi" ? "Xác nhận xóa giao dịch" : "Confirm Delete Transaction"}
      icon={<Trash2 className="w-5 h-5 text-rose-600 dark:text-rose-400" />}
      footer={
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setShowDeleteConfirm(false)}
            disabled={isDeleting}
            className="w-1/2 min-h-[44px]"
          >
            {t("cancel")}
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={handleConfirmDelete}
            disabled={isDeleting}
            className="w-1/2 min-h-[44px] !bg-rose-600 hover:!bg-rose-500 !text-white !border-rose-600"
          >
            {isDeleting ? (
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
        {language === "vi" ? (
          <>
            Bạn có chắc chắn muốn xóa giao dịch{" "}
            <strong className="text-slate-900 dark:text-white">
              &ldquo;{editingTransaction?.description}&rdquo;
            </strong>{" "}
            với số tiền{" "}
            <strong className="font-mono text-slate-900 dark:text-white">
              {editingTransaction ? editingTransaction.amount.toLocaleString("vi-VN") : 0} ₫
            </strong>{" "}
            không? Số dư ví sẽ được hoàn lại tương ứng và không thể hoàn tác.
          </>
        ) : (
          <>
            Are you sure you want to delete{" "}
            <strong className="text-slate-900 dark:text-white">
              &ldquo;{editingTransaction?.description}&rdquo;
            </strong>{" "}
            (
            <strong className="font-mono text-slate-900 dark:text-white">
              {editingTransaction ? editingTransaction.amount.toLocaleString("en-US") : 0} ₫
            </strong>
            )? Wallet balance will be reverted and this cannot be undone.
          </>
        )}
      </p>
    </ResponsiveModal>
    </>
  );
}

export default function TransactionFormModal(props: TransactionFormModalProps) {
  const [prevOpen, setPrevOpen] = useState(props.isOpen);
  const [prevEditId, setPrevEditId] = useState<string | null>(
    props.editingTransaction?.id ?? null
  );
  const [sessionVersion, setSessionVersion] = useState(0);
  const [cachedEditingTx, setCachedEditingTx] = useState<UiTransaction | null>(
    props.editingTransaction ?? null
  );

  const incomingEditId = props.editingTransaction?.id ?? null;

  if (props.isOpen !== prevOpen || (props.isOpen && incomingEditId !== prevEditId)) {
    setPrevOpen(props.isOpen);
    if (props.isOpen) {
      setPrevEditId(incomingEditId);
      setCachedEditingTx(props.editingTransaction ?? null);
      setSessionVersion((v) => v + 1);
    }
  }

  const modalKey = cachedEditingTx
    ? `edit-${cachedEditingTx.id}-${sessionVersion}`
    : `create-${sessionVersion}`;

  return (
    <TransactionFormModalInner
      key={modalKey}
      {...props}
      editingTransaction={props.isOpen ? props.editingTransaction : cachedEditingTx}
    />
  );
}

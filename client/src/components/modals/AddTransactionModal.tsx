"use client";

import { useState } from "react";
import {
  api,
  ApiCategory,
  ApiWallet,
  getErrorMessage,
  TransactionPayload,
} from "@/services/api";
import { Plus, AlertCircle, Loader2 } from "lucide-react";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";
import ResponsiveModal from "@/components/common/ResponsiveModal";

interface AddTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: () => void;
  wallets: ApiWallet[];
  categories: ApiCategory[];
}

export default function AddTransactionModal({
  isOpen,
  onClose,
  onCreated,
  wallets,
  categories,
}: AddTransactionModalProps) {
  const { language, t } = useLanguage();
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"expense" | "income">("expense");
  const [walletId, setWalletId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [isSaving, setIsSaving] = useState(false);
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
        input_method: "MANUAL",
      };
      await api.createTransaction(payload);
      setDescription("");
      setAmount("");
      onCreated?.();
      onClose();
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể lưu giao dịch" : "Failed to save transaction"
        )
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      disableClose={isSaving}
      title={language === "vi" ? "Ghi chép giao dịch" : "Record Transaction"}
      icon={<Plus className="w-5 h-5 text-emerald-600 dark:text-emerald-400" strokeWidth={2} />}
      footer={
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="w-1/3 min-h-[44px] py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
          >
            {t("cancel")}
          </button>
          <button
            type="submit"
            form="add-transaction-form"
            disabled={isSaving || wallets.length === 0}
            className={`w-2/3 min-h-[44px] py-2.5 rounded-xl disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-xs sm:text-sm font-bold text-white transition-all shadow-sm flex items-center justify-center gap-1.5 active:scale-[0.98] cursor-pointer ${
              type === "expense"
                ? "bg-rose-600 hover:bg-rose-500 shadow-rose-600/20"
                : "bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/20"
            }`}
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{language === "vi" ? "Đang lưu..." : "Saving..."}</span>
              </>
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
          </button>
        </div>
      }
    >
      <form id="add-transaction-form" onSubmit={handleSubmit} className="space-y-4">
        {/* Transaction Type Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-950 rounded-2xl border border-slate-200/80 dark:border-slate-800">
          <button
            type="button"
            onClick={() => handleTypeChange("expense")}
            className={`min-h-[40px] py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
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
            className={`min-h-[40px] py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
              type === "income"
                ? "bg-emerald-600 text-white shadow-xs shadow-emerald-600/25"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            {t("income")}
          </button>
        </div>

        {/* Prominent Amount Field (inspired by mobile expense form reference) */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-within:border-emerald-500 transition-colors">
          <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
            {language === "vi" ? "Số tiền (VNĐ) *" : "Amount (VND) *"}
          </label>
          <div className="flex items-baseline gap-2">
            <input
              type="number"
              required
              min="1"
              step="any"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              className="w-full bg-transparent text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white focus:outline-none font-mono tabular-nums"
            />
            <span className="text-sm font-bold text-slate-400 shrink-0">₫</span>
          </div>
        </div>

        {/* Single-column mobile -> 2-col desktop Category & Wallet */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Danh mục *" : "Category *"}
            </label>
            <select
              value={effectiveCategoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500 transition-all"
            >
              {selectableCategories.length === 0 ? (
                <option value="">
                  {language === "vi" ? "Không có danh mục" : "No categories"}
                </option>
              ) : (
                selectableCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {formatCategoryName(category.name, language)}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              {language === "vi" ? "Nguồn tiền / Ví *" : "Wallet *"}
            </label>
            <select
              value={effectiveWalletId}
              onChange={(e) => setWalletId(e.target.value)}
              className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500 transition-all"
            >
              {wallets.length === 0 ? (
                <option value="">
                  {language === "vi" ? "Không có ví" : "No wallets"}
                </option>
              ) : (
                wallets.map((wallet) => (
                  <option key={wallet.id} value={wallet.id}>
                    {wallet.name}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Date */}
        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
            {language === "vi" ? "Ngày giao dịch *" : "Transaction Date *"}
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500 transition-all"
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
  );
}

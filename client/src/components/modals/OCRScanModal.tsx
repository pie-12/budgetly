"use client";

import { useState } from "react";
import Image from "next/image";
import {
  api,
  ApiCategory,
  ApiOcrResult,
  ApiWallet,
  getErrorMessage,
  toNumber,
  TransactionPayload,
} from "@/services/api";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";
import {
  ScanLine,
  UploadCloud,
  X,
  AlertCircle,
  Loader2,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

interface OCRScanModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: () => void;
  wallets: ApiWallet[];
  categories: ApiCategory[];
}

const LOW_CONFIDENCE_THRESHOLD = 0.75;

export default function OCRScanModal({
  isOpen,
  onClose,
  onCreated,
  wallets,
  categories,
}: OCRScanModalProps) {
  const { language } = useLanguage();
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [ocrResult, setOcrResult] = useState<ApiOcrResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Editable fields when confidence_score < 0.75 (or when verifying wallet)
  const [editDate, setEditDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [editWalletId, setEditWalletId] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");

  if (!isOpen) return null;

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedImage(URL.createObjectURL(file));
      setSelectedFile(file);
      setOcrResult(null);
      setError(null);
    }
  };

  const handleScanReceipt = async () => {
    if (!selectedFile) return;

    setIsScanning(true);
    setError(null);
    try {
      const response = await api.scanReceipt(selectedFile);
      const data = response.data;
      setOcrResult(data);

      const defaultDate =
        data.date && /^\d{4}-\d{2}-\d{2}/.test(data.date)
          ? data.date.slice(0, 10)
          : new Date().toISOString().split("T")[0];
      const matchedCategory =
        categories.find(
          (item) =>
            item.name.toLowerCase() === (data.suggested_category || "").toLowerCase()
        ) ?? categories.find((item) => item.type === "EXPENSE");

      setEditDate(defaultDate);
      setEditWalletId((prev) => prev || wallets[0]?.id || "");
      setEditCategoryId(matchedCategory?.id ?? "");
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          language === "vi"
            ? "Không thể quét và đọc hóa đơn. Vui lòng thử lại."
            : "Could not scan receipt. Please retry."
        )
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleSaveOCRResult = async () => {
    if (!ocrResult) return;

    const isLowConfidence = ocrResult.confidence_score < LOW_CONFIDENCE_THRESHOLD;
    const activeWalletId = editWalletId || wallets[0]?.id || "";
    const wallet = wallets.find((w) => w.id === activeWalletId);

    if (!wallet) {
      setError(
        language === "vi"
          ? "Vui lòng tạo hoặc chọn ví tài chính trước khi lưu hóa đơn quét."
          : "Please create or select a wallet before saving scanned receipt."
      );
      return;
    }

    if (isLowConfidence && !editDate) {
      setError(
        language === "vi"
          ? "Vui lòng chọn ngày hóa đơn hợp lệ."
          : "Please enter a valid receipt date."
      );
      return;
    }

    const category = isLowConfidence
      ? categories.find((item) => item.id === editCategoryId)
      : categories.find(
          (item) =>
            item.name.toLowerCase() === (ocrResult.suggested_category || "").toLowerCase()
        ) ?? categories.find((item) => item.id === editCategoryId);

    const txDate = isLowConfidence
      ? `${editDate}T00:00:00`
      : ocrResult.date
      ? `${ocrResult.date.slice(0, 10)}T00:00:00`
      : new Date().toISOString();

    setIsSaving(true);
    setError(null);
    try {
      const payload: TransactionPayload = {
        wallet_id: wallet.id,
        category_id: category?.id ?? null,
        amount: toNumber(ocrResult.total_amount),
        transaction_type: "EXPENSE",
        description: ocrResult.merchant || (language === "vi" ? "Hóa đơn quét AI" : "AI Scanned Receipt"),
        transaction_date: txDate,
        input_method: "OCR",
        ai_confidence_score: ocrResult.confidence_score,
      };
      await api.createTransaction(payload);
      setSelectedImage(null);
      setSelectedFile(null);
      setOcrResult(null);
      onCreated?.();
      onClose();
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể lưu hóa đơn quét" : "Failed to save scanned receipt"
        )
      );
    } finally {
      setIsSaving(false);
    }
  };

  const isLowConfidence =
    ocrResult !== null && ocrResult.confidence_score < LOW_CONFIDENCE_THRESHOLD;
  const expenseCategories = categories.filter((c) => c.type === "EXPENSE");
  const selectableCategories =
    expenseCategories.length > 0 ? expenseCategories : categories;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 relative transition-colors duration-200 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
              <ScanLine className="w-4 h-4" strokeWidth={2} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {language === "vi" ? "Quét hóa đơn tự động (AI OCR)" : "Smart Receipt Scan (AI OCR)"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === "vi"
                  ? "Tải lên ảnh biên lai hoặc hóa đơn để AI tự động trích xuất"
                  : "Upload a receipt photo for automatic AI extraction"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Upload Area */}
          <div className="border-2 border-dashed border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700 rounded-2xl p-6 text-center bg-slate-50 dark:bg-slate-950/40 transition-all">
            {selectedImage ? (
              <div className="space-y-3">
                <div className="h-44 w-full rounded-xl overflow-hidden bg-slate-950 relative">
                  <Image
                    src={selectedImage}
                    alt="Receipt Preview"
                    fill
                    unoptimized
                    className="object-contain"
                  />
                </div>
                <div className="flex items-center justify-center gap-3">
                  <label className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer">
                    {language === "vi" ? "Chọn ảnh khác" : "Choose another image"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            ) : (
              <label className="cursor-pointer block">
                <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center mx-auto mb-3 text-slate-500 dark:text-slate-400 shadow-xs">
                  <UploadCloud className="w-6 h-6 text-emerald-600 dark:text-emerald-400" strokeWidth={1.8} />
                </div>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  {language === "vi" ? "Nhấp để tải lên ảnh hóa đơn" : "Click to upload receipt image"}
                </p>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                  {language === "vi" ? "Hỗ trợ định dạng JPG, PNG, WEBP" : "Supports JPG, PNG, WEBP"}
                </p>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {selectedImage && !ocrResult && (
            <button
              type="button"
              onClick={handleScanReceipt}
              disabled={isScanning}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white font-bold text-sm transition-all shadow-xs flex items-center justify-center gap-2 active:scale-95 cursor-pointer"
            >
              {isScanning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    {language === "vi" ? "Đang xử lý OCR & Vision AI..." : "Processing OCR & Vision AI..."}
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {error
                      ? language === "vi"
                        ? "Thử quét lại hóa đơn"
                        : "Retry Receipt Scan"
                      : language === "vi"
                      ? "Trích xuất thông tin hóa đơn"
                      : "Extract Receipt Info"}
                  </span>
                </>
              )}
            </button>
          )}

          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.8} />
              <span>{error}</span>
            </div>
          )}

          {/* Extracted Details Box */}
          {ocrResult && (
            <div
              className={`p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border space-y-3 animate-in fade-in ${
                isLowConfidence
                  ? "border-amber-300 dark:border-amber-500/40"
                  : "border-emerald-300 dark:border-emerald-500/40"
              }`}
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                <span
                  className={`text-xs font-bold uppercase tracking-wider ${
                    isLowConfidence
                      ? "text-amber-700 dark:text-amber-400"
                      : "text-emerald-700 dark:text-emerald-400"
                  }`}
                >
                  {language === "vi"
                    ? `Kết quả nhận diện (${Math.round(ocrResult.confidence_score * 100)}% độ tin cậy)`
                    : `OCR Result (${Math.round(ocrResult.confidence_score * 100)}% confidence)`}
                </span>
                <span className="text-[10px] text-slate-400">
                  {ocrResult.source === "ai_engine" ? "AI Engine" : "Vision API Engine"}
                </span>
              </div>

              {isLowConfidence && (
                <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    {language === "vi"
                      ? "Độ tin cậy OCR thấp (< 75%) — cần kiểm tra ngày, ví và danh mục trước khi lưu."
                      : "Low OCR confidence (< 75%) — please verify date, wallet, and category before saving."}
                  </span>
                </div>
              )}

              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">
                    {language === "vi" ? "Tên đơn vị / Cửa hàng:" : "Merchant / Store:"}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-200">
                    {ocrResult.merchant || (language === "vi" ? "Không xác định" : "Unknown")}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">
                    {language === "vi" ? "Tổng tiền thanh toán:" : "Total amount:"}
                  </span>
                  <span className="font-extrabold text-emerald-600 dark:text-emerald-400 text-sm font-mono">
                    {toNumber(ocrResult.total_amount).toLocaleString("vi-VN")} ₫
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">
                    {language === "vi" ? "Danh mục gợi ý:" : "Suggested category:"}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-200">
                    {formatCategoryName(ocrResult.suggested_category, language)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">
                    {language === "vi" ? "Ngày hóa đơn:" : "Receipt date:"}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-200">
                    {ocrResult.date || editDate}
                  </span>
                </div>
                {ocrResult.items && ocrResult.items.length > 0 && (
                  <div className="pt-1 border-t border-slate-200/70 dark:border-slate-800/70">
                    <span className="text-slate-500 dark:text-slate-400 block mb-1">
                      {language === "vi" ? "Mặt hàng trích xuất:" : "Detected items:"}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {ocrResult.items.map((item, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-700 dark:text-slate-300"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {isLowConfidence ? (
                <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        {language === "vi" ? "Ngày giao dịch" : "Date"}
                      </label>
                      <input
                        type="date"
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        {language === "vi" ? "Ví thanh toán" : "Wallet"}
                      </label>
                      <select
                        value={editWalletId}
                        onChange={(e) => setEditWalletId(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                      >
                        {wallets.length === 0 ? (
                          <option value="">{language === "vi" ? "Không có ví" : "No wallet"}</option>
                        ) : (
                          wallets.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name}
                            </option>
                          ))
                        )}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      {language === "vi" ? "Danh mục" : "Category"}
                    </label>
                    <select
                      value={editCategoryId}
                      onChange={(e) => setEditCategoryId(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                    >
                      {selectableCategories.length === 0 ? (
                        <option value="">
                          {language === "vi" ? "Không có danh mục" : "No category"}
                        </option>
                      ) : (
                        selectableCategories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {formatCategoryName(c.name, language)}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>
              ) : (
                wallets.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      {language === "vi" ? "Ví thanh toán" : "Wallet"}
                    </label>
                    <select
                      value={editWalletId}
                      onChange={(e) => setEditWalletId(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                    >
                      {wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )
              )}

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setOcrResult(null);
                    setError(null);
                  }}
                  className="w-1/2 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {language === "vi" ? "Quét lại" : "Rescan"}
                </button>
                <button
                  type="button"
                  onClick={handleSaveOCRResult}
                  disabled={isSaving || wallets.length === 0}
                  className="w-1/2 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 font-bold text-xs text-white transition-all shadow-xs flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{language === "vi" ? "Đang lưu..." : "Saving..."}</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{language === "vi" ? "Xác nhận & lưu" : "Confirm & save"}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

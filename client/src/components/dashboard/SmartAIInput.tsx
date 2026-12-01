"use client";

import { useState } from "react";
import {
  api,
  ApiCategory,
  ApiSmartInputResult,
  ApiWallet,
  getErrorMessage,
  toNumber,
} from "@/services/api";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";
import {
  Sparkles,
  ArrowRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

interface SmartAIInputProps {
  wallets: ApiWallet[];
  categories: ApiCategory[];
  onCreated?: () => void;
}

const LOW_CONFIDENCE_THRESHOLD = 0.75;

export default function SmartAIInput({ wallets, categories, onCreated }: SmartAIInputProps) {
  const { t, language } = useLanguage();
  const [inputText, setInputText] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extractedData, setExtractedData] = useState<ApiSmartInputResult | null>(null);

  // Editable fields used when confidence_score < 0.75
  const [editDate, setEditDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [editWalletId, setEditWalletId] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    setIsAnalyzing(true);
    setError(null);
    setExtractedData(null);
    try {
      const response = await api.smartInput(inputText.trim());
      const data = response.data;
      setExtractedData(data);

      const matchedWallet =
        wallets.find(
          (item) =>
            item.name.toLowerCase() === (data.suggested_wallet || "").toLowerCase()
        ) ?? wallets[0];
      const matchedCategory =
        categories.find(
          (item) => item.name.toLowerCase() === data.category.toLowerCase()
        ) ?? categories.find((item) => item.type === data.type);

      setEditDate(
        data.transaction_date
          ? data.transaction_date.slice(0, 10)
          : new Date().toISOString().split("T")[0]
      );
      setEditWalletId(matchedWallet?.id ?? "");
      setEditCategoryId(matchedCategory?.id ?? "");
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể phân tích dữ liệu nhập" : "Failed to analyze input text"
        )
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleConfirmSave = async () => {
    if (!extractedData) return;

    const isLowConfidence = extractedData.confidence_score < LOW_CONFIDENCE_THRESHOLD;

    const wallet = isLowConfidence
      ? wallets.find((item) => item.id === editWalletId)
      : wallets.find(
          (item) =>
            item.name.toLowerCase() === (extractedData.suggested_wallet || "").toLowerCase()
        ) ?? wallets[0];

    if (!wallet) {
      setError(
        language === "vi"
          ? "Vui lòng tạo hoặc chọn ví tài chính trước khi lưu giao dịch từ AI."
          : "Please create or select a wallet before saving AI transactions."
      );
      return;
    }

    if (isLowConfidence && !editDate) {
      setError(
        language === "vi" ? "Vui lòng chọn ngày giao dịch." : "Please select a transaction date."
      );
      return;
    }

    const category = isLowConfidence
      ? categories.find((item) => item.id === editCategoryId)
      : categories.find(
          (item) => item.name.toLowerCase() === extractedData.category.toLowerCase()
        );

    const txDate = isLowConfidence
      ? `${editDate}T00:00:00`
      : extractedData.transaction_date
      ? extractedData.transaction_date.includes("T")
        ? extractedData.transaction_date
        : `${extractedData.transaction_date}T00:00:00`
      : new Date().toISOString();

    setIsSaving(true);
    setError(null);
    try {
      await api.createTransaction({
        wallet_id: wallet.id,
        category_id: category?.id ?? null,
        amount: toNumber(extractedData.amount),
        transaction_type: extractedData.type,
        description: extractedData.description,
        transaction_date: txDate,
        input_method: "NLP",
        ai_confidence_score: extractedData.confidence_score,
      });
      setExtractedData(null);
      setInputText("");
      onCreated?.();
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          language === "vi" ? "Không thể lưu giao dịch từ AI" : "Failed to save AI transaction"
        )
      );
    } finally {
      setIsSaving(false);
    }
  };

  const isLowConfidence =
    extractedData !== null && extractedData.confidence_score < LOW_CONFIDENCE_THRESHOLD;

  const matchingCategories = extractedData
    ? categories.filter((c) => c.type === extractedData.type)
    : categories;
  const selectableCategories =
    matchingCategories.length > 0 ? matchingCategories : categories;

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-emerald-50/70 via-white to-white dark:from-emerald-950/25 dark:via-slate-900 dark:to-slate-900 border border-emerald-200/80 dark:border-emerald-500/30 backdrop-blur-md relative overflow-hidden shadow-xs hover:border-emerald-300 dark:hover:border-emerald-500/50 transition-colors duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
            <Sparkles className="w-4 h-4" strokeWidth={2} />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
              {language === "vi"
                ? "Nhập liệu bằng ngôn ngữ tự nhiên (AI NLP)"
                : "Smart natural language input (AI NLP)"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {language === "vi" ? (
                <>
                  Gõ tự nhiên như nói chuyện (ví dụ:{" "}
                  <span className="text-emerald-600 dark:text-emerald-400/90 font-medium italic">
                    &ldquo;Ăn trưa phở bò 45k&rdquo;
                  </span>{" "}
                  hoặc{" "}
                  <span className="text-emerald-600 dark:text-emerald-400/90 font-medium italic">
                    &ldquo;Đổ xăng 50k&rdquo;
                  </span>
                  )
                </>
              ) : (
                <>
                  Type naturally (e.g.{" "}
                  <span className="text-emerald-600 dark:text-emerald-400/90 font-medium italic">
                    &ldquo;Lunch pho 45k&rdquo;
                  </span>{" "}
                  or{" "}
                  <span className="text-emerald-600 dark:text-emerald-400/90 font-medium italic">
                    &ldquo;Gas station 50k&rdquo;
                  </span>
                  )
                </>
              )}
            </p>
          </div>
        </div>
        <span className="self-start sm:self-auto text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-100/70 dark:bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-500/30">
          {language === "vi" ? "Phân loại NLP sẵn sàng" : "NLP Classifier Active"}
        </span>
      </div>

      {/* Input Form */}
      <form onSubmit={handleAnalyze} className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:relative">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={t("ai_input_placeholder")}
          className="w-full bg-white dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 sm:pr-32 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all shadow-inner"
        />
        <button
          type="submit"
          disabled={isAnalyzing || !inputText.trim()}
          className="sm:absolute sm:right-1.5 w-full sm:w-auto min-h-[42px] sm:min-h-0 px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 text-white transition-all flex items-center justify-center gap-1.5 shadow-xs active:scale-95 cursor-pointer shrink-0"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{language === "vi" ? "Phân tích..." : "Parsing..."}</span>
            </>
          ) : (
            <>
              <span>{language === "vi" ? "Trích xuất" : "Extract"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </form>

      {error && (
        <div className="mt-3.5 px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.8} />
          <span>{error}</span>
        </div>
      )}

      {/* Extracted Card Confirmation */}
      {extractedData && (
        <div
          className={`mt-4 p-4 rounded-xl bg-white dark:bg-slate-950/90 border space-y-4 shadow-sm animate-in fade-in duration-300 ${
            isLowConfidence
              ? "border-amber-300 dark:border-amber-500/40"
              : "border-emerald-300 dark:border-emerald-500/40"
          }`}
        >
          {isLowConfidence && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>
                {language === "vi"
                  ? "Độ tin cậy AI dưới 75% — Vui lòng kiểm tra và chỉnh sửa ngày, ví hoặc danh mục trước khi xác nhận lưu."
                  : "AI confidence is below 75% — Please verify and edit date, wallet, or category before saving."}
              </span>
            </div>
          )}

          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider">
                  {language === "vi" ? "AI nhận diện:" : "AI Extracted:"}
                </span>
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded border ${
                    isLowConfidence
                      ? "text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20"
                      : "text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20"
                  }`}
                >
                  {(extractedData.confidence_score * 100).toFixed(0)}%{" "}
                  {language === "vi" ? "độ chính xác" : "Confidence"}
                </span>
              </div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                &ldquo;{extractedData.description}&rdquo;
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-slate-600 dark:text-slate-400 pt-0.5">
                <span>
                  {language === "vi" ? "Số tiền" : "Amount"}:{" "}
                  <b className="text-slate-900 dark:text-slate-100">
                    {toNumber(extractedData.amount).toLocaleString("vi-VN")} ₫
                  </b>
                </span>
                <span>•</span>
                <span>
                  {language === "vi" ? "Danh mục" : "Category"}:{" "}
                  <b className="text-emerald-600 dark:text-emerald-400">
                    {formatCategoryName(extractedData.category, language)}
                  </b>
                </span>
                <span>•</span>
                <span>
                  {language === "vi" ? "Ví gợi ý" : "Wallet"}:{" "}
                  <b className="text-slate-800 dark:text-slate-200">
                    {extractedData.suggested_wallet ||
                      (language === "vi" ? "Tự động" : "Auto")}
                  </b>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
              <button
                type="button"
                onClick={() => setExtractedData(null)}
                className="flex-1 md:flex-none min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all border border-slate-200 dark:border-slate-700/60 cursor-pointer"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={handleConfirmSave}
                disabled={isSaving}
                className="flex-1 md:flex-none min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white transition-all shadow-xs active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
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

          {isLowConfidence && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-200/80 dark:border-slate-800">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  {language === "vi" ? "Ngày giao dịch" : "Transaction Date"}
                </label>
                <input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  {language === "vi" ? "Ví thanh toán" : "Wallet"}
                </label>
                <select
                  value={editWalletId}
                  onChange={(e) => setEditWalletId(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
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

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  {language === "vi" ? "Danh mục" : "Category"}
                </label>
                <select
                  value={editCategoryId}
                  onChange={(e) => setEditCategoryId(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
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
          )}
        </div>
      )}
    </div>
  );
}

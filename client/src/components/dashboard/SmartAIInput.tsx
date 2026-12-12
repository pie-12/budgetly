"use client";

import { useEffect, useRef, useState } from "react";
import {
  api,
  ApiCategory,
  ApiSmartInputResult,
  ApiWallet,
  getErrorMessage,
  toNumber,
} from "@/services/api";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";
import DateInput from "@/components/ui/DateInput";
import Select from "@/components/ui/Select";
import {
  Sparkles,
  ArrowRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  Mic,
  Square,
} from "lucide-react";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface WindowWithSpeechRecognition extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

interface SmartAIInputProps {
  wallets: ApiWallet[];
  categories: ApiCategory[];
  onCreated?: () => void;
  inModal?: boolean;
}

const LOW_CONFIDENCE_THRESHOLD = 0.75;

export default function SmartAIInput({
  wallets,
  categories,
  onCreated,
  inModal = false,
}: SmartAIInputProps) {
  const { t, language } = useLanguage();
  const [inputText, setInputText] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extractedData, setExtractedData] = useState<ApiSmartInputResult | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // Editable fields used when confidence_score < 0.75
  const [editDate, setEditDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [editWalletId, setEditWalletId] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  const analyzeText = async (rawText: string) => {
    const cleaned = rawText.trim();
    if (!cleaned) return;

    setIsAnalyzing(true);
    setError(null);
    setExtractedData(null);
    try {
      const response = await api.smartInput(cleaned);
      const data = response.data;
      setExtractedData(data);

      const suggestedWalletLower = (data.suggested_wallet || "").toLowerCase();
      const matchedWallet =
        wallets.find(
          (item) =>
            item.name.toLowerCase() === suggestedWalletLower ||
            (suggestedWalletLower === "cash wallet" && item.name.toLowerCase().includes("tiền mặt"))
        ) ?? wallets[0];
      const targetCategoryEn = formatCategoryName(data.category, "en").toLowerCase();
      const matchedCategory =
        categories.find(
          (item) =>
            item.name.toLowerCase() === data.category.toLowerCase() ||
            formatCategoryName(item.name, "en").toLowerCase() === targetCategoryEn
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

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    await analyzeText(inputText);
  };

  const handleToggleVoice = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const speechWindow =
      typeof window !== "undefined" ? (window as WindowWithSpeechRecognition) : null;
    const SpeechRecognitionCtor =
      speechWindow?.SpeechRecognition || speechWindow?.webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setError(
        language === "vi"
          ? "Trình duyệt hiện tại không hỗ trợ nhập liệu giọng nói (Web Speech API). Vui lòng dùng Chrome/Edge hoặc nhập trực tiếp."
          : "Voice input (Web Speech API) is not supported in this browser. Please use Chrome/Edge or type directly."
      );
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = language === "vi" ? "vi-VN" : "en-US";
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
        setError(null);
        setExtractedData(null);
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let fullTranscript = "";
        let hasFinal = false;
        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          if (result?.[0]?.transcript) {
            fullTranscript += result[0].transcript;
          }
          if (result?.isFinal) {
            hasFinal = true;
          }
        }

        const cleaned = fullTranscript.trim();
        if (cleaned) {
          setInputText(cleaned);
        }

        if (hasFinal && cleaned) {
          recognition.stop();
          setIsListening(false);
          void analyzeText(cleaned);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        setIsListening(false);
        const code = event?.error || "";
        if (code === "not-allowed" || code === "service-not-allowed") {
          setError(
            language === "vi"
              ? "Quyền truy cập Micro bị từ chối. Vui lòng cấp quyền Micro trong cài đặt trình duyệt."
              : "Microphone permission was denied. Please allow microphone access in browser settings."
          );
        } else if (code === "no-speech") {
          setError(
            language === "vi"
              ? "Không nghe thấy giọng nói. Vui lòng thử lại gần Micro hơn."
              : "No speech detected. Please try speaking clearly into your microphone."
          );
        } else if (code === "audio-capture") {
          setError(
            language === "vi"
              ? "Không tìm thấy thiết bị Micro khả dụng trên thiết bị này."
              : "No usable microphone device was found."
          );
        } else {
          setError(
            language === "vi"
              ? "Không thể nhận diện giọng nói. Vui lòng thử lại hoặc nhập văn bản."
              : "Voice recognition failed. Please try again or type your expense."
          );
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setError(
        language === "vi"
          ? "Không thể khởi động Micro. Vui lòng kiểm tra quyền trình duyệt."
          : "Could not start microphone input. Please check browser permissions."
      );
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
          (item) =>
            item.name.toLowerCase() === extractedData.category.toLowerCase() ||
            formatCategoryName(item.name, "en").toLowerCase() ===
              formatCategoryName(extractedData.category, "en").toLowerCase()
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
    <div
      className={
        inModal
          ? "space-y-4 mobile-text-boost"
          : "mobile-text-boost p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-emerald-50/70 via-white to-white dark:from-emerald-950/25 dark:via-slate-900 dark:to-slate-900 border border-emerald-200/80 dark:border-emerald-500/30 backdrop-blur-md relative overflow-hidden shadow-xs hover:border-emerald-300 dark:hover:border-emerald-500/50 transition-colors duration-200"
      }
    >
      {/* Header */}
      {!inModal ? (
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
      ) : (
        <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-500/20 flex items-center justify-between gap-2">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {language === "vi" ? (
              <>
                Ví dụ:{" "}
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold italic">
                  &ldquo;Ăn trưa phở bò 45k&rdquo;
                </span>{" "}
                hoặc{" "}
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold italic">
                  &ldquo;Đổ xăng 50k&rdquo;
                </span>
              </>
            ) : (
              <>
                Try:{" "}
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold italic">
                  &ldquo;Lunch pho 45k&rdquo;
                </span>{" "}
                or{" "}
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold italic">
                  &ldquo;Gas station 50k&rdquo;
                </span>
              </>
            )}
          </p>
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 bg-white dark:bg-slate-900 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/30">
            {language === "vi" ? "AI Sẵn sàng" : "AI Active"}
          </span>
        </div>
      )}

      {/* Input Form */}
      <form onSubmit={handleAnalyze} className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              isListening
                ? language === "vi"
                  ? "Đang lắng nghe giọng nói..."
                  : "Listening to your voice..."
                : t("ai_input_placeholder")
            }
            className={`flex-1 min-w-0 min-h-[48px] sm:min-h-[44px] bg-white dark:bg-slate-950/80 border rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none transition-all shadow-inner ${
              isListening
                ? "border-rose-400 ring-2 ring-rose-500/20"
                : "border-slate-200 dark:border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
            }`}
          />
          <button
            type="button"
            onClick={handleToggleVoice}
            disabled={isAnalyzing}
            aria-label={
              isListening
                ? language === "vi"
                  ? "Dừng ghi âm giọng nói"
                  : "Stop voice input"
                : language === "vi"
                ? "Nhập liệu bằng giọng nói"
                : "Voice input"
            }
            title={
              isListening
                ? language === "vi"
                  ? "Dừng ghi âm"
                  : "Stop listening"
                : language === "vi"
                ? "Nói để nhập giao dịch"
                : "Speak transaction"
            }
            className={`w-12 h-12 sm:w-11 sm:h-11 shrink-0 rounded-xl border flex items-center justify-center transition-all active:scale-95 cursor-pointer disabled:opacity-50 ${
              isListening
                ? "bg-rose-600 border-rose-600 text-white animate-pulse shadow-sm shadow-rose-500/30"
                : "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300/90 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 shadow-xs"
            }`}
          >
            {isListening ? <Square className="w-4 h-4" /> : <Mic className="w-5 h-5" strokeWidth={2.2} />}
          </button>
        </div>
        <button
          type="submit"
          disabled={isAnalyzing || !inputText.trim()}
          className="w-full sm:w-auto min-h-[46px] sm:min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-bold bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 text-white transition-all flex items-center justify-center gap-1.5 shadow-xs active:scale-95 cursor-pointer shrink-0"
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
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  {language === "vi" ? "Ngày giao dịch" : "Transaction Date"}
                </label>
                <DateInput
                  size="sm"
                  value={editDate}
                  onChange={setEditDate}
                  aria-label={language === "vi" ? "Ngày giao dịch" : "Transaction Date"}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  {language === "vi" ? "Ví thanh toán" : "Wallet"}
                </label>
                <Select
                  size="sm"
                  value={editWalletId}
                  onChange={setEditWalletId}
                  options={wallets.map((w) => ({ value: w.id, label: w.name }))}
                  emptyLabel={language === "vi" ? "Không có ví" : "No wallet"}
                  aria-label={language === "vi" ? "Ví thanh toán" : "Wallet"}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  {language === "vi" ? "Danh mục" : "Category"}
                </label>
                <Select
                  size="sm"
                  value={editCategoryId}
                  onChange={setEditCategoryId}
                  options={selectableCategories.map((c) => ({
                    value: c.id,
                    label: formatCategoryName(c.name, language),
                  }))}
                  emptyLabel={language === "vi" ? "Không có danh mục" : "No category"}
                  aria-label={language === "vi" ? "Danh mục" : "Category"}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

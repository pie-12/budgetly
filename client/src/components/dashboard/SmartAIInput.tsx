"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  api,
  ApiCategory,
  ApiSmartInputResult,
  ApiWallet,
  getErrorMessage,
  toNumber,
} from "@/services/api";
import { useLanguage, formatCategoryName } from "@/context/LanguageContext";
import AmountInput from "@/components/ui/AmountInput";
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
  Pencil,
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

function findWalletForSuggestion(
  suggestedWallet: string | null | undefined,
  wallets: ApiWallet[]
): ApiWallet | undefined {
  if (!wallets.length) return undefined;
  const target = (suggestedWallet || "").trim().toLowerCase();
  if (!target) return wallets[0];

  return (
    wallets.find((item) => item.name.trim().toLowerCase() === target) ??
    wallets.find(
      (item) =>
        item.name.toLowerCase().includes(target) ||
        target.includes(item.name.toLowerCase()) ||
        (target === "cash wallet" && item.name.toLowerCase().includes("tiền mặt"))
    ) ??
    wallets[0]
  );
}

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
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extractedData, setExtractedData] = useState<ApiSmartInputResult | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const sessionIdRef = useRef(0);
  const transcriptRef = useRef("");
  const submittedSessionRef = useRef(false);

  // Editable fields (used in inline edit mode & always kept in sync for confirm-save)
  const [editDescription, setEditDescription] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editType, setEditType] = useState<"INCOME" | "EXPENSE">("EXPENSE");
  const [editDate, setEditDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [editWalletId, setEditWalletId] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");

  const cleanupRecognition = useCallback((mode: "abort" | "stop" = "abort") => {
    const rec = recognitionRef.current;
    if (!rec) return;
    rec.onstart = null;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    recognitionRef.current = null;
    try {
      if (mode === "stop") rec.stop();
      else rec.abort();
    } catch {
      // Ignore already-stopped Web Speech API instances.
    }
  }, []);

  useEffect(() => {
    return () => {
      sessionIdRef.current += 1;
      cleanupRecognition("abort");
    };
  }, [cleanupRecognition]);

  const analyzeText = useCallback(
    async (rawText: string) => {
      const cleaned = rawText.trim();
      if (!cleaned) return;

      setIsAnalyzing(true);
      setError(null);
      setExtractedData(null);
      setIsEditing(false);
      try {
        const response = await api.smartInput(cleaned);
        const data = response.data;
        setExtractedData(data);

        const matchedWallet = findWalletForSuggestion(data.suggested_wallet, wallets);
        const targetCategoryEn = formatCategoryName(data.category, "en").toLowerCase();
        const matchedCategory =
          categories.find(
            (item) =>
              item.name.toLowerCase() === data.category.toLowerCase() ||
              formatCategoryName(item.name, "en").toLowerCase() === targetCategoryEn
          ) ?? categories.find((item) => item.type === data.type);

        setEditDescription(data.description || cleaned);
        setEditAmount(String(Math.round(toNumber(data.amount))));
        setEditType(data.type === "INCOME" ? "INCOME" : "EXPENSE");
        setEditDate(
          data.transaction_date
            ? data.transaction_date.slice(0, 10)
            : new Date().toISOString().split("T")[0]
        );
        setEditWalletId(matchedWallet?.id ?? "");
        setEditCategoryId(matchedCategory?.id ?? "");
        if (data.confidence_score < LOW_CONFIDENCE_THRESHOLD) {
          setIsEditing(true);
        }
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
    },
    [categories, language, wallets]
  );

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    await analyzeText(inputText);
  };

  const handleToggleVoice = () => {
    if (isListening) {
      // Stop current voice capture and analyze whatever transcript was already heard.
      sessionIdRef.current += 1;
      cleanupRecognition("stop");
      setIsListening(false);
      const pending = transcriptRef.current.trim();
      if (pending && !submittedSessionRef.current) {
        submittedSessionRef.current = true;
        void analyzeText(pending);
      }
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

    // Ensure any previous recognition instance is fully disposed before starting again.
    cleanupRecognition("abort");

    const sessionId = sessionIdRef.current + 1;
    sessionIdRef.current = sessionId;
    transcriptRef.current = "";
    submittedSessionRef.current = false;

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = language === "vi" ? "vi-VN" : "en-US";
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        if (sessionIdRef.current !== sessionId) return;
        setIsListening(true);
        setError(null);
        setExtractedData(null);
        setIsEditing(false);
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        if (sessionIdRef.current !== sessionId) return;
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
          transcriptRef.current = cleaned;
          setInputText(cleaned);
        }

        if (hasFinal && cleaned && !submittedSessionRef.current) {
          submittedSessionRef.current = true;
          cleanupRecognition("stop");
          setIsListening(false);
          void analyzeText(cleaned);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (sessionIdRef.current !== sessionId) return;
        cleanupRecognition("abort");
        setIsListening(false);
        const code = event?.error || "";
        if (code === "aborted") {
          return;
        }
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
        if (sessionIdRef.current !== sessionId) return;
        recognitionRef.current = null;
        setIsListening(false);
        const pending = transcriptRef.current.trim();
        if (pending && !submittedSessionRef.current) {
          submittedSessionRef.current = true;
          void analyzeText(pending);
        }
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      setError(null);
      recognition.start();
    } catch {
      cleanupRecognition("abort");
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

    const wallet =
      wallets.find((item) => item.id === editWalletId) ??
      findWalletForSuggestion(extractedData.suggested_wallet, wallets);

    if (!wallet) {
      setError(
        language === "vi"
          ? "Vui lòng tạo hoặc chọn ví tài chính trước khi lưu giao dịch từ AI."
          : "Please create or select a wallet before saving AI transactions."
      );
      return;
    }

    const parsedAmount = Number(editAmount || toNumber(extractedData.amount));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError(
        language === "vi"
          ? "Vui lòng nhập số tiền hợp lệ lớn hơn 0."
          : "Please enter a valid amount greater than 0."
      );
      return;
    }

    if (!editDate) {
      setError(
        language === "vi" ? "Vui lòng chọn ngày giao dịch." : "Please select a transaction date."
      );
      return;
    }

    const category =
      categories.find((item) => item.id === editCategoryId) ??
      categories.find(
        (item) =>
          item.name.toLowerCase() === extractedData.category.toLowerCase() ||
          formatCategoryName(item.name, "en").toLowerCase() ===
            formatCategoryName(extractedData.category, "en").toLowerCase()
      );

    const txDate = `${editDate}T00:00:00`;

    setIsSaving(true);
    setError(null);
    try {
      await api.createTransaction({
        wallet_id: wallet.id,
        category_id: category?.id ?? null,
        amount: parsedAmount,
        transaction_type: editType,
        description: editDescription.trim() || extractedData.description,
        transaction_date: txDate,
        input_method: "NLP",
        ai_confidence_score: extractedData.confidence_score,
      });
      setExtractedData(null);
      setIsEditing(false);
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

  const matchingCategories = categories.filter((c) => c.type === editType);
  const selectableCategories =
    matchingCategories.length > 0 ? matchingCategories : categories;

  const activeWalletName =
    wallets.find((w) => w.id === editWalletId)?.name ||
    extractedData?.suggested_wallet ||
    (language === "vi" ? "Tự động" : "Auto");

  const activeCategoryName =
    categories.find((c) => c.id === editCategoryId)?.name ||
    extractedData?.category ||
    "Miscellaneous";

  const activeAmount = toNumber(editAmount || extractedData?.amount || 0);

  return (
    <div
      className={
        inModal
          ? "space-y-4 mobile-text-boost min-w-0"
          : "mobile-text-boost p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-emerald-50/70 via-white to-white dark:from-emerald-950/25 dark:via-slate-900 dark:to-slate-900 border border-emerald-200/80 dark:border-emerald-500/30 backdrop-blur-md relative shadow-xs hover:border-emerald-300 dark:hover:border-emerald-500/50 transition-colors duration-200 min-w-0"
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
                  ? "Nhập liệu bằng ngôn ngữ tự nhiên"
                  : "Smart natural language input"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === "vi" ? (
                  <>
                    Gõ tự nhiên như nói chuyện (ví dụ:{" "}
                    <span className="text-emerald-600 dark:text-emerald-400/90 font-medium italic">
                      &ldquo;Ăn trưa 25k bằng tài khoản&rdquo;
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
                      &ldquo;Lunch pho 45k by bank&rdquo;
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
            {language === "vi" ? "Google AI NLP" : "Google AI NLP"}
          </span>
        </div>
      ) : (
        <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-500/20 flex items-center justify-between gap-2">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {language === "vi" ? (
              <>
                Ví dụ:{" "}
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold italic">
                  &ldquo;Ăn trưa 25k bằng tài khoản&rdquo;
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
                  &ldquo;Lunch pho 45k by bank&rdquo;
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
          className={`mt-4 p-4 rounded-xl bg-white dark:bg-slate-950/90 border space-y-3.5 shadow-sm animate-in fade-in duration-300 min-w-0 ${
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
                  ? "Độ tin cậy AI dưới 75% — Vui lòng kiểm tra và chỉnh sửa thông tin trước khi xác nhận lưu."
                  : "AI confidence is below 75% — Please verify and edit details before saving."}
              </span>
            </div>
          )}

          {/* Header row + summary */}
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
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

              <button
                type="button"
                onClick={() => setIsEditing((prev) => !prev)}
                aria-label={language === "vi" ? "Chỉnh sửa kết quả" : "Edit result"}
                title={language === "vi" ? "Chỉnh sửa kết quả" : "Edit result"}
                className={`inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer shrink-0 ${
                  isEditing
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{language === "vi" ? (isEditing ? "Xong" : "Sửa") : isEditing ? "Done" : "Edit"}</span>
              </button>
            </div>

            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 break-words">
              &ldquo;{editDescription || extractedData.description}&rdquo;
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
              <span>
                {language === "vi" ? "Số tiền" : "Amount"}:{" "}
                <b className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                  {activeAmount.toLocaleString("vi-VN")} ₫
                </b>
              </span>
              <span>•</span>
              <span>
                {language === "vi" ? "Danh mục" : "Category"}:{" "}
                <b className="text-emerald-600 dark:text-emerald-400">
                  {formatCategoryName(activeCategoryName, language)}
                </b>
              </span>
              <span>•</span>
              <span>
                {language === "vi" ? "Ví" : "Wallet"}:{" "}
                <b className="text-slate-800 dark:text-slate-200">{activeWalletName}</b>
              </span>
              <span>•</span>
              <span>
                {language === "vi" ? "Ngày" : "Date"}:{" "}
                <b className="text-slate-800 dark:text-slate-200 font-mono tabular-nums">{editDate}</b>
              </span>
            </div>
          </div>

          {/* Inline Edit Panel (toggled by Pencil button or auto-opened on low confidence) */}
          {isEditing && (
            <div className="space-y-3 pt-3 border-t border-slate-200/80 dark:border-slate-800">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                    {language === "vi" ? "Mô tả giao dịch" : "Description"}
                  </label>
                  <input
                    type="text"
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                    {language === "vi" ? "Số tiền (₫)" : "Amount (₫)"}
                  </label>
                  <AmountInput
                    value={editAmount}
                    onValueChange={setEditAmount}
                    className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                    {language === "vi" ? "Loại giao dịch" : "Type"}
                  </label>
                  <Select
                    size="sm"
                    value={editType}
                    onChange={(val) => {
                      const nextType = val === "INCOME" ? "INCOME" : "EXPENSE";
                      setEditType(nextType);
                      const fallbackCat = categories.find((c) => c.type === nextType);
                      if (fallbackCat) setEditCategoryId(fallbackCat.id);
                    }}
                    options={[
                      { value: "EXPENSE", label: t("expense") },
                      { value: "INCOME", label: t("income") },
                    ]}
                    aria-label={language === "vi" ? "Loại giao dịch" : "Type"}
                  />
                </div>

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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
            </div>
          )}

          {/* Action Buttons — clean wrapping row so nothing ever overflows the card or modal */}
          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
            <button
              type="button"
              onClick={() => {
                setExtractedData(null);
                setIsEditing(false);
              }}
              className="flex-1 sm:flex-none min-w-[96px] min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all border border-slate-200 dark:border-slate-700/60 cursor-pointer"
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              onClick={handleConfirmSave}
              disabled={isSaving}
              className="flex-1 sm:flex-none min-w-[140px] min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white transition-all shadow-xs active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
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
  );
}

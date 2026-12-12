"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
import ResponsiveModal from "@/components/common/ResponsiveModal";
import AmountInput from "@/components/ui/AmountInput";
import Button from "@/components/ui/Button";
import DateInput from "@/components/ui/DateInput";
import Select from "@/components/ui/Select";
import StatusBadge from "@/components/ui/StatusBadge";
import {
  ScanLine,
  ImagePlus,
  AlertCircle,
  Loader2,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Camera,
  SwitchCamera,
  Pencil,
  RotateCcw,
} from "lucide-react";

interface OCRScanModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: () => void;
  wallets: ApiWallet[];
  categories: ApiCategory[];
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
  const [isEditing, setIsEditing] = useState(false);
  const [ocrResult, setOcrResult] = useState<ApiOcrResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Camera state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [cameraStatus, setCameraStatus] = useState<"starting" | "ready" | "error">("starting");
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Editable transaction fields
  const [editMerchant, setEditMerchant] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editDate, setEditDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [editWalletId, setEditWalletId] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");

  const stopCamera = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const revokePreviewUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  // Open camera automatically whenever modal opens and no image is selected.
  useEffect(() => {
    if (!isOpen || selectedImage) {
      stopCamera();
      return;
    }

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      const timer = window.setTimeout(() => {
        setCameraStatus("error");
        setCameraError(
          language === "vi"
            ? "Trình duyệt không hỗ trợ truy cập camera trực tiếp. Vui lòng dùng nút Tải ảnh lên bên dưới."
            : "Direct camera access is not supported in this browser. Please use the Upload button below."
        );
      }, 0);
      return () => window.clearTimeout(timer);
    }

    let cancelled = false;
    stopCamera();

    navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1080 },
          height: { ideal: 1080 },
        },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => undefined);
        }
        setCameraError(null);
        setCameraStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setCameraStatus("error");
        setCameraError(
          language === "vi"
            ? "Không thể mở camera (chưa cấp quyền hoặc thiết bị không có camera). Bạn vẫn có thể tải ảnh lên bên dưới."
            : "Could not open camera (permission denied or no camera available). You can still upload a receipt image below."
        );
      });

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [facingMode, isOpen, language, selectedImage, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
      revokePreviewUrl();
    };
  }, [stopCamera, revokePreviewUrl]);

  const runScanReceipt = useCallback(
    async (fileToScan: File) => {
      setIsScanning(true);
      setError(null);
      setOcrResult(null);
      setIsEditing(false);

      try {
        const response = await api.scanReceipt(fileToScan);
        const data = response.data;
        setOcrResult(data);

        const defaultDate =
          data.date && /^\d{4}-\d{2}-\d{2}/.test(data.date)
            ? data.date.slice(0, 10)
            : new Date().toISOString().split("T")[0];
        const targetCategoryEn = formatCategoryName(data.suggested_category || "", "en").toLowerCase();
        const matchedCategory =
          categories.find(
            (item) =>
              item.name.toLowerCase() === (data.suggested_category || "").toLowerCase() ||
              formatCategoryName(item.name, "en").toLowerCase() === targetCategoryEn
          ) ?? categories.find((item) => item.type === "EXPENSE");
        const matchedWallet = findWalletForSuggestion(data.suggested_wallet, wallets);

        setEditMerchant(
          data.merchant || (language === "vi" ? "Hóa đơn quét AI" : "AI Scanned Receipt")
        );
        setEditAmount(String(Math.round(toNumber(data.total_amount))));
        setEditDate(defaultDate);
        setEditWalletId(matchedWallet?.id ?? wallets[0]?.id ?? "");
        setEditCategoryId(matchedCategory?.id ?? "");
        if (data.confidence_score < LOW_CONFIDENCE_THRESHOLD) {
          setIsEditing(true);
        }
      } catch (err) {
        setError(
          getErrorMessage(
            err,
            language === "vi"
              ? "Không thể quét và đọc hóa đơn. Vui lòng chụp lại rõ nét hơn."
              : "Could not scan receipt. Please capture a clearer photo."
          )
        );
      } finally {
        setIsScanning(false);
      }
    },
    [categories, language, wallets]
  );

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || cameraStatus !== "ready" || video.videoWidth === 0 || video.videoHeight === 0) {
      return;
    }

    const size = Math.min(video.videoWidth, video.videoHeight);
    const sx = (video.videoWidth - size) / 2;
    const sy = (video.videoHeight - size) / 2;
    const targetSize = Math.min(size, 1200);

    const canvas = document.createElement("canvas");
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, sx, sy, size, size, 0, 0, targetSize, targetSize);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const capturedFile = new File([blob], `receipt-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        revokePreviewUrl();
        const url = URL.createObjectURL(blob);
        objectUrlRef.current = url;
        stopCamera();
        setSelectedImage(url);
        setSelectedFile(capturedFile);
        void runScanReceipt(capturedFile);
      },
      "image/jpeg",
      0.92
    );
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    revokePreviewUrl();
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    stopCamera();
    setSelectedImage(url);
    setSelectedFile(file);
    e.target.value = "";
    void runScanReceipt(file);
  };

  const handleResetToCamera = () => {
    revokePreviewUrl();
    setSelectedImage(null);
    setSelectedFile(null);
    setOcrResult(null);
    setError(null);
    setIsEditing(false);
    setCameraStatus("starting");
    setCameraError(null);
  };

  const handleClose = () => {
    stopCamera();
    handleResetToCamera();
    onClose();
  };

  const handleSaveOCRResult = async () => {
    if (!ocrResult) return;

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

    const parsedAmount = Number(editAmount || toNumber(ocrResult.total_amount));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError(
        language === "vi"
          ? "Vui lòng nhập tổng tiền hóa đơn hợp lệ lớn hơn 0."
          : "Please enter a valid receipt amount greater than 0."
      );
      return;
    }

    if (!editDate) {
      setError(
        language === "vi"
          ? "Vui lòng chọn ngày hóa đơn hợp lệ."
          : "Please enter a valid receipt date."
      );
      return;
    }

    const category =
      categories.find((item) => item.id === editCategoryId) ??
      categories.find(
        (item) =>
          item.name.toLowerCase() === (ocrResult.suggested_category || "").toLowerCase()
      );

    const txDate = `${editDate}T00:00:00`;

    setIsSaving(true);
    setError(null);
    try {
      const payload: TransactionPayload = {
        wallet_id: wallet.id,
        category_id: category?.id ?? null,
        amount: parsedAmount,
        transaction_type: "EXPENSE",
        description:
          editMerchant.trim() ||
          ocrResult.merchant ||
          (language === "vi" ? "Hóa đơn quét AI" : "AI Scanned Receipt"),
        transaction_date: txDate,
        input_method: "OCR",
        ai_confidence_score: ocrResult.confidence_score,
      };
      await api.createTransaction(payload);
      handleResetToCamera();
      onCreated?.();
      onClose();
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          language === "vi"
            ? "Không thể lưu hóa đơn quét"
            : "Failed to save scanned receipt"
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

  const activeCategoryName =
    categories.find((c) => c.id === editCategoryId)?.name ||
    ocrResult?.suggested_category ||
    "Food & Dining";
  const activeWalletName =
    wallets.find((w) => w.id === editWalletId)?.name ||
    ocrResult?.suggested_wallet ||
    wallets[0]?.name ||
    (language === "vi" ? "Chưa có ví" : "No wallet");

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={handleClose}
      disableClose={isScanning || isSaving}
      mobileTextBoost
      verticalAlign="top"
      maxWidthClass="sm:max-w-lg"
      title={
        language === "vi"
          ? "Quét hóa đơn tự động"
          : "Smart Receipt Scan"
      }
      subtitle={
        language === "vi"
          ? "Chụp hoặc tải ảnh hóa đơn"
          : "Capture or upload a receipt"
      }
      icon={
        <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
          <ScanLine className="w-4 h-4" strokeWidth={2} />
        </div>
      }
      footer={
        ocrResult ? (
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={handleResetToCamera}
              disabled={isSaving}
              className="w-1/3 min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{language === "vi" ? "Chụp lại" : "Retake"}</span>
            </Button>
            <Button
              type="button"
              onClick={handleSaveOCRResult}
              disabled={isSaving || wallets.length === 0}
              className="w-2/3 min-h-[44px] font-bold"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{language === "vi" ? "Đang lưu..." : "Saving..."}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {language === "vi" ? "Xác nhận" : "Confirm"}
                  </span>
                </>
              )}
            </Button>
          </div>
        ) : undefined
      }
    >
      <div className="-mt-1 space-y-4">
        {/* Square Camera / Preview Frame */}
        <div className="mx-auto w-full max-w-[310px] sm:max-w-[330px]">
          <div
            className={`relative aspect-square w-full overflow-hidden rounded-2xl border-2 bg-slate-950 shadow-inner transition-colors ${
              isScanning
                ? "border-emerald-400 shadow-[0_0_24px_rgba(102,120,79,0.45)]"
                : "border-slate-200 dark:border-slate-800"
            }`}
          >
            {selectedImage ? (
              <>
                <Image
                  src={selectedImage}
                  alt="Receipt Preview"
                  fill
                  unoptimized
                  className="object-cover"
                />

                {/* "AI ĐANG PHÂN TÍCH" scanning overlay */}
                {isScanning && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/55 backdrop-blur-[1px]">
                    {/* Animated horizontal laser scan beam */}
                    <div
                      className="pointer-events-none absolute inset-x-3 h-1 rounded-full bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_16px_4px_rgba(143,162,118,0.85)]"
                      style={{ animation: "aiScanBeam 1.6s ease-in-out infinite" }}
                    />
                    {/* Viewfinder corners */}
                    <span className="pointer-events-none absolute top-3 left-3 h-6 w-6 border-t-2 border-l-2 border-emerald-400 rounded-tl-md animate-pulse" />
                    <span className="pointer-events-none absolute top-3 right-3 h-6 w-6 border-t-2 border-r-2 border-emerald-400 rounded-tr-md animate-pulse" />
                    <span className="pointer-events-none absolute bottom-3 left-3 h-6 w-6 border-b-2 border-l-2 border-emerald-400 rounded-bl-md animate-pulse" />
                    <span className="pointer-events-none absolute bottom-3 right-3 h-6 w-6 border-b-2 border-r-2 border-emerald-400 rounded-br-md animate-pulse" />

                    <div className="relative z-10 flex flex-col items-center gap-2 px-4 text-center">
                      <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/50 bg-slate-900/90 px-4 py-2 text-xs font-extrabold tracking-wider text-emerald-300 shadow-lg">
                        <Sparkles className="h-4 w-4 animate-spin text-emerald-400" />
                        <span>
                          {language === "vi" ? "AI ĐANG PHÂN TÍCH..." : "AI IS ANALYZING..."}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-slate-200 drop-shadow">
                        {language === "vi"
                          ? "Đang tách chữ OCR & phân tích với Google AI"
                          : "Extracting text & parsing with Google AI"}
                      </p>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full object-cover transition-opacity duration-200 ${
                    cameraStatus === "ready" ? "opacity-100" : "opacity-0"
                  }`}
                />

                {/* Viewfinder frame guides */}
                {cameraStatus === "ready" && (
                  <div className="pointer-events-none absolute inset-4">
                    <span className="absolute top-0 left-0 h-6 w-6 border-t-2 border-l-2 border-white/80 rounded-tl-md" />
                    <span className="absolute top-0 right-0 h-6 w-6 border-t-2 border-r-2 border-white/80 rounded-tr-md" />
                    <span className="absolute bottom-0 left-0 h-6 w-6 border-b-2 border-l-2 border-white/80 rounded-bl-md" />
                    <span className="absolute bottom-0 right-0 h-6 w-6 border-b-2 border-r-2 border-white/80 rounded-br-md" />
                  </div>
                )}

                {cameraStatus === "starting" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-300">
                    <Loader2 className="h-7 w-7 animate-spin text-emerald-400" />
                    <span className="text-xs font-semibold">
                      {language === "vi" ? "Đang mở camera..." : "Starting camera..."}
                    </span>
                  </div>
                )}

                {cameraStatus === "error" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 px-6 text-center text-slate-300">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800/90 border border-slate-700">
                      <Camera className="h-6 w-6 text-slate-400" />
                    </div>
                    <p className="text-xs leading-relaxed text-slate-300">
                      {cameraError}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Phone-camera style icon-only control bar: Upload left, Large Shutter center, Switch Camera right */}
        {!selectedImage && (
          <div className="mx-auto flex w-full max-w-[340px] items-center justify-center gap-10 sm:gap-12 pt-2 pb-1">
            <label
              title={language === "vi" ? "Tải ảnh hóa đơn lên" : "Upload receipt image"}
              aria-label={language === "vi" ? "Tải ảnh hóa đơn lên" : "Upload receipt image"}
              className="w-12 h-12 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center shadow-xs transition-all active:scale-95 cursor-pointer shrink-0"
            >
              <ImagePlus className="w-5 h-5 text-emerald-700 dark:text-emerald-400" strokeWidth={2} />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={handleCapturePhoto}
              disabled={cameraStatus !== "ready" || isScanning}
              title={language === "vi" ? "Chụp ảnh hóa đơn" : "Capture receipt"}
              aria-label={language === "vi" ? "Chụp ảnh hóa đơn" : "Capture receipt"}
              className="w-20 h-20 rounded-full p-1.5 border-4 border-emerald-600/30 dark:border-emerald-400/35 bg-white dark:bg-slate-900 shadow-lg transition-all active:scale-90 disabled:opacity-40 cursor-pointer flex items-center justify-center shrink-0"
            >
              <span className="w-full h-full rounded-full bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center shadow-inner transition-colors">
                <Camera className="w-8 h-8" strokeWidth={2} />
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setFacingMode((prev) => (prev === "environment" ? "user" : "environment"))
              }
              title={language === "vi" ? "Đổi camera" : "Switch camera"}
              aria-label={language === "vi" ? "Đổi camera" : "Switch camera"}
              className="w-12 h-12 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center shadow-xs transition-all active:scale-95 cursor-pointer shrink-0"
            >
              <SwitchCamera className="w-5 h-5" strokeWidth={2} />
            </button>
          </div>
        )}

        {/* Retry / Switch image bar when an image was captured/uploaded but hasn't produced a result yet */}
        {selectedImage && !isScanning && !ocrResult && (
          <div className="mx-auto flex w-full max-w-[340px] items-center gap-2.5">
            <Button
              type="button"
              variant="secondary"
              onClick={handleResetToCamera}
              className="flex-1 min-h-[42px]"
            >
              <Camera className="w-4 h-4" />
              <span>{language === "vi" ? "Chụp lại" : "Retake"}</span>
            </Button>
            {selectedFile && (
              <Button
                type="button"
                onClick={() => void runScanReceipt(selectedFile)}
                className="flex-1 min-h-[42px]"
              >
                <Sparkles className="w-4 h-4" />
                <span>{language === "vi" ? "Quét lại" : "Retry Scan"}</span>
              </Button>
            )}
          </div>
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
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
              <StatusBadge tone={isLowConfidence ? "warning" : "success"}>
                {language === "vi"
                  ? `Kết quả nhận diện (${Math.round(ocrResult.confidence_score * 100)}%)`
                  : `OCR Result (${Math.round(ocrResult.confidence_score * 100)}%)`}
              </StatusBadge>
              <button
                type="button"
                onClick={() => setIsEditing((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  isEditing
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>
                  {language === "vi" ? (isEditing ? "Xong" : "Chỉnh sửa") : isEditing ? "Done" : "Edit"}
                </span>
              </button>
            </div>

            {isLowConfidence && (
              <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>
                  {language === "vi"
                    ? "Độ tin cậy OCR thấp (< 75%) — vui lòng kiểm tra và chỉnh sửa thông tin trước khi lưu."
                    : "Low OCR confidence (< 75%) — please verify and edit details before saving."}
                </span>
              </div>
            )}

            <div className="space-y-2 text-xs">
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400 shrink-0">
                  {language === "vi" ? "Cửa hàng:" : "Merchant:"}
                </span>
                <span className="font-semibold text-slate-900 dark:text-slate-200 text-right truncate">
                  {editMerchant || (language === "vi" ? "Không xác định" : "Unknown")}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400 shrink-0">
                  {language === "vi" ? "Tổng tiền:" : "Total amount:"}
                </span>
                <span className="font-extrabold text-emerald-600 dark:text-emerald-400 text-base sm:text-sm font-mono tabular-nums">
                  {toNumber(editAmount || ocrResult.total_amount).toLocaleString("vi-VN")} ₫
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400 shrink-0">
                  {language === "vi" ? "Danh mục:" : "Category:"}
                </span>
                <span className="font-semibold text-slate-900 dark:text-slate-200 text-right">
                  {formatCategoryName(activeCategoryName, language)}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400 shrink-0">
                  {language === "vi" ? "Nguồn tiền:" : "Wallet:"}
                </span>
                <span className="font-semibold text-slate-900 dark:text-slate-200 text-right">
                  {activeWalletName}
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
                        className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Always allow quick editing of Wallet & Date; full fields appear when Edit is toggled */}
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              {isEditing && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                      {language === "vi" ? "Cửa hàng / Mô tả" : "Merchant / Description"}
                    </label>
                    <input
                      type="text"
                      value={editMerchant}
                      onChange={(e) => setEditMerchant(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                      {language === "vi" ? "Tổng tiền (₫)" : "Total Amount (₫)"}
                    </label>
                    <AmountInput
                      value={editAmount}
                      onValueChange={setEditAmount}
                      className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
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
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                    {language === "vi" ? "Nguồn tiền thanh toán" : "Payment Wallet"}
                  </label>
                  <Select
                    size="sm"
                    value={editWalletId}
                    onChange={setEditWalletId}
                    options={wallets.map((w) => ({ value: w.id, label: w.name }))}
                    emptyLabel={language === "vi" ? "Không có ví" : "No wallet"}
                    aria-label={language === "vi" ? "Nguồn tiền thanh toán" : "Payment Wallet"}
                  />
                </div>
              </div>

              {isEditing && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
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
              )}
            </div>
          </div>
        )}
      </div>
    </ResponsiveModal>
  );
}

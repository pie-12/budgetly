"use client";

import ResponsiveModal from "@/components/common/ResponsiveModal";
import SmartAIInput from "@/components/dashboard/SmartAIInput";
import { ApiCategory, ApiWallet } from "@/services/api";
import { useLanguage } from "@/context/LanguageContext";
import { Sparkles } from "lucide-react";

interface SmartAIModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: () => void;
  wallets: ApiWallet[];
  categories: ApiCategory[];
}

export default function SmartAIModal({
  isOpen,
  onClose,
  onCreated,
  wallets,
  categories,
}: SmartAIModalProps) {
  const { language } = useLanguage();

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      mobileTextBoost
      maxWidthClass="sm:max-w-lg"
      title={language === "vi" ? "Nhập liệu thông minh" : "Smart Natural Language Input"}
      subtitle={
        language === "vi"
          ? "Nhập văn bản tự nhiên hoặc nói trực tiếp để AI tự tạo giao dịch"
          : "Type naturally or speak to extract and record a transaction"
      }
      icon={<Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-400" strokeWidth={2} />}
    >
      <SmartAIInput
        wallets={wallets}
        categories={categories}
        inModal
        onCreated={() => {
          onCreated?.();
          onClose();
        }}
      />
    </ResponsiveModal>
  );
}

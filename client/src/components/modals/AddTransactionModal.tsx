"use client";

import TransactionFormModal from "@/components/modals/TransactionFormModal";
import { ApiCategory, ApiWallet } from "@/services/api";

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
  return (
    <TransactionFormModal
      isOpen={isOpen}
      onClose={onClose}
      onSaved={onCreated}
      wallets={wallets}
      categories={categories}
    />
  );
}

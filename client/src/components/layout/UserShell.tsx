"use client";

import React, { useState, useCallback } from "react";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import AddTransactionModal from "@/components/modals/AddTransactionModal";
import OCRScanModal from "@/components/modals/OCRScanModal";
import { api, ApiCategory, ApiWallet } from "@/services/api";

interface UserShellProps {
  children: React.ReactNode;
  title?: string;
  wallets?: ApiWallet[];
  categories?: ApiCategory[];
  onTransactionCreated?: () => void;
}

export default function UserShell({
  children,
  title,
  wallets,
  categories,
  onTransactionCreated,
}: UserShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isOCRModalOpen, setIsOCRModalOpen] = useState(false);
  const [fetchedWallets, setFetchedWallets] = useState<ApiWallet[]>([]);
  const [fetchedCategories, setFetchedCategories] = useState<ApiCategory[]>([]);

  const ensureModalOptions = useCallback(async () => {
    const needWallets = !wallets || wallets.length === 0;
    const needCategories = !categories || categories.length === 0;
    if (!needWallets && !needCategories) return;

    try {
      const [walletsRes, categoriesRes] = await Promise.all([
        needWallets ? api.getWallets() : Promise.resolve(null),
        needCategories ? api.getCategories() : Promise.resolve(null),
      ]);
      if (walletsRes) setFetchedWallets(walletsRes.data);
      if (categoriesRes) setFetchedCategories(categoriesRes.data);
    } catch {
      // Errors while opening modal options are handled gracefully inside the modal empty states
    }
  }, [wallets, categories]);

  const handleOpenAddModal = () => {
    void ensureModalOptions();
    setIsAddModalOpen(true);
  };

  const handleOpenOCRModal = () => {
    void ensureModalOptions();
    setIsOCRModalOpen(true);
  };

  const activeWallets = wallets && wallets.length > 0 ? wallets : fetchedWallets;
  const activeCategories = categories && categories.length > 0 ? categories : fetchedCategories;

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        <Header
          title={title}
          onOpenAddModal={handleOpenAddModal}
          onOpenOCRModal={handleOpenOCRModal}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />
        {children}
      </div>

      <MobileBottomNav
        onOpenAddModal={handleOpenAddModal}
        onOpenMoreMenu={() => setMobileMenuOpen(true)}
      />

      <AddTransactionModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onCreated={onTransactionCreated}
        wallets={activeWallets}
        categories={activeCategories}
      />

      <OCRScanModal
        isOpen={isOCRModalOpen}
        onClose={() => setIsOCRModalOpen(false)}
        onCreated={onTransactionCreated}
        wallets={activeWallets}
        categories={activeCategories}
      />
    </div>
  );
}

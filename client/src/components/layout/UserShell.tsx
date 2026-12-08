"use client";

import React, { useState, useCallback, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import AddTransactionModal from "@/components/modals/AddTransactionModal";
import OCRScanModal from "@/components/modals/OCRScanModal";
import { useAuth } from "@/context/AuthContext";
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
  const router = useRouter();
  const pathname = usePathname();
  const { isLoading: authLoading, isAdmin } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isOCRModalOpen, setIsOCRModalOpen] = useState(false);
  const [fetchedWallets, setFetchedWallets] = useState<ApiWallet[]>([]);
  const [fetchedCategories, setFetchedCategories] = useState<ApiCategory[]>([]);
  const [isMaintenanceAllowed, setIsMaintenanceAllowed] = useState(false);

  const isExemptRoute =
    pathname.startsWith("/maintenance") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/admin");

  useEffect(() => {
    if (authLoading || isExemptRoute) return;

    let cancelled = false;
    api
      .getSystemStatus()
      .then((res) => {
        if (cancelled) return;
        if (res.data.maintenance_mode && !isAdmin) {
          setIsMaintenanceAllowed(false);
          router.replace("/maintenance");
        } else {
          setIsMaintenanceAllowed(true);
        }
      })
      .catch(() => {
        if (!cancelled) setIsMaintenanceAllowed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, isAdmin, isExemptRoute, router]);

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

  if (!isExemptRoute && !isMaintenanceAllowed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
        <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
      </div>
    );
  }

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

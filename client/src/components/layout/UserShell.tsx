"use client";

import React, { useState, useCallback, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import SpendingLoader from "@/components/common/SpendingLoader";
import AddTransactionModal from "@/components/modals/AddTransactionModal";
import OCRScanModal from "@/components/modals/OCRScanModal";
import SmartAIModal from "@/components/modals/SmartAIModal";
import { useAuth } from "@/context/AuthContext";
import { useNavigationLoading } from "@/context/NavigationLoadingContext";
import { api, ApiCategory, ApiWallet } from "@/services/api";

interface UserShellProps {
  children: React.ReactNode;
  title?: string;
  wallets?: ApiWallet[];
  categories?: ApiCategory[];
  onTransactionCreated?: () => void;
}

// Module-level status memory prevents a full-screen white flash on every
// client-side route transition while still verifying maintenance status in the background.
let lastKnownMaintenanceMode: boolean | null = null;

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
  const { isRouteReady } = useNavigationLoading();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isOCRModalOpen, setIsOCRModalOpen] = useState(false);
  const [isAIModalOpen, setIsAIModalOpen] = useState(false);
  const [fetchedWallets, setFetchedWallets] = useState<ApiWallet[]>([]);
  const [fetchedCategories, setFetchedCategories] = useState<ApiCategory[]>([]);
  const [isMaintenanceBlocked, setIsMaintenanceBlocked] = useState<boolean>(false);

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
        const maintenanceOn = Boolean(res.data.maintenance_mode);
        lastKnownMaintenanceMode = maintenanceOn;
        if (maintenanceOn && !isAdmin) {
          setIsMaintenanceBlocked(true);
          router.replace("/maintenance");
        } else {
          setIsMaintenanceBlocked(false);
        }
      })
      .catch(() => {
        if (!cancelled) setIsMaintenanceBlocked(false);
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

  const handleOpenAIModal = () => {
    void ensureModalOptions();
    setIsAIModalOpen(true);
  };

  const activeWallets = wallets && wallets.length > 0 ? wallets : fetchedWallets;
  const activeCategories = categories && categories.length > 0 ? categories : fetchedCategories;

  // Only blank/redirect when maintenance is already confirmed active for a non-admin user.
  if (!isExemptRoute && (isMaintenanceBlocked || (lastKnownMaintenanceMode === true && !isAdmin && !authLoading))) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
        <SpendingLoader size="lg" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 pb-[var(--mobile-nav-clearance)] md:pb-0">
        <Header
          title={title}
          onOpenAddModal={handleOpenAddModal}
          onOpenOCRModal={handleOpenOCRModal}
          onOpenAIModal={handleOpenAIModal}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />
        <div
          key={pathname}
          className={`flex-1 flex flex-col min-w-0 ${
            isRouteReady
              ? "page-transition-enter"
              : "opacity-0 pointer-events-none select-none"
          }`}
          aria-hidden={!isRouteReady}
        >
          {children}
        </div>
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

      <SmartAIModal
        isOpen={isAIModalOpen}
        onClose={() => setIsAIModalOpen(false)}
        onCreated={onTransactionCreated}
        wallets={activeWallets}
        categories={activeCategories}
      />
    </div>
  );
}

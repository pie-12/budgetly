"use client";

import React, { createContext, useContext, useState } from "react";
import { usePathname } from "next/navigation";

interface AdminShellContextType {
  mobileMenuOpen: boolean;
  openMobileMenu: () => void;
  closeMobileMenu: () => void;
}

const AdminShellContext = createContext<AdminShellContextType>({
  mobileMenuOpen: false,
  openMobileMenu: () => {},
  closeMobileMenu: () => {},
});

export function AdminShellProvider({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <AdminShellContext.Provider
      value={{
        mobileMenuOpen,
        openMobileMenu: () => setMobileMenuOpen(true),
        closeMobileMenu: () => setMobileMenuOpen(false),
      }}
    >
      {children}
    </AdminShellContext.Provider>
  );
}

export function useAdminShell() {
  return useContext(AdminShellContext);
}

export function AdminPageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="page-transition-enter flex-1 flex flex-col min-w-0">
      {children}
    </div>
  );
}

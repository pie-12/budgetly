import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminGuard from "@/components/admin/AdminGuard";
import { AdminPageTransition, AdminShellProvider } from "@/components/admin/AdminShellContext";
import AdminMobileBottomNav from "@/components/admin/AdminMobileBottomNav";

export const metadata = {
  title: "Admin Dashboard | Budgetly Management",
  description: "Hệ thống quản trị và giám sát ứng dụng quản lý tài chính Budgetly",
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminGuard>
      <AdminShellProvider>
        <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100 transition-colors duration-200">
          {/* Admin Navigation Sidebar */}
          <AdminSidebar />

          {/* Main Content Area */}
          <div className="flex-1 flex flex-col min-w-0 pb-[var(--mobile-nav-clearance)] md:pb-0">
            <AdminPageTransition>{children}</AdminPageTransition>
          </div>

          <AdminMobileBottomNav />
        </div>
      </AdminShellProvider>
    </AdminGuard>
  );
}

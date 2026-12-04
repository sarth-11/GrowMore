"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { AlertCircle, RefreshCw } from "lucide-react";

import Button from "@/components/ui/Button";
import { useAuthHydrated } from "@/hooks/useAuthHydrated";
import { adminLogout, fetchAdminProfile, getAdminAuthErrorMessage } from "@/lib/adminAuthApi";
import { useAuthStore } from "@/store/authStore";
import AdminHeader from "./AdminHeader";
import AdminSidebar, { ADMIN_NAV_ITEMS } from "./AdminSidebar";

function resolvePageTitle(pathname: string): string {
  const match = ADMIN_NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  return match?.label ?? "Dashboard";
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const hydrated = useAuthHydrated();
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const clearAuth = useAuthStore((s) => s.clearAuth);

  const [authorized, setAuthorized] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const verifySession = useCallback(async () => {
    if (!hydrated) return;

    const currentState = useAuthStore.getState();
    const activeToken = currentState.token;
    const activeUser = currentState.user;

    if (!activeToken || !activeUser || activeUser.role !== "admin") {
      setAuthorized(false);
      setVerifyError(null);
      currentState.clearAuth();
      router.replace("/admin/login");
      return;
    }

    setVerifying(true);
    setVerifyError(null);
    try {
      const response = await fetchAdminProfile();
      const verifiedAdmin = response.data;
      if (
        !verifiedAdmin ||
        verifiedAdmin.role !== "admin" ||
        !verifiedAdmin.is_active ||
        verifiedAdmin.is_verified === false
      ) {
        setAuthorized(false);
        useAuthStore.getState().clearAuth();
        router.replace("/admin/login");
        return;
      }

      useAuthStore.getState().setAuth(verifiedAdmin, activeToken);
      setAuthorized(true);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 401 || status === 403 || status === 404) {
        setAuthorized(false);
        useAuthStore.getState().clearAuth();
        router.replace("/admin/login");
        return;
      }
      setAuthorized(false);
      setVerifyError(
        getAdminAuthErrorMessage(err, "Unable to verify administrator session. Please try again.")
      );
    } finally {
      setVerifying(false);
    }
  }, [hydrated, token, router]);

  useEffect(() => {
    void verifySession();
  }, [verifySession]);

  async function handleLogout() {
    try {
      await adminLogout();
    } catch {
      // Clear local session even if network/cookie clear request fails
    }
    setAuthorized(false);
    clearAuth();
    toast.success("Signed out of Admin Console");
    router.push("/admin/login");
  }

  if (verifyError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
              <AlertCircle className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Session Verification Failed
              </h2>
              <p className="mt-1 text-xs text-slate-600">{verifyError}</p>
            </div>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                clearAuth();
                router.replace("/admin/login");
              }}
            >
              Back to Sign In
            </Button>
            <Button
              size="sm"
              loading={verifying}
              onClick={() => void verifySession()}
              className="gap-1.5"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!hydrated || !authorized) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <p className="text-xs font-medium text-slate-500">Verifying administrator session...</p>
        </div>
      </div>
    );
  }

  const adminName =
    user?.name || (user as { full_name?: string } | null)?.full_name || "Administrator";
  const adminEmail = user?.email || "";
  const pageTitle = resolvePageTitle(pathname);

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <AdminSidebar
        adminName={adminName}
        adminEmail={adminEmail}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        onLogout={handleLogout}
      />

      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        <AdminHeader
          title={pageTitle}
          adminName={adminName}
          adminEmail={adminEmail}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onLogout={handleLogout}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

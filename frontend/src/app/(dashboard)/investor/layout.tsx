"use client";

import React, { useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Bookmark,
  Compass,
  FileCheck2,
  FileText,
  LayoutGrid,
  PieChart,
  Settings,
  Wallet,
} from "lucide-react";

import { DashboardLayout, DashboardNavItem } from "@/components/dashboard/DashboardLayout";
import {
  InvestorWorkspaceProvider,
  useInvestorWorkspace,
} from "@/contexts/InvestorWorkspaceContext";
import { useAuthStore } from "@/store/authStore";

function getInvestorBreadcrumb(pathname: string): { section: string; page: string } {
  if (pathname === "/investor/notifications") {
    return { section: "Preferences", page: "Notifications" };
  }
  if (pathname === "/investor/profile") {
    return { section: "Preferences", page: "Profile / Settings" };
  }
  if (pathname.startsWith("/investor/explore")) {
    return { section: "Workspace", page: "Explore startups" };
  }
  if (pathname.startsWith("/investor/commitments")) {
    return { section: "Workspace", page: "My commitments" };
  }
  if (pathname.startsWith("/investor/portfolio")) {
    return { section: "Workspace", page: "Portfolio" };
  }
  if (pathname.startsWith("/investor/watchlist")) {
    return { section: "Workspace", page: "Watchlist" };
  }
  if (pathname.startsWith("/investor/transactions")) {
    return { section: "Workspace", page: "Transactions" };
  }
  if (pathname.startsWith("/investor/documents")) {
    return { section: "Workspace", page: "Documents" };
  }
  return { section: "Workspace", page: "Investor portal" };
}

function InvestorShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const {
    hydrated,
    authorized,
    investorUser,
    investorProfile,
    dashboardSummary,
    watchlistIds,
    unreadNotificationsCount,
  } = useInvestorWorkspace();

  const breadcrumb = useMemo(() => getInvestorBreadcrumb(pathname), [pathname]);

  const workspaceNavItems = useMemo<DashboardNavItem[]>(
    () => [
      { href: "/investor", label: "Overview", icon: LayoutGrid, exactMatch: true },
      { href: "/investor/explore", label: "Explore startups", icon: Compass },
      {
        href: "/investor/commitments",
        label: "My commitments",
        icon: FileCheck2,
        badgeCount: dashboardSummary.totalCommitments > 0 ? dashboardSummary.totalCommitments : undefined,
      },
      { href: "/investor/portfolio", label: "Portfolio", icon: PieChart },
      {
        href: "/investor/watchlist",
        label: "Watchlist",
        icon: Bookmark,
        badgeCount: watchlistIds.length > 0 ? watchlistIds.length : undefined,
      },
      { href: "/investor/transactions", label: "Transactions", icon: Wallet },
      { href: "/investor/documents", label: "Documents", icon: FileText },
    ],
    [dashboardSummary.totalCommitments, watchlistIds.length]
  );

  const preferenceNavItems = useMemo<DashboardNavItem[]>(
    () => [
      {
        href: "/investor/notifications",
        label: "Notifications",
        icon: Bell,
        hasDot: unreadNotificationsCount > 0,
      },
      { href: "/investor/profile", label: "Profile / Settings", icon: Settings },
    ],
    [unreadNotificationsCount]
  );

  if (!hydrated || !authorized || !investorUser) {
    return (
      <div className="min-h-screen bg-[#F5F7FC] flex flex-col items-center justify-center px-6">
        <div className="h-10 w-10 rounded-full border-3 border-[#E2E8F0] border-t-[#3563E9] animate-spin" />
        <p className="mt-4 text-[14px] font-medium text-[#5E6C84]">
          Verifying investor session...
        </p>
      </div>
    );
  }

  const displayName = investorProfile?.full_name || investorUser.name || "Investor";

  return (
    <DashboardLayout
      workspaceTitle={displayName}
      workspaceSubtitle="Investor workspace"
      userName={displayName}
      userEmail={investorUser.email}
      breadcrumbSection={breadcrumb.section}
      breadcrumbPage={breadcrumb.page}
      workspaceNavItems={workspaceNavItems}
      preferenceNavItems={preferenceNavItems}
      searchPlaceholder="Search startups, commitments, or sectors..."
      searchTargetHref="/investor/explore"
      unreadNotificationsCount={unreadNotificationsCount}
      notificationsHref="/investor/notifications"
      profileHref="/investor/profile"
      onLogout={() => {
        clearAuth();
        router.push("/login");
      }}
    >
      {children}
    </DashboardLayout>
  );
}

export default function InvestorDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  if (pathname?.startsWith("/investor/onboarding")) {
    return <>{children}</>;
  }

  return (
    <InvestorWorkspaceProvider>
      <InvestorShell>{children}</InvestorShell>
    </InvestorWorkspaceProvider>
  );
}

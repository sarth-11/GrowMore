"use client";

import React, { useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  FileCheck2,
  FileText,
  LayoutGrid,
  Megaphone,
  PlusCircle,
  Settings,
  TrendingUp,
  Users,
} from "lucide-react";

import { DashboardLayout, DashboardNavItem } from "@/components/dashboard/DashboardLayout";
import {
  FounderWorkspaceProvider,
  useFounderWorkspace,
} from "@/contexts/FounderWorkspaceContext";
import { useAuthStore } from "@/store/authStore";

function getFounderBreadcrumb(pathname: string): { section: string; page: string } {
  if (pathname === "/founder/notifications") {
    return { section: "Preferences", page: "Notifications" };
  }
  if (pathname === "/founder/profile") {
    return { section: "Preferences", page: "Profile / Settings" };
  }
  if (pathname.startsWith("/founder/startup")) {
    return { section: "Workspace", page: "Startup's Investments" };
  }
  if (pathname === "/founder/campaigns/new") {
    return { section: "Workspace", page: "Create campaign" };
  }
  if (pathname.startsWith("/founder/campaigns")) {
    return { section: "Workspace", page: "Campaigns" };
  }
  if (pathname.startsWith("/founder/investors")) {
    return { section: "Workspace", page: "Investors" };
  }
  if (pathname.startsWith("/founder/commitments")) {
    return { section: "Workspace", page: "Commitments" };
  }
  if (pathname.startsWith("/founder/documents")) {
    return { section: "Workspace", page: "Documents" };
  }
  return { section: "Workspace", page: "Founder workspace" };
}

function FounderShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const {
    hydrated,
    authorized,
    founderUser,
    startupProfile,
    campaignList,
    dashboardSummary,
    unreadNotificationsCount,
  } = useFounderWorkspace();

  const breadcrumb = useMemo(() => getFounderBreadcrumb(pathname), [pathname]);

  const workspaceNavItems = useMemo<DashboardNavItem[]>(
    () => [
      { href: "/founder", label: "Overview", icon: LayoutGrid, exactMatch: true },
      { href: "/founder/startup", label: "Startup's Investments", icon: TrendingUp },
      {
        href: "/founder/campaigns",
        label: "Campaigns",
        icon: Megaphone,
        badgeCount: campaignList.length > 0 ? campaignList.length : undefined,
        exactMatch: true,
      },
      { href: "/founder/campaigns/new", label: "Create campaign", icon: PlusCircle },
      { href: "/founder/investors", label: "Investors", icon: Users },
      {
        href: "/founder/commitments",
        label: "Commitments",
        icon: FileCheck2,
        badgeCount:
          dashboardSummary.pendingCommitments > 0
            ? dashboardSummary.pendingCommitments
            : undefined,
      },
      { href: "/founder/documents", label: "Documents", icon: FileText },
    ],
    [campaignList.length, dashboardSummary.pendingCommitments]
  );

  const preferenceNavItems = useMemo<DashboardNavItem[]>(
    () => [
      {
        href: "/founder/notifications",
        label: "Notifications",
        icon: Bell,
        hasDot: unreadNotificationsCount > 0,
      },
      { href: "/founder/profile", label: "Profile / Settings", icon: Settings },
    ],
    [unreadNotificationsCount]
  );

  if (!hydrated || !authorized || !founderUser) {
    return (
      <div className="min-h-screen bg-[#F5F7FC] flex flex-col items-center justify-center px-6">
        <div className="h-10 w-10 rounded-full border-3 border-[#E2E8F0] border-t-[#3563E9] animate-spin" />
        <p className="mt-4 text-[14px] font-medium text-[#5E6C84]">
          Verifying founder session...
        </p>
      </div>
    );
  }

  const workspaceTitle = startupProfile?.brand_name || founderUser.name || "Founder";
  const workspaceSubtitle = startupProfile?.brand_name
    ? "Founder workspace"
    : "Setup your startup";

  return (
    <DashboardLayout
      workspaceTitle={workspaceTitle}
      workspaceSubtitle={workspaceSubtitle}
      userName={founderUser.name || "Founder"}
      userEmail={founderUser.email}
      breadcrumbSection={breadcrumb.section}
      breadcrumbPage={breadcrumb.page}
      workspaceNavItems={workspaceNavItems}
      preferenceNavItems={preferenceNavItems}
      searchPlaceholder="Search campaigns, commitments, or investors..."
      searchTargetHref="/founder/commitments"
      unreadNotificationsCount={unreadNotificationsCount}
      notificationsHref="/founder/notifications"
      profileHref="/founder/profile"
      onLogout={() => {
        clearAuth();
        router.push("/login");
      }}
    >
      {children}
    </DashboardLayout>
  );
}

export default function FounderDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <FounderWorkspaceProvider>
      <FounderShell>{children}</FounderShell>
    </FounderWorkspaceProvider>
  );
}

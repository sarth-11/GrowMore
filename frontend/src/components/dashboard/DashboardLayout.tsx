"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  ChevronRight,
  HelpCircle,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  User,
  X,
} from "lucide-react";

import GrowMoreLogo from "@/components/GrowMoreLogo";

export interface DashboardNavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
  hasDot?: boolean;
  exactMatch?: boolean;
}

interface DashboardLayoutProps {
  workspaceTitle: string;
  workspaceSubtitle: string;
  userName: string;
  userEmail: string;
  breadcrumbSection: string;
  breadcrumbPage: string;
  workspaceNavItems: DashboardNavItem[];
  preferenceNavItems: DashboardNavItem[];
  searchPlaceholder?: string;
  searchTargetHref: string;
  unreadNotificationsCount: number;
  notificationsHref: string;
  profileHref: string;
  onLogout: () => void;
  children: React.ReactNode;
}

function getInitials(value: string): string {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "GM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function DashboardLayout({
  workspaceTitle,
  workspaceSubtitle,
  userName,
  userEmail,
  breadcrumbSection,
  breadcrumbPage,
  workspaceNavItems,
  preferenceNavItems,
  searchPlaceholder = "Search anything...",
  searchTargetHref,
  unreadNotificationsCount,
  notificationsHref,
  profileHref,
  onLogout,
  children,
}: DashboardLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [globalSearchQuery, setGlobalSearchQuery] = useState("");

  function isNavItemActive(item: DashboardNavItem): boolean {
    if (item.exactMatch) {
      return pathname === item.href;
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    const cleaned = globalSearchQuery.trim();
    if (!cleaned) {
      router.push(searchTargetHref);
      return;
    }
    router.push(`${searchTargetHref}?q=${encodeURIComponent(cleaned)}`);
  }

  const initials = getInitials(workspaceTitle || userName);

  function renderNavGroup(title: string, items: DashboardNavItem[], collapsed: boolean) {
    return (
      <div className="space-y-1">
        {!collapsed && (
          <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8993A4]">
            {title}
          </p>
        )}
        {items.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              title={collapsed ? item.label : undefined}
              className={`group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[14px] font-medium transition-colors ${
                active
                  ? "bg-[#EEF3FF] text-[#3563E9] font-semibold"
                  : "text-[#42526E] hover:bg-[#F5F7FC] hover:text-[#172B4D]"
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                    active ? "text-[#3563E9]" : "text-[#8993A4] group-hover:text-[#172B4D]"
                  }`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </span>

              {!collapsed && typeof item.badgeCount === "number" && item.badgeCount > 0 && (
                <span className="ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-[#EEF3FF] px-1.5 text-[11px] font-semibold text-[#3563E9]">
                  {item.badgeCount}
                </span>
              )}

              {!collapsed && item.hasDot && (
                <span className="ml-2 h-2 w-2 rounded-full bg-rose-500 shrink-0" />
              )}
            </Link>
          );
        })}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FC] text-[#172B4D] flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 bg-white border-r border-[#E9EDF4] transition-all duration-200 ${
          sidebarCollapsed ? "w-[84px]" : "w-[296px]"
        }`}
      >
        {/* Brand Row */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#E9EDF4] shrink-0">
          <GrowMoreLogo
            href={workspaceNavItems[0]?.href || "/"}
            collapsed={sidebarCollapsed}
          />
          <button
            type="button"
            onClick={() => setSidebarCollapsed((previous) => !previous)}
            className="rounded-lg p-1.5 text-[#8993A4] hover:bg-[#F5F7FC] hover:text-[#172B4D] transition-colors cursor-pointer"
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Workspace Card */}
        {!sidebarCollapsed && (
          <div className="px-4 pt-4 pb-2 shrink-0">
            <Link
              href={profileHref}
              className="flex items-center justify-between rounded-2xl border border-[#E9EDF4] bg-white px-3.5 py-3 hover:border-[#3563E9]/30 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 shrink-0 rounded-xl bg-[#EEF3FF] text-[#3563E9] font-bold text-xs flex items-center justify-center">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#172B4D] truncate">
                    {workspaceTitle}
                  </p>
                  <p className="text-xs text-[#8993A4] truncate">{workspaceSubtitle}</p>
                </div>
              </div>
              <ChevronDown className="h-4 w-4 text-[#8993A4] shrink-0" />
            </Link>
          </div>
        )}

        {/* Navigation Links */}
        <nav
          aria-label="Dashboard workspace navigation"
          className="flex-1 overflow-y-auto px-4 py-4 space-y-6"
        >
          {renderNavGroup("Workspace", workspaceNavItems, sidebarCollapsed)}
          {renderNavGroup("Preferences", preferenceNavItems, sidebarCollapsed)}
        </nav>

        {/* Bottom Copyright */}
        {!sidebarCollapsed && (
          <div className="px-6 py-4 border-t border-[#E9EDF4] text-[11px] text-[#8993A4]">
            © {new Date().getFullYear()} GrowMore Inc.
          </div>
        )}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#172B4D]/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="h-full w-80 max-w-[85vw] bg-white border-r border-[#E9EDF4] flex flex-col"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#E9EDF4]">
              <GrowMoreLogo
                href={workspaceNavItems[0]?.href || "/"}
                onClick={() => setMobileMenuOpen(false)}
              />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-[#8993A4] hover:bg-[#F5F7FC]"
                aria-label="Close navigation drawer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="px-4 pt-4 pb-2">
              <div className="flex items-center gap-3 rounded-2xl border border-[#E9EDF4] px-3.5 py-3">
                <div className="h-9 w-9 rounded-xl bg-[#EEF3FF] text-[#3563E9] font-bold text-xs flex items-center justify-center">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#172B4D] truncate">{workspaceTitle}</p>
                  <p className="text-xs text-[#8993A4] truncate">{workspaceSubtitle}</p>
                </div>
              </div>
            </div>

            <nav className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
              {renderNavGroup("Workspace", workspaceNavItems, false)}
              {renderNavGroup("Preferences", preferenceNavItems, false)}
            </nav>

            <div className="p-4 border-t border-[#E9EDF4]">
              <button
                type="button"
                onClick={onLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E9EDF4] py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          sidebarCollapsed ? "lg:pl-[84px]" : "lg:pl-[296px]"
        }`}
      >
        {/* Top Navbar (NO Founder/Investor switcher) */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-xs border-b border-[#E9EDF4] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-lg p-2 text-[#42526E] hover:bg-[#F5F7FC]"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm truncate">
              <span className="text-[#8993A4] hidden sm:inline">{breadcrumbSection}</span>
              <ChevronRight className="h-3.5 w-3.5 text-[#8993A4] hidden sm:inline shrink-0" />
              <span className="font-semibold text-[#172B4D] truncate">{breadcrumbPage}</span>
            </nav>
          </div>

          {/* Center Global Search Bar */}
          <form onSubmit={handleSearchSubmit} className="hidden md:block flex-1 max-w-md">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8993A4]" />
              <input
                type="text"
                value={globalSearchQuery}
                onChange={(event) => setGlobalSearchQuery(event.target.value)}
                placeholder={searchPlaceholder}
                className="h-9 w-full rounded-xl border border-[#E9EDF4] bg-[#F8FAFE] pl-10 pr-12 text-xs sm:text-sm text-[#172B4D] placeholder:text-[#8993A4] focus:border-[#3563E9] focus:bg-white focus:outline-none"
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md border border-[#E9EDF4] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#8993A4]">
                ⌘ K
              </span>
            </div>
          </form>

          {/* Right Controls (No Role Switcher) */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setHelpModalOpen(true)}
              className="rounded-full p-2 text-[#64748B] hover:bg-[#F5F7FC] hover:text-[#172B4D] transition-colors cursor-pointer"
              aria-label="Help and verification info"
            >
              <HelpCircle className="h-5 w-5" />
            </button>

            <Link
              href={notificationsHref}
              className="relative rounded-full p-2 text-[#64748B] hover:bg-[#F5F7FC] hover:text-[#172B4D] transition-colors"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
              )}
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((previous) => !previous)}
                className="flex items-center gap-2 rounded-full border border-[#E9EDF4] bg-white p-1 pr-2.5 hover:bg-[#F5F7FC] transition-colors cursor-pointer"
                aria-label="Open profile menu"
              >
                <span className="h-7 w-7 rounded-full bg-[#3563E9] text-white text-xs font-bold flex items-center justify-center">
                  {getInitials(userName)}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#8993A4]" />
              </button>

              {profileMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#E9EDF4] bg-white p-2 shadow-lg z-40"
                  onMouseLeave={() => setProfileMenuOpen(false)}
                >
                  <div className="px-3 py-2 border-b border-[#E9EDF4]">
                    <p className="text-xs font-semibold text-[#172B4D] truncate">{userName}</p>
                    <p className="text-[11px] text-[#8993A4] truncate">{userEmail}</p>
                  </div>
                  <div className="py-1 space-y-0.5">
                    <Link
                      href={profileHref}
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#42526E] hover:bg-[#F5F7FC] hover:text-[#172B4D]"
                    >
                      <User className="h-3.5 w-3.5 text-[#8993A4]" />
                      Profile / Settings
                    </Link>
                    <Link
                      href={notificationsHref}
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#42526E] hover:bg-[#F5F7FC] hover:text-[#172B4D]"
                    >
                      <Settings className="h-3.5 w-3.5 text-[#8993A4]" />
                      Notifications
                    </Link>
                  </div>
                  <div className="pt-1 border-t border-[#E9EDF4]">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onLogout();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>

      {helpModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#172B4D]/40 p-4"
          onClick={() => setHelpModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E9EDF4] bg-white p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E9EDF4] pb-3">
              <h3 className="text-base font-semibold text-[#172B4D]">
                GrowMore Workspace Guide
              </h3>
              <button
                type="button"
                onClick={() => setHelpModalOpen(false)}
                className="rounded-lg p-1 text-[#8993A4] hover:bg-[#F5F7FC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2.5 text-xs text-[#42526E] leading-relaxed">
              <p>
                All GrowMore startup listings, KYC approvals, and investment commitments operate under strict role-based authorization and administrative review.
              </p>
              <p>
                Simulated AIF allocations represent commitment records and indicative equity calculations; actual share issuance occurs through the respective AIF by the company.
              </p>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setHelpModalOpen(false)}
                className="rounded-xl bg-[#3563E9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2952CC] cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default DashboardLayout;

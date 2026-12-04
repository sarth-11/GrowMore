"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  UserCheck,
  Building2,
  Rocket,
  IndianRupee,
  FileCheck2,
  ClipboardList,
  ShieldCheck,
  LogOut,
  X,
} from "lucide-react";

export interface AdminNavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/registrations", label: "KYC Reviews", icon: UserCheck },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/startups", label: "Startups", icon: Building2 },
  { href: "/admin/campaigns", label: "Campaigns", icon: Rocket },
  { href: "/admin/investments", label: "Investments", icon: IndianRupee },
  { href: "/admin/mock-aif", label: "Mock AIF", icon: FileCheck2 },
  { href: "/admin/audit-logs", label: "Audit Logs", icon: ClipboardList },
];

interface AdminSidebarProps {
  adminName: string;
  adminEmail: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onLogout: () => void;
}

function SidebarContent({
  adminName,
  adminEmail,
  pathname,
  onNavigate,
  onLogout,
}: {
  adminName: string;
  adminEmail: string;
  pathname: string;
  onNavigate?: () => void;
  onLogout: () => void;
}) {
  return (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-200 shrink-0">
        <div className="h-8 w-8 rounded-lg bg-blue-600 text-white flex items-center justify-center">
          <ShieldCheck className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <Link
            href="/admin/dashboard"
            className="text-sm font-semibold text-slate-900 block leading-tight truncate"
          >
            GrowMore
          </Link>
          <span className="text-[11px] font-medium text-slate-500">Administration</span>
        </div>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {ADMIN_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                active
                  ? "bg-blue-50 text-blue-700 font-semibold border border-blue-200/80"
                  : "text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900 border border-transparent"
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? "text-blue-600" : "text-slate-400"}`} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3.5 border-t border-slate-200 space-y-2.5 shrink-0">
        <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5">
          <p className="text-xs font-semibold text-slate-900 truncate">{adminName}</p>
          <p className="text-[11px] text-slate-500 truncate">{adminEmail}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );
}

export default function AdminSidebar({
  adminName,
  adminEmail,
  mobileOpen,
  onCloseMobile,
  onLogout,
}: AdminSidebarProps) {
  const pathname = usePathname();

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:z-30 lg:flex lg:w-60 lg:flex-col">
        <SidebarContent
          adminName={adminName}
          adminEmail={adminEmail}
          pathname={pathname}
          onLogout={onLogout}
        />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-64 max-w-[80vw] h-full">
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="absolute right-3 top-4 z-20 p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarContent
              adminName={adminName}
              adminEmail={adminEmail}
              pathname={pathname}
              onNavigate={onCloseMobile}
              onLogout={onLogout}
            />
          </div>
        </div>
      )}
    </>
  );
}

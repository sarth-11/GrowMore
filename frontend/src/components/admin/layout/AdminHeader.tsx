"use client";

import Link from "next/link";
import { ChevronRight, LogOut, Menu } from "lucide-react";

interface AdminHeaderProps {
  title: string;
  adminName: string;
  adminEmail: string;
  onOpenMobileNav: () => void;
  onLogout: () => void;
}

export default function AdminHeader({
  title,
  adminName,
  adminEmail,
  onOpenMobileNav,
  onLogout,
}: AdminHeaderProps) {
  return (
    <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-[11px] text-slate-500">
            <Link href="/admin/dashboard" className="hover:text-slate-700">
              Admin
            </Link>
            <ChevronRight className="h-3 w-3 shrink-0 text-slate-400" />
            <span className="text-slate-700 font-medium truncate">{title}</span>
          </nav>
          <h1 className="text-base sm:text-lg font-semibold text-slate-900 leading-tight truncate">
            {title}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <div className="hidden sm:block text-right">
          <p className="text-xs font-semibold text-slate-800 leading-tight">{adminName}</p>
          <p className="text-[11px] text-slate-500 leading-tight">{adminEmail}</p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    </header>
  );
}

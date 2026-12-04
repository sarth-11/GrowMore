"use client";

import { RefreshCw } from "lucide-react";

interface DashboardWelcomeProps {
  loading?: boolean;
  onRefresh?: () => void;
}

export default function DashboardWelcome({ loading = false, onRefresh }: DashboardWelcomeProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-900">
          Welcome back, Administrator
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Here&apos;s an overview of your GrowMore platform.
        </p>
      </div>

      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      )}
    </div>
  );
}

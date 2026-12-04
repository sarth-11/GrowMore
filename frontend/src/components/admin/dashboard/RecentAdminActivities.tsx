"use client";

import Link from "next/link";
import { Activity, AlertCircle } from "lucide-react";
import { formatAdminDateTime } from "@/services/admin/adminDashboardService";
import type { RecentAdminActivity } from "@/types/admin";

interface RecentAdminActivitiesProps {
  activities: RecentAdminActivity[];
  loading: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
}

export default function RecentAdminActivities({
  activities,
  loading,
  errorMessage,
  onRetry,
}: RecentAdminActivitiesProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-slate-500" />
          <h3 className="text-sm font-semibold text-slate-900">Recent Administrator Activities</h3>
        </div>
        <Link
          href="/admin/audit-logs"
          className="text-xs font-medium text-blue-600 hover:underline"
        >
          View all audit logs
        </Link>
      </div>

      {loading ? (
        <div className="p-5 space-y-3 animate-pulse">
          {[1, 2, 3, 4].map((idx) => (
            <div key={idx} className="h-10 rounded-lg bg-slate-100" />
          ))}
        </div>
      ) : errorMessage ? (
        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-700 bg-rose-50/60">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="self-start sm:self-auto rounded-lg border border-rose-200 bg-white px-3 py-1.5 font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      ) : activities.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500">
          No administrator activities recorded yet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-5 py-3 font-semibold">Administrator</th>
                <th className="px-5 py-3 font-semibold">Action</th>
                <th className="px-5 py-3 font-semibold">Target</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activities.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-slate-900">{item.admin_name || "Admin"}</p>
                    <p className="text-[11px] text-slate-500">{item.admin_email}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="inline-flex rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-slate-700">
                      {item.action.replace(/_/g, " ")}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-slate-600">
                    <span className="capitalize">{item.target_type.replace(/_/g, " ")}</span>
                    <span className="block font-mono text-[11px] text-slate-400 truncate max-w-[180px]">
                      {item.target_id}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    {item.status ? (
                      <span className="inline-flex rounded-full bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 font-medium">
                        {item.status}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-slate-500 whitespace-nowrap">
                    {formatAdminDateTime(item.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

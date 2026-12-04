"use client";

import { Activity } from "lucide-react";

import { formatDisplayDateTime } from "@/lib/utils";
import type { InvestorActivityItem } from "@/types";

interface InvestorRecentActivitiesProps {
  recentActivities: InvestorActivityItem[];
  loading: boolean;
}

export default function InvestorRecentActivities({
  recentActivities,
  loading,
}: InvestorRecentActivitiesProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
        <Activity className="h-4 w-4 text-slate-500" />
        <h2 className="text-sm font-semibold text-slate-900">Recent Investor Activities</h2>
      </div>

      {loading ? (
        <div className="p-5 space-y-3 animate-pulse">
          {[1, 2, 3].map((index) => (
            <div key={index} className="h-12 rounded-lg bg-slate-100" />
          ))}
        </div>
      ) : recentActivities.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500">
          No investor activities recorded yet. Activities will appear here as you complete your
          profile and submit simulated commitments.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {recentActivities.slice(0, 8).map((activity) => (
            <li
              key={activity.id}
              className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <p className="text-xs font-semibold text-slate-900">{activity.title}</p>
                <p className="mt-0.5 text-xs text-slate-500">{activity.description}</p>
              </div>
              <div className="text-right">
                {activity.statusLabel && (
                  <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 mr-2">
                    {activity.statusLabel}
                  </span>
                )}
                <span className="text-[11px] text-slate-400">
                  {formatDisplayDateTime(activity.timestamp)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

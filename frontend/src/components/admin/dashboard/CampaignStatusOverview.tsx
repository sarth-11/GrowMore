"use client";

import Link from "next/link";
import type { AdminCampaignsSummary } from "@/types/admin";

interface CampaignStatusOverviewProps {
  campaigns: AdminCampaignsSummary | null;
  loading: boolean;
}

export default function CampaignStatusOverview({
  campaigns,
  loading,
}: CampaignStatusOverviewProps) {
  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-5 animate-pulse space-y-4">
        <div className="h-4 w-40 rounded bg-slate-200" />
        {[1, 2, 3].map((idx) => (
          <div key={idx} className="space-y-1.5">
            <div className="h-3 w-full rounded bg-slate-100" />
            <div className="h-2 w-full rounded bg-slate-100" />
          </div>
        ))}
      </div>
    );
  }

  const total = campaigns?.total ?? 0;
  const rows = [
    { label: "Active", count: campaigns?.active ?? 0, barClass: "bg-blue-600" },
    { label: "Closed", count: campaigns?.closed ?? 0, barClass: "bg-slate-700" },
    { label: "Draft", count: campaigns?.draft ?? 0, barClass: "bg-slate-400" },
  ];

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 mb-4">
          <h3 className="text-sm font-semibold text-slate-900">Campaign Overview</h3>
          <Link
            href="/admin/campaigns"
            className="text-xs font-medium text-blue-600 hover:underline"
          >
            View campaigns
          </Link>
        </div>

        {total === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            No campaigns have been created yet.
          </p>
        ) : (
          <div className="space-y-3.5">
            {rows.map((row) => {
              const pct = total > 0 ? Math.round((row.count / total) * 100) : 0;
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{row.label}</span>
                    <span className="font-semibold text-slate-900">
                      {row.count} <span className="font-normal text-slate-500">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${row.barClass}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <p className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
        Total campaigns tracked: <span className="font-semibold text-slate-700">{total}</span>
      </p>
    </section>
  );
}

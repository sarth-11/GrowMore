"use client";

import Link from "next/link";
import { getInvestmentStatusLabel } from "@/services/admin/adminDashboardService";
import type { AdminMockAifSummary } from "@/types/admin";

interface MockAifOverviewProps {
  mockAif: AdminMockAifSummary | null;
  loading: boolean;
}

export default function MockAifOverview({ mockAif, loading }: MockAifOverviewProps) {
  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-5 animate-pulse space-y-3">
        <div className="h-4 w-40 rounded bg-slate-200" />
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="h-14 rounded-lg bg-slate-100" />
          ))}
        </div>
        <div className="h-10 rounded-lg bg-slate-100" />
      </div>
    );
  }

  const statusEntries = Object.entries(mockAif?.status_breakdown ?? {});
  const totalRecords = mockAif?.total_records ?? 0;
  const totalReferences = mockAif?.total_references ?? 0;
  const totalAllocations = mockAif?.total_allocations ?? 0;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900">Mock AIF Overview</h3>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
              Simulated
            </span>
          </div>
          <Link href="/admin/mock-aif" className="text-xs font-medium text-blue-600 hover:underline">
            View records
          </Link>
        </div>

        <div className="grid grid-cols-3 gap-2.5 mb-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-center">
            <p className="text-[11px] text-slate-500">Records</p>
            <p className="mt-0.5 text-base font-semibold text-slate-900">{totalRecords}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-center">
            <p className="text-[11px] text-slate-500">AIF Refs</p>
            <p className="mt-0.5 text-base font-semibold text-slate-900">{totalReferences}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-center">
            <p className="text-[11px] text-slate-500">Allocations</p>
            <p className="mt-0.5 text-base font-semibold text-slate-900">{totalAllocations}</p>
          </div>
        </div>

        {statusEntries.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500">
            No simulated Mock AIF allocations recorded yet.
          </p>
        ) : (
          <div className="space-y-2">
            {statusEntries.map(([statusKey, count]) => (
              <div
                key={statusKey}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
              >
                <span className="font-medium text-slate-700">
                  {getInvestmentStatusLabel(statusKey)}
                </span>
                <span className="font-semibold text-slate-900">{count}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-500 leading-relaxed">
        Simulated records only. Shares are distributed through the respective AIF by the company,
        not by GrowMore.
      </p>
    </section>
  );
}

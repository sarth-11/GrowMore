"use client";

import Link from "next/link";
import {
  formatCommitmentAmount,
  getInvestmentStatusLabel,
} from "@/services/admin/adminDashboardService";
import type { AdminInvestmentsSummary } from "@/types/admin";

interface InvestmentStatusOverviewProps {
  investments: AdminInvestmentsSummary | null;
  loading: boolean;
}

const PENDING_KEYS = new Set(["pending", "pending_redirect"]);
const ACCEPTED_KEYS = new Set([
  "validated",
  "sent_to_merchant_banker",
  "approved",
  "allocated",
  "recorded",
]);

export default function InvestmentStatusOverview({
  investments,
  loading,
}: InvestmentStatusOverviewProps) {
  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-5 animate-pulse space-y-3">
        <div className="h-4 w-44 rounded bg-slate-200" />
        {[1, 2, 3].map((idx) => (
          <div key={idx} className="h-9 rounded-lg bg-slate-100" />
        ))}
      </div>
    );
  }

  const entries = Object.entries(investments?.status_breakdown ?? {});
  const totalCommitments = investments?.total_commitments ?? 0;
  const totalAmount = investments?.total_committed_amount ?? 0;

  let pendingCount = 0;
  let acceptedOrAllocatedCount = 0;
  for (const [statusKey, count] of entries) {
    const normalized = statusKey.trim().toLowerCase();
    if (PENDING_KEYS.has(normalized)) {
      pendingCount += count;
    } else if (ACCEPTED_KEYS.has(normalized)) {
      acceptedOrAllocatedCount += count;
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 mb-4">
          <h3 className="text-sm font-semibold text-slate-900">Investment Overview</h3>
          <Link
            href="/admin/investments"
            className="text-xs font-medium text-blue-600 hover:underline"
          >
            Monitor commitments
          </Link>
        </div>

        <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-600">Total Commitment Amount</span>
          <span className="text-sm font-semibold text-slate-900">
            {formatCommitmentAmount(totalAmount)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 mb-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
            <p className="text-[11px] text-slate-500">Pending</p>
            <p className="mt-0.5 text-base font-semibold text-slate-900">{pendingCount}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
            <p className="text-[11px] text-slate-500">Accepted / Allocated</p>
            <p className="mt-0.5 text-base font-semibold text-slate-900">
              {acceptedOrAllocatedCount}
            </p>
          </div>
        </div>

        {entries.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500">
            No investment commitments recorded yet.
          </p>
        ) : (
          <div className="space-y-2">
            {entries.map(([statusKey, count]) => (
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

      <p className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
        Monitoring {totalCommitments} simulated commitment{totalCommitments === 1 ? "" : "s"}. No
        real financial transactions executed.
      </p>
    </section>
  );
}

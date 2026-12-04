"use client";

import { Briefcase, Info } from "lucide-react";

import { formatDisplayDateTime, formatInrCurrency } from "@/lib/utils";
import { formatFounderCommitmentStatus } from "@/services/founder/founderDashboardService";
import type { FounderDashboardSummary, InvestmentCommitment } from "@/types";

interface FounderInvestmentOverviewProps {
  dashboardSummary: FounderDashboardSummary;
  commitmentList: InvestmentCommitment[];
  loading: boolean;
}

export default function FounderInvestmentOverview({
  dashboardSummary,
  commitmentList,
  loading,
}: FounderInvestmentOverviewProps) {
  if (loading) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 animate-pulse space-y-3">
        <div className="h-5 w-44 rounded bg-slate-200" />
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3].map((index) => (
            <div key={index} className="h-14 rounded-lg bg-slate-100" />
          ))}
        </div>
        <div className="h-24 rounded-lg bg-slate-100" />
      </section>
    );
  }

  const statusEntries = Object.entries(dashboardSummary.statusBreakdown);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4">
      <div>
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-slate-900">Investment Overview</h2>
          </div>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            Simulated Commitments
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 mb-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500">Pending</p>
            <p className="mt-0.5 text-lg font-semibold text-slate-900">
              {dashboardSummary.pendingCommitments}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500">Accepted / Allocated</p>
            <p className="mt-0.5 text-lg font-semibold text-slate-900">
              {dashboardSummary.acceptedOrAllocatedCommitments}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500">Total Committed</p>
            <p className="mt-0.5 text-lg font-semibold text-slate-900">
              {formatInrCurrency(dashboardSummary.totalCommittedAmount)}
            </p>
          </div>
        </div>

        {statusEntries.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-2">
            {statusEntries.map(([statusKey, count]) => (
              <span
                key={statusKey}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700"
              >
                <span>{formatFounderCommitmentStatus(statusKey)}:</span>
                <strong className="text-slate-900">{count}</strong>
              </span>
            ))}
          </div>
        )}

        {commitmentList.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No investor commitments have been received yet.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-100 rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Amount</th>
                  <th className="px-3.5 py-2.5 font-medium">Indicative Equity</th>
                  <th className="px-3.5 py-2.5 font-medium">Status</th>
                  <th className="px-3.5 py-2.5 font-medium">AIF Ref</th>
                  <th className="px-3.5 py-2.5 font-medium">Recorded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {commitmentList.slice(0, 6).map((commitment) => (
                  <tr key={commitment._id} className="hover:bg-slate-50/70">
                    <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                      {formatInrCurrency(commitment.amount_committed)}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-700">
                      {Number(
                        commitment.equity_allocated ?? commitment.equity_expected ?? 0
                      ).toFixed(4)}
                      %
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span className="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                        {formatFounderCommitmentStatus(commitment.status)}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-600">
                      {commitment.aif_reference || commitment.mock_aif_ref || "—"}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-500 whitespace-nowrap">
                      {formatDisplayDateTime(commitment.commitment_date || commitment.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex items-start gap-2 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
        <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-blue-600" />
        <p>
          Commitments and simulated AIF allocations shown here represent investor intent records and
          are not completed real-money financial transactions.
        </p>
      </div>
    </section>
  );
}

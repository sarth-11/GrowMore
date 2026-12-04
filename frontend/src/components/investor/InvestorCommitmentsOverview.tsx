"use client";

import { Briefcase, Info } from "lucide-react";

import { formatDisplayDateTime, formatInrCurrency } from "@/lib/utils";
import { formatInvestorStatusLabel } from "@/services/investor/investorDashboardService";
import type { InvestmentCommitment } from "@/types";

interface InvestorCommitmentsOverviewProps {
  portfolioCommitments: InvestmentCommitment[];
  loading: boolean;
}

export default function InvestorCommitmentsOverview({
  portfolioCommitments,
  loading,
}: InvestorCommitmentsOverviewProps) {
  if (loading) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 animate-pulse space-y-3">
        <div className="h-5 w-44 rounded bg-slate-200" />
        {[1, 2, 3].map((index) => (
          <div key={index} className="h-12 rounded-lg bg-slate-100" />
        ))}
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-slate-900">My Investments</h2>
          </div>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            Simulated Commitments
          </span>
        </div>

        {portfolioCommitments.length === 0 ? (
          <div className="py-10 text-center">
            <Briefcase className="mx-auto h-7 w-7 text-slate-300" />
            <p className="mt-2.5 text-sm font-medium text-slate-700">
              No investment commitments recorded yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Explore live startup campaigns above to submit your first simulated commitment.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-100 rounded-lg">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Startup & Campaign</th>
                  <th className="px-4 py-2.5 font-medium">Commitment Amount</th>
                  <th className="px-4 py-2.5 font-medium">Commitment Date</th>
                  <th className="px-4 py-2.5 font-medium">Commitment Status</th>
                  <th className="px-4 py-2.5 font-medium">Simulated Allocation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {portfolioCommitments.map((commitment) => {
                  const startupName =
                    commitment.campaign?.startup?.brand_name || "Startup";
                  const campaignName =
                    commitment.campaign?.title || `Campaign ${commitment.campaign_id}`;
                  const allocationRef =
                    commitment.aif_reference || commitment.mock_aif_ref;
                  const equityValue = Number(
                    commitment.equity_allocated ?? commitment.equity_expected ?? 0
                  );

                  return (
                    <tr key={commitment._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{startupName}</p>
                        <p className="text-[11px] text-slate-500">{campaignName}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {formatInrCurrency(commitment.amount_committed)}
                      </td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                        {formatDisplayDateTime(
                          commitment.commitment_date || commitment.created_at
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700">
                          {formatInvestorStatusLabel(commitment.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <p>{equityValue.toFixed(4)}% indicative</p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {allocationRef || "Awaiting AIF Ref"}
                        </p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex items-start gap-2 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
        <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-blue-600" />
        <p>
          Entries represent simulated investment commitments and Mock AIF reference allocations,
          not completed real-money transactions. Shares are distributed through the respective AIF by
          the company, not by GrowMore.
        </p>
      </div>
    </section>
  );
}

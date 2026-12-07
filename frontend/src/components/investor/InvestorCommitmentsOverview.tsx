"use client";

import { useMemo, useState } from "react";
import { ArrowDownUp, Info, TrendingUp } from "lucide-react";

import Button from "@/components/ui/Button";
import { formatDisplayDateTime, formatInrCurrency } from "@/lib/utils";
import { formatInvestorStatusLabel } from "@/services/investor/investorDashboardService";
import type { InvestmentCommitment, InvestorDashboardSummary } from "@/types";

interface InvestorCommitmentsOverviewProps {
  dashboardSummary: InvestorDashboardSummary;
  portfolioCommitments: InvestmentCommitment[];
  loading: boolean;
  onExploreStartups?: () => void;
}

export default function InvestorCommitmentsOverview({
  dashboardSummary,
  portfolioCommitments,
  loading,
  onExploreStartups,
}: InvestorCommitmentsOverviewProps) {
  const [statusFilter, setStatusFilter] = useState("");
  const [amountBandFilter, setAmountBandFilter] = useState<"" | "under1l" | "1lto5l" | "over5l">("");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");

  const averageCommitment =
    dashboardSummary.totalCommitments > 0
      ? Math.round(dashboardSummary.totalCommittedAmount / dashboardSummary.totalCommitments)
      : 0;

  const totalIndicativeEquity = useMemo(
    () =>
      portfolioCommitments.reduce(
        (sum, item) => sum + Number(item.equity_allocated ?? item.equity_expected ?? 0),
        0
      ),
    [portfolioCommitments]
  );

  const aifAllocationCount = useMemo(
    () =>
      portfolioCommitments.filter((item) => Boolean(item.aif_reference || item.mock_aif_ref))
        .length,
    [portfolioCommitments]
  );

  const uniqueStatuses = useMemo(() => {
    const statuses = new Set<string>();
    for (const commitment of portfolioCommitments) {
      if (commitment.status) statuses.add(commitment.status);
    }
    return Array.from(statuses).sort();
  }, [portfolioCommitments]);

  const filteredCommitments = useMemo(() => {
    const list = portfolioCommitments.filter((item) => {
      if (statusFilter && item.status !== statusFilter) return false;
      const amount = Number(item.amount_committed) || 0;
      if (amountBandFilter === "under1l" && amount >= 100_000) return false;
      if (amountBandFilter === "1lto5l" && (amount < 100_000 || amount > 500_000)) return false;
      if (amountBandFilter === "over5l" && amount <= 500_000) return false;
      return true;
    });

    return [...list].sort((first, second) => {
      const firstTime = new Date(first.commitment_date || first.created_at).getTime();
      const secondTime = new Date(second.commitment_date || second.created_at).getTime();
      return sortOrder === "newest" ? secondTime - firstTime : firstTime - secondTime;
    });
  }, [amountBandFilter, portfolioCommitments, sortOrder, statusFilter]);

  if (loading) {
    return (
      <section className="space-y-5 animate-pulse">
        <div className="h-40 rounded-xl border border-slate-200 bg-white" />
        <div className="h-52 rounded-xl border border-slate-200 bg-white" />
      </section>
    );
  }

  return (
    <section className="space-y-6">
      {/* Portfolio Summary Card matching VentureWise Screenshot 4 */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-900">Portfolio Summary</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Overview of your simulated investment commitments
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
            <p className="text-xs font-medium text-emerald-800">Total Committed</p>
            <p className="mt-1.5 text-xl font-bold text-slate-900">
              {formatInrCurrency(dashboardSummary.totalCommittedAmount)}
            </p>
            <p className="mt-1 text-[11px] text-emerald-700">
              Across {dashboardSummary.totalCommitments} commitment
              {dashboardSummary.totalCommitments === 1 ? "" : "s"}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <p className="text-xs font-medium text-slate-600">Total Commitments</p>
            <p className="mt-1.5 text-xl font-bold text-slate-900">
              {dashboardSummary.totalCommitments}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {dashboardSummary.startupsInvestedCount} startup
              {dashboardSummary.startupsInvestedCount === 1 ? "" : "s"} backed
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <p className="text-xs font-medium text-slate-600">Average Commitment</p>
            <p className="mt-1.5 text-xl font-bold text-slate-900">
              {formatInrCurrency(averageCommitment)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Per commitment</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <p className="text-xs font-medium text-slate-600">Indicative Equity</p>
            <p className="mt-1.5 text-xl font-bold text-slate-900">
              {totalIndicativeEquity.toFixed(4)}%
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Cumulative simulated</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <p className="text-xs font-medium text-slate-600">AIF References</p>
            <p className="mt-1.5 text-xl font-bold text-slate-900">{aifAllocationCount}</p>
            <p className="mt-1 text-[11px] text-slate-500">
              Pending: {dashboardSummary.pendingCommitments}
            </p>
          </div>
        </div>
      </div>

      {/* Your Investments Section matching VentureWise Screenshot 3 & 4 */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-bold text-slate-900">Your Investments</h2>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by Status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none"
            >
              <option value="">Filter by Status</option>
              {uniqueStatuses.map((statusKey) => (
                <option key={statusKey} value={statusKey}>
                  {formatInvestorStatusLabel(statusKey)}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Amount"
              value={amountBandFilter}
              onChange={(event) =>
                setAmountBandFilter(
                  event.target.value as "" | "under1l" | "1lto5l" | "over5l"
                )
              }
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none"
            >
              <option value="">Filter by Amount</option>
              <option value="under1l">Under ₹1,00,000</option>
              <option value="1lto5l">₹1,00,000 – ₹5,00,000</option>
              <option value="over5l">Above ₹5,00,000</option>
            </select>

            <button
              type="button"
              onClick={() =>
                setSortOrder((previous) => (previous === "newest" ? "oldest" : "newest"))
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ArrowDownUp className="h-3.5 w-3.5 text-slate-500" />
              {sortOrder === "newest" ? "Newest First" : "Oldest First"}
            </button>
          </div>
        </div>

        {filteredCommitments.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-slate-200 bg-white py-12 px-4 text-center">
            <TrendingUp className="mx-auto h-7 w-7 text-slate-300" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              No Investments Found
            </h3>
            <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              {portfolioCommitments.length === 0
                ? "You haven't made any investment commitments yet. Explore startups to begin building your portfolio."
                : "No commitments match your selected status or amount filters."}
            </p>
            {portfolioCommitments.length === 0 && onExploreStartups ? (
              <Button
                size="sm"
                onClick={onExploreStartups}
                className="mt-4 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                Explore Startups
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setStatusFilter("");
                  setAmountBandFilter("");
                }}
                className="mt-4"
              >
                Reset Filters
              </Button>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-medium">Startup & Campaign</th>
                    <th className="px-4 py-3 font-medium">Commitment Amount</th>
                    <th className="px-4 py-3 font-medium">Commitment Date</th>
                    <th className="px-4 py-3 font-medium">Commitment Status</th>
                    <th className="px-4 py-3 font-medium">Simulated Allocation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCommitments.map((commitment) => {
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
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-slate-900">{startupName}</p>
                          <p className="text-[11px] text-slate-500">{campaignName}</p>
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-slate-900">
                          {formatInrCurrency(commitment.amount_committed)}
                        </td>
                        <td className="px-4 py-3.5 text-slate-500 whitespace-nowrap">
                          {formatDisplayDateTime(
                            commitment.commitment_date || commitment.created_at
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                            {formatInvestorStatusLabel(commitment.status)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-slate-700">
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

            <div className="flex items-start gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-3 text-[11px] text-slate-500">
              <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-600" />
              <p>
                Entries represent simulated investment commitments and Mock AIF reference
                allocations, not completed real-money transactions. Shares are distributed through
                the respective AIF by the company, not by GrowMore.
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

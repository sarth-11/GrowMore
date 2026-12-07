"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Search, Users, Wallet } from "lucide-react";

import {
  EmptyStateCard,
  ErrorBanner,
  StatusBadge,
} from "@/components/dashboard/CommonStates";
import { DashboardStatCard } from "@/components/dashboard/DashboardStatCard";
import { useFounderWorkspace } from "@/contexts/FounderWorkspaceContext";
import { formatDisplayDate, formatInrCurrency } from "@/lib/utils";
import { formatFounderCommitmentStatus } from "@/services/founder/founderDashboardService";

export default function FounderInvestorsPage() {
  const {
    commitmentList,
    dashboardSummary,
    loading,
    errorMessage,
    refreshFounderDashboard,
  } = useFounderWorkspace();

  const [searchQuery, setSearchQuery] = useState("");

  const investorRows = useMemo(() => {
    const grouped = new Map<
      string,
      {
        investorId: string;
        totalCommitted: number;
        commitmentsCount: number;
        latestStatus: string;
        latestDate: string;
        totalEquity: number;
      }
    >();

    for (const item of commitmentList) {
      const existing = grouped.get(item.investor_id);
      const itemDate = item.commitment_date || item.created_at;
      const equity = Number(item.equity_allocated ?? item.equity_expected ?? 0);

      if (!existing) {
        grouped.set(item.investor_id, {
          investorId: item.investor_id,
          totalCommitted: Number(item.amount_committed || 0),
          commitmentsCount: 1,
          latestStatus: formatFounderCommitmentStatus(item.status),
          latestDate: itemDate,
          totalEquity: equity,
        });
      } else {
        existing.totalCommitted += Number(item.amount_committed || 0);
        existing.commitmentsCount += 1;
        existing.totalEquity += equity;
        if (new Date(itemDate).getTime() > new Date(existing.latestDate).getTime()) {
          existing.latestDate = itemDate;
          existing.latestStatus = formatFounderCommitmentStatus(item.status);
        }
      }
    }

    const q = searchQuery.trim().toLowerCase();
    return Array.from(grouped.values())
      .filter((row) => (!q ? true : row.investorId.toLowerCase().includes(q)))
      .sort((a, b) => b.totalCommitted - a.totalCommitted);
  }, [commitmentList, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#172B4D] tracking-tight">
            Investors
          </h1>
          <p className="text-[13.5px] text-[#6B778C] mt-1">
            Verified backers participating in your startup&apos;s fundraising rounds.
          </p>
        </div>

        <Link
          href="/founder/commitments"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCE3EF] bg-white text-[13px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD] self-start sm:self-auto"
        >
          View all commitments
        </Link>
      </div>

      {errorMessage && (
        <ErrorBanner message={errorMessage} onRetry={refreshFounderDashboard} />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <DashboardStatCard
          title="Unique backers"
          value={investorRows.length}
          icon={Users}
          tone="blue"
          loading={loading}
        />
        <DashboardStatCard
          title="Capital committed"
          value={formatInrCurrency(dashboardSummary.totalCommittedAmount)}
          icon={Wallet}
          tone="green"
          loading={loading}
        />
        <DashboardStatCard
          title="Confirmed entries"
          value={dashboardSummary.acceptedOrAllocatedCommitments}
          icon={CheckCircle2}
          tone="purple"
          loading={loading}
        />
      </div>

      <div className="bg-white rounded-[18px] border border-[#E9EDF4] shadow-[0_2px_10px_rgba(23,43,77,0.03)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#F1F4F9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-[15.5px] font-bold text-[#172B4D]">Backer roster</h3>
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-[#8993A4] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search investor ID..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E9EDF4] bg-[#F8FAFD] text-[13px] text-[#172B4D] focus:outline-none focus:bg-white focus:border-[#3563E9]"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-[#F5F7FC] animate-pulse" />
            ))}
          </div>
        ) : investorRows.length === 0 ? (
          <div className="p-6">
            <EmptyStateCard
              icon={Users}
              title="No investors yet"
              description="Once KYC-approved investors commit to your active campaigns, their positions are summarized here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1F4F9] bg-[#FAFBFD] text-[11.5px] uppercase tracking-wider text-[#8993A4] font-semibold">
                  <th className="py-3.5 px-6">Investor Account</th>
                  <th className="py-3.5 px-4">Total Committed</th>
                  <th className="py-3.5 px-4">Equity Allocation</th>
                  <th className="py-3.5 px-4">Entries</th>
                  <th className="py-3.5 px-4">Latest Status</th>
                  <th className="py-3.5 px-6 text-right">Last Commitment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F4F9] text-[13.5px]">
                {investorRows.map((row) => (
                  <tr key={row.investorId} className="hover:bg-[#FAFBFD]">
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-[#EEF3FF] text-[#3563E9] text-[12px] font-bold flex items-center justify-center shrink-0">
                          {row.investorId.slice(-2).toUpperCase()}
                        </div>
                        <span className="font-mono text-[12.5px] font-semibold text-[#172B4D]">
                          Investor #{row.investorId.slice(-8)}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[#172B4D] tabular-nums">
                      {formatInrCurrency(row.totalCommitted)}
                    </td>
                    <td className="py-3.5 px-4 text-[#5E6C84] tabular-nums">
                      {row.totalEquity > 0 ? `${row.totalEquity.toFixed(3)}%` : "Pending"}
                    </td>
                    <td className="py-3.5 px-4 text-[#5E6C84] tabular-nums">
                      {row.commitmentsCount}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={row.latestStatus} />
                    </td>
                    <td className="py-3.5 px-6 text-right text-[#5E6C84]">
                      {formatDisplayDate(row.latestDate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

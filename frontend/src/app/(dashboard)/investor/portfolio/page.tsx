"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Building2, Compass, Layers, PieChart, RefreshCw, Wallet } from "lucide-react";

import {
  EmptyStateCard,
  ErrorBanner,
  StatusBadge,
} from "@/components/dashboard/CommonStates";
import { DashboardStatCard } from "@/components/dashboard/DashboardStatCard";
import {
  buildAllocationPalette,
  PortfolioAllocationDonut,
} from "@/components/dashboard/PortfolioAllocationDonut";
import {
  ChartDataPoint,
  PortfolioLineChart,
} from "@/components/dashboard/PortfolioLineChart";
import { useInvestorWorkspace } from "@/contexts/InvestorWorkspaceContext";
import { formatDisplayDate, formatInrCurrency } from "@/lib/utils";
import {
  fetchInvestorHoldings,
  formatInvestorStatusLabel,
} from "@/services/investor/investorDashboardService";
import type { InvestorStartupHolding } from "@/types";

export default function InvestorPortfolioPage() {
  const {
    authorized,
    portfolioCommitments,
    dashboardSummary,
    loading,
    errorMessage,
    refreshInvestorDashboard,
  } = useInvestorWorkspace();

  const [apiHoldings, setApiHoldings] = useState<InvestorStartupHolding[] | null>(null);
  const [holdingsLoading, setHoldingsLoading] = useState(false);

  const loadFreshPortfolioAndHoldings = useCallback(async () => {
    if (!authorized) return;
    setHoldingsLoading(true);
    try {
      const [holdings] = await Promise.all([
        fetchInvestorHoldings(),
        refreshInvestorDashboard(),
      ]);
      setApiHoldings(holdings);
    } catch {
      // Fall back to workspace portfolioCommitments if holdings call fails
    } finally {
      setHoldingsLoading(false);
    }
  }, [authorized, refreshInvestorDashboard]);

  useEffect(() => {
    void loadFreshPortfolioAndHoldings();
  }, [loadFreshPortfolioAndHoldings]);

  const totalEquity = useMemo(
    () =>
      portfolioCommitments.reduce(
        (sum, c) => sum + Number(c.equity_allocated ?? c.equity_expected ?? 0),
        0
      ),
    [portfolioCommitments]
  );

  const allocationSegments = useMemo(() => {
    const bySector = new Map<string, number>();
    let total = 0;

    for (const c of portfolioCommitments) {
      const sector =
        c.campaign?.startup?.sector || c.campaign?.startup?.custom_sector || "Other";
      const val = Number(c.amount_committed || 0);
      bySector.set(sector, (bySector.get(sector) ?? 0) + val);
      total += val;
    }
    if (total === 0) return [];
    return Array.from(bySector.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([label, value], idx) => ({
        label,
        value,
        percentage: (value / total) * 100,
        color: buildAllocationPalette(idx),
      }));
  }, [portfolioCommitments]);

  const timelinePoints = useMemo<ChartDataPoint[]>(() => {
    const sorted = [...portfolioCommitments].sort(
      (a, b) =>
        new Date(a.commitment_date || a.created_at).getTime() -
        new Date(b.commitment_date || b.created_at).getTime()
    );
    let running = 0;
    return sorted.map((c) => {
      running += Number(c.amount_committed || 0);
      return {
        label: formatDisplayDate(c.commitment_date || c.created_at),
        value: running,
        detail: c.campaign?.startup?.brand_name || c.campaign?.title || "Startup",
      };
    });
  }, [portfolioCommitments]);

  const holdingsByStartup = useMemo(() => {
    if (apiHoldings && apiHoldings.length > 0) {
      return apiHoldings.map((h) => ({
        campaignId: h.campaign_id || h.startup_id,
        name: h.startup_name || h.name || "Startup",
        sector: h.sector || "Startup",
        totalInvested: Number(h.total_committed || 0),
        totalEquity: Number(h.equity_share || 0),
        allocatedShares: Number(h.allocated_shares ?? h.total_allocated_shares ?? 0),
        commitmentsCount: Number(h.entries || 1),
        latestStatus: formatInvestorStatusLabel(h.latest_status || "Pending_Redirect"),
        latestDate: h.updated_at || "",
      }));
    }

    const map = new Map<
      string,
      {
        campaignId: string;
        name: string;
        sector: string;
        totalInvested: number;
        totalEquity: number;
        allocatedShares: number;
        commitmentsCount: number;
        latestStatus: string;
        latestDate: string;
      }
    >();

    for (const item of portfolioCommitments) {
      const key = item.campaign_id;
      const existing = map.get(key);
      const name =
        item.campaign?.startup?.brand_name ||
        item.campaign?.title ||
        `Campaign #${item.campaign_id.slice(-6)}`;
      const sector =
        item.campaign?.startup?.sector || item.campaign?.startup?.custom_sector || "Startup";
      const equity = Number(item.equity_allocated ?? item.equity_expected ?? 0);
      const shares = Number(item.allocated_shares ?? item.shares_allocated ?? 0);
      const itemDate =
        item.updated_at || item.allocated_at || item.commitment_date || item.created_at;
      const itemStatus = formatInvestorStatusLabel(item.status);
      const isItemAllocated = itemStatus.toLowerCase() === "allocated";

      if (!existing) {
        map.set(key, {
          campaignId: key,
          name,
          sector,
          totalInvested: Number(item.amount_committed || 0),
          totalEquity: equity,
          allocatedShares: shares,
          commitmentsCount: 1,
          latestStatus: itemStatus,
          latestDate: itemDate,
        });
      } else {
        existing.totalInvested += Number(item.amount_committed || 0);
        existing.totalEquity += equity;
        existing.allocatedShares += shares;
        existing.commitmentsCount += 1;
        if (
          isItemAllocated ||
          new Date(itemDate).getTime() >= new Date(existing.latestDate).getTime()
        ) {
          existing.latestDate = itemDate;
          if (existing.latestStatus.toLowerCase() !== "allocated" || isItemAllocated) {
            existing.latestStatus = itemStatus;
          }
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => b.totalInvested - a.totalInvested);
  }, [apiHoldings, portfolioCommitments]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#172B4D] tracking-tight">
            Portfolio
          </h1>
          <p className="text-[13.5px] text-[#6B778C] mt-1">
            Consolidated startup holdings, sector diversification, and simulated equity exposure.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            disabled={holdingsLoading}
            onClick={() => void loadFreshPortfolioAndHoldings()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] bg-white hover:bg-[#F8FAFD] text-[#172B4D] text-[13px] font-semibold transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 text-[#3563E9] ${holdingsLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <Link
            href="/investor/explore"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#3563E9] hover:bg-[#2851C8] text-white text-[13px] font-semibold transition-colors"
          >
            <Compass className="h-4 w-4" />
            <span>Diversify portfolio</span>
          </Link>
        </div>
      </div>

      {errorMessage && (
        <ErrorBanner message={errorMessage} onRetry={refreshInvestorDashboard} />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <DashboardStatCard
          title="Portfolio capital"
          value={formatInrCurrency(dashboardSummary.totalCommittedAmount)}
          icon={Wallet}
          tone="blue"
          loading={loading}
        />
        <DashboardStatCard
          title="Startups backed"
          value={dashboardSummary.startupsInvestedCount}
          icon={Building2}
          tone="green"
          loading={loading}
        />
        <DashboardStatCard
          title="Total commitments"
          value={dashboardSummary.totalCommitments}
          icon={Layers}
          tone="purple"
          loading={loading}
        />
        <DashboardStatCard
          title="Cumulative equity"
          value={`${totalEquity.toFixed(3)}%`}
          subtitle="Across portfolio positions"
          icon={PieChart}
          tone="amber"
          loading={loading}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7">
          <PortfolioLineChart
            title="Cumulative investment curve"
            subtitle="Capital deployed over time"
            headlineValue={dashboardSummary.totalCommittedAmount}
            seriesLabel="Portfolio committed value"
            points={timelinePoints}
            loading={loading}
            emptyTitle="No portfolio curve yet"
            emptyDescription="Once you place commitments, your portfolio deployment curve renders here."
          />
        </div>
        <div className="xl:col-span-5">
          <PortfolioAllocationDonut
            title="Sector diversification"
            subtitle="Share of capital by industry"
            centerPrimary={holdingsByStartup.length}
            centerSecondary={holdingsByStartup.length === 1 ? "position" : "positions"}
            segments={allocationSegments}
            loading={loading}
          />
        </div>
      </div>

      {/* Holdings Table */}
      <div className="bg-white rounded-[18px] border border-[#E9EDF4] shadow-[0_2px_10px_rgba(23,43,77,0.03)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#F1F4F9]">
          <h3 className="text-[16px] font-bold text-[#172B4D]">Startup holdings</h3>
          <p className="text-[12.5px] text-[#8993A4] mt-0.5">
            Aggregated capital and equity across your supported startups
          </p>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-[#F5F7FC] animate-pulse" />
            ))}
          </div>
        ) : holdingsByStartup.length === 0 ? (
          <div className="p-6">
            <EmptyStateCard
              icon={PieChart}
              title="No startup holdings yet"
              description="Back a verified startup campaign to build your simulated investment portfolio."
              action={
                <Link
                  href="/investor/explore"
                  className="px-4 py-2 rounded-xl bg-[#3563E9] text-white text-[13px] font-semibold"
                >
                  Explore startups
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1F4F9] bg-[#FAFBFD] text-[11.5px] uppercase tracking-wider text-[#8993A4] font-semibold">
                  <th className="py-3.5 px-6">Startup</th>
                  <th className="py-3.5 px-4">Sector</th>
                  <th className="py-3.5 px-4">Total Committed</th>
                  <th className="py-3.5 px-4">Allocated Shares</th>
                  <th className="py-3.5 px-4">Equity Share</th>
                  <th className="py-3.5 px-4">Entries</th>
                  <th className="py-3.5 px-4">Latest Status</th>
                  <th className="py-3.5 px-6 text-right">Campaign</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F4F9] text-[13.5px]">
                {holdingsByStartup.map((holding) => {
                  const isAllocated =
                    holding.allocatedShares > 0 ||
                    holding.latestStatus.trim().toLowerCase() === "allocated";

                  return (
                    <tr key={holding.campaignId} className="hover:bg-[#FAFBFD] transition-colors">
                      <td className="py-3.5 px-6 font-semibold text-[#172B4D]">
                        {holding.name}
                      </td>
                      <td className="py-3.5 px-4 text-[#5E6C84]">{holding.sector}</td>
                      <td className="py-3.5 px-4 font-bold text-[#172B4D] tabular-nums">
                        {formatInrCurrency(holding.totalInvested)}
                      </td>
                      <td
                        className={`py-3.5 px-4 font-semibold tabular-nums ${
                          isAllocated ? "text-[#3563E9]" : "text-[#8993A4]"
                        }`}
                      >
                        {isAllocated
                          ? `${holding.allocatedShares.toLocaleString("en-IN")} shares`
                          : "Pending"}
                      </td>
                      <td className="py-3.5 px-4 text-[#5E6C84] tabular-nums">
                        {holding.totalEquity.toFixed(3)}%
                      </td>
                      <td className="py-3.5 px-4 text-[#5E6C84] tabular-nums">
                        {holding.commitmentsCount}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={holding.latestStatus} />
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <Link
                          href={`/campaigns/${holding.campaignId}`}
                          className="text-[13px] font-semibold text-[#3563E9] hover:text-[#2851C8]"
                        >
                          View raise
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

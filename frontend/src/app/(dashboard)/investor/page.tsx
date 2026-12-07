"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  Building2,
  Clock,
  Compass,
  Download,
  FileCheck2,
  Plus,
  TrendingUp,
  Wallet,
} from "lucide-react";
import toast from "react-hot-toast";

import { CampaignShowcaseCard } from "@/components/dashboard/CampaignShowcaseCard";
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
import { normalizeCampaignStatus } from "@/services/campaigns/campaignService";
import { formatInvestorStatusLabel } from "@/services/investor/investorDashboardService";

const TIMEFRAME_OPTIONS = [
  { key: "1m", label: "1m" },
  { key: "3m", label: "3m" },
  { key: "6m", label: "6m" },
  { key: "1y", label: "1y" },
  { key: "all", label: "All" },
];

export default function InvestorOverviewPage() {
  const {
    investorProfile,
    investorUser,
    portfolioCommitments,
    liveCampaigns,
    dashboardSummary,
    recentActivities,
    watchlistIds,
    toggleWatchlist,
    loading,
    errorMessage,
    refreshInvestorDashboard,
  } = useInvestorWorkspace();

  const [timeframe, setTimeframe] = useState<string>("6m");

  const pendingAmount = useMemo(
    () =>
      portfolioCommitments
        .filter((item) => {
          const s = item.status.toLowerCase();
          return s === "pending" || s === "validated" || s === "pending_redirect";
        })
        .reduce((sum, item) => sum + Number(item.amount_committed || 0), 0),
    [portfolioCommitments]
  );

  const chartPoints = useMemo<ChartDataPoint[]>(() => {
    const now = new Date();
    const daysLimit =
      timeframe === "1m"
        ? 30
        : timeframe === "3m"
        ? 90
        : timeframe === "6m"
        ? 180
        : timeframe === "1y"
        ? 365
        : Number.MAX_SAFE_INTEGER;

    const sorted = [...portfolioCommitments]
      .filter((c) => {
        if (daysLimit === Number.MAX_SAFE_INTEGER) return true;
        const dt = new Date(c.commitment_date || c.created_at);
        const diffDays = (now.getTime() - dt.getTime()) / (1000 * 60 * 60 * 24);
        return diffDays <= daysLimit;
      })
      .sort(
        (a, b) =>
          new Date(a.commitment_date || a.created_at).getTime() -
          new Date(b.commitment_date || b.created_at).getTime()
      );

    if (sorted.length === 0) return [];

    let cumulative = 0;
    return sorted.map((c) => {
      cumulative += Number(c.amount_committed || 0);
      const startupName =
        c.campaign?.startup?.brand_name ||
        c.campaign?.title ||
        `Campaign #${c.campaign_id.slice(-4)}`;
      return {
        label: formatDisplayDate(c.commitment_date || c.created_at),
        value: cumulative,
        detail: `${startupName} (+${formatInrCurrency(c.amount_committed)})`,
      };
    });
  }, [portfolioCommitments, timeframe]);

  const allocationSegments = useMemo(() => {
    const bySector = new Map<string, number>();
    let total = 0;

    for (const c of portfolioCommitments) {
      const sector =
        c.campaign?.startup?.sector || c.campaign?.startup?.custom_sector || "Other";
      const amount = Number(c.amount_committed || 0);
      bySector.set(sector, (bySector.get(sector) ?? 0) + amount);
      total += amount;
    }

    if (total === 0) return [];

    return Array.from(bySector.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, value], index) => ({
        label,
        value,
        percentage: (value / total) * 100,
        color: buildAllocationPalette(index),
      }));
  }, [portfolioCommitments]);

  const featuredCampaigns = useMemo(() => {
    const active = liveCampaigns.filter(
      (c) => normalizeCampaignStatus(c.status) === "Active"
    );
    return (active.length > 0 ? active : liveCampaigns).slice(0, 3);
  }, [liveCampaigns]);

  const handleExportCsv = () => {
    if (portfolioCommitments.length === 0) {
      toast("No commitments available to export yet.");
      return;
    }
    const headers = [
      "Commitment ID",
      "Campaign",
      "Sector",
      "Amount (INR)",
      "Status",
      "Date",
      "AIF Reference",
    ];
    const rows = portfolioCommitments.map((c) => [
      c._id,
      c.campaign?.startup?.brand_name || c.campaign?.title || c.campaign_id,
      c.campaign?.startup?.sector || "Startup",
      String(c.amount_committed),
      formatInvestorStatusLabel(c.status),
      formatDisplayDate(c.commitment_date || c.created_at),
      c.aif_reference || c.mock_aif_ref || "",
    ]);
    const csvContent = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "growmore-investor-portfolio.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Portfolio report exported.");
  };

  const handleToggleWatchlist = (campaignId: string) => {
    const added = toggleWatchlist(campaignId);
    toast.success(added ? "Added to your watchlist" : "Removed from watchlist");
  };

  const firstName = (investorProfile?.full_name || investorUser?.name || "Investor")
    .trim()
    .split(" ")[0];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#172B4D] tracking-tight">
            Investor Overview
          </h1>
          <p className="text-[13.5px] text-[#6B778C] mt-1">
            Welcome back, {firstName}. Discover promising startups and track your investment activity.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCE3EF] bg-white text-[13px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD] transition-colors shadow-2xs"
          >
            <Download className="h-4 w-4 text-[#5E6C84]" />
            <span>Export report</span>
          </button>
          <Link
            href="/investor/explore"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#3563E9] hover:bg-[#2851C8] text-white text-[13px] font-semibold transition-colors shadow-[0_6px_16px_rgba(53,99,233,0.24)]"
          >
            <Plus className="h-4 w-4" />
            <span>Explore startups</span>
          </Link>
        </div>
      </div>

      {errorMessage && (
        <ErrorBanner message={errorMessage} onRetry={refreshInvestorDashboard} />
      )}

      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <DashboardStatCard
          title="Total invested"
          value={formatInrCurrency(dashboardSummary.totalCommittedAmount)}
          subtitle={`Across ${dashboardSummary.totalCommitments} commitments`}
          icon={Wallet}
          tone="blue"
          loading={loading}
          href="/investor/portfolio"
        />
        <DashboardStatCard
          title="Active commitments"
          value={dashboardSummary.totalCommitments}
          subtitle={`${dashboardSummary.acceptedOrAllocatedCommitments} confirmed or allocated`}
          icon={TrendingUp}
          tone="purple"
          loading={loading}
          href="/investor/commitments"
        />
        <DashboardStatCard
          title="Startups supported"
          value={dashboardSummary.startupsInvestedCount}
          subtitle={
            dashboardSummary.startupsInvestedCount > 0
              ? "Distinct portfolio companies"
              : "Explore live raises to begin"
          }
          icon={Building2}
          tone="green"
          loading={loading}
          href="/investor/portfolio"
        />
        <DashboardStatCard
          title="Pending commitments"
          value={formatInrCurrency(pendingAmount)}
          subtitle={`${dashboardSummary.pendingCommitments} awaiting confirmation`}
          icon={Clock}
          tone="amber"
          loading={loading}
          href="/investor/commitments"
        />
      </div>

      {/* Main Analytics Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8">
          <PortfolioLineChart
            title="Portfolio overview"
            subtitle="Your cumulative commitments at a glance"
            headlineValue={dashboardSummary.totalCommittedAmount}
            headlineMeta="total committed capital"
            seriesLabel="Committed capital (INR)"
            points={chartPoints}
            timeframes={TIMEFRAME_OPTIONS}
            activeTimeframe={timeframe}
            onTimeframeChange={setTimeframe}
            loading={loading}
            emptyTitle="No portfolio timeline yet"
            emptyDescription="Make your first simulated investment commitment on a live startup campaign to visualize portfolio growth."
          />
        </div>

        <div className="xl:col-span-4">
          <PortfolioAllocationDonut
            title="Portfolio allocation"
            subtitle="Investment by sector"
            centerPrimary={dashboardSummary.startupsInvestedCount}
            centerSecondary="startups"
            segments={allocationSegments}
            footerLinkHref="/investor/portfolio"
            footerLinkLabel="View portfolio"
            loading={loading}
            emptyTitle="No sector allocation yet"
            emptyDescription="Sector percentages update automatically once you commit to a startup."
          />
        </div>
      </div>

      {/* Recent Activity & Quick Actions */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-white rounded-[18px] border border-[#E9EDF4] p-6 shadow-[0_2px_10px_rgba(23,43,77,0.03)]">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#F1F4F9]">
            <div>
              <h3 className="text-[16px] font-bold text-[#172B4D]">Recent activity</h3>
              <p className="text-[12.5px] text-[#8993A4] mt-0.5">
                Your latest portfolio updates
              </p>
            </div>
            <Link
              href="/investor/commitments"
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#3563E9] hover:text-[#2851C8]"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3].map((idx) => (
                <div key={idx} className="h-14 rounded-xl bg-[#F5F7FC] animate-pulse" />
              ))}
            </div>
          ) : recentActivities.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-[14px] font-semibold text-[#172B4D]">
                No recent portfolio activity
              </p>
              <p className="text-[12.5px] text-[#8993A4] mt-1">
                Explore live startup campaigns to place your first commitment.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F1F4F9] mt-2">
              {recentActivities.slice(0, 5).map((activity) => (
                <div
                  key={activity.id}
                  className="py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-xl bg-[#EEF3FF] text-[#3563E9] font-bold text-[13px] flex items-center justify-center shrink-0">
                      {activity.title.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold text-[#172B4D] truncate">
                        {activity.title}
                      </p>
                      <p className="text-[12px] text-[#8993A4] truncate">
                        {activity.description}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 flex flex-col items-end gap-1">
                    {activity.statusLabel && <StatusBadge status={activity.statusLabel} />}
                    <span className="text-[11.5px] text-[#8993A4]">
                      {formatDisplayDate(activity.timestamp)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="xl:col-span-5 bg-white rounded-[18px] border border-[#E9EDF4] p-6 shadow-[0_2px_10px_rgba(23,43,77,0.03)]">
          <div className="pb-4 border-b border-[#F1F4F9]">
            <h3 className="text-[16px] font-bold text-[#172B4D]">Quick actions</h3>
            <p className="text-[12.5px] text-[#8993A4] mt-0.5">
              Pick up where you left off
            </p>
          </div>

          <div className="mt-3 divide-y divide-[#F1F4F9]">
            {[
              {
                href: "/investor/explore",
                icon: Compass,
                title: "Explore startups",
                subtitle: `${liveCampaigns.length} live fundraising opportunities`,
              },
              {
                href: "/investor/watchlist",
                icon: Bookmark,
                title: "View your watchlist",
                subtitle: `${watchlistIds.length} saved opportunities`,
              },
              {
                href: "/investor/commitments",
                icon: FileCheck2,
                title: "Review commitments",
                subtitle: "Track your investment activity",
              },
              {
                href: "/investor/transactions",
                icon: Wallet,
                title: "Transactions & documents",
                subtitle: "Inspect ledger references and pitch decks",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="py-3.5 flex items-center justify-between gap-3 group hover:bg-[#FAFBFD] -mx-2 px-2 rounded-xl transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-xl bg-[#F5F7FC] text-[#3563E9] flex items-center justify-center shrink-0 group-hover:bg-[#EEF3FF] transition-colors">
                      <Icon className="h-4.5 w-4.5" strokeWidth={2} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold text-[#172B4D] truncate">
                        {item.title}
                      </p>
                      <p className="text-[12px] text-[#8993A4] truncate">{item.subtitle}</p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#9AA5B8] group-hover:text-[#3563E9] group-hover:translate-x-0.5 transition-all shrink-0" />
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* Discover Your Next Opportunity */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-[18px] font-bold text-[#172B4D]">
              Discover your next opportunity
            </h2>
            <p className="text-[13px] text-[#8993A4] mt-0.5">
              Promising founders raising right now
            </p>
          </div>
          <Link
            href="/investor/explore"
            className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#3563E9] hover:text-[#2851C8]"
          >
            <span>Explore all</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-[340px] rounded-[18px] bg-white border border-[#E9EDF4] animate-pulse"
              />
            ))}
          </div>
        ) : featuredCampaigns.length === 0 ? (
          <EmptyStateCard
            icon={Compass}
            title="No live startup campaigns yet"
            description="When approved founders launch fundraising campaigns, they will appear here automatically."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {featuredCampaigns.map((campaign, idx) => (
              <CampaignShowcaseCard
                key={campaign._id}
                campaign={campaign}
                index={idx}
                isSaved={watchlistIds.includes(campaign._id)}
                onToggleSave={handleToggleWatchlist}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

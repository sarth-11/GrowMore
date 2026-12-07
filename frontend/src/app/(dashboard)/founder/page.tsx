"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Clock,
  Download,
  FileCheck2,
  Megaphone,
  Plus,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import toast from "react-hot-toast";

import {
  EmptyStateCard,
  ErrorBanner,
  StatusBadge,
} from "@/components/dashboard/CommonStates";
import { DashboardStatCard } from "@/components/dashboard/DashboardStatCard";
import {
  ChartDataPoint,
  PortfolioLineChart,
} from "@/components/dashboard/PortfolioLineChart";
import { useFounderWorkspace } from "@/contexts/FounderWorkspaceContext";
import {
  calculateFundingProgress,
  formatDisplayDate,
  formatInrCurrency,
} from "@/lib/utils";
import {
  normalizeCampaignStatus,
  resolveCampaignGoal,
  resolveCampaignRaised,
} from "@/services/campaigns/campaignService";
import { formatFounderCommitmentStatus } from "@/services/founder/founderDashboardService";

const TIMEFRAME_OPTIONS = [
  { key: "1m", label: "1m" },
  { key: "3m", label: "3m" },
  { key: "6m", label: "6m" },
  { key: "1y", label: "1y" },
  { key: "all", label: "All" },
];

export default function FounderOverviewPage() {
  const {
    founderUser,
    startupProfile,
    campaignList,
    commitmentList,
    dashboardSummary,
    recentActivities,
    loading,
    errorMessage,
    refreshFounderDashboard,
  } = useFounderWorkspace();

  const [timeframe, setTimeframe] = useState("6m");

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

    const sorted = [...commitmentList]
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
    let running = 0;
    return sorted.map((c) => {
      running += Number(c.amount_committed || 0);
      return {
        label: formatDisplayDate(c.commitment_date || c.created_at),
        value: running,
        detail: `Investor #${c.investor_id.slice(-4)} (+${formatInrCurrency(c.amount_committed)})`,
      };
    });
  }, [commitmentList, timeframe]);

  const handleExportReport = () => {
    if (commitmentList.length === 0) {
      toast("No investor commitments available to export yet.");
      return;
    }
    const headers = ["Commitment ID", "Investor ID", "Amount (INR)", "Status", "Date"];
    const rows = commitmentList.map((c) => [
      c._id,
      c.investor_id,
      String(c.amount_committed),
      formatFounderCommitmentStatus(c.status),
      formatDisplayDate(c.commitment_date || c.created_at),
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "growmore-founder-commitments.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Fundraising report downloaded.");
  };

  const firstName = (founderUser?.name || "Founder").trim().split(" ")[0];

  return (
    <div className="space-y-6">
      {/* Header matching Screenshots 7 & 14 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#172B4D] tracking-tight">
            Good morning, {firstName}
          </h1>
          <p className="text-[13.5px] text-[#6B778C] mt-1">
            {startupProfile
              ? `Managing fundraising and investor commitments for ${startupProfile.brand_name}.`
              : "Register your startup profile and launch your fundraising round on GrowMore."}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleExportReport}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCE3EF] bg-white text-[13px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD] transition-colors shadow-2xs"
          >
            <Download className="h-4 w-4 text-[#5E6C84]" />
            <span>Export report</span>
          </button>
          <Link
            href="/founder/campaigns/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#3563E9] hover:bg-[#2851C8] text-white text-[13px] font-semibold transition-colors shadow-[0_6px_16px_rgba(53,99,233,0.24)]"
          >
            <Plus className="h-4 w-4" />
            <span>Create campaign</span>
          </Link>
        </div>
      </div>

      {errorMessage && (
        <ErrorBanner message={errorMessage} onRetry={refreshFounderDashboard} />
      )}

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <DashboardStatCard
          title="Total raised"
          value={formatInrCurrency(dashboardSummary.totalCommittedAmount)}
          subtitle={`From ${dashboardSummary.totalCommitments} commitments`}
          icon={Wallet}
          tone="blue"
          loading={loading}
          href="/founder/commitments"
        />
        <DashboardStatCard
          title="Active campaigns"
          value={dashboardSummary.activeCampaigns}
          subtitle={`${campaignList.length} total campaigns`}
          icon={Megaphone}
          tone="purple"
          loading={loading}
          href="/founder/campaigns"
        />
        <DashboardStatCard
          title="Investor commitments"
          value={dashboardSummary.totalCommitments}
          subtitle={`${dashboardSummary.acceptedOrAllocatedCommitments} confirmed`}
          icon={Users}
          tone="green"
          loading={loading}
          href="/founder/investors"
        />
        <DashboardStatCard
          title="Pending review"
          value={dashboardSummary.pendingCommitments}
          subtitle={
            startupProfile?.verification_status
              ? `Startup: ${startupProfile.verification_status}`
              : "Setup startup profile"
          }
          icon={Clock}
          tone="amber"
          loading={loading}
          href="/founder/commitments"
        />
      </div>

      {/* Funding Chart & Campaign Performance */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8">
          <PortfolioLineChart
            title="Funding overview"
            subtitle="Capital committed across your raises"
            headlineValue={dashboardSummary.totalCommittedAmount}
            headlineMeta="total committed capital"
            seriesLabel="Committed capital (INR)"
            points={chartPoints}
            timeframes={TIMEFRAME_OPTIONS}
            activeTimeframe={timeframe}
            onTimeframeChange={setTimeframe}
            loading={loading}
            emptyTitle="No investor commitments charted yet"
            emptyDescription="Once investors commit to your live fundraising campaigns, cumulative inflows appear here."
          />
        </div>

        <div className="xl:col-span-4 bg-white rounded-[18px] border border-[#E9EDF4] p-6 shadow-[0_2px_10px_rgba(23,43,77,0.03)] flex flex-col justify-between">
          <div>
            <div className="pb-4 border-b border-[#F1F4F9]">
              <h3 className="text-[16px] font-bold text-[#172B4D]">
                Campaign performance
              </h3>
              <p className="text-[12.5px] text-[#8993A4] mt-0.5">
                Progress against fundraising goals
              </p>
            </div>

            {loading ? (
              <div className="mt-4 space-y-4">
                {[1, 2].map((i) => (
                  <div key={i} className="h-16 rounded-xl bg-[#F5F7FC] animate-pulse" />
                ))}
              </div>
            ) : campaignList.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-[14px] font-semibold text-[#172B4D]">
                  No campaigns launched yet
                </p>
                <p className="text-[12.5px] text-[#8993A4] mt-1">
                  Launch a campaign to start tracking raise velocity.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {campaignList.slice(0, 4).map((cmp) => {
                  const goal = resolveCampaignGoal(cmp);
                  const raised = resolveCampaignRaised(cmp);
                  const pct = calculateFundingProgress(raised, goal);
                  const status = normalizeCampaignStatus(cmp.status);
                  return (
                    <div key={cmp._id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13.5px] font-semibold text-[#172B4D] truncate">
                          {cmp.title || startupProfile?.brand_name || "Fundraising Round"}
                        </span>
                        <StatusBadge status={status} />
                      </div>
                      <div className="flex items-center justify-between text-[12px] text-[#8993A4] tabular-nums">
                        <span>{formatInrCurrency(raised)} raised</span>
                        <span className="font-semibold text-[#3563E9]">
                          {pct.toFixed(0)}% of {formatInrCurrency(goal)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#EDF1F8] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#3563E9] to-[#7C6EEB]"
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-5 pt-3 border-t border-[#F1F4F9] text-center">
            <Link
              href="/founder/campaigns"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#3563E9] hover:text-[#2851C8]"
            >
              <span>Manage campaigns</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Activity & Quick Actions + Trust Card */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-white rounded-[18px] border border-[#E9EDF4] p-6 shadow-[0_2px_10px_rgba(23,43,77,0.03)]">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#F1F4F9]">
            <div>
              <h3 className="text-[16px] font-bold text-[#172B4D]">
                Recent investor activity
              </h3>
              <p className="text-[12.5px] text-[#8993A4] mt-0.5">
                Live updates across your startup, campaigns, and backers
              </p>
            </div>
            <Link
              href="/founder/commitments"
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#3563E9] hover:text-[#2851C8]"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 rounded-xl bg-[#F5F7FC] animate-pulse" />
              ))}
            </div>
          ) : recentActivities.length === 0 ? (
            <EmptyStateCard
              icon={FileCheck2}
              title="No activity recorded yet"
              description="Setup your startup and launch a campaign to track investor commitments here."
            />
          ) : (
            <div className="divide-y divide-[#F1F4F9] mt-2">
              {recentActivities.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-xl bg-[#EEF3FF] text-[#3563E9] font-bold text-[13px] flex items-center justify-center shrink-0">
                      {item.title.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold text-[#172B4D] truncate">
                        {item.title}
                      </p>
                      <p className="text-[12px] text-[#8993A4] truncate">
                        {item.description}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 flex flex-col items-end gap-1">
                    {item.statusLabel && <StatusBadge status={item.statusLabel} />}
                    <span className="text-[11.5px] text-[#8993A4]">
                      {formatDisplayDate(item.timestamp)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="xl:col-span-5 space-y-6">
          <div className="bg-white rounded-[18px] border border-[#E9EDF4] p-6 shadow-[0_2px_10px_rgba(23,43,77,0.03)]">
            <div className="pb-4 border-b border-[#F1F4F9]">
              <h3 className="text-[16px] font-bold text-[#172B4D]">Quick actions</h3>
              <p className="text-[12.5px] text-[#8993A4] mt-0.5">
                Common founder workflows
              </p>
            </div>
            <div className="mt-2 divide-y divide-[#F1F4F9]">
              {[
                {
                  href: "/founder/startup",
                  icon: Building2,
                  title: startupProfile ? "Update startup profile" : "Register your startup",
                  subtitle: startupProfile?.brand_name || "Add legal entity and traction details",
                },
                {
                  href: "/founder/campaigns/new",
                  icon: Plus,
                  title: "Create new campaign",
                  subtitle: "Launch a 5-step guided fundraising round",
                },
                {
                  href: "/founder/investors",
                  icon: Users,
                  title: "View investor roster",
                  subtitle: `${commitmentList.length} commitment records`,
                },
              ].map((action) => {
                const Icon = action.icon;
                return (
                  <Link
                    key={action.href}
                    href={action.href}
                    className="py-3.5 flex items-center justify-between gap-3 group hover:bg-[#FAFBFD] -mx-2 px-2 rounded-xl transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-10 w-10 rounded-xl bg-[#F5F7FC] text-[#3563E9] flex items-center justify-center shrink-0 group-hover:bg-[#EEF3FF]">
                        <Icon className="h-4.5 w-4.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-semibold text-[#172B4D] truncate">
                          {action.title}
                        </p>
                        <p className="text-[12px] text-[#8993A4] truncate">
                          {action.subtitle}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#9AA5B8] group-hover:text-[#3563E9] shrink-0" />
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Your trust matters card matching Screenshot 14 */}
          <div className="rounded-[18px] bg-gradient-to-br from-[#EEF3FF] via-[#F5F8FF] to-white border border-[#DCE5FB] p-6">
            <div className="flex items-start gap-3.5">
              <div className="h-10 w-10 rounded-xl bg-[#3563E9] text-white flex items-center justify-center shrink-0 shadow-[0_6px_14px_rgba(53,99,233,0.28)]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-[15px] font-bold text-[#172B4D]">
                  Your trust matters
                </h4>
                <p className="text-[12.5px] text-[#5E6C84] mt-1 leading-relaxed">
                  Keeping your startup revenue, pitch deck, and compliance details current helps investors complete due diligence faster.
                </p>
                <Link
                  href="/founder/documents"
                  className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#3563E9] mt-3 hover:text-[#2851C8]"
                >
                  <span>Review startup documents</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

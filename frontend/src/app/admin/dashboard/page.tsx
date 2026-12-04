"use client";

import {
  AlertCircle,
  Briefcase,
  Building2,
  IndianRupee,
  Megaphone,
  Radio,
  RefreshCw,
  Users,
} from "lucide-react";

import CampaignStatusOverview from "@/components/admin/dashboard/CampaignStatusOverview";
import DashboardWelcome from "@/components/admin/dashboard/DashboardWelcome";
import InvestmentStatusOverview from "@/components/admin/dashboard/InvestmentStatusOverview";
import MockAifOverview from "@/components/admin/dashboard/MockAifOverview";
import RecentAdminActivities from "@/components/admin/dashboard/RecentAdminActivities";
import DashboardMetricCard from "@/components/shared/DashboardMetricCard";
import Button from "@/components/ui/Button";
import { useAdminDashboard } from "@/hooks/useAdminDashboard";
import { formatCommitmentAmount } from "@/services/admin/adminDashboardService";

export default function AdminDashboardPage() {
  const {
    dashboardSummary,
    summaryLoading,
    summaryError,
    recentActivities,
    activitiesLoading,
    activitiesError,
    reloadSummary,
    reloadActivities,
    refreshDashboard,
  } = useAdminDashboard();

  const userBreakdownSubtitle = dashboardSummary
    ? `${dashboardSummary.users.investors} investors · ${dashboardSummary.users.startups} founders · ${dashboardSummary.users.admins} admins`
    : undefined;

  return (
    <div className="space-y-6">
      <DashboardWelcome
        loading={summaryLoading || activitiesLoading}
        onRefresh={refreshDashboard}
      />

      {summaryError ? (
        <div className="rounded-xl border border-rose-200 bg-white p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <AlertCircle className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Unable to load platform summary
                </h2>
                <p className="mt-1 text-xs text-slate-600">{summaryError}</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void reloadSummary()}
              className="gap-1.5 shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        </div>
      ) : (
        <>
          <section
            aria-label="Platform key metrics"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            <DashboardMetricCard
              title="Total Users"
              value={dashboardSummary ? dashboardSummary.users.total.toLocaleString("en-IN") : "--"}
              subtitle={userBreakdownSubtitle}
              icon={Users}
              href="/admin/users"
              loading={summaryLoading}
            />
            <DashboardMetricCard
              title="Total Startups"
              value={
                dashboardSummary ? dashboardSummary.startups.total.toLocaleString("en-IN") : "--"
              }
              subtitle="Registered startup profiles"
              icon={Building2}
              href="/admin/startups"
              loading={summaryLoading}
            />
            <DashboardMetricCard
              title="Total Campaigns"
              value={
                dashboardSummary ? dashboardSummary.campaigns.total.toLocaleString("en-IN") : "--"
              }
              subtitle={
                dashboardSummary
                  ? `${dashboardSummary.campaigns.draft} draft · ${dashboardSummary.campaigns.closed} closed`
                  : undefined
              }
              icon={Megaphone}
              href="/admin/campaigns"
              loading={summaryLoading}
            />
            <DashboardMetricCard
              title="Active Campaigns"
              value={
                dashboardSummary ? dashboardSummary.campaigns.active.toLocaleString("en-IN") : "--"
              }
              subtitle="Currently live on GrowMore"
              icon={Radio}
              href="/admin/campaigns?status=Active"
              loading={summaryLoading}
            />
            <DashboardMetricCard
              title="Investment Commitments"
              value={
                dashboardSummary
                  ? dashboardSummary.investments.total_commitments.toLocaleString("en-IN")
                  : "--"
              }
              subtitle="Simulated commitment records"
              icon={Briefcase}
              href="/admin/investments"
              loading={summaryLoading}
            />
            <DashboardMetricCard
              title="Commitment Amount"
              value={
                dashboardSummary
                  ? formatCommitmentAmount(dashboardSummary.investments.total_committed_amount)
                  : "--"
              }
              subtitle="Simulated INR volume"
              icon={IndianRupee}
              href="/admin/investments"
              loading={summaryLoading}
            />
          </section>

          <section
            aria-label="Platform operational overviews"
            className="grid grid-cols-1 gap-5 lg:grid-cols-3"
          >
            <CampaignStatusOverview
              campaigns={dashboardSummary?.campaigns ?? null}
              loading={summaryLoading}
            />
            <InvestmentStatusOverview
              investments={dashboardSummary?.investments ?? null}
              loading={summaryLoading}
            />
            <MockAifOverview
              mockAif={dashboardSummary?.mock_aif ?? null}
              loading={summaryLoading}
            />
          </section>
        </>
      )}

      <RecentAdminActivities
        activities={recentActivities}
        loading={activitiesLoading}
        errorMessage={activitiesError}
        onRetry={() => void reloadActivities()}
      />
    </div>
  );
}

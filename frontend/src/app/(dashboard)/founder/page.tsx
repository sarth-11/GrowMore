"use client";

import {
  AlertCircle,
  Briefcase,
  Building2,
  FileEdit,
  IndianRupee,
  Lock,
  Radio,
  RefreshCw,
} from "lucide-react";

import FounderCampaignOverview from "@/components/founder/FounderCampaignOverview";
import FounderInvestmentOverview from "@/components/founder/FounderInvestmentOverview";
import FounderRecentActivities from "@/components/founder/FounderRecentActivities";
import FounderStartupOverview from "@/components/founder/FounderStartupOverview";
import DashboardMetricCard from "@/components/shared/DashboardMetricCard";
import Button from "@/components/ui/Button";
import { useFounderDashboard } from "@/hooks/useFounderDashboard";
import { formatInrCurrency } from "@/lib/utils";

export default function FounderDashboardPage() {
  const {
    hydrated,
    authorized,
    founderUser,
    startupProfile,
    campaignList,
    commitmentList,
    dashboardSummary,
    recentActivities,
    loading,
    errorMessage,
    refreshFounderDashboard,
    setStartupProfile,
  } = useFounderDashboard();

  if (!hydrated || !authorized) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <p className="text-xs font-medium text-slate-500">Verifying founder session...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Welcome back, {founderUser?.name || "Founder"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your registered startup, fundraising campaigns, and simulated investor commitments.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={loading}
          onClick={() => void refreshFounderDashboard()}
          className="gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {errorMessage ? (
        <div className="rounded-xl border border-rose-200 bg-white p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Unable to load founder dashboard
                </h2>
                <p className="mt-1 text-xs text-slate-600">{errorMessage}</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refreshFounderDashboard()}
            >
              Retry
            </Button>
          </div>
        </div>
      ) : (
        <>
          <section aria-label="Founder key metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <DashboardMetricCard
              title="Total Startups"
              value={dashboardSummary.totalStartups}
              subtitle={startupProfile ? startupProfile.brand_name : "No startup registered"}
              icon={Building2}
              loading={loading}
            />
            <DashboardMetricCard
              title="Active Campaigns"
              value={dashboardSummary.activeCampaigns}
              subtitle="Currently accepting commitments"
              icon={Radio}
              loading={loading}
            />
            <DashboardMetricCard
              title="Draft Campaigns"
              value={dashboardSummary.draftCampaigns}
              subtitle="Pending launch or review"
              icon={FileEdit}
              loading={loading}
            />
            <DashboardMetricCard
              title="Closed Campaigns"
              value={dashboardSummary.closedCampaigns}
              subtitle="Completed or closed rounds"
              icon={Lock}
              loading={loading}
            />
            <DashboardMetricCard
              title="Total Investment Commitments"
              value={dashboardSummary.totalCommitments}
              subtitle="Simulated commitment records"
              icon={Briefcase}
              loading={loading}
            />
            <DashboardMetricCard
              title="Total Amount Committed"
              value={formatInrCurrency(dashboardSummary.totalCommittedAmount)}
              subtitle="Simulated INR commitments"
              icon={IndianRupee}
              loading={loading}
            />
          </section>

          <FounderStartupOverview
            founderUser={founderUser}
            startupProfile={startupProfile}
            loading={loading}
            onStartupSaved={(savedStartup) => setStartupProfile(savedStartup)}
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <FounderCampaignOverview
              startupProfile={startupProfile}
              campaignList={campaignList}
              commitmentList={commitmentList}
              loading={loading}
              onCampaignsUpdated={refreshFounderDashboard}
            />
            <FounderInvestmentOverview
              dashboardSummary={dashboardSummary}
              commitmentList={commitmentList}
              loading={loading}
            />
          </div>

          <FounderRecentActivities
            recentActivities={recentActivities}
            loading={loading}
          />
        </>
      )}
    </div>
  );
}

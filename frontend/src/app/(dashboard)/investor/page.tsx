"use client";

import {
  AlertCircle,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  IndianRupee,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import InvestorCommitmentsOverview from "@/components/investor/InvestorCommitmentsOverview";
import InvestorExploreCampaigns from "@/components/investor/InvestorExploreCampaigns";
import InvestorProfileOverview from "@/components/investor/InvestorProfileOverview";
import InvestorRecentActivities from "@/components/investor/InvestorRecentActivities";
import DashboardMetricCard from "@/components/shared/DashboardMetricCard";
import Button from "@/components/ui/Button";
import { useInvestorDashboard } from "@/hooks/useInvestorDashboard";
import { formatInrCurrency } from "@/lib/utils";

export default function InvestorDashboardPage() {
  const {
    hydrated,
    authorized,
    investorUser,
    investorProfile,
    portfolioCommitments,
    liveCampaigns,
    dashboardSummary,
    recentActivities,
    loading,
    errorMessage,
    refreshInvestorDashboard,
    setInvestorProfile,
  } = useInvestorDashboard();

  if (!hydrated || !authorized) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <p className="text-xs font-medium text-slate-500">Verifying investor session...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Welcome back, {investorUser?.name || "Investor"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track your KYC status, explore live startup rounds, and monitor simulated commitments.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={loading}
          onClick={() => void refreshInvestorDashboard()}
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
                  Unable to load investor dashboard
                </h2>
                <p className="mt-1 text-xs text-slate-600">{errorMessage}</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refreshInvestorDashboard()}
            >
              Retry
            </Button>
          </div>
        </div>
      ) : (
        <>
          <section aria-label="Investor key metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <DashboardMetricCard
              title="Total Investment Commitments"
              value={dashboardSummary.totalCommitments}
              subtitle="Simulated commitment records"
              icon={Briefcase}
              loading={loading}
            />
            <DashboardMetricCard
              title="Pending Commitments"
              value={dashboardSummary.pendingCommitments}
              subtitle="Awaiting handoff or review"
              icon={Clock}
              loading={loading}
            />
            <DashboardMetricCard
              title="Accepted / Allocated Commitments"
              value={dashboardSummary.acceptedOrAllocatedCommitments}
              subtitle="Validated or AIF referenced"
              icon={CheckCircle2}
              loading={loading}
            />
            <DashboardMetricCard
              title="Total Amount Committed"
              value={formatInrCurrency(dashboardSummary.totalCommittedAmount)}
              subtitle="Simulated INR commitments"
              icon={IndianRupee}
              loading={loading}
            />
            <DashboardMetricCard
              title="Startups Invested In"
              value={dashboardSummary.startupsInvestedCount}
              subtitle="Unique ventures backed"
              icon={Building2}
              loading={loading}
            />
            <DashboardMetricCard
              title="Verification / KYC Status"
              value={dashboardSummary.kycStatus}
              subtitle={`Profile: ${dashboardSummary.profileCompletionLabel}`}
              icon={ShieldCheck}
              loading={loading}
            />
          </section>

          <InvestorProfileOverview
            investorUser={investorUser}
            investorProfile={investorProfile}
            loading={loading}
            onProfileSaved={(savedProfile) => setInvestorProfile(savedProfile)}
          />

          <InvestorExploreCampaigns
            liveCampaigns={liveCampaigns}
            loading={loading}
          />

          <InvestorCommitmentsOverview
            portfolioCommitments={portfolioCommitments}
            loading={loading}
          />

          <InvestorRecentActivities
            recentActivities={recentActivities}
            loading={loading}
          />
        </>
      )}
    </div>
  );
}

"use client";

import React from "react";
import { ShieldCheck } from "lucide-react";

import { ErrorBanner, StatusBadge } from "@/components/dashboard/CommonStates";
import InvestorProfileOverview from "@/components/investor/InvestorProfileOverview";
import { useInvestorWorkspace } from "@/contexts/InvestorWorkspaceContext";

export default function InvestorProfilePage() {
  const {
    investorUser,
    investorProfile,
    loading,
    errorMessage,
    refreshInvestorDashboard,
    setInvestorProfile,
  } = useInvestorWorkspace();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-bold text-[#172B4D] tracking-tight">
            Profile / Settings
          </h1>
          <p className="text-[13.5px] text-[#6B778C] mt-1">
            Manage your accredited/individual investor suitability details and verification preferences.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#E9EDF4] self-start sm:self-auto">
          <ShieldCheck className="h-4 w-4 text-[#36A58A]" />
          <span className="text-[12.5px] font-semibold text-[#5E6C84]">KYC:</span>
          <StatusBadge status={investorUser?.kyc_status || "approved"} />
        </div>
      </div>

      {errorMessage && (
        <ErrorBanner message={errorMessage} onRetry={refreshInvestorDashboard} />
      )}

      <InvestorProfileOverview
        investorUser={investorUser}
        investorProfile={investorProfile}
        loading={loading}
        onProfileSaved={setInvestorProfile}
      />
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { useAuthHydrated } from "@/hooks/useAuthHydrated";
import { getApiErrorMessage } from "@/lib/api";
import { fetchLiveCampaigns } from "@/services/campaigns/campaignService";
import {
  buildInvestorActivities,
  buildInvestorDashboardSummary,
  fetchInvestorPortfolio,
  fetchInvestorProfile,
} from "@/services/investor/investorDashboardService";
import { useAuthStore } from "@/store/authStore";
import type {
  CampaignDetails,
  InvestmentCommitment,
  InvestorActivityItem,
  InvestorDashboardSummary,
  InvestorProfile,
  User,
} from "@/types";

export interface UseInvestorDashboardResult {
  hydrated: boolean;
  authorized: boolean;
  investorUser: User | null;
  investorProfile: InvestorProfile | null;
  portfolioCommitments: InvestmentCommitment[];
  liveCampaigns: CampaignDetails[];
  dashboardSummary: InvestorDashboardSummary;
  recentActivities: InvestorActivityItem[];
  loading: boolean;
  errorMessage: string | null;
  refreshInvestorDashboard: () => Promise<void>;
  setInvestorProfile: (profile: InvestorProfile | null) => void;
}

export function useInvestorDashboard(): UseInvestorDashboardResult {
  const router = useRouter();
  const hydrated = useAuthHydrated();
  const investorUser = useAuthStore((state) => state.user);
  const authToken = useAuthStore((state) => state.token);
  const clearAuth = useAuthStore((state) => state.clearAuth);

  const [investorProfile, setInvestorProfile] = useState<InvestorProfile | null>(null);
  const [portfolioCommitments, setPortfolioCommitments] = useState<InvestmentCommitment[]>([]);
  const [liveCampaigns, setLiveCampaigns] = useState<CampaignDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isKycApproved =
    investorUser?.kyc_status === "approved" ||
    (!investorUser?.kyc_status &&
      (investorUser as { investor_type?: string } | null)?.investor_type !== "individual");

  const authorized = Boolean(
    hydrated && authToken && investorUser?.role === "investor" && isKycApproved
  );

  const refreshInvestorDashboard = useCallback(async () => {
    if (!hydrated || !authToken || investorUser?.role !== "investor" || !isKycApproved) {
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    try {
      const [profileData, portfolioData, campaignsData] = await Promise.all([
        fetchInvestorProfile(),
        fetchInvestorPortfolio(),
        fetchLiveCampaigns(),
      ]);
      setInvestorProfile(profileData);
      setPortfolioCommitments(portfolioData);
      setLiveCampaigns(campaignsData);
    } catch (err: unknown) {
      setErrorMessage(
        getApiErrorMessage(err, "Failed to load investor dashboard data. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  }, [authToken, hydrated, investorUser?.role, isKycApproved]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    if (!authToken || !investorUser) {
      router.replace("/login?redirect=/investor");
      return;
    }
    if (investorUser.role !== "investor") {
      router.replace(investorUser.role === "founder" ? "/founder" : "/admin/dashboard");
      return;
    }
    if (!isKycApproved) {
      clearAuth();
      router.replace("/login?error=" + encodeURIComponent("Administrator approval is required before accessing the investor dashboard."));
      return;
    }
    void refreshInvestorDashboard();
  }, [authToken, clearAuth, hydrated, investorUser, isKycApproved, refreshInvestorDashboard, router]);

  const dashboardSummary = useMemo(
    () => buildInvestorDashboardSummary(investorUser, investorProfile, portfolioCommitments),
    [investorUser, investorProfile, portfolioCommitments]
  );

  const recentActivities = useMemo(
    () => buildInvestorActivities(investorProfile, portfolioCommitments),
    [investorProfile, portfolioCommitments]
  );

  return {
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
  };
}

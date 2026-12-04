"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { useAuthHydrated } from "@/hooks/useAuthHydrated";
import { getApiErrorMessage } from "@/lib/api";
import {
  buildFounderActivities,
  buildFounderDashboardSummary,
  fetchFounderCampaigns,
  fetchFounderCommitments,
  fetchFounderStartup,
} from "@/services/founder/founderDashboardService";
import { useAuthStore } from "@/store/authStore";
import type {
  CampaignDetails,
  FounderActivityItem,
  FounderDashboardSummary,
  InvestmentCommitment,
  StartupProfile,
  User,
} from "@/types";

export interface UseFounderDashboardResult {
  hydrated: boolean;
  authorized: boolean;
  founderUser: User | null;
  startupProfile: StartupProfile | null;
  campaignList: CampaignDetails[];
  commitmentList: InvestmentCommitment[];
  dashboardSummary: FounderDashboardSummary;
  recentActivities: FounderActivityItem[];
  loading: boolean;
  errorMessage: string | null;
  refreshFounderDashboard: () => Promise<void>;
  setStartupProfile: (startup: StartupProfile | null) => void;
  setCampaignList: React.Dispatch<React.SetStateAction<CampaignDetails[]>>;
}

export function useFounderDashboard(): UseFounderDashboardResult {
  const router = useRouter();
  const hydrated = useAuthHydrated();
  const founderUser = useAuthStore((state) => state.user);
  const authToken = useAuthStore((state) => state.token);

  const [startupProfile, setStartupProfile] = useState<StartupProfile | null>(null);
  const [campaignList, setCampaignList] = useState<CampaignDetails[]>([]);
  const [commitmentList, setCommitmentList] = useState<InvestmentCommitment[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const authorized = Boolean(hydrated && authToken && founderUser?.role === "founder");

  const refreshFounderDashboard = useCallback(async () => {
    if (!hydrated || !authToken || founderUser?.role !== "founder") {
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    try {
      const [startupData, campaignsData, commitmentsData] = await Promise.all([
        fetchFounderStartup(),
        fetchFounderCampaigns(),
        fetchFounderCommitments(),
      ]);
      setStartupProfile(startupData);
      setCampaignList(campaignsData);
      setCommitmentList(commitmentsData);
    } catch (err: unknown) {
      setErrorMessage(
        getApiErrorMessage(err, "Failed to load founder dashboard data. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  }, [authToken, founderUser?.role, hydrated]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    if (!authToken || !founderUser) {
      router.replace("/login?redirect=/founder");
      return;
    }
    if (founderUser.role !== "founder") {
      router.replace(founderUser.role === "investor" ? "/investor" : "/admin/dashboard");
      return;
    }
    void refreshFounderDashboard();
  }, [authToken, founderUser, hydrated, refreshFounderDashboard, router]);

  const dashboardSummary = useMemo(
    () => buildFounderDashboardSummary(startupProfile, campaignList, commitmentList),
    [startupProfile, campaignList, commitmentList]
  );

  const recentActivities = useMemo(
    () => buildFounderActivities(startupProfile, campaignList, commitmentList),
    [startupProfile, campaignList, commitmentList]
  );

  return {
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
    setCampaignList,
  };
}

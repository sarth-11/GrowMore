import api from "@/lib/api";
import type { ApiResponse, CampaignDetails } from "@/types";

export function resolveCampaignGoal(campaign: CampaignDetails): number {
  return Number(campaign.funding_goal ?? campaign.target_amount ?? 0);
}

export function resolveCampaignRaised(campaign: CampaignDetails): number {
  return Number(campaign.amount_raised ?? campaign.raised_amount ?? 0);
}

export function resolveCampaignRemaining(campaign: CampaignDetails): number {
  if (typeof campaign.remaining_funding === "number") {
    return Math.max(0, campaign.remaining_funding);
  }
  return Math.max(0, resolveCampaignGoal(campaign) - resolveCampaignRaised(campaign));
}

export function resolveCampaignMinimumInvestment(campaign: CampaignDetails): number {
  return Number(campaign.minimum_investment ?? campaign.min_investment ?? 0);
}

export function resolveCampaignMaximumInvestment(campaign: CampaignDetails): number {
  const max = Number(campaign.maximum_investment ?? campaign.max_investment ?? 0);
  if (max > 0) return max;
  return resolveCampaignGoal(campaign);
}

export function resolveCampaignExistingShares(campaign: CampaignDetails): number {
  return Number(campaign.existing_shares ?? 100000);
}

export function resolveCampaignPreMoneyValuation(campaign: CampaignDetails): number {
  if (typeof campaign.pre_money_valuation === "number" && campaign.pre_money_valuation > 0) {
    return campaign.pre_money_valuation;
  }
  const goal = resolveCampaignGoal(campaign);
  const equity = Number(campaign.equity_offered ?? 0);
  if (goal > 0 && equity > 0) {
    const postMoney = (goal * 100) / equity;
    return Math.max(0, Math.round((postMoney - goal) * 100) / 100);
  }
  return 0;
}

export function resolveCampaignPostMoneyValuation(campaign: CampaignDetails): number {
  if (typeof campaign.post_money_valuation === "number" && campaign.post_money_valuation > 0) {
    return campaign.post_money_valuation;
  }
  return resolveCampaignPreMoneyValuation(campaign) + resolveCampaignGoal(campaign);
}

export function resolveCampaignDeadline(campaign: CampaignDetails): string {
  return campaign.end_date ?? campaign.deadline ?? "";
}

export function normalizeCampaignStatus(
  status: string
): "Active" | "Draft" | "Closed" | "Allocated" | "Cancelled" {
  const normalized = status.trim().toLowerCase();
  if (normalized === "active" || normalized === "live") {
    return "Active";
  }
  if (normalized === "allocated") {
    return "Allocated";
  }
  if (normalized === "cancelled") {
    return "Cancelled";
  }
  if (
    normalized === "closed" ||
    normalized === "funded" ||
    normalized === "allocation_pending"
  ) {
    return "Closed";
  }
  return "Draft";
}

export async function fetchLiveCampaigns(): Promise<CampaignDetails[]> {
  const response = await api.get<ApiResponse<CampaignDetails[]>>("/campaigns");
  return response.data?.data ?? [];
}

export async function fetchCampaignById(campaignId: string): Promise<CampaignDetails | null> {
  try {
    const response = await api.get<ApiResponse<CampaignDetails>>(`/campaigns/${campaignId}`);
    return response.data?.data ?? null;
  } catch (err: unknown) {
    const statusCode = (err as { response?: { status?: number } })?.response?.status;
    if (statusCode === 404) {
      return null;
    }
    throw err;
  }
}

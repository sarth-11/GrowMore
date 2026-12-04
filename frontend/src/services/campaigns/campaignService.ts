import api from "@/lib/api";
import type { ApiResponse, CampaignDetails } from "@/types";

export function resolveCampaignGoal(campaign: CampaignDetails): number {
  return Number(campaign.funding_goal ?? campaign.target_amount ?? 0);
}

export function resolveCampaignRaised(campaign: CampaignDetails): number {
  return Number(campaign.amount_raised ?? campaign.raised_amount ?? 0);
}

export function resolveCampaignMinimumInvestment(campaign: CampaignDetails): number {
  return Number(campaign.minimum_investment ?? campaign.min_investment ?? 0);
}

export function resolveCampaignDeadline(campaign: CampaignDetails): string {
  return campaign.end_date ?? campaign.deadline ?? "";
}

export function normalizeCampaignStatus(status: string): "Active" | "Draft" | "Closed" {
  const normalized = status.trim().toLowerCase();
  if (normalized === "active" || normalized === "live") {
    return "Active";
  }
  if (normalized === "closed" || normalized === "funded") {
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

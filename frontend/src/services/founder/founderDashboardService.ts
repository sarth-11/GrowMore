import api from "@/lib/api";
import { normalizeCampaignStatus } from "@/services/campaigns/campaignService";
import type {
  ApiResponse,
  CampaignDetails,
  FounderActivityItem,
  FounderCampaignCreatePayload,
  FounderDashboardSummary,
  FounderStartupCreatePayload,
  FounderStartupUpdatePayload,
  InvestmentCommitment,
  StartupProfile,
} from "@/types";

const PENDING_COMMITMENT_STATUSES = new Set([
  "pending",
  "pending_redirect",
]);

const ACCEPTED_OR_ALLOCATED_STATUSES = new Set([
  "validated",
  "sent_to_merchant_banker",
  "approved",
  "allocated",
  "recorded",
]);

export function formatFounderCommitmentStatus(status: string): string {
  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export async function fetchFounderStartup(): Promise<StartupProfile | null> {
  try {
    const response = await api.get<ApiResponse<StartupProfile>>("/founder/startup");
    return response.data?.data ?? null;
  } catch (err: unknown) {
    const statusCode = (err as { response?: { status?: number } })?.response?.status;
    if (statusCode === 404) {
      return null;
    }
    throw err;
  }
}

export async function createFounderStartup(
  payload: FounderStartupCreatePayload
): Promise<StartupProfile> {
  const response = await api.post<ApiResponse<StartupProfile>>("/founder/startup", payload);
  if (!response.data?.data) {
    throw new Error("Startup response payload was empty.");
  }
  return response.data.data;
}

export async function updateFounderStartup(
  payload: FounderStartupUpdatePayload
): Promise<StartupProfile> {
  const response = await api.patch<ApiResponse<StartupProfile>>("/founder/startup", payload);
  if (!response.data?.data) {
    throw new Error("Updated startup response payload was empty.");
  }
  return response.data.data;
}

export async function fetchFounderCampaigns(): Promise<CampaignDetails[]> {
  const response = await api.get<ApiResponse<CampaignDetails[]>>("/founder/campaigns");
  return response.data?.data ?? [];
}

export async function launchFounderCampaign(
  payload: FounderCampaignCreatePayload
): Promise<CampaignDetails> {
  const response = await api.post<ApiResponse<CampaignDetails>>("/founder/campaigns", payload);
  if (!response.data?.data) {
    throw new Error("Launched campaign payload was empty.");
  }
  return response.data.data;
}

export async function closeFounderCampaign(campaignId: string): Promise<CampaignDetails> {
  const response = await api.patch<ApiResponse<CampaignDetails>>(
    `/founder/campaigns/${campaignId}/close`
  );
  if (!response.data?.data) {
    throw new Error("Closed campaign payload was empty.");
  }
  return response.data.data;
}

export async function fetchFounderCommitments(): Promise<InvestmentCommitment[]> {
  const response = await api.get<ApiResponse<InvestmentCommitment[]>>("/founder/commitments");
  return response.data?.data ?? [];
}

export function buildFounderDashboardSummary(
  startup: StartupProfile | null,
  campaigns: CampaignDetails[],
  commitments: InvestmentCommitment[]
): FounderDashboardSummary {
  let activeCampaigns = 0;
  let draftCampaigns = 0;
  let closedCampaigns = 0;

  for (const campaign of campaigns) {
    const normalized = normalizeCampaignStatus(campaign.status);
    if (normalized === "Active") {
      activeCampaigns += 1;
    } else if (normalized === "Closed") {
      closedCampaigns += 1;
    } else {
      draftCampaigns += 1;
    }
  }

  let totalCommittedAmount = 0;
  let pendingCommitments = 0;
  let acceptedOrAllocatedCommitments = 0;
  let otherStatusCommitments = 0;
  const statusBreakdown: Record<string, number> = {};

  for (const commitment of commitments) {
    const amount = Number(commitment.amount_committed) || 0;
    totalCommittedAmount += amount;

    const rawStatus = commitment.status || "Unknown";
    statusBreakdown[rawStatus] = (statusBreakdown[rawStatus] ?? 0) + 1;

    const normalized = rawStatus.trim().toLowerCase();
    if (PENDING_COMMITMENT_STATUSES.has(normalized)) {
      pendingCommitments += 1;
    } else if (ACCEPTED_OR_ALLOCATED_STATUSES.has(normalized)) {
      acceptedOrAllocatedCommitments += 1;
    } else {
      otherStatusCommitments += 1;
    }
  }

  return {
    totalStartups: startup ? 1 : 0,
    activeCampaigns,
    draftCampaigns,
    closedCampaigns,
    totalCommitments: commitments.length,
    totalCommittedAmount,
    pendingCommitments,
    acceptedOrAllocatedCommitments,
    otherStatusCommitments,
    statusBreakdown,
  };
}

export function buildFounderActivities(
  startup: StartupProfile | null,
  campaigns: CampaignDetails[],
  commitments: InvestmentCommitment[]
): FounderActivityItem[] {
  const activities: FounderActivityItem[] = [];

  if (startup) {
    activities.push({
      id: `startup-${startup._id}`,
      title: `Startup Registered: ${startup.brand_name}`,
      description: `${startup.legal_name} · ${startup.custom_sector || startup.sector || "Sector unlisted"}`,
      category: "startup",
      timestamp: startup.created_at,
      statusLabel: startup.stage || undefined,
    });
  }

  for (const campaign of campaigns) {
    activities.push({
      id: `campaign-${campaign._id}`,
      title: `Campaign Created: ${campaign.title || "Fundraising Round"}`,
      description: `Equity offered: ${campaign.equity_offered}%`,
      category: "campaign",
      timestamp: campaign.created_at,
      statusLabel: normalizeCampaignStatus(campaign.status),
    });
  }

  for (const commitment of commitments) {
    activities.push({
      id: `commitment-${commitment._id}`,
      title: "Simulated Investment Commitment Received",
      description: `Amount: ₹${Number(commitment.amount_committed || 0).toLocaleString("en-IN")}`,
      category: "commitment",
      timestamp: commitment.commitment_date || commitment.created_at,
      statusLabel: formatFounderCommitmentStatus(commitment.status),
    });
  }

  return activities.sort(
    (first, second) => new Date(second.timestamp).getTime() - new Date(first.timestamp).getTime()
  );
}

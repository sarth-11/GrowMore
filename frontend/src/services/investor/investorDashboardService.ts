import api from "@/lib/api";
import type {
  ApiResponse,
  InvestmentCommitment,
  InvestorActivityItem,
  InvestorCommitmentPayload,
  InvestorDashboardSummary,
  InvestorProfile,
  InvestorProfileSavePayload,
  InvestorStartupHolding,
  User,
} from "@/types";

const PENDING_COMMITMENT_STATUSES = new Set([
  "pending",
  "pending_redirect",
  "payment_pending",
  "payment_initiated",
]);

const ACCEPTED_OR_ALLOCATED_STATUSES = new Set([
  "validated",
  "sent_to_merchant_banker",
  "payment_successful",
  "eligible_for_allocation",
  "approved",
  "allocated",
  "recorded",
]);

export function formatInvestorStatusLabel(status: string): string {
  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function isInvestorProfileComplete(profile: InvestorProfile | null): boolean {
  if (!profile) {
    return false;
  }
  if (typeof profile.completed === "boolean") {
    return profile.completed;
  }
  return Boolean(profile.full_name || profile.pan_number || profile.investor_type);
}

export async function fetchInvestorProfile(): Promise<InvestorProfile | null> {
  try {
    const response = await api.get<ApiResponse<InvestorProfile>>("/investor/profile");
    return response.data?.data ?? null;
  } catch (err: unknown) {
    const statusCode = (err as { response?: { status?: number } })?.response?.status;
    if (statusCode === 404) {
      return null;
    }
    throw err;
  }
}

export async function saveInvestorProfile(
  payload: InvestorProfileSavePayload
): Promise<InvestorProfile> {
  const response = await api.post<ApiResponse<InvestorProfile>>("/investor/profile", payload);
  if (!response.data?.data) {
    throw new Error("Investor profile payload was empty.");
  }
  return response.data.data;
}

export async function fetchInvestorPortfolio(): Promise<InvestmentCommitment[]> {
  const response = await api.get<ApiResponse<InvestmentCommitment[]>>("/investor/portfolio", {
    params: { _t: Date.now() },
  });
  return response.data?.data ?? [];
}

export async function fetchInvestorHoldings(): Promise<InvestorStartupHolding[]> {
  const response = await api.get<ApiResponse<InvestorStartupHolding[]>>("/investor/holdings", {
    params: { _t: Date.now() },
  });
  return response.data?.data ?? [];
}

export async function submitInvestmentCommitment(
  payload: InvestorCommitmentPayload
): Promise<InvestmentCommitment> {
  const response = await api.post<ApiResponse<InvestmentCommitment>>("/investor/commit", payload);
  if (!response.data?.data) {
    throw new Error("Commitment response payload was empty.");
  }
  return response.data.data;
}

export async function simulateInvestmentPayment(
  commitmentId: string,
  outcome: "success" | "fail" | "cancel",
  reason?: string
): Promise<InvestmentCommitment> {
  if (!commitmentId?.trim()) {
    throw new Error("Commitment ID is required for simulated payment.");
  }

  const response = await api.post<ApiResponse<InvestmentCommitment>>(
    `/investor/commitments/${commitmentId}/simulate-payment`,
    { outcome, reason }
  );
  if (!response.data?.data) {
    throw new Error("Simulated payment response payload was empty.");
  }
  return response.data.data;
}

export async function confirmSimulatedCommitmentPayment(
  commitmentId: string
): Promise<InvestmentCommitment> {
  return simulateInvestmentPayment(commitmentId, "success");
}

export function buildInvestorDashboardSummary(
  user: User | null,
  profile: InvestorProfile | null,
  portfolio: InvestmentCommitment[]
): InvestorDashboardSummary {
  let pendingCommitments = 0;
  let acceptedOrAllocatedCommitments = 0;
  let totalCommittedAmount = 0;
  const statusBreakdown: Record<string, number> = {};
  const uniqueStartupIds = new Set<string>();

  for (const commitment of portfolio) {
    const amount = Number(commitment.amount_committed) || 0;
    totalCommittedAmount += amount;

    const rawStatus = commitment.status || "Unknown";
    statusBreakdown[rawStatus] = (statusBreakdown[rawStatus] ?? 0) + 1;

    const normalized = rawStatus.trim().toLowerCase();
    if (PENDING_COMMITMENT_STATUSES.has(normalized)) {
      pendingCommitments += 1;
    } else if (ACCEPTED_OR_ALLOCATED_STATUSES.has(normalized)) {
      acceptedOrAllocatedCommitments += 1;
    }

    const startupKey = commitment.campaign?.startup_id || commitment.campaign_id;
    if (startupKey) {
      uniqueStartupIds.add(startupKey);
    }
  }

  const kycStatusRaw =
    profile?.verification_status || user?.kyc_status || (profile ? "Pending" : "Incomplete");

  return {
    totalCommitments: portfolio.length,
    pendingCommitments,
    acceptedOrAllocatedCommitments,
    totalCommittedAmount,
    startupsInvestedCount: uniqueStartupIds.size,
    kycStatus: formatInvestorStatusLabel(kycStatusRaw),
    profileCompletionLabel: isInvestorProfileComplete(profile) ? "Complete" : "Incomplete",
    statusBreakdown,
  };
}

export function buildInvestorActivities(
  profile: InvestorProfile | null,
  portfolio: InvestmentCommitment[]
): InvestorActivityItem[] {
  const activities: InvestorActivityItem[] = [];

  if (profile?.created_at) {
    activities.push({
      id: `profile-${profile._id}`,
      title: "Investor Profile Recorded",
      description: `${profile.full_name || "Investor"} · ${formatInvestorStatusLabel(
        profile.investor_type || "individual"
      )}`,
      category: "profile",
      timestamp: profile.created_at,
      statusLabel: profile.verification_status || "Pending",
    });
  }

  for (const commitment of portfolio) {
    const startupName =
      commitment.campaign?.startup?.brand_name ||
      commitment.campaign?.title ||
      "Startup Campaign";
    activities.push({
      id: `commitment-${commitment._id}`,
      title: `Simulated Commitment: ${startupName}`,
      description: `Committed ₹${Number(commitment.amount_committed || 0).toLocaleString("en-IN")}`,
      category: "commitment",
      timestamp: commitment.commitment_date || commitment.created_at,
      statusLabel: formatInvestorStatusLabel(commitment.status),
    });
  }

  return activities.sort(
    (first, second) => new Date(second.timestamp).getTime() - new Date(first.timestamp).getTime()
  );
}

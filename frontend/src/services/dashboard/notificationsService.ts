import type {
  CampaignDetails,
  InvestmentCommitment,
  StartupProfile,
} from "@/types";
import { formatInrCurrency } from "@/lib/utils";
import { resolveCampaignGoal } from "@/services/campaigns/campaignService";
import { formatFounderCommitmentStatus } from "@/services/founder/founderDashboardService";
import { formatInvestorStatusLabel } from "@/services/investor/investorDashboardService";

export interface DashboardNotification {
  id: string;
  title: string;
  message: string;
  category: "commitment" | "campaign" | "compliance" | "account";
  timestamp: string;
  href: string;
  unread: boolean;
}

const READ_STORAGE_PREFIX = "growmore_read_notifications_";

function getReadKey(userId?: string | null): string {
  return `${READ_STORAGE_PREFIX}${userId || "anon"}`;
}

export function getReadNotificationIds(userId?: string | null): string[] {
  if (typeof window === "undefined" || !userId) return [];
  try {
    const raw = window.localStorage.getItem(getReadKey(userId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

export function markNotificationsAsRead(
  userId: string | null | undefined,
  ids: string[]
): string[] {
  if (typeof window === "undefined" || !userId) return ids;
  const merged = Array.from(new Set([...getReadNotificationIds(userId), ...ids]));
  try {
    window.localStorage.setItem(getReadKey(userId), JSON.stringify(merged));
  } catch {
    // Ignore storage quota issues
  }
  return merged;
}

/**
 * Derives investor notifications strictly from live portfolio & KYC records.
 */
export function buildInvestorNotifications(params: {
  kycStatus?: string | null;
  commitments: InvestmentCommitment[];
  readIds: string[];
}): DashboardNotification[] {
  const { kycStatus, commitments, readIds } = params;
  const items: DashboardNotification[] = [];

  if (kycStatus === "approved") {
    const id = "kyc-approved";
    items.push({
      id,
      title: "KYC verification approved",
      message: "Your investor identity verification is approved for simulated campaign commitments.",
      category: "compliance",
      timestamp: new Date().toISOString(),
      href: "/investor/profile",
      unread: !readIds.includes(id),
    });
  }

  for (const item of commitments.slice(0, 12)) {
    const id = `inv-cmt-${item._id}`;
    const startupLabel =
      item.campaign?.startup?.brand_name ||
      item.campaign?.title ||
      `Campaign #${item.campaign_id.slice(-6)}`;
    const statusLabel = formatInvestorStatusLabel(item.status);
    items.push({
      id,
      title: `${startupLabel} — ${statusLabel}`,
      message: `Commitment of ${formatInrCurrency(item.amount_committed)} is currently ${statusLabel.toLowerCase()}.`,
      category: "commitment",
      timestamp: item.commitment_date || item.created_at,
      href: "/investor/commitments",
      unread: !readIds.includes(id),
    });
  }

  return items.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

/**
 * Derives founder notifications strictly from live startup, campaign, and commitment records.
 */
export function buildFounderNotifications(params: {
  startup: StartupProfile | null;
  campaigns: CampaignDetails[];
  commitments: InvestmentCommitment[];
  readIds: string[];
}): DashboardNotification[] {
  const { startup, campaigns, commitments, readIds } = params;
  const items: DashboardNotification[] = [];

  if (startup) {
    const verificationLabel = (startup.verification_status || "pending").replaceAll("_", " ");
    const id = `startup-status-${startup._id}-${startup.verification_status || "pending"}`;
    items.push({
      id,
      title: `Startup verification: ${verificationLabel}`,
      message: `${startup.brand_name} profile is synced with backend verification.`,
      category: "compliance",
      timestamp: startup.updated_at || startup.created_at,
      href: "/founder/startup",
      unread: !readIds.includes(id),
    });
  }

  for (const campaign of campaigns.slice(0, 6)) {
    const id = `fnd-cmp-${campaign._id}-${campaign.status}`;
    const goal = resolveCampaignGoal(campaign);
    items.push({
      id,
      title: `Campaign status: ${campaign.status.replaceAll("_", " ")}`,
      message: `${campaign.title || startup?.brand_name || "Fundraising campaign"} target ${formatInrCurrency(goal)}.`,
      category: "campaign",
      timestamp: campaign.updated_at || campaign.created_at,
      href: "/founder/campaigns",
      unread: !readIds.includes(id),
    });
  }

  for (const item of commitments.slice(0, 12)) {
    const id = `fnd-cmt-${item._id}`;
    const statusLabel = formatFounderCommitmentStatus(item.status);
    items.push({
      id,
      title: `Investor commitment received (${item.investor_id.slice(-6)})`,
      message: `${formatInrCurrency(item.amount_committed)} commitment is ${statusLabel.toLowerCase()}.`,
      category: "commitment",
      timestamp: item.commitment_date || item.created_at,
      href: "/founder/commitments",
      unread: !readIds.includes(id),
    });
  }

  return items.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

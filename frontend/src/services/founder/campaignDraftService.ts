/**
 * User-scoped Campaign Draft service for the 5-step Founder Campaign Wizard.
 * Note: The FastAPI backend `POST /api/v1/founder/campaigns` creates active campaigns
 * immediately. Drafts are saved locally per founder ID until submitted.
 */

export interface CampaignDraftRecord {
  id: string;
  updatedAt: string;
  startupName: string;
  industry: string;
  shortPitch: string;
  campaignTitle: string;
  fundingGoal: string;
  minInvestment: string;
  equityOffered: string;
  deadline: string;
  useOfFunds: string;
  pitchDeckUrl: string;
  financialSummaryUrl: string;
  incorporationNote: string;
}

const DRAFT_PREFIX = "growmore_founder_campaign_drafts_";

function getDraftKey(founderId?: string | null): string {
  return `${DRAFT_PREFIX}${founderId || "anon"}`;
}

export function getFounderCampaignDrafts(founderId?: string | null): CampaignDraftRecord[] {
  if (typeof window === "undefined" || !founderId) return [];
  try {
    const raw = window.localStorage.getItem(getDraftKey(founderId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CampaignDraftRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveFounderCampaignDraft(
  founderId: string | null | undefined,
  draft: CampaignDraftRecord
): CampaignDraftRecord[] {
  const existing = getFounderCampaignDrafts(founderId);
  const filtered = existing.filter((d) => d.id !== draft.id);
  const next = [{ ...draft, updatedAt: new Date().toISOString() }, ...filtered];
  if (typeof window !== "undefined" && founderId) {
    try {
      window.localStorage.setItem(getDraftKey(founderId), JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  return next;
}

export function deleteFounderCampaignDraft(
  founderId: string | null | undefined,
  draftId: string
): CampaignDraftRecord[] {
  const next = getFounderCampaignDrafts(founderId).filter((d) => d.id !== draftId);
  if (typeof window !== "undefined" && founderId) {
    try {
      window.localStorage.setItem(getDraftKey(founderId), JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  return next;
}

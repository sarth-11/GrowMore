/**
 * User-scoped Watchlist persistence service.
 * Note: The FastAPI backend does not yet expose `/api/v1/investor/watchlist`.
 * Saved campaign IDs are stored strictly scoped per authenticated investor user ID
 * in browser localStorage so they never leak across accounts and can easily be
 * swapped to an API endpoint later.
 */

const STORAGE_PREFIX = "growmore_investor_watchlist_";

function getStorageKey(userId?: string | null): string {
  return `${STORAGE_PREFIX}${userId || "anonymous"}`;
}

export function getSavedWatchlistIds(userId?: string | null): string[] {
  if (typeof window === "undefined" || !userId) return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

export function saveWatchlistIds(userId: string | null | undefined, ids: string[]): string[] {
  if (typeof window === "undefined" || !userId) return ids;
  const uniqueIds = Array.from(new Set(ids));
  try {
    window.localStorage.setItem(getStorageKey(userId), JSON.stringify(uniqueIds));
  } catch {
    // Ignore storage quota errors gracefully
  }
  return uniqueIds;
}

export function toggleWatchlistId(
  userId: string | null | undefined,
  campaignId: string
): { ids: string[]; added: boolean } {
  const current = getSavedWatchlistIds(userId);
  const exists = current.includes(campaignId);
  const next = exists
    ? current.filter((id) => id !== campaignId)
    : [...current, campaignId];
  saveWatchlistIds(userId, next);
  return { ids: next, added: !exists };
}

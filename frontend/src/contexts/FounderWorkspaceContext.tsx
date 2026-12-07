"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  useFounderDashboard,
  UseFounderDashboardResult,
} from "@/hooks/useFounderDashboard";
import {
  buildFounderNotifications,
  DashboardNotification,
  getReadNotificationIds,
  markNotificationsAsRead,
} from "@/services/dashboard/notificationsService";
import {
  CampaignDraftRecord,
  deleteFounderCampaignDraft,
  getFounderCampaignDrafts,
  saveFounderCampaignDraft,
} from "@/services/founder/campaignDraftService";

export interface FounderWorkspaceContextValue extends UseFounderDashboardResult {
  drafts: CampaignDraftRecord[];
  saveDraft: (draft: CampaignDraftRecord) => void;
  removeDraft: (draftId: string) => void;
  notifications: DashboardNotification[];
  unreadNotificationsCount: number;
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
}

const FounderWorkspaceContext = createContext<FounderWorkspaceContextValue | null>(null);

export function FounderWorkspaceProvider({ children }: { children: React.ReactNode }) {
  const dashboard = useFounderDashboard();
  const userId = dashboard.founderUser?._id;

  const [drafts, setDrafts] = useState<CampaignDraftRecord[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);

  useEffect(() => {
    if (userId) {
      setDrafts(getFounderCampaignDrafts(userId));
      setReadNotificationIds(getReadNotificationIds(userId));
    } else {
      setDrafts([]);
      setReadNotificationIds([]);
    }
  }, [userId]);

  const saveDraft = useCallback(
    (draft: CampaignDraftRecord) => {
      setDrafts(saveFounderCampaignDraft(userId, draft));
    },
    [userId]
  );

  const removeDraft = useCallback(
    (draftId: string) => {
      setDrafts(deleteFounderCampaignDraft(userId, draftId));
    },
    [userId]
  );

  const notifications = useMemo(
    () =>
      buildFounderNotifications({
        startup: dashboard.startupProfile,
        campaigns: dashboard.campaignList,
        commitments: dashboard.commitmentList,
        readIds: readNotificationIds,
      }),
    [dashboard.startupProfile, dashboard.campaignList, dashboard.commitmentList, readNotificationIds]
  );

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((item) => item.unread).length,
    [notifications]
  );

  const markAllNotificationsRead = useCallback(() => {
    const allIds = notifications.map((n) => n.id);
    setReadNotificationIds(markNotificationsAsRead(userId, allIds));
  }, [notifications, userId]);

  const markNotificationRead = useCallback(
    (id: string) => {
      setReadNotificationIds(markNotificationsAsRead(userId, [id]));
    },
    [userId]
  );

  const value = useMemo<FounderWorkspaceContextValue>(
    () => ({
      ...dashboard,
      drafts,
      saveDraft,
      removeDraft,
      notifications,
      unreadNotificationsCount,
      markAllNotificationsRead,
      markNotificationRead,
    }),
    [
      dashboard,
      drafts,
      saveDraft,
      removeDraft,
      notifications,
      unreadNotificationsCount,
      markAllNotificationsRead,
      markNotificationRead,
    ]
  );

  return (
    <FounderWorkspaceContext.Provider value={value}>
      {children}
    </FounderWorkspaceContext.Provider>
  );
}

export function useFounderWorkspace(): FounderWorkspaceContextValue {
  const ctx = useContext(FounderWorkspaceContext);
  if (!ctx) {
    throw new Error("useFounderWorkspace must be used inside FounderWorkspaceProvider");
  }
  return ctx;
}

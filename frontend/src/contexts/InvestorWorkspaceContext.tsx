"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  useInvestorDashboard,
  UseInvestorDashboardResult,
} from "@/hooks/useInvestorDashboard";
import {
  getSavedWatchlistIds,
  toggleWatchlistId,
} from "@/services/dashboard/watchlistService";
import {
  buildInvestorNotifications,
  DashboardNotification,
  getReadNotificationIds,
  markNotificationsAsRead,
} from "@/services/dashboard/notificationsService";

export interface InvestorWorkspaceContextValue extends UseInvestorDashboardResult {
  watchlistIds: string[];
  toggleWatchlist: (campaignId: string) => boolean;
  notifications: DashboardNotification[];
  unreadNotificationsCount: number;
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
}

const InvestorWorkspaceContext = createContext<InvestorWorkspaceContextValue | null>(null);

export function InvestorWorkspaceProvider({ children }: { children: React.ReactNode }) {
  const dashboard = useInvestorDashboard();
  const userId = dashboard.investorUser?._id;

  const [watchlistIds, setWatchlistIds] = useState<string[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);

  useEffect(() => {
    if (userId) {
      setWatchlistIds(getSavedWatchlistIds(userId));
      setReadNotificationIds(getReadNotificationIds(userId));
    } else {
      setWatchlistIds([]);
      setReadNotificationIds([]);
    }
  }, [userId]);

  const toggleWatchlist = useCallback(
    (campaignId: string) => {
      const result = toggleWatchlistId(userId, campaignId);
      setWatchlistIds(result.ids);
      return result.added;
    },
    [userId]
  );

  const notifications = useMemo(
    () =>
      buildInvestorNotifications({
        kycStatus: dashboard.investorUser?.kyc_status,
        commitments: dashboard.portfolioCommitments,
        readIds: readNotificationIds,
      }),
    [dashboard.investorUser?.kyc_status, dashboard.portfolioCommitments, readNotificationIds]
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

  const value = useMemo<InvestorWorkspaceContextValue>(
    () => ({
      ...dashboard,
      watchlistIds,
      toggleWatchlist,
      notifications,
      unreadNotificationsCount,
      markAllNotificationsRead,
      markNotificationRead,
    }),
    [
      dashboard,
      watchlistIds,
      toggleWatchlist,
      notifications,
      unreadNotificationsCount,
      markAllNotificationsRead,
      markNotificationRead,
    ]
  );

  return (
    <InvestorWorkspaceContext.Provider value={value}>
      {children}
    </InvestorWorkspaceContext.Provider>
  );
}

export function useInvestorWorkspace(): InvestorWorkspaceContextValue {
  const ctx = useContext(InvestorWorkspaceContext);
  if (!ctx) {
    throw new Error("useInvestorWorkspace must be used inside InvestorWorkspaceProvider");
  }
  return ctx;
}

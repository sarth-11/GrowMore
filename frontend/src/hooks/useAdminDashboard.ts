"use client";

import { useCallback, useEffect, useState } from "react";

import { getApiErrorMessage } from "@/lib/api";
import {
  fetchAdminDashboardSummary,
  fetchRecentAdminActivities,
} from "@/services/admin/adminDashboardService";
import type { AdminDashboardSummary, RecentAdminActivity } from "@/types/admin";

export interface UseAdminDashboardResult {
  dashboardSummary: AdminDashboardSummary | null;
  summaryLoading: boolean;
  summaryError: string | null;
  recentActivities: RecentAdminActivity[];
  activitiesLoading: boolean;
  activitiesError: string | null;
  reloadSummary: () => Promise<void>;
  reloadActivities: () => Promise<void>;
  refreshDashboard: () => void;
}

export function useAdminDashboard(): UseAdminDashboardResult {
  const [dashboardSummary, setDashboardSummary] = useState<AdminDashboardSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [recentActivities, setRecentActivities] = useState<RecentAdminActivity[]>([]);
  const [activitiesLoading, setActivitiesLoading] = useState(true);
  const [activitiesError, setActivitiesError] = useState<string | null>(null);

  const reloadSummary = useCallback(async () => {
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const summaryData = await fetchAdminDashboardSummary();
      setDashboardSummary(summaryData);
    } catch (err: unknown) {
      setDashboardSummary(null);
      setSummaryError(getApiErrorMessage(err, "Failed to load platform summary metrics."));
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const reloadActivities = useCallback(async () => {
    setActivitiesLoading(true);
    setActivitiesError(null);
    try {
      const activityResponse = await fetchRecentAdminActivities({ page: 1, limit: 8 });
      setRecentActivities(activityResponse.items);
    } catch (err: unknown) {
      setRecentActivities([]);
      setActivitiesError(getApiErrorMessage(err, "Failed to load recent administrator activities."));
    } finally {
      setActivitiesLoading(false);
    }
  }, []);

  const refreshDashboard = useCallback(() => {
    void reloadSummary();
    void reloadActivities();
  }, [reloadActivities, reloadSummary]);

  useEffect(() => {
    refreshDashboard();
  }, [refreshDashboard]);

  return {
    dashboardSummary,
    summaryLoading,
    summaryError,
    recentActivities,
    activitiesLoading,
    activitiesError,
    reloadSummary,
    reloadActivities,
    refreshDashboard,
  };
}

import api from "@/lib/api";
import type { ApiResponse, CompanyDocumentRecord } from "@/types";
import type {
  AdminCampaignDetail,
  AdminCampaignRecord,
  AdminCampaignStatus,
  AdminDashboardSummary,
  AdminInvestmentRecord,
  AdminKycDocumentRecord,
  AdminMockAifRecord,
  AdminPendingRegistrationRecord,
  AdminStartupRecord,
  AdminUserRecord,
  PaginatedAdminResult,
  RecentAdminActivitiesResponse,
  RecentAdminActivity,
} from "@/types/admin";

export async function fetchAdminDashboardSummary(): Promise<AdminDashboardSummary> {
  const response = await api.get<ApiResponse<AdminDashboardSummary>>("/admin/dashboard/summary");
  if (!response.data?.data) {
    throw new Error("Dashboard summary payload was empty.");
  }
  return response.data.data;
}

export async function fetchRecentAdminActivities(params?: {
  page?: number;
  limit?: number;
  action?: string;
  search?: string;
}): Promise<RecentAdminActivitiesResponse> {
  const response = await api.get<ApiResponse<RecentAdminActivitiesResponse>>(
    "/admin/dashboard/recent-activities",
    { params }
  );
  return (
    response.data?.data ?? {
      items: [],
      total: 0,
      page: params?.page ?? 1,
      limit: params?.limit ?? 8,
    }
  );
}

export async function fetchAdminUsers(params?: {
  search?: string;
  role?: string;
  is_active?: boolean;
  page?: number;
  limit?: number;
}): Promise<PaginatedAdminResult<AdminUserRecord>> {
  const response = await api.get<ApiResponse<PaginatedAdminResult<AdminUserRecord>>>(
    "/admin/users",
    { params }
  );
  return response.data?.data ?? { items: [], total: 0, page: 1, limit: 50 };
}

export async function updateAdminUserStatus(
  userId: string,
  isActive: boolean
): Promise<AdminUserRecord> {
  const response = await api.patch<ApiResponse<AdminUserRecord>>(
    `/admin/users/${userId}/status`,
    { is_active: isActive }
  );
  if (!response.data?.data) {
    throw new Error("Updated user data missing from response.");
  }
  return response.data.data;
}

export async function fetchAdminStartups(params?: {
  search?: string;
  sector?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedAdminResult<AdminStartupRecord>> {
  const response = await api.get<ApiResponse<PaginatedAdminResult<AdminStartupRecord>>>(
    "/admin/startups",
    { params }
  );
  return response.data?.data ?? { items: [], total: 0, page: 1, limit: 50 };
}

export async function fetchAdminCampaigns(params?: {
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedAdminResult<AdminCampaignRecord>> {
  const response = await api.get<ApiResponse<PaginatedAdminResult<AdminCampaignRecord>>>(
    "/admin/campaigns",
    { params }
  );
  return response.data?.data ?? { items: [], total: 0, page: 1, limit: 50 };
}

export async function updateAdminCampaignStatus(
  campaignId: string,
  status: AdminCampaignStatus
): Promise<{ _id: string; status: AdminCampaignStatus }> {
  const response = await api.patch<ApiResponse<{ _id: string; status: AdminCampaignStatus }>>(
    `/admin/campaigns/${campaignId}/status`,
    { status }
  );
  if (!response.data?.data) {
    throw new Error("Updated campaign status missing from response.");
  }
  return response.data.data;
}

export async function fetchAdminCampaignDetail(campaignId: string): Promise<AdminCampaignDetail> {
  const response = await api.get<ApiResponse<AdminCampaignDetail>>(
    `/admin/campaigns/${campaignId}`
  );
  if (!response.data?.data) {
    throw new Error("Campaign detail payload was empty.");
  }
  return response.data.data;
}

export async function reviewAdminCampaign(
  campaignId: string,
  payload: { decision: "approve" | "reject" | "request_corrections"; reason?: string }
): Promise<{
  campaign_id: string;
  verification_status: string;
  review_reason?: string | null;
  reviewed_at: string;
}> {
  const response = await api.post<
    ApiResponse<{
      campaign_id: string;
      verification_status: string;
      review_reason?: string | null;
      reviewed_at: string;
    }>
  >(`/admin/campaigns/${campaignId}/review`, payload);
  if (!response.data?.data) {
    throw new Error("Campaign review response missing.");
  }
  return response.data.data;
}

export async function reviewAdminCampaignRevision(
  campaignId: string,
  payload: { decision: "approve" | "reject"; reason?: string }
): Promise<AdminCampaignDetail> {
  const response = await api.post<ApiResponse<AdminCampaignDetail>>(
    `/admin/campaigns/${campaignId}/revision/review`,
    payload
  );
  if (!response.data?.data) {
    throw new Error("Campaign revision review payload missing.");
  }
  return response.data.data;
}

export async function editAdminCampaign(
  campaignId: string,
  payload: {
    title?: string;
    description?: string;
    funding_goal?: number;
    minimum_investment?: number;
    maximum_investment?: number;
    equity_offered?: number;
    end_date?: string;
    reason: string;
  }
): Promise<AdminCampaignDetail> {
  const response = await api.patch<ApiResponse<AdminCampaignDetail>>(
    `/admin/campaigns/${campaignId}/edit`,
    payload
  );
  if (!response.data?.data) {
    throw new Error("Edited campaign payload missing.");
  }
  return response.data.data;
}

export async function fetchAdminCompanyDocuments(params?: {
  startup_id?: string;
  document_category?: string;
  verification_status?: string;
  search?: string;
}): Promise<CompanyDocumentRecord[]> {
  const response = await api.get<ApiResponse<CompanyDocumentRecord[]>>("/admin/documents", {
    params,
  });
  return response.data?.data ?? [];
}

export async function reviewAdminCompanyDocument(
  documentId: string,
  payload: {
    decision: "verify" | "reject" | "request_resubmission";
    reason?: string;
    visibility?: "Public" | "Investor_Only" | "Admin_Only" | "Founder_Only" | "Restricted";
  }
): Promise<CompanyDocumentRecord> {
  const response = await api.post<ApiResponse<CompanyDocumentRecord>>(
    `/admin/documents/${documentId}/review`,
    payload
  );
  if (!response.data?.data) {
    throw new Error("Document review response missing.");
  }
  return response.data.data;
}

export async function fetchAdminInvestments(params?: {
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedAdminResult<AdminInvestmentRecord>> {
  const response = await api.get<ApiResponse<PaginatedAdminResult<AdminInvestmentRecord>>>(
    "/admin/investments",
    { params }
  );
  return response.data?.data ?? { items: [], total: 0, page: 1, limit: 50 };
}

export async function fetchAdminMockAifRecords(params?: {
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedAdminResult<AdminMockAifRecord>> {
  const response = await api.get<ApiResponse<PaginatedAdminResult<AdminMockAifRecord>>>(
    "/admin/mock-aif",
    { params }
  );
  return response.data?.data ?? { items: [], total: 0, page: 1, limit: 50 };
}

export async function fetchAdminAuditLogs(params?: {
  action?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedAdminResult<RecentAdminActivity>> {
  const response = await api.get<ApiResponse<PaginatedAdminResult<RecentAdminActivity>>>(
    "/admin/audit-logs",
    { params }
  );
  return response.data?.data ?? { items: [], total: 0, page: 1, limit: 25 };
}

export async function fetchPendingRegistrations(
  statusFilter?: string
): Promise<AdminPendingRegistrationRecord[]> {
  const response = await api.get<ApiResponse<AdminPendingRegistrationRecord[]>>(
    "/admin/registrations/pending",
    { params: statusFilter ? { status: statusFilter } : undefined }
  );
  return response.data?.data ?? [];
}

export async function fetchRegistrationDetails(
  registrationId: string
): Promise<AdminPendingRegistrationRecord> {
  const response = await api.get<ApiResponse<AdminPendingRegistrationRecord>>(
    `/admin/registrations/${registrationId}`
  );
  if (!response.data?.data) {
    throw new Error("Registration details missing from response.");
  }
  return response.data.data;
}

export async function fetchRegistrationDocuments(
  registrationId: string
): Promise<AdminKycDocumentRecord[]> {
  const response = await api.get<ApiResponse<AdminKycDocumentRecord[]>>(
    `/kyc/registrations/${registrationId}/documents`
  );
  return response.data?.data ?? [];
}

export async function downloadKycDocumentBlob(documentId: string): Promise<Blob> {
  const response = await api.get<Blob>(`/kyc/documents/${documentId}/download`, {
    responseType: "blob",
  });
  return response.data;
}

export async function approvePendingRegistration(registrationId: string): Promise<void> {
  await api.post(`/admin/registrations/${registrationId}/approve`);
}

export async function rejectPendingRegistration(
  registrationId: string,
  reason: string
): Promise<void> {
  await api.post(`/admin/registrations/${registrationId}/reject`, { reason });
}

export function formatCommitmentAmount(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(safeAmount);
}

export function getCampaignStatusLabel(status: string): string {
  const normalized = status.trim().toLowerCase();
  if (normalized === "active" || normalized === "live") return "Active";
  if (normalized === "closed" || normalized === "funded") return "Closed";
  if (normalized === "draft") return "Draft";
  return status || "Unknown";
}

export function getInvestmentStatusLabel(status: string): string {
  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function formatAdminDateTime(isoTimestamp: string): string {
  if (!isoTimestamp) return "—";
  const parsedDate = new Date(isoTimestamp);
  if (Number.isNaN(parsedDate.getTime())) return isoTimestamp;
  return parsedDate.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

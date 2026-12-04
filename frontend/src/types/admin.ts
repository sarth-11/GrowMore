export interface AdminUsersSummary {
  total: number;
  admins: number;
  investors: number;
  startups: number;
  identity_basis: string;
}

export interface AdminStartupsSummary {
  total: number;
}

export interface AdminCampaignsSummary {
  total: number;
  active: number;
  closed: number;
  draft: number;
}

export interface AdminInvestmentsSummary {
  total_commitments: number;
  total_committed_amount: number;
  status_breakdown: Record<string, number>;
}

export interface AdminMockAifSummary {
  total_records: number;
  total_references: number;
  total_allocations: number;
  status_breakdown: Record<string, number>;
}

export interface AdminDashboardSummary {
  users: AdminUsersSummary;
  startups: AdminStartupsSummary;
  campaigns: AdminCampaignsSummary;
  investments: AdminInvestmentsSummary;
  mock_aif: AdminMockAifSummary;
}

export interface RecentAdminActivity {
  id: string;
  admin_id: string;
  admin_name: string;
  admin_email: string;
  action: string;
  target_type: string;
  target_id: string;
  status: string | null;
  details: Record<string, unknown> | string;
  created_at: string;
}

export interface RecentAdminActivitiesResponse {
  items: RecentAdminActivity[];
  total: number;
  page: number;
  limit: number;
}

export interface PaginatedAdminResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface AdminUserRecord {
  _id: string;
  name: string;
  email: string;
  role: string;
  email_verified: boolean;
  is_verified: boolean;
  kyc_status: string;
  is_active: boolean;
  phone?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface AdminStartupRecord {
  _id: string;
  founder_user_id: string;
  founder_name: string;
  founder_email: string;
  brand_name: string;
  legal_name: string;
  sector: string;
  custom_sector?: string | null;
  stage: string;
  company_type: string;
  registration_number: string;
  monthly_revenue: number;
  city: string;
  state: string;
  country: string;
  website: string;
  pitch_deck: string;
  product_summary: string;
  traction_summary: string;
  created_at: string;
}

export type AdminCampaignStatus = "Draft" | "Active" | "Closed";

export interface AdminCampaignRecord {
  _id: string;
  startup_id: string;
  startup_name: string;
  sector: string;
  title: string;
  description: string;
  funding_goal: number;
  amount_raised: number;
  equity_offered: number;
  minimum_investment: number;
  investors_count: number;
  status: AdminCampaignStatus;
  start_date: string;
  end_date: string;
  created_at: string;
}

export interface AdminInvestmentRecord {
  _id: string;
  investor_id: string;
  investor_name: string;
  investor_email: string;
  campaign_id: string;
  campaign_title: string;
  startup_name: string;
  amount_committed: number;
  equity_expected: number;
  mock_aif_ref: string;
  status: string;
  commitment_date: string;
  created_at: string;
}

export interface AdminMockAifRecord {
  _id: string;
  aif_reference: string;
  commitment_id: string;
  investor_id: string;
  investor_name: string;
  investor_email: string;
  campaign_id: string;
  campaign_title: string;
  startup_name: string;
  amount_invested: number;
  equity_allocated: number;
  status: string;
  allocation_date: string;
}

export interface AdminKycDocumentRecord {
  _id: string;
  registration_id: string;
  document_type: "aadhaar" | "pan" | "general" | string;
  original_filename: string;
  content_type: string;
  file_size: number;
  verification_status: string;
  rejection_reason?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminPendingRegistrationRecord {
  _id: string;
  name: string;
  email: string;
  role: string;
  investor_type?: string | null;
  phone?: string | null;
  country?: string | null;
  state?: string | null;
  city?: string | null;
  address?: string | null;
  company_name?: string | null;
  company_type?: string | null;
  designation?: string | null;
  employee_id?: string | null;
  email_verified: boolean;
  kyc_status: string;
  document_ids: string[];
  aadhaar_document_id?: string | null;
  pan_document_id?: string | null;
  submitted_for_review_at?: string | null;
  reviewed_by?: string | null;
  reviewed_by_email?: string | null;
  reviewed_at?: string | null;
  rejection_reason?: string | null;
  registration_status: string;
  created_at: string;
  updated_at: string;
  documents?: AdminKycDocumentRecord[];
}

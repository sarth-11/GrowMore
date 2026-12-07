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

export type AdminCampaignStatus =
  | "Draft"
  | "Active"
  | "Closed"
  | "Allocated"
  | "Cancelled"
  | string;

export interface AdminCampaignRecord {
  _id: string;
  campaign_id?: string;
  startup_id: string;
  startup_name: string;
  company_name?: string;
  founder_name?: string;
  sector: string;
  industry?: string;
  title: string;
  description: string;
  funding_goal: number;
  funding_target?: number;
  amount_raised: number;
  equity_offered: number;
  pre_money_valuation?: number;
  post_money_valuation?: number;
  minimum_investment: number;
  maximum_investment?: number;
  investors_count: number;
  status: AdminCampaignStatus;
  verification_status?: string;
  review_reason?: string | null;
  has_pending_revision?: boolean;
  revision_status?: string | null;
  start_date: string;
  end_date: string;
  submission_date?: string;
  created_at: string;
}

export interface AdminCampaignDetail {
  campaign_id: string;
  title: string;
  status: string;
  verification_status: string;
  review_reason?: string | null;
  has_pending_revision?: boolean;
  revision_status?: string | null;
  revision_review_reason?: string | null;
  pending_revision?: {
    revision_id: string;
    founder_id: string;
    status: string;
    has_existing_commitments?: boolean;
    submitted_at: string;
    changes: Record<string, { previous: unknown; proposed: unknown }>;
  } | null;
  submission_date: string;
  company_information: {
    startup_id: string;
    legal_name: string;
    brand_name: string;
    cin: string;
    company_type: string;
    industry: string;
    description: string;
    headquarters: string;
    founder_name: string;
    founder_email: string;
    website: string;
  };
  business_information: {
    problem_statement: string;
    proposed_solution: string;
    products_and_services: string;
    business_model: string;
    target_audience: string;
    market_opportunity: string;
    competitive_advantage: string;
  };
  fundraising_information: {
    funding_target: number;
    amount_raised: number;
    equity_offered: number;
    pre_money_valuation: number;
    post_money_valuation: number;
    minimum_investment: number;
    maximum_investment: number;
    deadline: string;
    use_of_funds: string;
  };
  supporting_documents: {
    legacy_pitch_deck_url: string;
    documents: {
      document_id: string;
      document_name: string;
      document_type: string;
      document_category: string;
      verification_status: string;
      visibility: string;
      upload_date: string;
    }[];
  };
  audit_history: RecentAdminActivity[];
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

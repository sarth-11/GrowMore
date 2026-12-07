export type Role = "founder" | "investor" | "admin";

export interface User {
  _id: string;
  name: string;
  email: string;
  role: Role;
  is_verified?: boolean;
  email_verified?: boolean;
  kyc_status?: string;
  is_active?: boolean;
  phone?: string;
  created_at: string;
}

export interface StartupProfile {
  _id: string;
  founder_user_id?: string;
  founder_id?: string;
  brand_name: string;
  legal_name: string;
  registration_number?: string | null;
  company_registration_number?: string | null;
  sector?: string | null;
  custom_sector?: string | null;
  stage?: string | null;
  company_type?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  monthly_revenue?: number;
  revenue?: number;
  product_details?: string | null;
  product_summary?: string | null;
  traction_summary?: string | null;
  website?: string | null;
  pitch_deck?: string | null;
  pitch_deck_url?: string | null;
  verification_status?: string | null;
  created_at: string;
  updated_at?: string;
}

export type CampaignStatus =
  | "draft"
  | "live"
  | "active"
  | "closed"
  | "cancelled"
  | "allocation_pending"
  | "allocated"
  | "funded"
  | "Draft"
  | "Active"
  | "Closed"
  | string;

export interface CampaignDetails {
  _id: string;
  startup_id: string;
  startup?: StartupProfile | null;
  company_name?: string;
  title?: string;
  product_name?: string;
  description?: string;
  funding_goal?: number;
  target_amount?: number;
  amount_raised?: number;
  raised_amount?: number;
  remaining_funding?: number;
  investors_count?: number;
  equity_offered: number;
  minimum_investment?: number;
  min_investment?: number;
  maximum_investment?: number;
  max_investment?: number;
  existing_shares?: number;
  pre_money_valuation?: number;
  post_money_valuation?: number;
  start_date?: string;
  end_date?: string;
  deadline?: string;
  status: CampaignStatus;
  verification_status?: string;
  review_reason?: string | null;
  allocation_status?: string;
  total_shares_allocated?: number;
  product_details?: string | null;
  company_description?: string | null;
  business_model?: string | null;
  problem_statement?: string | null;
  proposed_solution?: string | null;
  market_opportunity?: string | null;
  competitive_advantage?: string | null;
  use_of_funds?: string | null;
  pitch_deck_url?: string | null;
  company_presentation_url?: string | null;
  has_pending_revision?: boolean;
  pending_revision?: Record<string, unknown> | null;
  cover_image?: string | null;
  created_at: string;
  updated_at?: string;
}

export type CommitmentStatus =
  | "pending"
  | "validated"
  | "sent_to_merchant_banker"
  | "failed"
  | "Pending_Redirect"
  | "Sent_to_Merchant_Banker"
  | "Approved"
  | "Allocated"
  | "Cancelled"
  | "Rejected"
  | string;

export interface InvestmentCommitment {
  _id: string;
  investor_id: string;
  campaign_id: string;
  startup_id?: string | null;
  campaign?: CampaignDetails | null;
  investor_name?: string;
  investor_email?: string;
  company_name?: string;
  campaign_name?: string;
  amount_committed: number;
  allocated_amount?: number | null;
  equity_allocated?: number | null;
  equity_expected?: number;
  estimated_shares?: number;
  allocated_shares?: number;
  shares_allocated?: number;
  aif_reference?: string | null;
  mock_aif_ref?: string | null;
  status: CommitmentStatus;
  payment_status?: string;
  eligibility_status?: string;
  allocation_status?: string;
  payment_id?: string | null;
  next_action?: string | null;
  allocation_id?: string | null;
  allocated_at?: string | null;
  commitment_date?: string;
  created_at: string;
  updated_at?: string;
}

export interface InvestorProfile {
  _id: string;
  user_id: string;
  investor_type?: "individual" | "startup" | "company" | string;
  full_name?: string;
  phone_no?: string;
  country?: string;
  state?: string | null;
  city?: string | null;
  address?: string | null;
  company_name?: string | null;
  company_type?: string | null;
  designation?: string | null;
  registration_number?: string | null;
  company_registration_number?: string | null;
  employee_id?: string | null;
  verification_status?: string;
  verified_at?: string | null;
  pan_number?: string;
  net_worth?: number;
  investment_experience?: string;
  risk_appetite?: string;
  completed?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface FounderDashboardSummary {
  totalStartups: number;
  activeCampaigns: number;
  draftCampaigns: number;
  closedCampaigns: number;
  totalCommitments: number;
  totalCommittedAmount: number;
  pendingCommitments: number;
  acceptedOrAllocatedCommitments: number;
  otherStatusCommitments: number;
  statusBreakdown: Record<string, number>;
}

export interface FounderActivityItem {
  id: string;
  title: string;
  description: string;
  category: "startup" | "campaign" | "commitment";
  timestamp: string;
  statusLabel?: string;
}

export interface FounderStartupCreatePayload {
  brand_name: string;
  legal_name: string;
  sector: string;
  stage: string;
  company_type: string;
  city: string;
  revenue: number;
  product_summary: string;
  traction_summary: string;
  website?: string;
  pitch_deck_url?: string;
}

export type FounderStartupUpdatePayload = Partial<FounderStartupCreatePayload>;

export interface FounderCampaignCreatePayload {
  target_amount: number;
  equity_offered: number;
  min_investment: number;
  max_investment?: number;
  existing_shares?: number;
  pre_money_valuation?: number;
  title?: string;
  description?: string;
  deadline: string;
}

export interface AifAllocationInvestorRow {
  commitment_id: string;
  investor_id: string;
  investor_name: string;
  investor_email: string;
  amount_committed: number;
  eligible_amount: number;
  allocated_amount: number;
  allocation_ratio: number;
  shares: number;
  equity_pct: number;
  mock_aif_ref?: string;
  commitment_status: string;
  allocation_status: string;
}

export interface AifExcludedCommitmentRow {
  commitment_id: string;
  investor_id: string;
  investor_name: string;
  investor_email: string;
  amount_committed: number;
  eligible_amount: number;
  allocated_amount?: number;
  shares: number;
  equity_pct: number;
  status: string;
  reason: string;
}

export interface AifPreviewData {
  campaign: CampaignDetails;
  startup?: StartupProfile | null;
  company_name: string;
  campaign_name: string;
  funding_target: number;
  pre_money_valuation: number;
  post_money_valuation: number;
  equity_offered: number;
  existing_shares: number;
  total_commitments_count?: number;
  successful_payments_count?: number;
  ineligible_commitments_count?: number;
  total_eligible_investment: number;
  total_allocated_investment: number;
  is_oversubscribed: boolean;
  allocation_ratio: number;
  allocation_policy: string;
  eligible_investors_count: number;
  total_new_shares: number;
  total_post_investment_shares: number;
  allocation_status: string;
  can_allocate: boolean;
  eligible_investors: AifAllocationInvestorRow[];
  excluded_commitments: AifExcludedCommitmentRow[];
  allocated_at?: string | null;
}

export type CompanyDocumentCategory =
  | "COMPANY_REGISTRATION"
  | "BUSINESS_DOCUMENTS"
  | "FINANCIAL_DOCUMENTS"
  | "LEGAL_DOCUMENTS";

export type DocumentVisibility =
  | "Public"
  | "Investor_Only"
  | "Admin_Only"
  | "Founder_Only"
  | "Restricted";

export interface CompanyDocumentVersionHistory {
  version: number;
  document_name: string;
  file_size?: number;
  verification_status: string;
  rejection_reason?: string | null;
  upload_date: string;
  verified_at?: string | null;
  replaced_at: string;
}

export interface CompanyDocumentRecord {
  _id: string;
  document_id: string;
  startup_id: string;
  founder_id: string;
  uploaded_by: string;
  document_name: string;
  document_type: string;
  document_category: CompanyDocumentCategory | string;
  mime_type: string;
  file_size: number;
  upload_date: string;
  verification_status: "pending" | "verified" | "rejected" | "resubmission_required" | string;
  visibility: DocumentVisibility | string;
  verified_by?: string | null;
  verified_at?: string | null;
  rejection_reason?: string | null;
  version: number;
  company_name?: string;
  founder_name?: string;
  history?: CompanyDocumentVersionHistory[];
}

export interface InvestorStartupHolding {
  startup_id: string;
  campaign_id: string;
  startup_name: string;
  name?: string;
  sector: string;
  total_committed: number;
  allocated_shares: number;
  total_allocated_shares?: number;
  equity_share: number;
  entries: number;
  latest_status: string;
  updated_at?: string;
}

export interface InvestorDashboardSummary {
  totalCommitments: number;
  pendingCommitments: number;
  acceptedOrAllocatedCommitments: number;
  totalCommittedAmount: number;
  startupsInvestedCount: number;
  kycStatus: string;
  profileCompletionLabel: string;
  statusBreakdown: Record<string, number>;
}

export interface InvestorActivityItem {
  id: string;
  title: string;
  description: string;
  category: "profile" | "commitment";
  timestamp: string;
  statusLabel?: string;
}

export interface InvestorProfileSavePayload {
  pan_number: string;
  net_worth: number;
  investment_experience: string;
  risk_appetite: string;
}

export interface InvestorCommitmentPayload {
  campaign_id: string;
  amount: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  total: number;
  page: number;
  limit: number;
}

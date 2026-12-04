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
  | "funded"
  | "Draft"
  | "Active"
  | "Closed";

export interface CampaignDetails {
  _id: string;
  startup_id: string;
  startup?: StartupProfile | null;
  title?: string;
  description?: string;
  funding_goal?: number;
  target_amount?: number;
  amount_raised?: number;
  raised_amount?: number;
  equity_offered: number;
  minimum_investment?: number;
  min_investment?: number;
  start_date?: string;
  end_date?: string;
  deadline?: string;
  status: CampaignStatus;
  product_details?: string | null;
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
  | string;

export interface InvestmentCommitment {
  _id: string;
  investor_id: string;
  campaign_id: string;
  campaign?: CampaignDetails | null;
  amount_committed: number;
  equity_allocated?: number;
  equity_expected?: number;
  aif_reference?: string | null;
  mock_aif_ref?: string | null;
  status: CommitmentStatus;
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
  deadline: string;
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

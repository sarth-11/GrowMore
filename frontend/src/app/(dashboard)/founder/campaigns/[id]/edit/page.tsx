"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Lock,
  Save,
} from "lucide-react";
import toast from "react-hot-toast";

import { ErrorBanner, StatusBadge } from "@/components/dashboard/CommonStates";
import { useFounderWorkspace } from "@/contexts/FounderWorkspaceContext";
import { getApiErrorMessage } from "@/lib/api";
import { formatInrCurrency } from "@/lib/utils";
import {
  normalizeCampaignStatus,
  resolveCampaignDeadline,
  resolveCampaignExistingShares,
  resolveCampaignGoal,
  resolveCampaignMaximumInvestment,
  resolveCampaignMinimumInvestment,
  resolveCampaignPreMoneyValuation,
} from "@/services/campaigns/campaignService";
import {
  fetchFounderCampaignById,
  updateFounderCampaign,
} from "@/services/founder/founderDashboardService";
import type { CampaignDetails } from "@/types";

export default function FounderEditCampaignPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const campaignId = params?.id ?? "";
  const { refreshFounderDashboard } = useFounderWorkspace();

  const [campaign, setCampaign] = useState<CampaignDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);

  // Company & Business Information
  const [companyDescription, setCompanyDescription] = useState("");
  const [productName, setProductName] = useState("");
  const [productDetails, setProductDetails] = useState("");
  const [businessModel, setBusinessModel] = useState("");
  const [problemStatement, setProblemStatement] = useState("");
  const [proposedSolution, setProposedSolution] = useState("");
  const [marketOpportunity, setMarketOpportunity] = useState("");
  const [competitiveAdvantage, setCompetitiveAdvantage] = useState("");

  // Fundraising Information
  const [targetAmount, setTargetAmount] = useState("");
  const [equityOffered, setEquityOffered] = useState("");
  const [preMoneyValuation, setPreMoneyValuation] = useState("");
  const [minInvestment, setMinInvestment] = useState("");
  const [maxInvestment, setMaxInvestment] = useState("");
  const [deadline, setDeadline] = useState("");
  const [useOfFunds, setUseOfFunds] = useState("");

  // Campaign Presentation
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pitchDeckUrl, setPitchDeckUrl] = useState("");
  const [companyPresentationUrl, setCompanyPresentationUrl] = useState("");

  const loadCampaign = useCallback(async () => {
    if (!campaignId) return;
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await fetchFounderCampaignById(campaignId);
      setCampaign(data);

      setTitle(data.title || "");
      setDescription(data.description || "");
      setCompanyDescription(
        data.company_description || data.startup?.product_summary || ""
      );
      setProductName(data.product_name || data.title || "");
      setProductDetails(data.product_details || data.startup?.product_details || "");
      setBusinessModel(data.business_model || data.startup?.stage || "");
      setProblemStatement(data.problem_statement || "");
      setProposedSolution(data.proposed_solution || data.description || "");
      setMarketOpportunity(
        data.market_opportunity || data.startup?.traction_summary || ""
      );
      setCompetitiveAdvantage(data.competitive_advantage || "");

      setTargetAmount(String(resolveCampaignGoal(data)));
      setEquityOffered(String(data.equity_offered ?? 0));
      setPreMoneyValuation(String(resolveCampaignPreMoneyValuation(data)));
      setMinInvestment(String(resolveCampaignMinimumInvestment(data)));
      setMaxInvestment(String(resolveCampaignMaximumInvestment(data)));
      const dl = resolveCampaignDeadline(data);
      setDeadline(dl ? dl.split("T")[0] : "");
      setUseOfFunds(data.use_of_funds || data.description || "");

      setPitchDeckUrl(
        data.pitch_deck_url || data.startup?.pitch_deck_url || data.startup?.pitch_deck || ""
      );
      setCompanyPresentationUrl(data.company_presentation_url || "");
    } catch (err: unknown) {
      setErrorMessage(getApiErrorMessage(err, "Unable to load campaign for editing."));
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    void loadCampaign();
  }, [loadCampaign]);

  const status = campaign ? normalizeCampaignStatus(campaign.status) : "Draft";
  const isReadOnly = status === "Closed" || status === "Allocated" || status === "Cancelled";
  const isActiveApproved =
    status === "Active" &&
    (campaign?.verification_status || "").toLowerCase() === "approved";

  function handleValidateBeforeConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!campaign || isReadOnly) return;

    const goal = Number(targetAmount);
    const equity = Number(equityOffered);
    const min = Number(minInvestment);
    const max = Number(maxInvestment);
    const pre = Number(preMoneyValuation);

    if (!title.trim()) {
      toast.error("Campaign title is required.");
      return;
    }
    if (!Number.isFinite(goal) || goal < 100000) {
      toast.error("Funding target must be at least ₹1,00,000.");
      return;
    }
    if (!Number.isFinite(equity) || equity < 0.1 || equity > 49) {
      toast.error("Equity offered must be between 0.1% and 49%.");
      return;
    }
    if (!Number.isFinite(min) || min <= 0 || min > goal) {
      toast.error("Minimum investment must be positive and within the funding target.");
      return;
    }
    if (Number.isFinite(max) && max > 0 && max < min) {
      toast.error("Maximum investment cannot be less than minimum investment.");
      return;
    }
    if (Number.isFinite(pre) && pre <= 0) {
      toast.error("Pre-money valuation must be positive.");
      return;
    }
    if (!deadline || new Date(deadline).getTime() <= Date.now()) {
      toast.error("Campaign deadline must be in the future.");
      return;
    }

    setConfirmModalOpen(true);
  }

  async function handleConfirmSave() {
    if (!campaign || isReadOnly) return;
    setSaving(true);
    try {
      const { campaign: updated, message } = await updateFounderCampaign(campaignId, {
        title: title.trim(),
        description: description.trim(),
        company_description: companyDescription.trim() || undefined,
        product_name: productName.trim() || undefined,
        product_details: productDetails.trim() || undefined,
        business_model: businessModel.trim() || undefined,
        problem_statement: problemStatement.trim() || undefined,
        proposed_solution: proposedSolution.trim() || undefined,
        market_opportunity: marketOpportunity.trim() || undefined,
        competitive_advantage: competitiveAdvantage.trim() || undefined,
        use_of_funds: useOfFunds.trim() || undefined,
        pitch_deck_url: pitchDeckUrl.trim() || undefined,
        company_presentation_url: companyPresentationUrl.trim() || undefined,
        target_amount: Number(targetAmount),
        equity_offered: Number(equityOffered),
        pre_money_valuation: Number(preMoneyValuation),
        min_investment: Number(minInvestment),
        max_investment: Number(maxInvestment),
        existing_shares: resolveCampaignExistingShares(campaign),
        deadline: new Date(deadline).toISOString(),
      });

      setCampaign(updated);
      setConfirmModalOpen(false);
      await refreshFounderDashboard();
      toast.success(message);
      if (!updated.has_pending_revision) {
        router.push("/founder/campaigns");
      }
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Failed to update campaign."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/founder/campaigns"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#5E6C84] hover:text-[#172B4D] mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Campaigns
          </Link>
          <h1 className="text-[24px] font-bold text-[#172B4D] tracking-tight">
            Edit Campaign
          </h1>
          <p className="text-[13.5px] text-[#6B778C] mt-0.5">
            Update company narrative, fundraising terms, and presentation links.
          </p>
        </div>

        {campaign && (
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <StatusBadge status={status} />
            <span className="inline-flex rounded-full border border-[#DCE5FB] bg-[#F5F8FF] px-3 py-1 text-[11.5px] font-semibold text-[#3563E9] capitalize">
              Review: {(campaign.verification_status || "pending_review").replaceAll("_", " ")}
            </span>
          </div>
        )}
      </div>

      {errorMessage && (
        <ErrorBanner message={errorMessage} onRetry={() => void loadCampaign()} />
      )}

      {loading ? (
        <div className="h-[540px] rounded-[20px] bg-white border border-[#E9EDF4] animate-pulse" />
      ) : campaign ? (
        <>
          {isReadOnly && (
            <div className="rounded-[18px] border border-[#E9EDF4] bg-[#FAFBFD] p-4 flex items-start gap-3">
              <Lock className="h-5 w-5 text-[#5E6C84] shrink-0 mt-0.5" />
              <div>
                <p className="text-[13.5px] font-bold text-[#172B4D]">
                  Campaign is Read-Only ({status})
                </p>
                <p className="text-[12.5px] text-[#6B778C]">
                  Closed, allocation-pending, and allocated campaigns cannot be edited to protect committed investors and share allocations.
                </p>
              </div>
            </div>
          )}

          {isActiveApproved && !campaign.has_pending_revision && (
            <div className="rounded-[18px] border border-[#DCE5FB] bg-[#F5F8FF] p-4 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-[#3563E9] shrink-0 mt-0.5" />
              <div>
                <p className="text-[13.5px] font-bold text-[#172B4D]">
                  Active Approved Campaign Policy
                </p>
                <p className="text-[12.5px] text-[#5E6C84]">
                  Presentation edits apply immediately. Any changes to critical financial terms (Funding target, Equity, Valuation, Ticket limits, Deadline) will be queued as a pending revision for admin re-review without disrupting live commitments.
                </p>
              </div>
            </div>
          )}

          {campaign.has_pending_revision && (
            <div className="rounded-[18px] border border-[#F5D69E] bg-[#FEF9EE] p-4 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-[#B97717] shrink-0 mt-0.5" />
              <div>
                <p className="text-[13.5px] font-bold text-[#172B4D]">
                  Financial Revision Pending Admin Approval
                </p>
                <p className="text-[12.5px] text-[#8F5B14]">
                  Your previously approved live financial terms remain active until an administrator approves the proposed changes.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleValidateBeforeConfirm} className="space-y-6">
            {/* 1. Campaign Presentation */}
            <div className="bg-white rounded-[18px] border border-[#E9EDF4] p-6 space-y-4 shadow-[0_2px_10px_rgba(23,43,77,0.03)]">
              <h2 className="text-[16px] font-bold text-[#172B4D]">
                1. Campaign Presentation
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12.5px] font-semibold text-[#172B4D] mb-1.5">
                    Campaign Title
                  </label>
                  <input
                    type="text"
                    disabled={isReadOnly}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] disabled:bg-[#F8FAFD]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-semibold text-[#172B4D] mb-1.5">
                    Pitch Deck URL
                  </label>
                  <input
                    type="url"
                    disabled={isReadOnly}
                    value={pitchDeckUrl}
                    onChange={(e) => setPitchDeckUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] disabled:bg-[#F8FAFD]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold text-[#172B4D] mb-1.5">
                  Campaign Description
                </label>
                <textarea
                  rows={3}
                  disabled={isReadOnly}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] disabled:bg-[#F8FAFD]"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold text-[#172B4D] mb-1.5">
                  Company Presentation / Data Room URL
                </label>
                <input
                  type="url"
                  disabled={isReadOnly}
                  value={companyPresentationUrl}
                  onChange={(e) => setCompanyPresentationUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] disabled:bg-[#F8FAFD]"
                />
              </div>
            </div>

            {/* 2. Company & Business Information */}
            <div className="bg-white rounded-[18px] border border-[#E9EDF4] p-6 space-y-4 shadow-[0_2px_10px_rgba(23,43,77,0.03)]">
              <h2 className="text-[16px] font-bold text-[#172B4D]">
                2. Company & Business Information
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12.5px] font-semibold text-[#172B4D] mb-1.5">
                    Product Name
                  </label>
                  <input
                    type="text"
                    disabled={isReadOnly}
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] disabled:bg-[#F8FAFD]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-semibold text-[#172B4D] mb-1.5">
                    Business Model / Stage
                  </label>
                  <input
                    type="text"
                    disabled={isReadOnly}
                    value={businessModel}
                    onChange={(e) => setBusinessModel(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] disabled:bg-[#F8FAFD]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-semibold text-[#172B4D] mb-1.5">
                    Problem Statement
                  </label>
                  <textarea
                    rows={2}
                    disabled={isReadOnly}
                    value={problemStatement}
                    onChange={(e) => setProblemStatement(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] disabled:bg-[#F8FAFD]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-semibold text-[#172B4D] mb-1.5">
                    Proposed Solution
                  </label>
                  <textarea
                    rows={2}
                    disabled={isReadOnly}
                    value={proposedSolution}
                    onChange={(e) => setProposedSolution(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] disabled:bg-[#F8FAFD]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-semibold text-[#172B4D] mb-1.5">
                    Market Opportunity
                  </label>
                  <textarea
                    rows={2}
                    disabled={isReadOnly}
                    value={marketOpportunity}
                    onChange={(e) => setMarketOpportunity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] disabled:bg-[#F8FAFD]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-semibold text-[#172B4D] mb-1.5">
                    Competitive Advantage
                  </label>
                  <textarea
                    rows={2}
                    disabled={isReadOnly}
                    value={competitiveAdvantage}
                    onChange={(e) => setCompetitiveAdvantage(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] disabled:bg-[#F8FAFD]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[12.5px] font-semibold text-[#172B4D] mb-1.5">
                  Company & Product Details
                </label>
                <textarea
                  rows={2}
                  disabled={isReadOnly}
                  value={productDetails || companyDescription}
                  onChange={(e) => {
                    setProductDetails(e.target.value);
                    setCompanyDescription(e.target.value);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] disabled:bg-[#F8FAFD]"
                />
              </div>
            </div>

            {/* 3. Fundraising Information (Critical Financial Terms) */}
            <div className="bg-white rounded-[18px] border border-[#E9EDF4] p-6 space-y-4 shadow-[0_2px_10px_rgba(23,43,77,0.03)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[16px] font-bold text-[#172B4D]">
                  3. Fundraising Information
                </h2>
                {isActiveApproved && (
                  <span className="text-[11.5px] font-semibold text-[#B97717]">
                    Changes here trigger admin re-review
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[12.5px] font-semibold text-[#172B4D] mb-1.5">
                    Funding Target (INR)
                  </label>
                  <input
                    type="number"
                    min={100000}
                    disabled={isReadOnly}
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] disabled:bg-[#F8FAFD]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-semibold text-[#172B4D] mb-1.5">
                    Equity Offered (%)
                  </label>
                  <input
                    type="number"
                    step={0.1}
                    min={0.1}
                    max={49}
                    disabled={isReadOnly}
                    value={equityOffered}
                    onChange={(e) => setEquityOffered(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] disabled:bg-[#F8FAFD]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-semibold text-[#172B4D] mb-1.5">
                    Pre-Money Valuation (INR)
                  </label>
                  <input
                    type="number"
                    min={1}
                    disabled={isReadOnly}
                    value={preMoneyValuation}
                    onChange={(e) => setPreMoneyValuation(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] disabled:bg-[#F8FAFD]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-semibold text-[#172B4D] mb-1.5">
                    Minimum Investment (INR)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    disabled={isReadOnly}
                    value={minInvestment}
                    onChange={(e) => setMinInvestment(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] disabled:bg-[#F8FAFD]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-semibold text-[#172B4D] mb-1.5">
                    Maximum Investment (INR)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    disabled={isReadOnly}
                    value={maxInvestment}
                    onChange={(e) => setMaxInvestment(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] disabled:bg-[#F8FAFD]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-semibold text-[#172B4D] mb-1.5">
                    Campaign Deadline
                  </label>
                  <input
                    type="date"
                    disabled={isReadOnly}
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] disabled:bg-[#F8FAFD]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold text-[#172B4D] mb-1.5">
                  Use of Funds
                </label>
                <textarea
                  rows={2}
                  disabled={isReadOnly}
                  value={useOfFunds}
                  onChange={(e) => setUseOfFunds(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] disabled:bg-[#F8FAFD]"
                />
              </div>
            </div>

            {/* Footer Controls */}
            <div className="flex items-center justify-end gap-3">
              <Link
                href="/founder/campaigns"
                className="px-5 py-2.5 rounded-xl border border-[#DCE3EF] bg-white text-[13.5px] font-semibold text-[#5E6C84] hover:bg-[#F8FAFD]"
              >
                Cancel
              </Link>
              {!isReadOnly && (
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3563E9] hover:bg-[#2851C8] text-white text-[13.5px] font-semibold shadow-[0_6px_16px_rgba(53,99,233,0.22)] cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  <span>Save Changes</span>
                </button>
              )}
            </div>
          </form>

          {/* Confirmation Dialog before Saving */}
          {confirmModalOpen && (
            <div className="fixed inset-0 z-50 bg-[#172B4D]/45 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="w-full max-w-md rounded-[20px] bg-white border border-[#E9EDF4] p-6 shadow-2xl space-y-4">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-5 w-5 text-[#3563E9]" />
                  <h3 className="text-[17px] font-bold text-[#172B4D]">
                    Confirm Campaign Changes
                  </h3>
                </div>
                <p className="text-[13px] text-[#5E6C84] leading-relaxed">
                  {isActiveApproved
                    ? "Any modified financial terms (target, equity, valuation, limits, deadline) will be saved as a pending revision for admin approval while keeping your live approved values active."
                    : `Save updated campaign terms (${formatInrCurrency(Number(targetAmount) || 0)} at ${equityOffered}% equity)?`}
                </p>
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setConfirmModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-[#DCE3EF] text-[13px] font-semibold text-[#5E6C84]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleConfirmSave()}
                    className="px-4 py-2 rounded-xl bg-[#3563E9] hover:bg-[#2851C8] text-white text-[13px] font-semibold disabled:opacity-50"
                  >
                    {saving ? "Saving..." : "Confirm & Save"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}

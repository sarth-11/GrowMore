"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Info,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";

import { StatusBadge } from "@/components/dashboard/CommonStates";
import Button from "@/components/ui/Button";
import { useAuthHydrated } from "@/hooks/useAuthHydrated";
import { getApiErrorMessage } from "@/lib/api";
import {
  calculateFundingProgress,
  formatCompactInr,
  formatDisplayDate,
  formatInrCurrency,
} from "@/lib/utils";
import {
  fetchCampaignById,
  normalizeCampaignStatus,
  resolveCampaignDeadline,
  resolveCampaignExistingShares,
  resolveCampaignGoal,
  resolveCampaignMaximumInvestment,
  resolveCampaignMinimumInvestment,
  resolveCampaignPostMoneyValuation,
  resolveCampaignPreMoneyValuation,
  resolveCampaignRaised,
  resolveCampaignRemaining,
} from "@/services/campaigns/campaignService";
import {
  formatInvestorStatusLabel,
  simulateInvestmentPayment,
  submitInvestmentCommitment,
} from "@/services/investor/investorDashboardService";
import { useAuthStore } from "@/store/authStore";
import type { CampaignDetails, InvestmentCommitment } from "@/types";

export default function CampaignDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const hydrated = useAuthHydrated();
  const currentUser = useAuthStore((state) => state.user);
  const authToken = useAuthStore((state) => state.token);

  const campaignId = params?.id ?? "";
  const [campaign, setCampaign] = useState<CampaignDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [commitmentAmount, setCommitmentAmount] = useState("");
  const [reviewingConfirmation, setReviewingConfirmation] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [simulatingOutcome, setSimulatingOutcome] = useState<
    "success" | "fail" | "cancel" | null
  >(null);
  const [recentCommitment, setRecentCommitment] =
    useState<InvestmentCommitment | null>(null);

  const loadCampaign = useCallback(async () => {
    if (!campaignId) return;
    setLoading(true);
    setErrorMessage(null);
    try {
      const fetchedCampaign = await fetchCampaignById(campaignId);
      setCampaign(fetchedCampaign);
      if (fetchedCampaign) {
        const minTicket = resolveCampaignMinimumInvestment(fetchedCampaign);
        setCommitmentAmount((prev) =>
          prev ? prev : String(minTicket > 0 ? minTicket : 10000)
        );
      }
    } catch (err: unknown) {
      setCampaign(null);
      setErrorMessage(getApiErrorMessage(err, "Failed to load campaign details."));
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    void loadCampaign();
  }, [loadCampaign]);

  const metrics = useMemo(() => {
    if (!campaign) return null;
    const companyName =
      campaign.company_name ||
      campaign.startup?.brand_name ||
      campaign.startup?.legal_name ||
      "Startup Campaign";
    const campaignTitle =
      campaign.title || campaign.product_name || `${companyName} Raise`;
    const industry =
      campaign.startup?.sector || campaign.startup?.custom_sector || "Startup";
    const goal = resolveCampaignGoal(campaign);
    const raised = resolveCampaignRaised(campaign);
    const remaining = resolveCampaignRemaining(campaign);
    const preMoney = resolveCampaignPreMoneyValuation(campaign);
    const postMoney = resolveCampaignPostMoneyValuation(campaign);
    const minTicket = resolveCampaignMinimumInvestment(campaign);
    const maxTicket = resolveCampaignMaximumInvestment(campaign);
    const existingShares = resolveCampaignExistingShares(campaign);
    const deadline = resolveCampaignDeadline(campaign);
    const status = normalizeCampaignStatus(campaign.status);
    const progress = calculateFundingProgress(raised, goal);

    return {
      companyName,
      campaignTitle,
      industry,
      goal,
      raised,
      remaining,
      preMoney,
      postMoney,
      minTicket,
      maxTicket,
      existingShares,
      deadline,
      status,
      progress,
    };
  }, [campaign]);

  const numericAmount = Number(commitmentAmount) || 0;

  const estimatedEquityPct = useMemo(() => {
    if (!campaign || !metrics || numericAmount <= 0 || metrics.goal <= 0) {
      return 0;
    }
    return (numericAmount / metrics.goal) * Number(campaign.equity_offered || 0);
  }, [campaign, metrics, numericAmount]);

  const estimatedShares = useMemo(() => {
    if (!metrics || numericAmount <= 0 || metrics.preMoney <= 0) {
      return 0;
    }
    return Math.floor((metrics.existingShares * numericAmount) / metrics.preMoney);
  }, [metrics, numericAmount]);

  function handleReviewSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!hydrated || !metrics) return;

    if (!authToken || !currentUser) {
      router.push(`/login?redirect=/campaigns/${campaignId}`);
      return;
    }
    if (currentUser.role !== "investor") {
      toast.error("Only verified investor accounts can submit commitments.");
      return;
    }
    if (metrics.status !== "Active") {
      toast.error("This campaign is no longer accepting new commitments.");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error("Enter a valid positive investment amount.");
      return;
    }
    if (metrics.minTicket > 0 && numericAmount < metrics.minTicket) {
      toast.error(`Minimum investment is ${formatInrCurrency(metrics.minTicket)}.`);
      return;
    }
    if (metrics.maxTicket > 0 && numericAmount > metrics.maxTicket) {
      toast.error(`Maximum investment is ${formatInrCurrency(metrics.maxTicket)}.`);
      return;
    }

    setReviewingConfirmation(true);
  }

  async function handleConfirmSubmission() {
    if (!hydrated || !metrics) return;
    setSubmitting(true);
    try {
      const created = await submitInvestmentCommitment({
        campaign_id: campaignId,
        amount: numericAmount,
      });
      setRecentCommitment(created);
      setReviewingConfirmation(false);
      toast.success("Commitment submitted (Payment pending simulated confirmation).");
      await loadCampaign();
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Unable to submit commitment."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSimulatePayment(outcome: "success" | "fail" | "cancel") {
    if (!recentCommitment?._id || simulatingOutcome !== null) return;
    setSimulatingOutcome(outcome);
    try {
      const updated = await simulateInvestmentPayment(recentCommitment._id, outcome);
      setRecentCommitment(updated);
      if (outcome === "success") {
        toast.success("Simulated payment succeeded — commitment is now eligible for allocation.");
      } else if (outcome === "fail") {
        toast.error("Simulated payment failed — commitment excluded from allocation.");
      } else {
        toast("Investment commitment cancelled.");
      }
      await loadCampaign();
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Unable to process simulated payment action."));
    } finally {
      setSimulatingOutcome(null);
    }
  }

  const backHref =
    hydrated && currentUser?.role === "investor"
      ? "/investor/explore"
      : hydrated && currentUser?.role === "founder"
      ? "/founder/campaigns"
      : "/campaigns";

  return (
    <div className="min-h-screen bg-[#F5F7FC] py-8 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5E6C84] hover:text-[#172B4D]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Campaigns
        </Link>

        {loading ? (
          <div className="rounded-[20px] border border-[#E9EDF4] bg-white p-8 animate-pulse space-y-4">
            <div className="h-7 w-64 rounded bg-slate-200" />
            <div className="h-4 w-80 rounded bg-slate-100" />
            <div className="h-44 rounded-xl bg-slate-100" />
          </div>
        ) : errorMessage ? (
          <div className="rounded-[20px] border border-rose-200 bg-white p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                <div>
                  <h1 className="text-sm font-semibold text-[#172B4D]">
                    Unable to load campaign
                  </h1>
                  <p className="mt-1 text-xs text-[#6B778C]">{errorMessage}</p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadCampaign()}
                className="gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </Button>
            </div>
          </div>
        ) : !campaign || !metrics ? (
          <div className="rounded-[20px] border border-[#E9EDF4] bg-white p-12 text-center">
            <h1 className="text-base font-bold text-[#172B4D]">Campaign Not Found</h1>
            <p className="mt-1 text-xs text-[#6B778C]">
              The requested startup campaign does not exist or is no longer available.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column: Complete Campaign & Valuation Breakdown */}
            <div className="lg:col-span-7 space-y-6">
              <div className="rounded-[20px] border border-[#E9EDF4] bg-white p-6 sm:p-8 shadow-[0_2px_10px_rgba(23,43,77,0.03)] space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-[#3563E9] to-[#7C6EEB] text-white font-bold text-[22px] flex items-center justify-center shadow-sm shrink-0">
                      {metrics.companyName.trim().charAt(0).toUpperCase() || "S"}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#EEF3FF] text-[#3563E9] text-[11.5px] font-semibold">
                          {metrics.industry}
                        </span>
                        <StatusBadge status={metrics.status} />
                      </div>
                      <h1 className="mt-1.5 text-[22px] font-bold text-[#172B4D] tracking-tight">
                        {metrics.campaignTitle}
                      </h1>
                      <p className="text-[13px] text-[#6B778C]">
                        {metrics.companyName}
                        {campaign.startup?.legal_name &&
                        campaign.startup.legal_name !== metrics.companyName
                          ? ` (${campaign.startup.legal_name})`
                          : ""}
                        {campaign.startup?.city ? ` · ${campaign.startup.city}` : ""}
                      </p>
                    </div>
                  </div>
                </div>

                {(campaign.description || campaign.startup?.product_summary) && (
                  <div className="rounded-2xl bg-[#F8FAFD] border border-[#EEF2F8] p-4">
                    <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#8993A4] mb-1.5">
                      Business & Round Description
                    </h2>
                    <p className="text-[13.5px] text-[#172B4D] leading-relaxed whitespace-pre-line">
                      {campaign.description || campaign.startup?.product_summary}
                    </p>
                  </div>
                )}

                {/* Progress */}
                <div>
                  <div className="flex justify-between text-[13px] mb-2">
                    <span className="font-semibold text-[#172B4D]">
                      {formatInrCurrency(metrics.raised)} committed
                    </span>
                    <span className="font-bold text-[#3563E9] tabular-nums">
                      {metrics.progress.toFixed(1)}% of {formatCompactInr(metrics.goal)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#EDF1F8] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#3563E9] to-[#7C6EEB]"
                      style={{ width: `${Math.min(100, metrics.progress)}%` }}
                    />
                  </div>
                </div>

                {/* All Key Campaign & Valuation Terms */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-[12.5px]">
                  {[
                    { label: "Funding Target", value: formatInrCurrency(metrics.goal) },
                    { label: "Committed So Far", value: formatInrCurrency(metrics.raised) },
                    { label: "Remaining Funding", value: formatInrCurrency(metrics.remaining) },
                    { label: "Equity Offered", value: `${campaign.equity_offered}%` },
                    { label: "Pre-Money Valuation", value: formatInrCurrency(metrics.preMoney) },
                    { label: "Post-Money Valuation", value: formatInrCurrency(metrics.postMoney) },
                    { label: "Minimum Investment", value: formatInrCurrency(metrics.minTicket) },
                    { label: "Maximum Investment", value: formatInrCurrency(metrics.maxTicket) },
                    {
                      label: "Campaign Deadline",
                      value: metrics.deadline ? formatDisplayDate(metrics.deadline) : "Open",
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-[#EEF2F8] bg-[#FAFBFD] p-3.5"
                    >
                      <span className="text-[11.5px] font-medium text-[#8993A4]">
                        {item.label}
                      </span>
                      <p className="mt-1 font-bold text-[#172B4D] tabular-nums">
                        {item.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: Investment Form + Confirmation + Simulated Payment Flow */}
            <aside className="lg:col-span-5 space-y-5">
              <div className="rounded-[20px] border border-[#E9EDF4] bg-white p-6 shadow-[0_2px_10px_rgba(23,43,77,0.03)] space-y-5">
                <div>
                  <h2 className="text-[17px] font-bold text-[#172B4D]">
                    Invest in {metrics.companyName}
                  </h2>
                  <p className="text-[12.5px] text-[#6B778C] mt-0.5">
                    {metrics.campaignTitle}
                  </p>
                </div>

                {hydrated && currentUser && (
                  <div className="rounded-xl border border-[#EEF2F8] bg-[#F8FAFD] px-3.5 py-2.5 text-[12px]">
                    <p className="font-semibold text-[#172B4D]">
                      Investor: {currentUser.name}
                    </p>
                    <p className="text-[#6B778C]">{currentUser.email}</p>
                  </div>
                )}

                {metrics.status !== "Active" ? (
                  <div className="rounded-xl border border-[#F6DFB5] bg-[#FDF6E9] p-4 text-[13px] text-[#8F5B14]">
                    This campaign is currently <strong>{metrics.status}</strong> and is no longer accepting new commitments.
                  </div>
                ) : !reviewingConfirmation ? (
                  <form onSubmit={handleReviewSubmit} className="space-y-4">
                    <div>
                      <label className="block text-[12.5px] font-semibold text-[#172B4D] mb-1.5">
                        Investment Amount (INR)
                      </label>
                      <input
                        required
                        type="number"
                        min={Math.max(1, metrics.minTicket)}
                        max={metrics.maxTicket > 0 ? metrics.maxTicket : undefined}
                        value={commitmentAmount}
                        onChange={(e) => setCommitmentAmount(e.target.value)}
                        className="w-full h-11 rounded-xl border border-[#DCE3EF] px-3.5 text-[14px] font-semibold text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
                      />
                      <p className="mt-1 text-[11.5px] text-[#8993A4]">
                        Min {formatInrCurrency(metrics.minTicket)} · Max{" "}
                        {formatInrCurrency(metrics.maxTicket)}
                      </p>
                    </div>

                    {/* Dynamic Preview Estimates */}
                    <div className="rounded-xl border border-[#DCE5FB] bg-[#F5F8FF] p-4 grid grid-cols-2 gap-3 text-[12.5px]">
                      <div>
                        <span className="text-[#6B778C]">Estimated Equity</span>
                        <p className="text-[16px] font-bold text-[#3563E9] mt-0.5 tabular-nums">
                          {estimatedEquityPct.toFixed(4)}%
                        </p>
                      </div>
                      <div>
                        <span className="text-[#6B778C]">Estimated Shares</span>
                        <p className="text-[16px] font-bold text-[#172B4D] mt-0.5 tabular-nums">
                          {estimatedShares.toLocaleString("en-IN")}
                        </p>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full h-11 rounded-xl bg-[#3563E9] hover:bg-[#2851C8] text-white text-[13.5px] font-semibold transition-colors shadow-[0_6px_16px_rgba(53,99,233,0.22)] cursor-pointer"
                    >
                      {hydrated && currentUser?.role === "investor"
                        ? "Review Commitment Summary"
                        : "Sign In as Investor to Invest"}
                    </button>
                  </form>
                ) : (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-[#DCE5FB] bg-[#F8FAFF] p-4 space-y-2.5 text-[13px]">
                      <p className="text-[11.5px] font-bold uppercase tracking-wider text-[#3563E9]">
                        Confirm Commitment Summary
                      </p>
                      <div className="flex justify-between">
                        <span className="text-[#6B778C]">Startup / Campaign</span>
                        <span className="font-semibold text-[#172B4D] text-right">
                          {metrics.companyName}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#6B778C]">Commitment Amount</span>
                        <span className="font-bold text-[#172B4D] tabular-nums">
                          {formatInrCurrency(numericAmount)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#6B778C]">Estimated Equity %</span>
                        <span className="font-semibold text-[#3563E9] tabular-nums">
                          {estimatedEquityPct.toFixed(4)}%
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#6B778C]">Estimated Shares</span>
                        <span className="font-semibold text-[#172B4D] tabular-nums">
                          {estimatedShares.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setReviewingConfirmation(false)}
                        className="flex-1 h-10 rounded-xl border border-[#DCE3EF] text-[13px] font-semibold text-[#5E6C84] hover:bg-[#F8FAFD]"
                      >
                        Edit Amount
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleConfirmSubmission()}
                        className="flex-1 h-10 rounded-xl bg-[#3563E9] hover:bg-[#2851C8] disabled:opacity-50 text-white text-[13px] font-semibold"
                      >
                        {submitting ? "Submitting..." : "Confirm & Submit"}
                      </button>
                    </div>
                  </div>
                )}

                {/* Post-Submit Simulated Payment Confirmation Panel */}
                {recentCommitment && (
                  <div className="rounded-xl border border-[#DCE3EF] bg-[#FAFBFD] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-bold text-[#172B4D]">
                        Commitment Recorded
                      </span>
                      <StatusBadge status={formatInvestorStatusLabel(recentCommitment.status)} />
                    </div>
                    <p className="text-[12px] text-[#5E6C84]">
                      Amount:{" "}
                      <strong className="text-[#172B4D]">
                        {formatInrCurrency(recentCommitment.amount_committed)}
                      </strong>{" "}
                      · Est. Shares:{" "}
                      <strong className="text-[#172B4D]">
                        {(recentCommitment.estimated_shares ?? 0).toLocaleString("en-IN")}
                      </strong>
                    </p>

                    {["payment_pending", "payment_initiated", "pending"].includes(
                      (recentCommitment.payment_status || "").trim().toLowerCase()
                    ) ||
                    ["pending_redirect", "payment_pending", "payment_initiated", "pending"].includes(
                      (recentCommitment.status || "").trim().toLowerCase()
                    ) ? (
                      <div className="space-y-2.5 pt-1">
                        <p className="text-[11.5px] text-[#8F5B14] bg-[#FDF6E9] border border-[#F6DFB5] rounded-lg px-3 py-2">
                          <strong>Payment Pending (Simulated Gateway):</strong> Test how this commitment resolves — only successful simulated payments qualify for AIF share allocation.
                        </p>
                        <button
                          type="button"
                          disabled={simulatingOutcome !== null}
                          onClick={() => void handleSimulatePayment("success")}
                          className="w-full inline-flex items-center justify-center gap-2 h-10 rounded-xl bg-[#1D886B] hover:bg-[#176E57] disabled:opacity-50 text-white text-[13px] font-semibold cursor-pointer"
                        >
                          <CreditCard className="h-4 w-4" />
                          <span>
                            {simulatingOutcome === "success"
                              ? "Simulating Payment..."
                              : "Simulate Successful Payment"}
                          </span>
                        </button>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={simulatingOutcome !== null}
                            onClick={() => void handleSimulatePayment("fail")}
                            className="inline-flex items-center justify-center gap-1.5 h-9 rounded-xl border border-[#FFD6D0] bg-[#FFF4F2] hover:bg-[#FFE6E2] disabled:opacity-50 text-[#B42318] text-[12px] font-semibold cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>
                              {simulatingOutcome === "fail" ? "Updating..." : "Simulate Failed Payment"}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={simulatingOutcome !== null}
                            onClick={() => void handleSimulatePayment("cancel")}
                            className="inline-flex items-center justify-center gap-1.5 h-9 rounded-xl border border-[#DCE3EF] bg-white hover:bg-[#F5F7FC] disabled:opacity-50 text-[#5E6C84] text-[12px] font-semibold cursor-pointer"
                          >
                            <span>
                              {simulatingOutcome === "cancel" ? "Cancelling..." : "Cancel Commitment"}
                            </span>
                          </button>
                        </div>
                      </div>
                    ) : ["failed", "payment_failed", "cancelled", "rejected"].includes(
                        (recentCommitment.payment_status || "").trim().toLowerCase()
                      ) ||
                      ["payment_failed", "failed", "cancelled", "rejected"].includes(
                        (recentCommitment.status || "").trim().toLowerCase()
                      ) ? (
                      <div className="rounded-lg bg-[#FFF4F2] border border-[#FFD6D0] px-3 py-2.5 text-[12px] text-[#B42318] flex items-start gap-2">
                        <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold">
                            {recentCommitment.status === "Cancelled"
                              ? "Commitment Cancelled · Excluded from Allocation"
                              : "Simulated Payment Failed · Excluded from Allocation"}
                          </p>
                          <p className="text-[11px] mt-0.5 text-[#7A271A]">
                            This commitment will not count toward campaign funding totals or share allocation.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-lg bg-[#EAF8F4] border border-[#CBECE2] px-3 py-2.5 text-[12px] text-[#1D886B] flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold">
                            Simulated Payment Successful · Eligible for Allocation
                          </p>
                          {recentCommitment.mock_aif_ref && (
                            <p className="font-mono text-[11px] mt-0.5">
                              Ref: {recentCommitment.mock_aif_ref}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-start gap-2.5 rounded-xl border border-[#EEF2F8] bg-[#FAFBFD] p-3.5 text-[11.5px] text-[#5E6C84]">
                  <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#3563E9]" />
                  <p>
                    GrowMore uses a simulated AIF commitment and payment workflow. Submitting or confirming here does not execute any real bank transfer.
                  </p>
                </div>

                {metrics.status === "Allocated" && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#D6E2FF] bg-[#EEF3FF] p-3 text-[12px] font-semibold text-[#3563E9]">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>Final share allocation completed for this campaign.</span>
                  </div>
                )}
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}

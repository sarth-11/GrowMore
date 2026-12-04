"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import { AlertCircle, ArrowLeft, Info, RefreshCw } from "lucide-react";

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
  resolveCampaignGoal,
  resolveCampaignMinimumInvestment,
  resolveCampaignRaised,
} from "@/services/campaigns/campaignService";
import { submitInvestmentCommitment } from "@/services/investor/investorDashboardService";
import { useAuthStore } from "@/store/authStore";
import type { CampaignDetails } from "@/types";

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
  const [submitting, setSubmitting] = useState(false);

  const loadCampaign = useCallback(async () => {
    if (!campaignId) return;
    setLoading(true);
    setErrorMessage(null);
    try {
      const fetchedCampaign = await fetchCampaignById(campaignId);
      setCampaign(fetchedCampaign);
      if (fetchedCampaign) {
        const minTicket = resolveCampaignMinimumInvestment(fetchedCampaign);
        setCommitmentAmount(String(minTicket > 0 ? minTicket : 10000));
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

  async function handleCommitmentSubmission(event: React.FormEvent) {
    event.preventDefault();
    if (!hydrated) return;

    if (!authToken || !currentUser) {
      router.push(`/login?redirect=/campaigns/${campaignId}`);
      return;
    }
    if (currentUser.role !== "investor") {
      toast.error("Only verified investor accounts can submit commitments.");
      return;
    }

    const numericAmount = Number(commitmentAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error("Enter a valid positive commitment amount.");
      return;
    }

    setSubmitting(true);
    try {
      await submitInvestmentCommitment({
        campaign_id: campaignId,
        amount: numericAmount,
      });
      toast.success("Simulated commitment recorded successfully.");
      await loadCampaign();
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Unable to submit commitment."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <Link
        href="/campaigns"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Campaigns
      </Link>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 animate-pulse space-y-4">
          <div className="h-6 w-56 rounded bg-slate-200" />
          <div className="h-4 w-72 rounded bg-slate-100" />
          <div className="h-28 rounded-lg bg-slate-100" />
        </div>
      ) : errorMessage ? (
        <div className="rounded-xl border border-rose-200 bg-white p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <h1 className="text-sm font-semibold text-slate-900">Unable to load campaign</h1>
                <p className="mt-1 text-xs text-slate-600">{errorMessage}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadCampaign()} className="gap-1.5">
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        </div>
      ) : !campaign ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <h1 className="text-base font-semibold text-slate-900">Campaign Not Found</h1>
          <p className="mt-1 text-xs text-slate-500">
            The requested startup campaign does not exist or is no longer available.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-xl font-semibold text-slate-900">
                  {campaign.startup?.brand_name || campaign.title || "Startup Campaign"}
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  {campaign.startup?.legal_name}
                  {campaign.startup?.sector ? ` · ${campaign.startup.sector}` : ""}
                  {campaign.startup?.city ? ` · ${campaign.startup.city}` : ""}
                </p>
              </div>
              <span className="inline-flex rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-xs font-medium text-emerald-700">
                {normalizeCampaignStatus(campaign.status)}
              </span>
            </div>

            {campaign.description && (
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {campaign.description}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
              <div className="rounded-lg bg-slate-50 p-3">
                <span className="text-slate-500">Target Goal</span>
                <p className="mt-1 font-semibold text-slate-900">
                  {formatCompactInr(resolveCampaignGoal(campaign))}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <span className="text-slate-500">Committed</span>
                <p className="mt-1 font-semibold text-slate-900">
                  {formatCompactInr(resolveCampaignRaised(campaign))}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <span className="text-slate-500">Equity Offered</span>
                <p className="mt-1 font-semibold text-slate-900">{campaign.equity_offered}%</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <span className="text-slate-500">Closing Date</span>
                <p className="mt-1 font-semibold text-slate-900">
                  {formatDisplayDate(resolveCampaignDeadline(campaign))}
                </p>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs text-slate-500 mb-1.5">
                <span>Funding Progress</span>
                <span className="font-semibold text-slate-700">
                  {calculateFundingProgress(
                    resolveCampaignRaised(campaign),
                    resolveCampaignGoal(campaign)
                  )}
                  %
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-blue-600"
                  style={{
                    width: `${calculateFundingProgress(
                      resolveCampaignRaised(campaign),
                      resolveCampaignGoal(campaign)
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>

          <aside className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 h-fit">
            <h2 className="text-sm font-semibold text-slate-900">Submit Simulated Commitment</h2>
            <form onSubmit={handleCommitmentSubmission} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-700">
                  Commitment Amount (Min: {formatInrCurrency(resolveCampaignMinimumInvestment(campaign))})
                </label>
                <input
                  required
                  type="number"
                  min={Math.max(1, resolveCampaignMinimumInvestment(campaign))}
                  value={commitmentAmount}
                  onChange={(event) => setCommitmentAmount(event.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>
              <Button type="submit" size="sm" loading={submitting} className="w-full">
                {hydrated && currentUser?.role === "investor"
                  ? "Submit Commitment Intent"
                  : "Sign In as Investor to Commit"}
              </Button>
            </form>

            <div className="flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3 text-[11px] text-slate-600">
              <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-blue-600" />
              <p>
                Commitments recorded on GrowMore are simulated entries and do not execute real-money
                transfers.
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

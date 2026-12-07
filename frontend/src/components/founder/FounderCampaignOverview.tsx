"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Megaphone, Plus, X } from "lucide-react";

import Button from "@/components/ui/Button";
import { getApiErrorMessage } from "@/lib/api";
import {
  calculateFundingProgress,
  formatCompactInr,
  formatDisplayDate,
  formatInrCurrency,
} from "@/lib/utils";
import {
  normalizeCampaignStatus,
  resolveCampaignDeadline,
  resolveCampaignGoal,
  resolveCampaignRaised,
} from "@/services/campaigns/campaignService";
import {
  closeFounderCampaign,
  launchFounderCampaign,
} from "@/services/founder/founderDashboardService";
import type { CampaignDetails, InvestmentCommitment, StartupProfile } from "@/types";

interface FounderCampaignOverviewProps {
  startupProfile: StartupProfile | null;
  campaignList: CampaignDetails[];
  commitmentList: InvestmentCommitment[];
  loading: boolean;
  onCampaignsUpdated: () => Promise<void>;
}

const STATUS_BADGE_MAP: Record<
  "Active" | "Draft" | "Closed" | "Allocated" | "Cancelled",
  string
> = {
  Active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Draft: "bg-amber-50 text-amber-700 border-amber-200",
  Closed: "bg-slate-100 text-slate-700 border-slate-200",
  Allocated: "bg-blue-50 text-blue-700 border-blue-200",
  Cancelled: "bg-rose-50 text-rose-700 border-rose-200",
};

export default function FounderCampaignOverview({
  startupProfile,
  campaignList,
  commitmentList,
  loading,
  onCampaignsUpdated,
}: FounderCampaignOverviewProps) {
  const [launchModalOpen, setLaunchModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [closingId, setClosingId] = useState<string | null>(null);

  const [targetAmount, setTargetAmount] = useState("1000000");
  const [equityOffered, setEquityOffered] = useState("5");
  const [minimumInvestment, setMinimumInvestment] = useState("10000");
  const [deadline, setDeadline] = useState("");

  async function handleCampaignLaunch(event: React.FormEvent) {
    event.preventDefault();
    if (!deadline) {
      toast.error("Please choose a future campaign closing date.");
      return;
    }

    setSubmitting(true);
    try {
      await launchFounderCampaign({
        target_amount: Number(targetAmount),
        equity_offered: Number(equityOffered),
        min_investment: Number(minimumInvestment),
        deadline: new Date(deadline).toISOString(),
      });
      toast.success("Campaign created successfully.");
      setLaunchModalOpen(false);
      await onCampaignsUpdated();
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Unable to launch campaign."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCampaignClose(campaignId: string) {
    setClosingId(campaignId);
    try {
      await closeFounderCampaign(campaignId);
      toast.success("Campaign closed.");
      await onCampaignsUpdated();
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Unable to close campaign."));
    } finally {
      setClosingId(null);
    }
  }

  if (loading) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 animate-pulse space-y-3">
        <div className="h-5 w-44 rounded bg-slate-200" />
        {[1, 2].map((index) => (
          <div key={index} className="h-20 rounded-lg bg-slate-100" />
        ))}
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <Megaphone className="h-4 w-4 text-blue-600" />
          <h2 className="text-sm font-semibold text-slate-900">Campaign Overview</h2>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={!startupProfile}
          onClick={() => setLaunchModalOpen(true)}
          className="gap-1.5"
        >
          <Plus className="h-3.5 w-3.5" />
          Launch Campaign
        </Button>
      </div>

      {campaignList.length === 0 ? (
        <div className="py-10 text-center">
          <Megaphone className="mx-auto h-7 w-7 text-slate-300" />
          <p className="mt-2.5 text-sm font-medium text-slate-700">No campaigns created yet</p>
          <p className="mt-1 text-xs text-slate-500">
            {startupProfile
              ? "Launch a fundraising round to start accepting simulated investor commitments."
              : "Register your startup first before creating a fundraising campaign."}
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {campaignList.map((campaign) => {
            const normalizedStatus = normalizeCampaignStatus(campaign.status);
            const targetGoal = resolveCampaignGoal(campaign);
            const raisedAmount = resolveCampaignRaised(campaign);
            const progressPercentage = calculateFundingProgress(raisedAmount, targetGoal);
            const campaignCommitmentCount = commitmentList.filter(
              (commitment) => commitment.campaign_id === campaign._id
            ).length;
            const canClose = campaign.status.trim().toLowerCase() === "live";

            return (
              <div
                key={campaign._id}
                className="rounded-xl border border-slate-200 p-4 flex flex-col gap-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {campaign.title || startupProfile?.brand_name || "Fundraising Campaign"}
                      </h3>
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${STATUS_BADGE_MAP[normalizedStatus]}`}
                      >
                        {normalizedStatus}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Created {formatDisplayDate(campaign.created_at)}
                      {resolveCampaignDeadline(campaign)
                        ? ` · Ends ${formatDisplayDate(resolveCampaignDeadline(campaign))}`
                        : ""}
                    </p>
                  </div>

                  {canClose && (
                    <Button
                      variant="outline"
                      size="sm"
                      loading={closingId === campaign._id}
                      onClick={() => void handleCampaignClose(campaign._id)}
                    >
                      Close Campaign
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <span className="text-slate-500">Target Goal</span>
                    <p className="mt-0.5 font-semibold text-slate-900">
                      {formatCompactInr(targetGoal)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <span className="text-slate-500">Committed Raised</span>
                    <p className="mt-0.5 font-semibold text-slate-900">
                      {formatInrCurrency(raisedAmount)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <span className="text-slate-500">Commitments</span>
                    <p className="mt-0.5 font-semibold text-slate-900">{campaignCommitmentCount}</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <span className="text-slate-500">Equity Offered</span>
                    <p className="mt-0.5 font-semibold text-slate-900">
                      {campaign.equity_offered}%
                    </p>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                    <span>Campaign Progress</span>
                    <span className="font-medium text-slate-700">{progressPercentage}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all"
                      style={{ width: `${progressPercentage}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {launchModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          onClick={() => !submitting && setLaunchModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-slate-900">Launch Fundraising Campaign</h3>
              <button
                type="button"
                onClick={() => setLaunchModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close campaign modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCampaignLaunch} className="mt-4 space-y-3.5">
              <div>
                <label className="text-xs font-medium text-slate-700">
                  Target Funding Amount (INR, min ₹1,00,000)
                </label>
                <input
                  required
                  type="number"
                  min={100000}
                  value={targetAmount}
                  onChange={(event) => setTargetAmount(event.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700">
                  Equity Offered (%, 0.1 - 49)
                </label>
                <input
                  required
                  type="number"
                  step="0.1"
                  min={0.1}
                  max={49}
                  value={equityOffered}
                  onChange={(event) => setEquityOffered(event.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700">
                  Minimum Investment Ticket (INR)
                </label>
                <input
                  required
                  type="number"
                  min={1000}
                  value={minimumInvestment}
                  onChange={(event) => setMinimumInvestment(event.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700">Closing Date</label>
                <input
                  required
                  type="datetime-local"
                  value={deadline}
                  onChange={(event) => setDeadline(event.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={submitting}
                  onClick={() => setLaunchModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" loading={submitting}>
                  Launch Campaign
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

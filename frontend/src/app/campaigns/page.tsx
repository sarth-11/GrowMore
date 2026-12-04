"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, Megaphone, RefreshCw } from "lucide-react";

import Button from "@/components/ui/Button";
import { getApiErrorMessage } from "@/lib/api";
import {
  calculateFundingProgress,
  formatCompactInr,
  formatDisplayDate,
} from "@/lib/utils";
import {
  fetchLiveCampaigns,
  normalizeCampaignStatus,
  resolveCampaignDeadline,
  resolveCampaignGoal,
  resolveCampaignRaised,
} from "@/services/campaigns/campaignService";
import type { CampaignDetails } from "@/types";

export default function CampaignsPage() {
  const [campaignList, setCampaignList] = useState<CampaignDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadLiveCampaigns = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const campaigns = await fetchLiveCampaigns();
      setCampaignList(campaigns);
    } catch (err: unknown) {
      setCampaignList([]);
      setErrorMessage(getApiErrorMessage(err, "Unable to load live startup campaigns."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLiveCampaigns();
  }, [loadLiveCampaigns]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Live Campaigns</h1>
          <p className="mt-2 text-slate-500">
            Browse active fundraising rounds from early-stage Indian startups
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={loading}
          onClick={() => void loadLiveCampaigns()}
          className="gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {loading ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((index) => (
            <div
              key={index}
              className="rounded-2xl bg-white border border-slate-200/80 p-6 animate-pulse space-y-4"
            >
              <div className="h-5 w-40 rounded bg-slate-200" />
              <div className="h-3.5 w-28 rounded bg-slate-100" />
              <div className="h-2.5 w-full rounded bg-slate-100" />
              <div className="h-9 w-full rounded-lg bg-slate-100" />
            </div>
          ))}
        </div>
      ) : errorMessage ? (
        <div className="mt-8 rounded-2xl border border-rose-200 bg-white p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Unable to load campaigns</h2>
                <p className="mt-1 text-xs text-slate-600">{errorMessage}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadLiveCampaigns()}>
              Retry
            </Button>
          </div>
        </div>
      ) : campaignList.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <Megaphone className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-800">
            No live campaigns at the moment
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Check back once founders publish approved fundraising campaigns.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {campaignList.map((campaign) => (
            <CampaignCard key={campaign._id} campaign={campaign} />
          ))}
        </div>
      )}
    </div>
  );
}

function CampaignCard({ campaign }: { campaign: CampaignDetails }) {
  const targetGoal = resolveCampaignGoal(campaign);
  const raisedAmount = resolveCampaignRaised(campaign);
  const progressPercentage = calculateFundingProgress(raisedAmount, targetGoal);
  const deadline = resolveCampaignDeadline(campaign);

  return (
    <div className="rounded-2xl bg-white border border-slate-200/80 p-6 shadow-xs flex flex-col gap-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {campaign.startup?.brand_name || campaign.title || "Startup Campaign"}
          </h2>
          <p className="text-sm text-slate-500">
            {campaign.startup?.custom_sector || campaign.startup?.sector || "Sector unlisted"}
            {campaign.startup?.city ? ` · ${campaign.startup.city}` : ""}
          </p>
        </div>
        <span className="inline-flex rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
          {normalizeCampaignStatus(campaign.status)}
        </span>
      </div>

      <div className="flex justify-between text-sm text-slate-700">
        <span>
          <span className="font-semibold text-blue-600">{campaign.equity_offered}%</span> equity
        </span>
        <span>Target: {formatCompactInr(targetGoal)}</span>
      </div>

      <div>
        <div className="h-2 rounded-full bg-slate-100">
          <div
            className="h-2 rounded-full bg-blue-600"
            style={{ width: `${progressPercentage}%` }}
          />
        </div>
        <div className="mt-1 flex justify-between text-xs text-slate-400">
          <span>{formatCompactInr(raisedAmount)} committed</span>
          <span>{progressPercentage}%</span>
        </div>
      </div>

      <div className="text-xs text-slate-400">
        {deadline ? `Closes ${formatDisplayDate(deadline)}` : `Created ${formatDisplayDate(campaign.created_at)}`}
      </div>

      <Link href={`/campaigns/${campaign._id}`} className="mt-auto">
        <Button className="w-full" size="sm">
          View & Invest
        </Button>
      </Link>
    </div>
  );
}

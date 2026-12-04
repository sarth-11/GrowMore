"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowUpRight, Building2, RefreshCw } from "lucide-react";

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

export default function FeaturedStartups() {
  const [liveCampaigns, setLiveCampaigns] = useState<CampaignDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadFeaturedCampaigns = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const campaigns = await fetchLiveCampaigns();
      setLiveCampaigns(campaigns);
    } catch (err: unknown) {
      setLiveCampaigns([]);
      setErrorMessage(getApiErrorMessage(err, "Unable to load live startup campaigns."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFeaturedCampaigns();
  }, [loadFeaturedCampaigns]);

  return (
    <section className="py-20 lg:py-28 bg-[#F5F7FB] border-b border-[#E3E8F0]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center rounded-full bg-[#EAF0FF] px-3.5 py-1 text-xs font-semibold text-[#2457C5] mb-3">
            Live Campaigns
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#17294D]">
            Startups Raising on GrowMore
          </h2>
          <p className="mt-3 text-base text-[#46536A] leading-relaxed">
            Explore real early-stage fundraising rounds currently published on GrowMore. All commitment workflows operate in a simulated AIF environment.
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((index) => (
              <div
                key={index}
                className="rounded-2xl bg-white border border-[#E3E8F0] p-6 animate-pulse space-y-4"
              >
                <div className="h-5 w-40 rounded bg-slate-200" />
                <div className="h-4 w-28 rounded bg-slate-100" />
                <div className="h-3 w-full rounded bg-slate-100" />
                <div className="h-9 w-full rounded-lg bg-slate-100" />
              </div>
            ))}
          </div>
        ) : errorMessage ? (
          <div className="max-w-xl mx-auto rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-2xs">
            <AlertCircle className="mx-auto h-7 w-7 text-rose-600" />
            <h3 className="mt-2.5 text-sm font-semibold text-[#17294D]">
              Failed to load startup campaigns
            </h3>
            <p className="mt-1 text-xs text-[#46536A]">{errorMessage}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadFeaturedCampaigns()}
              className="mt-4 gap-1.5"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        ) : liveCampaigns.length === 0 ? (
          <div className="max-w-xl mx-auto rounded-2xl border border-[#E3E8F0] bg-white p-8 text-center shadow-2xs">
            <Building2 className="mx-auto h-8 w-8 text-slate-300" />
            <h3 className="mt-3 text-base font-semibold text-[#17294D]">
              No Live Campaigns Yet
            </h3>
            <p className="mt-1.5 text-sm text-[#46536A]">
              Live fundraising rounds published by verified founders will appear here automatically.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link href="/signup?role=startup">
                <Button size="sm" className="gap-1.5">
                  Raise as Founder
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
              <Link href="/campaigns">
                <Button variant="outline" size="sm">
                  Browse Campaigns Page
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {liveCampaigns.slice(0, 6).map((campaign) => {
              const targetGoal = resolveCampaignGoal(campaign);
              const raisedAmount = resolveCampaignRaised(campaign);
              const progressPercentage = calculateFundingProgress(raisedAmount, targetGoal);
              const statusLabel = normalizeCampaignStatus(campaign.status);

              return (
                <div
                  key={campaign._id}
                  className="rounded-2xl bg-white border border-[#E3E8F0] p-6 shadow-2xs hover:shadow-md hover:border-[#2457C5]/30 transition-all flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-[#17294D]">
                          {campaign.startup?.brand_name || campaign.title || "Startup Campaign"}
                        </h3>
                        <p className="text-xs text-[#64718A] mt-0.5">
                          {campaign.startup?.custom_sector ||
                            campaign.startup?.sector ||
                            "Sector unlisted"}
                          {campaign.startup?.city ? ` · ${campaign.startup.city}` : ""}
                        </p>
                      </div>
                      <span className="inline-flex rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        {statusLabel}
                      </span>
                    </div>

                    <div className="mt-4 flex justify-between text-xs text-[#46536A]">
                      <span>
                        <strong className="text-[#2457C5]">{campaign.equity_offered}%</strong> equity
                      </span>
                      <span>Target: {formatCompactInr(targetGoal)}</span>
                    </div>

                    <div className="mt-2.5">
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#2457C5]"
                          style={{ width: `${progressPercentage}%` }}
                        />
                      </div>
                      <div className="mt-1.5 flex justify-between text-[11px] text-[#64718A]">
                        <span>{formatCompactInr(raisedAmount)} committed</span>
                        <span>{progressPercentage}%</span>
                      </div>
                    </div>

                    {resolveCampaignDeadline(campaign) && (
                      <p className="mt-3 text-[11px] text-[#64718A]">
                        Ends {formatDisplayDate(resolveCampaignDeadline(campaign))}
                      </p>
                    )}
                  </div>

                  <Link href={`/campaigns/${campaign._id}`}>
                    <Button variant="outline" size="sm" className="w-full gap-1.5">
                      View Details
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

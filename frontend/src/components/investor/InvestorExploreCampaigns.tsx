"use client";

import Link from "next/link";
import { Compass, ExternalLink } from "lucide-react";

import Button from "@/components/ui/Button";
import {
  calculateFundingProgress,
  formatCompactInr,
  formatInrCurrency,
} from "@/lib/utils";
import {
  normalizeCampaignStatus,
  resolveCampaignGoal,
  resolveCampaignMinimumInvestment,
  resolveCampaignRaised,
} from "@/services/campaigns/campaignService";
import type { CampaignDetails } from "@/types";

interface InvestorExploreCampaignsProps {
  liveCampaigns: CampaignDetails[];
  loading: boolean;
}

export default function InvestorExploreCampaigns({
  liveCampaigns,
  loading,
}: InvestorExploreCampaignsProps) {
  if (loading) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 animate-pulse space-y-3">
        <div className="h-5 w-44 rounded bg-slate-200" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2].map((index) => (
            <div key={index} className="h-36 rounded-lg bg-slate-100" />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-blue-600" />
          <h2 className="text-sm font-semibold text-slate-900">Explore Startups</h2>
        </div>
        <Link href="/campaigns" className="text-xs font-medium text-blue-600 hover:underline">
          View all campaigns
        </Link>
      </div>

      {liveCampaigns.length === 0 ? (
        <div className="py-10 text-center">
          <Compass className="mx-auto h-7 w-7 text-slate-300" />
          <p className="mt-2.5 text-sm font-medium text-slate-700">
            No live startup campaigns available right now
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Approved startup rounds will appear here as soon as they go live on GrowMore.
          </p>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {liveCampaigns.slice(0, 6).map((campaign) => {
            const targetGoal = resolveCampaignGoal(campaign);
            const raisedAmount = resolveCampaignRaised(campaign);
            const minimumTicket = resolveCampaignMinimumInvestment(campaign);
            const progressPercentage = calculateFundingProgress(raisedAmount, targetGoal);
            const statusLabel = normalizeCampaignStatus(campaign.status);

            return (
              <div
                key={campaign._id}
                className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3 hover:border-blue-300 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        {campaign.startup?.brand_name || campaign.title || "Startup Campaign"}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {campaign.startup?.custom_sector ||
                          campaign.startup?.sector ||
                          "Sector unlisted"}
                        {campaign.startup?.city ? ` · ${campaign.startup.city}` : ""}
                      </p>
                    </div>
                    <span className="inline-flex rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                      {statusLabel}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-lg bg-slate-50 p-2">
                      <span className="text-slate-500">Target</span>
                      <p className="font-semibold text-slate-900">
                        {formatCompactInr(targetGoal)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2">
                      <span className="text-slate-500">Equity</span>
                      <p className="font-semibold text-slate-900">{campaign.equity_offered}%</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2">
                      <span className="text-slate-500">Min. Ticket</span>
                      <p className="font-semibold text-slate-900">
                        {formatInrCurrency(minimumTicket)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                      <span>{formatCompactInr(raisedAmount)} committed</span>
                      <span>{progressPercentage}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{ width: `${progressPercentage}%` }}
                      />
                    </div>
                  </div>
                </div>

                <Link href={`/campaigns/${campaign._id}`}>
                  <Button variant="outline" size="sm" className="w-full gap-1.5">
                    View Details
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

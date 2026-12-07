"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Compass, ExternalLink, Filter, Search } from "lucide-react";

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
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIndustry, setSelectedIndustry] = useState("");
  const [selectedStage, setSelectedStage] = useState("");

  const availableIndustries = useMemo(() => {
    const sectors = new Set<string>();
    for (const campaign of liveCampaigns) {
      const sector = campaign.startup?.custom_sector || campaign.startup?.sector;
      if (sector) sectors.add(sector);
    }
    return Array.from(sectors).sort();
  }, [liveCampaigns]);

  const availableStages = useMemo(() => {
    const stages = new Set<string>();
    for (const campaign of liveCampaigns) {
      if (campaign.startup?.stage) stages.add(campaign.startup.stage);
    }
    return Array.from(stages).sort();
  }, [liveCampaigns]);

  const filteredCampaigns = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return liveCampaigns.filter((campaign) => {
      const brandName = (campaign.startup?.brand_name || campaign.title || "").toLowerCase();
      const industry = (campaign.startup?.custom_sector || campaign.startup?.sector || "").toLowerCase();
      const city = (campaign.startup?.city || "").toLowerCase();
      const stage = (campaign.startup?.stage || "").toLowerCase();

      if (query && !brandName.includes(query) && !industry.includes(query) && !city.includes(query)) {
        return false;
      }
      if (selectedIndustry && industry !== selectedIndustry.toLowerCase()) {
        return false;
      }
      if (selectedStage && stage !== selectedStage.toLowerCase()) {
        return false;
      }
      return true;
    });
  }, [liveCampaigns, searchQuery, selectedIndustry, selectedStage]);

  function handleResetFilters() {
    setSearchQuery("");
    setSelectedIndustry("");
    setSelectedStage("");
  }

  if (loading) {
    return (
      <section className="space-y-4">
        <div className="h-11 rounded-xl bg-slate-200/70 animate-pulse" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((index) => (
            <div key={index} className="h-48 rounded-xl border border-slate-200 bg-white p-5 animate-pulse space-y-3">
              <div className="h-4 w-36 rounded bg-slate-200" />
              <div className="h-3 w-24 rounded bg-slate-100" />
              <div className="h-16 rounded-lg bg-slate-100" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-5">
      {/* VentureWise-style Search & Filter Toolbar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 max-w-xl">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search startups by name, industry, or location"
            className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex items-center">
            <Filter className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-500" />
            <select
              aria-label="Filter by stage"
              value={selectedStage}
              onChange={(event) => setSelectedStage(event.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none"
            >
              <option value="">All Stages</option>
              {availableStages.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
          </div>

          <select
            aria-label="Filter by industry"
            value={selectedIndustry}
            onChange={(event) => setSelectedIndustry(event.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none"
          >
            <option value="">Industry</option>
            {availableIndustries.map((industry) => (
              <option key={industry} value={industry}>
                {industry}
              </option>
            ))}
          </select>

          <Button
            type="button"
            size="sm"
            onClick={handleResetFilters}
            className="h-10 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg px-4"
          >
            Reset Filters
          </Button>
        </div>
      </div>

      {filteredCampaigns.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-slate-200 bg-white py-12 px-4 text-center">
          <Compass className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-800">
            {liveCampaigns.length === 0
              ? "No Live Startup Campaigns Available"
              : "No Startups Match Your Filters"}
          </p>
          <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
            {liveCampaigns.length === 0
              ? "Approved startup fundraising rounds will appear here as soon as they go live on GrowMore."
              : "Try clearing or adjusting your search query, industry, or stage filters."}
          </p>
          {liveCampaigns.length > 0 && (
            <Button
              size="sm"
              onClick={handleResetFilters}
              className="mt-4 bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              Reset Filters
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredCampaigns.map((campaign) => {
            const targetGoal = resolveCampaignGoal(campaign);
            const raisedAmount = resolveCampaignRaised(campaign);
            const minimumTicket = resolveCampaignMinimumInvestment(campaign);
            const progressPercentage = calculateFundingProgress(raisedAmount, targetGoal);
            const statusLabel = normalizeCampaignStatus(campaign.status);

            return (
              <div
                key={campaign._id}
                className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4 hover:border-emerald-300 transition-colors shadow-2xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">
                        {campaign.startup?.brand_name || campaign.title || "Startup Campaign"}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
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

                  <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                      <span className="text-slate-500 block">Target</span>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        {formatCompactInr(targetGoal)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                      <span className="text-slate-500 block">Equity</span>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        {campaign.equity_offered}%
                      </p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                      <span className="text-slate-500 block">Min. Ticket</span>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        {formatInrCurrency(minimumTicket)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3.5">
                    <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                      <span>{formatCompactInr(raisedAmount)} committed</span>
                      <span className="font-semibold text-slate-700">{progressPercentage}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600"
                        style={{ width: `${progressPercentage}%` }}
                      />
                    </div>
                  </div>
                </div>

                <Link href={`/campaigns/${campaign._id}`}>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-1.5 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/40"
                  >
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

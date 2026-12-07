"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bookmark,
  Compass,
  Filter,
  Search,
  ShieldCheck,
} from "lucide-react";
import toast from "react-hot-toast";

import { CampaignShowcaseCard } from "@/components/dashboard/CampaignShowcaseCard";
import {
  EmptyStateCard,
  ErrorBanner,
} from "@/components/dashboard/CommonStates";
import { useInvestorWorkspace } from "@/contexts/InvestorWorkspaceContext";
import {
  normalizeCampaignStatus,
  resolveCampaignMinimumInvestment,
  resolveCampaignRaised,
} from "@/services/campaigns/campaignService";

function ExploreStartupsContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";

  const {
    liveCampaigns,
    watchlistIds,
    toggleWatchlist,
    loading,
    errorMessage,
    refreshInvestorDashboard,
  } = useInvestorWorkspace();

  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedSector, setSelectedSector] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<"newest" | "raised" | "min_investment">("newest");

  const availableSectors = useMemo(() => {
    const sectors = new Set<string>();
    for (const campaign of liveCampaigns) {
      const sector = campaign.startup?.sector || campaign.startup?.custom_sector;
      if (sector) sectors.add(sector);
    }
    return ["ALL", ...Array.from(sectors).sort()];
  }, [liveCampaigns]);

  const filteredCampaigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = liveCampaigns.filter((campaign) => {
      const sector =
        campaign.startup?.sector || campaign.startup?.custom_sector || "Startup";
      const status = normalizeCampaignStatus(campaign.status);

      if (selectedSector !== "ALL" && sector !== selectedSector) {
        return false;
      }
      if (statusFilter === "Active" && status !== "Active") {
        return false;
      }
      if (statusFilter === "Closed" && status !== "Closed") {
        return false;
      }

      if (!q) return true;
      const haystack = [
        campaign.title,
        campaign.description,
        campaign.startup?.brand_name,
        campaign.startup?.legal_name,
        sector,
        campaign.startup?.city,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "raised") {
        return resolveCampaignRaised(b) - resolveCampaignRaised(a);
      }
      if (sortBy === "min_investment") {
        return (
          resolveCampaignMinimumInvestment(a) - resolveCampaignMinimumInvestment(b)
        );
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [liveCampaigns, searchQuery, selectedSector, statusFilter, sortBy]);

  const handleToggleWatchlist = (campaignId: string) => {
    const added = toggleWatchlist(campaignId);
    toast.success(added ? "Saved to your watchlist" : "Removed from watchlist");
  };

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedSector("ALL");
    setStatusFilter("ALL");
    setSortBy("newest");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#172B4D] tracking-tight">
            Explore startups
          </h1>
          <p className="text-[13.5px] text-[#6B778C] mt-1">
            Browse verified startups actively raising simulated investment rounds on GrowMore.
          </p>
        </div>

        <Link
          href="/investor/watchlist"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCE3EF] bg-white text-[13px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD] transition-colors self-start sm:self-auto"
        >
          <Bookmark className="h-4 w-4 text-[#3563E9]" />
          <span>Watchlist ({watchlistIds.length})</span>
        </Link>
      </div>

      {errorMessage && (
        <ErrorBanner message={errorMessage} onRetry={refreshInvestorDashboard} />
      )}

      {/* Search & Filters */}
      <div className="bg-white rounded-[18px] border border-[#E9EDF4] p-4 shadow-[0_2px_10px_rgba(23,43,77,0.03)]">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#8993A4] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search companies, sectors, or campaign titles..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E9EDF4] bg-[#F8FAFD] text-[13.5px] text-[#172B4D] placeholder:text-[#8993A4] focus:outline-none focus:bg-white focus:border-[#3563E9]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative inline-flex items-center">
              <Filter className="h-3.5 w-3.5 text-[#8993A4] absolute left-3 pointer-events-none" />
              <select
                value={selectedSector}
                onChange={(e) => setSelectedSector(e.target.value)}
                aria-label="Filter by sector"
                className="pl-8 pr-7 py-2.5 rounded-xl border border-[#E9EDF4] bg-white text-[13px] font-semibold text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
              >
                {availableSectors.map((sector) => (
                  <option key={sector} value={sector}>
                    {sector === "ALL" ? "All sectors" : sector}
                  </option>
                ))}
              </select>
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="px-3.5 py-2.5 rounded-xl border border-[#E9EDF4] bg-white text-[13px] font-semibold text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
            >
              <option value="ALL">All statuses</option>
              <option value="Active">Funding</option>
              <option value="Closed">Closed</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "newest" | "raised" | "min_investment")
              }
              aria-label="Sort campaigns"
              className="px-3.5 py-2.5 rounded-xl border border-[#E9EDF4] bg-white text-[13px] font-semibold text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
            >
              <option value="newest">Newest first</option>
              <option value="raised">Most funded</option>
              <option value="min_investment">Lowest min ticket</option>
            </select>
          </div>
        </div>
      </div>

      {/* Meta strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <p className="text-[#5E6C84]">
          <span className="font-bold text-[#172B4D]">{filteredCampaigns.length}</span>{" "}
          {filteredCampaigns.length === 1 ? "opportunity" : "opportunities"} matching your criteria
        </p>
        <span className="inline-flex items-center gap-1.5 text-[#5E6C84]">
          <ShieldCheck className="h-4 w-4 text-[#36A58A]" />
          Every campaign is platform reviewed
        </span>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              className="h-[340px] rounded-[18px] bg-white border border-[#E9EDF4] animate-pulse"
            />
          ))}
        </div>
      ) : filteredCampaigns.length === 0 ? (
        <EmptyStateCard
          icon={Compass}
          title="No matching startup campaigns"
          description="Try clearing your search or switching sector filters to see all available opportunities."
          action={
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 rounded-xl bg-[#3563E9] text-white text-[13px] font-semibold hover:bg-[#2851C8] transition-colors"
            >
              Reset filters
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredCampaigns.map((campaign, idx) => (
            <CampaignShowcaseCard
              key={campaign._id}
              campaign={campaign}
              index={idx}
              isSaved={watchlistIds.includes(campaign._id)}
              onToggleSave={handleToggleWatchlist}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function InvestorExplorePage() {
  return (
    <Suspense
      fallback={
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-[340px] rounded-[18px] bg-white border border-[#E9EDF4] animate-pulse" />
          ))}
        </div>
      }
    >
      <ExploreStartupsContent />
    </Suspense>
  );
}

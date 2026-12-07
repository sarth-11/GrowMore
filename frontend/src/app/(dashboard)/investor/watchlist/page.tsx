"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, Compass, Search, TrendingUp } from "lucide-react";
import toast from "react-hot-toast";

import { CampaignShowcaseCard } from "@/components/dashboard/CampaignShowcaseCard";
import { EmptyStateCard, ErrorBanner } from "@/components/dashboard/CommonStates";
import { useInvestorWorkspace } from "@/contexts/InvestorWorkspaceContext";

export default function InvestorWatchlistPage() {
  const {
    liveCampaigns,
    watchlistIds,
    toggleWatchlist,
    loading,
    errorMessage,
    refreshInvestorDashboard,
  } = useInvestorWorkspace();

  const [searchQuery, setSearchQuery] = useState("");

  const savedCampaigns = useMemo(() => {
    const savedSet = new Set(watchlistIds);
    const matches = liveCampaigns.filter((c) => savedSet.has(c._id));
    const q = searchQuery.trim().toLowerCase();
    if (!q) return matches;
    return matches.filter((c) =>
      [c.title, c.startup?.brand_name, c.startup?.sector]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [liveCampaigns, watchlistIds, searchQuery]);

  const handleToggle = (campaignId: string) => {
    const added = toggleWatchlist(campaignId);
    toast.success(added ? "Added to watchlist" : "Removed from watchlist");
  };

  return (
    <div className="space-y-6">
      {/* Dark-blue SaaS Orbital Banner matching Screenshots 5 & 6 */}
      <div className="relative rounded-[22px] bg-gradient-to-br from-[#0B1732] via-[#132955] to-[#1D3E82] p-6 sm:p-8 text-white overflow-hidden shadow-[0_12px_32px_rgba(11,23,50,0.18)]">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-xl">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold tracking-[0.08em] uppercase text-[#93B4FF]">
              Founders to Watch
            </span>
            <h1 className="mt-3 text-[26px] sm:text-[30px] font-bold tracking-tight">
              Your curated startup watchlist
            </h1>
            <p className="mt-2 text-[14px] text-[#CBD6EC] leading-relaxed">
              Keep track of high-conviction campaigns before committing capital. Bookmark any startup from Explore to monitor its fundraising momentum here.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-[13px] font-semibold">
                <Bookmark className="h-4 w-4 text-[#7DA4FF]" />
                {savedCampaigns.length} saved {savedCampaigns.length === 1 ? "campaign" : "campaigns"}
              </span>
              <Link
                href="/investor/explore"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-[#172B4D] text-[13px] font-semibold hover:bg-[#F5F7FC] transition-colors"
              >
                <Compass className="h-4 w-4 text-[#3563E9]" />
                <span>Discover more</span>
              </Link>
            </div>
          </div>

          {/* Orbital GrowMore Badge */}
          <div className="hidden md:flex items-center justify-center relative h-36 w-36 shrink-0">
            <div className="absolute inset-0 rounded-full border border-white/15 animate-[spin_28s_linear_infinite]" />
            <div className="absolute inset-4 rounded-full border border-dashed border-white/25" />
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-[#3563E9] to-[#4F7CF3] flex items-center justify-center shadow-[0_8px_24px_rgba(53,99,233,0.45)] border border-white/25">
              <TrendingUp className="h-7 w-7 text-white" strokeWidth={2.3} />
            </div>
          </div>
        </div>
      </div>

      {errorMessage && (
        <ErrorBanner message={errorMessage} onRetry={refreshInvestorDashboard} />
      )}

      {savedCampaigns.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative max-w-md w-full">
            <Search className="h-4 w-4 text-[#8993A4] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search your saved startups..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E9EDF4] bg-white text-[13.5px] text-[#172B4D] placeholder:text-[#8993A4] focus:outline-none focus:border-[#3563E9]"
            />
          </div>
          <p className="text-[12.5px] text-[#8993A4]">
            Watchlist bookmarks are saved specifically to your account.
          </p>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-[340px] rounded-[18px] bg-white border border-[#E9EDF4] animate-pulse"
            />
          ))}
        </div>
      ) : savedCampaigns.length === 0 ? (
        <EmptyStateCard
          icon={Bookmark}
          title="Your watchlist is empty"
          description="Save interesting startup campaigns from Explore Startups to compare terms and monitor progress over time."
          action={
            <Link
              href="/investor/explore"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#3563E9] text-white text-[13px] font-semibold hover:bg-[#2851C8] transition-colors"
            >
              <Compass className="h-4 w-4" />
              <span>Explore startups</span>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {savedCampaigns.map((campaign, idx) => (
            <CampaignShowcaseCard
              key={campaign._id}
              campaign={campaign}
              index={idx}
              isSaved
              onToggleSave={handleToggle}
            />
          ))}
        </div>
      )}
    </div>
  );
}

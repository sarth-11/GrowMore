"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Bookmark } from "lucide-react";
import { CampaignDetails } from "@/types";
import {
  calculateFundingProgress,
  formatInrCurrency,
} from "@/lib/utils";
import {
  normalizeCampaignStatus,
  resolveCampaignGoal,
  resolveCampaignMinimumInvestment,
  resolveCampaignRaised,
} from "@/services/campaigns/campaignService";

interface CampaignShowcaseCardProps {
  campaign: CampaignDetails;
  index?: number;
  isSaved?: boolean;
  onToggleSave?: (campaignId: string) => void;
  actionHref?: string;
  actionLabel?: string;
}

const BANNER_GRADIENTS = [
  "from-[#2563EB] via-[#4F7CF3] to-[#7C6EEB]",
  "from-[#6D5BD0] via-[#8872E8] to-[#A694F5]",
  "from-[#0F6E8C] via-[#2684A6] to-[#4A6CF7]",
  "from-[#9D50BB] via-[#B465DA] to-[#E29587]",
  "from-[#1E3A8A] via-[#2F59D1] to-[#3B82F6]",
  "from-[#0E7490] via-[#1D8FA3] to-[#3B82F6]",
];

export function CampaignShowcaseCard({
  campaign,
  index = 0,
  isSaved = false,
  onToggleSave,
  actionHref,
  actionLabel = "View campaign",
}: CampaignShowcaseCardProps) {
  const startupName =
    campaign.startup?.brand_name ||
    campaign.startup?.legal_name ||
    campaign.title ||
    "Verified Startup";
  const campaignTitle =
    campaign.title ||
    campaign.description ||
    campaign.startup?.product_summary ||
    `${startupName} Fundraising Round`;
  const industry =
    campaign.startup?.sector || campaign.startup?.custom_sector || "Startup";
  const raised = resolveCampaignRaised(campaign);
  const goal = resolveCampaignGoal(campaign);
  const minInv = resolveCampaignMinimumInvestment(campaign);
  const progress = calculateFundingProgress(raised, goal);
  const equityOffered = campaign.equity_offered ?? 0;
  const status = normalizeCampaignStatus(campaign.status);
  const gradient = BANNER_GRADIENTS[index % BANNER_GRADIENTS.length];
  const initialLetter = startupName.trim().charAt(0).toUpperCase() || "S";
  const detailHref = actionHref || `/campaigns/${campaign._id}`;

  const statusPill =
    status === "Active"
      ? {
          text: "Funding",
          cls: "bg-[#E6F7F2] text-[#1D886B]",
          dot: "bg-[#36A58A]",
        }
      : status === "Closed"
      ? {
          text: "Closed",
          cls: "bg-[#F4F5F7] text-[#6B778C]",
          dot: "bg-[#8993A4]",
        }
      : {
          text: "Draft",
          cls: "bg-[#FEF6E6] text-[#B97717]",
          dot: "bg-[#E5AE55]",
        };

  return (
    <div className="group bg-white rounded-[18px] border border-[#E9EDF4] overflow-hidden shadow-[0_2px_10px_rgba(23,43,77,0.03)] hover:shadow-[0_12px_28px_rgba(23,43,77,0.08)] hover:border-[#D6DFEE] transition-all flex flex-col">
      {/* Colored SaaS Banner */}
      <div
        className={`relative h-[140px] bg-gradient-to-br ${gradient} p-4 flex flex-col justify-between overflow-hidden`}
      >
        <svg
          viewBox="0 0 240 120"
          className="pointer-events-none absolute right-2 bottom-0 h-28 w-44 opacity-20"
          aria-hidden="true"
        >
          <circle cx="170" cy="65" r="56" fill="none" stroke="white" strokeWidth="1.2" />
          <circle cx="170" cy="65" r="38" fill="none" stroke="white" strokeWidth="1" />
          <rect x="132" y="76" width="8" height="32" rx="2" fill="none" stroke="white" strokeWidth="1.2" />
          <rect x="145" y="64" width="8" height="44" rx="2" fill="none" stroke="white" strokeWidth="1.2" />
          <rect x="158" y="54" width="8" height="54" rx="2" fill="none" stroke="white" strokeWidth="1.2" />
          <rect x="171" y="42" width="8" height="66" rx="2" fill="none" stroke="white" strokeWidth="1.2" />
        </svg>

        <div className="relative z-10 flex items-center justify-between gap-2">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/18 backdrop-blur-xs text-[11.5px] font-semibold text-white border border-white/15 truncate max-w-[175px]">
            {industry}
          </span>

          {onToggleSave && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onToggleSave(campaign._id);
              }}
              aria-label={isSaved ? `Remove ${startupName} from watchlist` : `Save ${startupName} to watchlist`}
              className={`h-8 w-8 rounded-full flex items-center justify-center border transition-all ${
                isSaved
                  ? "bg-white text-[#3563E9] border-white shadow-sm"
                  : "bg-white/15 text-white border-white/25 hover:bg-white/25"
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${isSaved ? "fill-[#3563E9]" : ""}`} />
            </button>
          )}
        </div>

        <div className="relative z-10 flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-white text-[#172B4D] font-bold text-[15px] flex items-center justify-center shadow-sm shrink-0">
            {initialLetter}
          </div>
          <span className="text-[14.5px] font-bold text-white truncate drop-shadow-xs">
            {startupName}
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0">
              <h4 className="text-[15px] font-bold text-[#172B4D] truncate group-hover:text-[#3563E9] transition-colors">
                {campaignTitle}
              </h4>
              <p className="text-[12.5px] text-[#8993A4] truncate mt-0.5">{startupName}</p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${statusPill.cls}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${statusPill.dot}`} />
              {statusPill.text}
            </span>
          </div>

          <div className="mt-4">
            <div className="flex items-baseline justify-between gap-2 text-[13px]">
              <div>
                <span className="font-bold text-[#172B4D] tabular-nums">
                  {formatInrCurrency(raised)}
                </span>{" "}
                <span className="text-[#8993A4] text-[12px]">raised</span>
              </div>
              <span className="font-bold text-[#3563E9] text-[12.5px] tabular-nums">
                {progress.toFixed(0)}%
              </span>
            </div>

            <div className="mt-2 h-2 w-full rounded-full bg-[#EDF1F8] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#3563E9] to-[#7C6EEB] transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
              />
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[12px] text-[#8993A4]">
              <span className="tabular-nums">
                Min {minInv > 0 ? formatInrCurrency(minInv) : "—"}
              </span>
              <span className="tabular-nums">Goal {formatInrCurrency(goal)}</span>
            </div>
          </div>
        </div>

        <div className="mt-4 pt-3.5 border-t border-[#F1F4F9] flex items-center justify-between">
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#F5F7FC] text-[11.5px] font-semibold text-[#5E6C84] tabular-nums">
            {equityOffered}% equity
          </span>

          <Link
            href={detailHref}
            className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#3563E9] hover:text-[#2851C8] transition-colors"
          >
            <span>{actionLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Eye,
  FileEdit,
  Megaphone,
  Pencil,
  PieChart,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import toast from "react-hot-toast";

import {
  EmptyStateCard,
  ErrorBanner,
  StatusBadge,
} from "@/components/dashboard/CommonStates";
import { useFounderWorkspace } from "@/contexts/FounderWorkspaceContext";
import { getApiErrorMessage } from "@/lib/api";
import {
  calculateFundingProgress,
  formatDisplayDate,
  formatInrCurrency,
} from "@/lib/utils";
import {
  normalizeCampaignStatus,
  resolveCampaignDeadline,
  resolveCampaignGoal,
  resolveCampaignMinimumInvestment,
  resolveCampaignPreMoneyValuation,
  resolveCampaignRaised,
} from "@/services/campaigns/campaignService";
import { closeFounderCampaign } from "@/services/founder/founderDashboardService";

export default function FounderCampaignsPage() {
  const {
    startupProfile,
    campaignList,
    drafts,
    removeDraft,
    loading,
    errorMessage,
    refreshFounderDashboard,
  } = useFounderWorkspace();

  const [tab, setTab] = useState<"all" | "active" | "closed" | "allocated" | "drafts">("all");
  const [closingId, setClosingId] = useState<string | null>(null);

  const filteredCampaigns = useMemo(() => {
    if (tab === "drafts") return [];
    return campaignList.filter((cmp) => {
      const s = normalizeCampaignStatus(cmp.status);
      if (tab === "active") return s === "Active";
      if (tab === "closed") return s === "Closed";
      if (tab === "allocated") return s === "Allocated";
      return true;
    });
  }, [campaignList, tab]);

  const handleCloseCampaign = async (campaignId: string) => {
    setClosingId(campaignId);
    try {
      await closeFounderCampaign(campaignId);
      await refreshFounderDashboard();
      toast.success("Campaign closed. You can now run AIF share allocation.");
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Unable to close campaign."));
    } finally {
      setClosingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#172B4D] tracking-tight">
            Campaigns
          </h1>
          <p className="text-[13.5px] text-[#6B778C] mt-1">
            Edit active or pending raises, track admin verification, close rounds, and execute AIF share allocation.
          </p>
        </div>

        <Link
          href="/founder/campaigns/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#3563E9] hover:bg-[#2851C8] text-white text-[13px] font-semibold transition-colors shadow-[0_6px_16px_rgba(53,99,233,0.24)] self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Create campaign</span>
        </Link>
      </div>

      {errorMessage && (
        <ErrorBanner message={errorMessage} onRetry={refreshFounderDashboard} />
      )}

      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: "all", label: `All campaigns (${campaignList.length})` },
          {
            key: "active",
            label: `Active (${
              campaignList.filter((c) => normalizeCampaignStatus(c.status) === "Active").length
            })`,
          },
          {
            key: "closed",
            label: `Allocation Pending (${
              campaignList.filter((c) => normalizeCampaignStatus(c.status) === "Closed").length
            })`,
          },
          {
            key: "allocated",
            label: `Allocated (${
              campaignList.filter((c) => normalizeCampaignStatus(c.status) === "Allocated").length
            })`,
          },
          { key: "drafts", label: `Saved drafts (${drafts.length})` },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as typeof tab)}
            className={`px-3.5 py-2 rounded-xl text-[13px] font-semibold transition-colors ${
              tab === item.key
                ? "bg-[#3563E9] text-white"
                : "bg-white border border-[#E9EDF4] text-[#5E6C84] hover:text-[#172B4D]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {(tab === "all" || tab === "drafts") && drafts.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-[14px] font-bold text-[#172B4D] uppercase tracking-wider">
            Saved drafts
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {drafts.map((draft) => (
              <div
                key={draft.id}
                className="bg-white rounded-[18px] border border-[#E9EDF4] p-5 shadow-[0_2px_10px_rgba(23,43,77,0.03)] flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FEF6E6] text-[#B97717] text-[11px] font-semibold">
                      Local Draft
                    </span>
                    <span className="text-[12px] text-[#8993A4]">
                      Updated {formatDisplayDate(draft.updatedAt)}
                    </span>
                  </div>
                  <h3 className="text-[16px] font-bold text-[#172B4D] mt-2.5">
                    {draft.campaignTitle || draft.startupName || "Untitled Campaign"}
                  </h3>
                  <p className="text-[13px] text-[#6B778C] mt-1">
                    Target {formatInrCurrency(Number(draft.fundingGoal) || 0)} ·{" "}
                    {draft.equityOffered}% equity
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#F1F4F9]">
                  <button
                    type="button"
                    onClick={() => {
                      removeDraft(draft.id);
                      toast.success("Draft deleted.");
                    }}
                    className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#DE350B] hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Discard</span>
                  </button>
                  <Link
                    href={`/founder/campaigns/new?draft=${encodeURIComponent(draft.id)}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#EEF3FF] text-[#3563E9] text-[12.5px] font-semibold hover:bg-[#E1EAFF]"
                  >
                    <FileEdit className="h-3.5 w-3.5" />
                    <span>Resume wizard</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab !== "drafts" && (
        loading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-36 rounded-[18px] bg-white border border-[#E9EDF4] animate-pulse"
              />
            ))}
          </div>
        ) : filteredCampaigns.length === 0 ? (
          <EmptyStateCard
            icon={Megaphone}
            title="No campaigns in this view"
            description={
              campaignList.length === 0
                ? "Launch your first guided fundraising round to invite verified investors."
                : "No campaigns match the selected status filter."
            }
            action={
              <Link
                href="/founder/campaigns/new"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#3563E9] text-white text-[13px] font-semibold"
              >
                <Plus className="h-4 w-4" />
                <span>Create campaign</span>
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {filteredCampaigns.map((cmp) => {
              const goal = resolveCampaignGoal(cmp);
              const raised = resolveCampaignRaised(cmp);
              const minInv = resolveCampaignMinimumInvestment(cmp);
              const preMoney = resolveCampaignPreMoneyValuation(cmp);
              const deadline = resolveCampaignDeadline(cmp);
              const progress = calculateFundingProgress(raised, goal);
              const status = normalizeCampaignStatus(cmp.status);
              const companyName =
                cmp.company_name ||
                cmp.startup?.brand_name ||
                startupProfile?.brand_name ||
                "Registered Startup";
              const verifStatus = (cmp.verification_status || "pending_review").replaceAll(
                "_",
                " "
              );
              const isReadOnly =
                status === "Closed" || status === "Allocated" || status === "Cancelled";
              const canOpenAif = status === "Closed" || status === "Allocated";

              return (
                <div
                  key={cmp._id}
                  className="bg-white rounded-[18px] border border-[#E9EDF4] p-6 shadow-[0_2px_10px_rgba(23,43,77,0.03)] space-y-4"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="text-[17px] font-bold text-[#172B4D]">
                          {cmp.title || `${companyName} Fundraising Campaign`}
                        </h3>
                        <StatusBadge status={status} />
                        <span className="inline-flex rounded-full border border-[#DCE5FB] bg-[#F5F8FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#3563E9] capitalize">
                          Admin Review: {verifStatus}
                        </span>
                        {cmp.has_pending_revision && (
                          <span className="inline-flex rounded-full border border-[#F5D69E] bg-[#FEF9EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#B97717]">
                            Revision Pending Approval
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] text-[#6B778C]">
                        Company: <strong className="text-[#172B4D]">{companyName}</strong> ·
                        Target: <strong className="text-[#172B4D]">{formatInrCurrency(goal)}</strong> ·
                        Equity: <strong className="text-[#172B4D]">{cmp.equity_offered}%</strong> ·
                        Pre-money: <strong className="text-[#172B4D]">{formatInrCurrency(preMoney)}</strong> ·
                        Min ticket: <strong className="text-[#172B4D]">{formatInrCurrency(minInv)}</strong> ·
                        Deadline:{" "}
                        <strong className="text-[#172B4D]">
                          {deadline ? formatDisplayDate(deadline) : "Open"}
                        </strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <Link
                        href={`/campaigns/${cmp._id}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE3EF] text-[13px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>View Details</span>
                      </Link>

                      {!isReadOnly ? (
                        <Link
                          href={`/founder/campaigns/${cmp._id}/edit`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE5FB] bg-[#EEF3FF] text-[#3563E9] text-[13px] font-semibold hover:bg-[#E1EAFF]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </Link>
                      ) : (
                        <span className="inline-flex items-center px-3 py-2 rounded-xl border border-[#E9EDF4] bg-[#FAFBFD] text-[12px] font-semibold text-[#8993A4]">
                          Read-Only ({status})
                        </span>
                      )}

                      {status === "Active" && (
                        <button
                          type="button"
                          disabled={closingId === cmp._id}
                          onClick={() => handleCloseCampaign(cmp._id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#FFDAD3] bg-[#FFF5F3] text-[13px] font-semibold text-[#DE350B] hover:bg-[#FFEAE5] disabled:opacity-50"
                        >
                          <XCircle className="h-4 w-4" />
                          <span>
                            {closingId === cmp._id ? "Closing..." : "Close campaign"}
                          </span>
                        </button>
                      )}

                      {canOpenAif && (
                        <Link
                          href={`/founder/campaigns/${cmp._id}/aif`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#3563E9] hover:bg-[#2851C8] text-white text-[13px] font-semibold transition-colors"
                        >
                          <PieChart className="h-4 w-4" />
                          <span>
                            {status === "Allocated"
                              ? "View AIF Allocation"
                              : "Open AIF Allocation"}
                          </span>
                        </Link>
                      )}
                    </div>
                  </div>

                  {cmp.review_reason && (
                    <div className="rounded-xl border border-[#F5D69E] bg-[#FEF9EE] px-4 py-2.5 flex items-start gap-2.5 text-[12.5px] text-[#8F5B14]">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#B97717]" />
                      <p>
                        <strong>Admin Review Feedback:</strong> {cmp.review_reason}
                      </p>
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-bold text-[#172B4D] tabular-nums">
                        {formatInrCurrency(raised)} committed of {formatInrCurrency(goal)}
                        {typeof cmp.investors_count === "number"
                          ? ` · ${cmp.investors_count} confirmed backers`
                          : ""}
                      </span>
                      <span className="font-bold text-[#3563E9] tabular-nums">
                        {progress.toFixed(1)}%
                      </span>
                    </div>
                    <div className="mt-2 h-2.5 w-full rounded-full bg-[#EDF1F8] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#3563E9] to-[#7C6EEB]"
                        style={{ width: `${Math.min(100, progress)}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}

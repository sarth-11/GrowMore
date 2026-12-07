"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Info,
  PieChart,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import toast from "react-hot-toast";

import {
  EmptyStateCard,
  ErrorBanner,
  StatusBadge,
} from "@/components/dashboard/CommonStates";
import { useFounderWorkspace } from "@/contexts/FounderWorkspaceContext";
import { getApiErrorMessage } from "@/lib/api";
import { formatDisplayDateTime, formatInrCurrency } from "@/lib/utils";
import {
  confirmCampaignAifAllocation,
  fetchCampaignAifPreview,
} from "@/services/founder/founderDashboardService";
import type { AifPreviewData } from "@/types";

export default function FounderCampaignAifPage() {
  const params = useParams<{ id: string }>();
  const campaignId = params?.id ?? "";
  const { refreshFounderDashboard } = useFounderWorkspace();

  const [preview, setPreview] = useState<AifPreviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [allocating, setAllocating] = useState(false);

  const loadPreview = useCallback(async () => {
    if (!campaignId) return;
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await fetchCampaignAifPreview(campaignId);
      setPreview(data);
    } catch (err: unknown) {
      setErrorMessage(
        getApiErrorMessage(err, "Failed to load AIF share allocation workspace.")
      );
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    void loadPreview();
  }, [loadPreview]);

  async function handleConfirmAllocation() {
    if (!preview || !preview.can_allocate || preview.allocation_status === "allocated") return;
    setAllocating(true);
    try {
      const result = await confirmCampaignAifAllocation(campaignId);
      setPreview(result);
      await refreshFounderDashboard();
      toast.success("Shares officially allocated and recorded in investor portfolios.");
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Unable to confirm share allocation."));
    } finally {
      setAllocating(false);
    }
  }

  const totalEligibleSum = preview?.total_eligible_investment ?? 0;
  const totalAllocatedSum =
    preview?.total_allocated_investment ??
    (preview?.eligible_investors.reduce((acc, r) => acc + (r.allocated_amount ?? r.eligible_amount), 0) ||
      0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/founder/campaigns"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#5E6C84] hover:text-[#172B4D] mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Campaigns
          </Link>
          <h1 className="text-[24px] font-bold text-[#172B4D] tracking-tight">
            AIF Share Allocation Engine
          </h1>
          <p className="text-[13.5px] text-[#6B778C] mt-0.5">
            Step-by-step Decimal allocation review after campaign closure. Share counts and equity percentages are system-calculated and locked for audit integrity.
          </p>
        </div>

        {preview && (
          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <StatusBadge status={preview.allocation_status} showDot />
            <button
              type="button"
              onClick={() => void loadPreview()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE3EF] bg-white text-[12.5px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        )}
      </div>

      {errorMessage && (
        <ErrorBanner message={errorMessage} onRetry={() => void loadPreview()} />
      )}

      {loading ? (
        <div className="space-y-4">
          <div className="h-44 rounded-[18px] bg-white border border-[#E9EDF4] animate-pulse" />
          <div className="h-64 rounded-[18px] bg-white border border-[#E9EDF4] animate-pulse" />
        </div>
      ) : preview ? (
        <>
          {/* Campaign Not Closed Warning */}
          {preview.allocation_status === "not_ready" && (
            <div className="rounded-[18px] border border-[#F5D69E] bg-[#FEF9EE] p-4 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-[#B97717] shrink-0 mt-0.5" />
              <div>
                <p className="text-[13.5px] font-bold text-[#172B4D]">
                  Campaign must be closed before share allocation
                </p>
                <p className="text-[12.5px] text-[#6B778C] mt-0.5">
                  Shares cannot be allocated while the fundraising round is still live. Close the campaign under Campaigns first.
                </p>
              </div>
            </div>
          )}

          {/* Oversubscription Policy Banner */}
          {preview.is_oversubscribed && (
            <div className="rounded-[18px] border border-[#C7D7FE] bg-[#EEF3FF] p-5 flex items-start gap-3.5">
              <Info className="h-5 w-5 text-[#3563E9] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[14px] font-bold text-[#172B4D]">
                    Oversubscribed Round — Proportional Pro-Rata Allocation Active
                  </p>
                  {typeof preview.allocation_ratio === "number" && (
                    <span className="px-2.5 py-0.5 rounded-full bg-white text-[#3563E9] border border-[#C7D7FE] text-[12px] font-bold tabular-nums">
                      Allocation Ratio: {(preview.allocation_ratio * 100).toFixed(2)}%
                    </span>
                  )}
                </div>
                <p className="text-[12.5px] text-[#42526E]">
                  Eligible commitments ({formatInrCurrency(totalEligibleSum)}) exceed the{" "}
                  <strong>{formatInrCurrency(preview.funding_target)}</strong> funding target. Each
                  investor&apos;s allocated amount is proportionally scaled using{" "}
                  <code className="px-1 py-0.5 rounded bg-white text-[#172B4D] text-[11.5px]">
                    Target / Total Eligible Commitments
                  </code>{" "}
                  with largest-remainder Decimal reconciliation.{" "}
                  {preview.allocation_policy || ""}
                </p>
              </div>
            </div>
          )}

          {/* Step 2 Summary & Valuation Parameters */}
          <div className="bg-white rounded-[18px] border border-[#E9EDF4] p-6 shadow-[0_2px_10px_rgba(23,43,77,0.03)] space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F1F4F9]">
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-wider text-[#3563E9]">
                  {preview.company_name}
                </p>
                <h2 className="text-[18px] font-bold text-[#172B4D]">
                  {preview.campaign_name}
                </h2>
              </div>
              {preview.allocated_at ? (
                <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1D886B] bg-[#EAF8F4] border border-[#CBECE2] px-3 py-1.5 rounded-xl">
                  <CheckCircle2 className="h-4 w-4" />
                  Allocated on {formatDisplayDateTime(preview.allocated_at)}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={!preview.can_allocate || allocating}
                  onClick={() => void handleConfirmAllocation()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3563E9] hover:bg-[#2851C8] disabled:opacity-50 text-white text-[13px] font-semibold shadow-[0_6px_16px_rgba(53,99,233,0.24)] cursor-pointer disabled:cursor-not-allowed"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {allocating ? "Finalizing Allocation..." : "Confirm & Allocate Shares"}
                  </span>
                </button>
              )}
            </div>

            {/* Commitment & Eligibility Counts */}
            <div>
              <p className="text-[11.5px] font-bold uppercase tracking-wider text-[#8993A4] mb-2.5">
                Step 1 · Commitment & Eligibility Summary
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 text-[12.5px]">
                {[
                  {
                    label: "Total Commitments",
                    value: String(
                      preview.total_commitments_count ??
                        preview.eligible_investors_count + preview.excluded_commitments.length
                    ),
                  },
                  {
                    label: "Successful Payments",
                    value: String(
                      preview.successful_payments_count ?? preview.eligible_investors_count
                    ),
                  },
                  {
                    label: "Ineligible / Pending",
                    value: String(
                      preview.ineligible_commitments_count ?? preview.excluded_commitments.length
                    ),
                  },
                  {
                    label: "Funding Target",
                    value: formatInrCurrency(preview.funding_target),
                  },
                  {
                    label: "Total Eligible Capital",
                    value: formatInrCurrency(totalEligibleSum),
                  },
                  {
                    label: "Total Allocated Capital",
                    value: formatInrCurrency(totalAllocatedSum),
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-[#EEF2F8] bg-[#FAFBFD] p-3.5"
                  >
                    <span className="text-[11.5px] text-[#8993A4]">{stat.label}</span>
                    <p className="mt-1 font-bold text-[#172B4D] tabular-nums">{stat.value}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* System-Verified Cap Table Parameters */}
            <div>
              <p className="text-[11.5px] font-bold uppercase tracking-wider text-[#8993A4] mb-2.5">
                Step 2 · System-Calculated Equity & Share Pool (Read-Only)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 text-[12.5px]">
                {[
                  {
                    label: "Pre-Money Valuation",
                    value: formatInrCurrency(preview.pre_money_valuation),
                  },
                  {
                    label: "Post-Money Valuation",
                    value: formatInrCurrency(preview.post_money_valuation),
                  },
                  {
                    label: "Equity Offered",
                    value: `${preview.equity_offered}%`,
                  },
                  {
                    label: "Existing Shares",
                    value: preview.existing_shares.toLocaleString("en-IN"),
                  },
                  {
                    label: "New Shares Issued",
                    value: preview.total_new_shares.toLocaleString("en-IN"),
                  },
                  {
                    label: "Post-Issue Shares",
                    value: preview.total_post_investment_shares.toLocaleString("en-IN"),
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-[#EEF2F8] bg-[#FAFBFD] p-3.5"
                  >
                    <span className="text-[11.5px] text-[#8993A4]">{stat.label}</span>
                    <p className="mt-1 font-bold text-[#172B4D] tabular-nums">{stat.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Eligible Investor Table */}
          <div className="bg-white rounded-[18px] border border-[#E9EDF4] shadow-[0_2px_10px_rgba(23,43,77,0.03)] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#F1F4F9] flex items-center justify-between gap-2">
              <div>
                <h3 className="text-[16px] font-bold text-[#172B4D]">
                  Eligible Investor Share Allocation
                </h3>
                <p className="text-[12.5px] text-[#8993A4]">
                  Reconciled using Decimal arithmetic · Sum of allocated shares equals total new shares
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#3563E9] bg-[#EEF3FF] px-3 py-1 rounded-full">
                <Users className="h-3.5 w-3.5" />
                {preview.eligible_investors.length} eligible
              </span>
            </div>

            {preview.eligible_investors.length === 0 ? (
              <div className="p-6">
                <EmptyStateCard
                  icon={PieChart}
                  title="No eligible confirmed investments"
                  description="Only commitments with completed payments qualify for AIF share allocation."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#F1F4F9] bg-[#FAFBFD] text-[11.5px] uppercase tracking-wider text-[#8993A4] font-semibold">
                      <th className="py-3.5 px-6">Investor</th>
                      <th className="py-3.5 px-4 text-right">Eligible Amount</th>
                      <th className="py-3.5 px-4 text-right">Allocated Amount</th>
                      <th className="py-3.5 px-4 text-right">Shares</th>
                      <th className="py-3.5 px-4 text-right">Equity %</th>
                      <th className="py-3.5 px-6 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F4F9] text-[13.5px]">
                    {preview.eligible_investors.map((row) => (
                      <tr key={row.commitment_id} className="hover:bg-[#FAFBFD]">
                        <td className="py-3.5 px-6">
                          <p className="font-semibold text-[#172B4D]">{row.investor_name}</p>
                          <p className="text-[11.5px] text-[#8993A4]">
                            {row.investor_email || row.mock_aif_ref || row.investor_id}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-right font-medium text-[#5E6C84] tabular-nums">
                          {formatInrCurrency(row.eligible_amount)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold text-[#172B4D] tabular-nums">
                          {formatInrCurrency(row.allocated_amount ?? row.eligible_amount)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-[#3563E9] tabular-nums">
                          {row.shares.toLocaleString("en-IN")}
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold text-[#172B4D] tabular-nums">
                          {row.equity_pct.toFixed(4)}%
                        </td>
                        <td className="py-3.5 px-6 text-right">
                          <StatusBadge status={row.allocation_status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-[#E9EDF4] bg-[#F8FAFD] text-[13px] font-bold text-[#172B4D]">
                      <td className="py-3.5 px-6">Reconciled Totals</td>
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        {formatInrCurrency(totalEligibleSum)}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        {formatInrCurrency(totalAllocatedSum)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-[#3563E9] tabular-nums">
                        {preview.eligible_investors
                          .reduce((acc, r) => acc + r.shares, 0)
                          .toLocaleString("en-IN")}{" "}
                        / {preview.total_new_shares.toLocaleString("en-IN")}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        {preview.eligible_investors
                          .reduce((acc, r) => acc + r.equity_pct, 0)
                          .toFixed(4)}
                        %
                      </td>
                      <td className="py-3.5 px-6 text-right">Reconciled</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>

          {/* Excluded Commitments Table */}
          {preview.excluded_commitments.length > 0 && (
            <div className="bg-white rounded-[18px] border border-[#E9EDF4] shadow-[0_2px_10px_rgba(23,43,77,0.03)] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#F1F4F9]">
                <h3 className="text-[15.5px] font-bold text-[#172B4D]">
                  Excluded / Ineligible Commitments ({preview.excluded_commitments.length})
                </h3>
                <p className="text-[12.5px] text-[#8993A4]">
                  Pending payments, failed, cancelled, duplicate, or ineligible records never enter share allocation
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#F1F4F9] bg-[#FAFBFD] text-[11.5px] uppercase tracking-wider text-[#8993A4] font-semibold">
                      <th className="py-3 px-6">Investor</th>
                      <th className="py-3 px-4 text-right">Commitment</th>
                      <th className="py-3 px-4">Current Status</th>
                      <th className="py-3 px-6">Exclusion Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F4F9] text-[13px]">
                    {preview.excluded_commitments.map((row) => (
                      <tr key={row.commitment_id}>
                        <td className="py-3 px-6 font-medium text-[#172B4D]">
                          {row.investor_name}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-[#5E6C84]">
                          {formatInrCurrency(row.amount_committed)}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge status={row.status} />
                        </td>
                        <td className="py-3 px-6 text-[#B97717] font-medium">
                          {row.reason}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}

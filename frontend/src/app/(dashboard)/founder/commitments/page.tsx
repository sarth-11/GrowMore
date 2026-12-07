"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  FileCheck2,
  Search,
  Users,
  Wallet,
  X,
} from "lucide-react";

import {
  EmptyStateCard,
  ErrorBanner,
  StatusBadge,
} from "@/components/dashboard/CommonStates";
import { DashboardStatCard } from "@/components/dashboard/DashboardStatCard";
import { useFounderWorkspace } from "@/contexts/FounderWorkspaceContext";
import { formatDisplayDate, formatDisplayDateTime, formatInrCurrency } from "@/lib/utils";
import { formatFounderCommitmentStatus } from "@/services/founder/founderDashboardService";
import { InvestmentCommitment } from "@/types";

const FILTER_OPTIONS = [
  { key: "ALL", label: "All" },
  { key: "PENDING", label: "Pending" },
  { key: "PAYMENT_SUCCESSFUL", label: "Payment Successful" },
  { key: "PAYMENT_FAILED", label: "Payment Failed" },
  { key: "ELIGIBLE", label: "Eligible for Allocation" },
  { key: "ALLOCATED", label: "Allocated" },
  { key: "REJECTED", label: "Rejected / Cancelled" },
] as const;

type CommitmentFilterKey = (typeof FILTER_OPTIONS)[number]["key"];

function getCategoryFlags(item: InvestmentCommitment) {
  const st = (item.status || "").toLowerCase();
  const pay = (item.payment_status || "").toLowerCase();
  const alloc = (item.allocation_status || "").toLowerCase();

  const isFailed = st.includes("fail") || pay.includes("fail");
  const isRejectedOrCancelled =
    st === "rejected" || st === "cancelled" || pay === "cancelled";
  const isAllocated = st === "allocated" || alloc === "allocated";
  const isPaymentSuccessful =
    !isFailed &&
    !isRejectedOrCancelled &&
    (isAllocated ||
      pay === "payment_successful" ||
      st === "sent_to_merchant_banker" ||
      st === "eligible_for_allocation" ||
      st === "approved" ||
      st === "validated" ||
      st === "recorded");
  const isEligible =
    !isFailed &&
    !isRejectedOrCancelled &&
    !isAllocated &&
    isPaymentSuccessful;
  const isPending = !isFailed && !isRejectedOrCancelled && !isPaymentSuccessful;

  return {
    isFailed,
    isRejectedOrCancelled,
    isAllocated,
    isPaymentSuccessful,
    isEligible,
    isPending,
  };
}

function FounderCommitmentsContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";

  const {
    commitmentList,
    loading,
    errorMessage,
    refreshFounderDashboard,
  } = useFounderWorkspace();

  const [statusFilter, setStatusFilter] = useState<CommitmentFilterKey>("ALL");
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCommitment, setSelectedCommitment] =
    useState<InvestmentCommitment | null>(null);

  // Accurate summary metrics: NEVER count failed or pending payments as completed investments
  const summaryStats = useMemo(() => {
    let totalCommittedAll = 0;
    let successfulCount = 0;
    let eligibleAmountTotal = 0;
    const uniqueBackers = new Set<string>();

    for (const item of commitmentList) {
      const amt = Number(item.amount_committed || 0);
      totalCommittedAll += amt;
      const flags = getCategoryFlags(item);
      if (flags.isPaymentSuccessful) {
        successfulCount += 1;
        eligibleAmountTotal += amt;
        if (item.investor_id) uniqueBackers.add(item.investor_id);
      }
    }

    return {
      totalCount: commitmentList.length,
      totalCommittedAll,
      successfulCount,
      eligibleAmountTotal,
      uniqueInvestorsCount: uniqueBackers.size,
    };
  }, [commitmentList]);

  const filteredCommitments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...commitmentList]
      .sort(
        (a, b) =>
          new Date(b.commitment_date || b.created_at).getTime() -
          new Date(a.commitment_date || a.created_at).getTime()
      )
      .filter((item) => {
        const flags = getCategoryFlags(item);
        if (statusFilter === "PENDING" && !flags.isPending) return false;
        if (statusFilter === "PAYMENT_SUCCESSFUL" && !flags.isPaymentSuccessful) return false;
        if (statusFilter === "PAYMENT_FAILED" && !flags.isFailed) return false;
        if (statusFilter === "ELIGIBLE" && !flags.isEligible) return false;
        if (statusFilter === "ALLOCATED" && !flags.isAllocated) return false;
        if (statusFilter === "REJECTED" && !flags.isRejectedOrCancelled) return false;

        if (!q) return true;
        return [
          item._id,
          item.investor_id,
          item.investor_name,
          item.company_name,
          item.campaign_name,
          item.campaign_id,
          item.aif_reference,
          item.mock_aif_ref,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q);
      });
  }, [commitmentList, statusFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[24px] font-bold text-[#172B4D] tracking-tight">
          Commitments
        </h1>
        <p className="text-[13.5px] text-[#6B778C] mt-1">
          Track investor commitments, simulated payment statuses, and AIF allocation readiness.
        </p>
      </div>

      {errorMessage && (
        <ErrorBanner message={errorMessage} onRetry={refreshFounderDashboard} />
      )}

      {/* 5 Summary Cards (Part 4) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <DashboardStatCard
          title="Total commitments"
          value={summaryStats.totalCount}
          icon={FileCheck2}
          tone="purple"
          loading={loading}
        />
        <DashboardStatCard
          title="Total committed"
          value={formatInrCurrency(summaryStats.totalCommittedAll)}
          icon={Wallet}
          tone="blue"
          loading={loading}
        />
        <DashboardStatCard
          title="Successful payments"
          value={summaryStats.successfulCount}
          icon={CheckCircle2}
          tone="green"
          loading={loading}
        />
        <DashboardStatCard
          title="Eligible amount"
          value={formatInrCurrency(summaryStats.eligibleAmountTotal)}
          subtitle="Excludes pending & failed"
          icon={Clock}
          tone="amber"
          loading={loading}
        />
        <DashboardStatCard
          title="Qualified investors"
          value={summaryStats.uniqueInvestorsCount}
          icon={Users}
          tone="blue"
          loading={loading}
        />
      </div>

      <div className="bg-white rounded-[18px] border border-[#E9EDF4] shadow-[0_2px_10px_rgba(23,43,77,0.03)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#F1F4F9] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setStatusFilter(opt.key)}
                className={`px-3 py-1.5 rounded-xl text-[12px] font-semibold transition-colors cursor-pointer ${
                  statusFilter === opt.key
                    ? "bg-[#EEF3FF] text-[#3563E9]"
                    : "bg-[#F8FAFD] text-[#5E6C84] hover:text-[#172B4D]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="h-4 w-4 text-[#8993A4] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search investor, campaign, or ref..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E9EDF4] bg-[#F8FAFD] text-[13px] text-[#172B4D] focus:outline-none focus:bg-white focus:border-[#3563E9]"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-[#F5F7FC] animate-pulse" />
            ))}
          </div>
        ) : filteredCommitments.length === 0 ? (
          <div className="p-6">
            <EmptyStateCard
              icon={FileCheck2}
              title="No commitments found"
              description="Commitments placed by verified investors on your active campaigns will appear here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1F4F9] bg-[#FAFBFD] text-[11.5px] uppercase tracking-wider text-[#8993A4] font-semibold">
                  <th className="py-3.5 px-5">Investor</th>
                  <th className="py-3.5 px-4">Company & Campaign</th>
                  <th className="py-3.5 px-4">Reference</th>
                  <th className="py-3.5 px-4">Committed</th>
                  <th className="py-3.5 px-4">Payment Status</th>
                  <th className="py-3.5 px-4">Allocation Status</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F4F9] text-[13px]">
                {filteredCommitments.map((item) => {
                  const paymentLabel = formatFounderCommitmentStatus(
                    item.payment_status || item.status
                  );
                  const allocLabel = formatFounderCommitmentStatus(
                    item.allocation_status || item.status
                  );

                  return (
                    <tr key={item._id} className="hover:bg-[#FAFBFD]">
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-[#172B4D]">
                          {item.investor_name || `Investor #${item.investor_id.slice(-6)}`}
                        </p>
                        <p className="font-mono text-[11px] text-[#8993A4]">
                          #{item.investor_id.slice(-8)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#172B4D]">
                          {item.company_name || "Registered Startup"}
                        </p>
                        <p className="text-[11.5px] text-[#8993A4]">
                          {item.campaign_name || `#${item.campaign_id.slice(-6)}`}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[12px] text-[#5E6C84]">
                        {item.aif_reference || item.mock_aif_ref || item._id.slice(-8)}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#172B4D] tabular-nums">
                        {formatInrCurrency(item.amount_committed)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={paymentLabel} />
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={allocLabel} />
                      </td>
                      <td className="py-3.5 px-4 text-[#5E6C84] whitespace-nowrap">
                        {formatDisplayDate(item.commitment_date || item.created_at)}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedCommitment(item)}
                          className="text-[13px] font-semibold text-[#3563E9] hover:text-[#2851C8]"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedCommitment && (
        <div className="fixed inset-0 z-50 bg-[#172B4D]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-[20px] bg-white border border-[#E9EDF4] shadow-2xl p-6">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#F1F4F9]">
              <div>
                <p className="text-[11.5px] font-bold uppercase tracking-wider text-[#3563E9]">
                  Commitment detail
                </p>
                <h3 className="text-[18px] font-bold text-[#172B4D] mt-0.5">
                  {selectedCommitment.investor_name ||
                    `Investor #${selectedCommitment.investor_id.slice(-8)}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCommitment(null)}
                className="h-8 w-8 rounded-lg hover:bg-[#F5F7FC] flex items-center justify-center text-[#5E6C84]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-[13.5px]">
              <div className="flex justify-between py-2 border-b border-[#F8FAFD]">
                <span className="text-[#8993A4]">Payment Status</span>
                <StatusBadge
                  status={formatFounderCommitmentStatus(
                    selectedCommitment.payment_status || selectedCommitment.status
                  )}
                />
              </div>
              <div className="flex justify-between py-2 border-b border-[#F8FAFD]">
                <span className="text-[#8993A4]">Allocation Status</span>
                <StatusBadge
                  status={formatFounderCommitmentStatus(
                    selectedCommitment.allocation_status || selectedCommitment.status
                  )}
                />
              </div>
              <div className="flex justify-between py-2 border-b border-[#F8FAFD]">
                <span className="text-[#8993A4]">Committed Amount</span>
                <span className="font-bold text-[#172B4D] tabular-nums">
                  {formatInrCurrency(selectedCommitment.amount_committed)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-[#F8FAFD]">
                <span className="text-[#8993A4]">Shares Allocated</span>
                <span className="font-semibold text-[#3563E9] tabular-nums">
                  {(selectedCommitment.shares_allocated ?? 0) > 0
                    ? Number(selectedCommitment.shares_allocated).toLocaleString("en-IN")
                    : "Pending allocation"}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-[#F8FAFD]">
                <span className="text-[#8993A4]">Reference ID</span>
                <span className="font-mono text-[12px] text-[#172B4D]">
                  {selectedCommitment.aif_reference ||
                    selectedCommitment.mock_aif_ref ||
                    selectedCommitment._id}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[#8993A4]">Timestamp</span>
                <span className="text-[#172B4D]">
                  {formatDisplayDateTime(
                    selectedCommitment.commitment_date || selectedCommitment.created_at
                  )}
                </span>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedCommitment(null)}
                className="px-4 py-2 rounded-xl bg-[#3563E9] text-white text-[13px] font-semibold hover:bg-[#2851C8]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function FounderCommitmentsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-[400px] rounded-[18px] bg-white border border-[#E9EDF4] animate-pulse" />
      }
    >
      <FounderCommitmentsContent />
    </Suspense>
  );
}

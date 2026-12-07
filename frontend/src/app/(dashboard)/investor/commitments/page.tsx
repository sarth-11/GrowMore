"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  FileCheck2,
  Search,
  Wallet,
  X,
} from "lucide-react";
import toast from "react-hot-toast";

import {
  EmptyStateCard,
  ErrorBanner,
  StatusBadge,
} from "@/components/dashboard/CommonStates";
import { DashboardStatCard } from "@/components/dashboard/DashboardStatCard";
import { useInvestorWorkspace } from "@/contexts/InvestorWorkspaceContext";
import { getApiErrorMessage } from "@/lib/api";
import { formatDisplayDate, formatDisplayDateTime, formatInrCurrency } from "@/lib/utils";
import {
  formatInvestorStatusLabel,
  simulateInvestmentPayment,
} from "@/services/investor/investorDashboardService";
import { InvestmentCommitment } from "@/types";

export default function InvestorCommitmentsPage() {
  const {
    portfolioCommitments,
    dashboardSummary,
    loading,
    errorMessage,
    refreshInvestorDashboard,
  } = useInvestorWorkspace();

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCommitment, setSelectedCommitment] =
    useState<InvestmentCommitment | null>(null);
  const [simulatingActionKey, setSimulatingActionKey] = useState<string | null>(null);

  const handleSimulatePayment = async (
    commitment: InvestmentCommitment,
    outcome: "success" | "fail" | "cancel"
  ) => {
    if (!commitment?._id || simulatingActionKey !== null) {
      return;
    }
    setSimulatingActionKey(`${commitment._id}:${outcome}`);
    try {
      const updated = await simulateInvestmentPayment(commitment._id, outcome);
      await refreshInvestorDashboard();
      if (selectedCommitment?._id === commitment._id) {
        setSelectedCommitment(updated);
      }
      if (outcome === "success") {
        toast.success(
          "Simulated payment succeeded — commitment is now eligible for AIF allocation."
        );
      } else if (outcome === "fail") {
        toast.error("Simulated payment failed — commitment excluded from allocation.");
      } else {
        toast("Simulated commitment cancelled.");
      }
    } catch (err: unknown) {
      await refreshInvestorDashboard();
      toast.error(getApiErrorMessage(err, "Unable to process simulated payment action."));
    } finally {
      setSimulatingActionKey(null);
    }
  };

  const filteredCommitments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return portfolioCommitments.filter((c) => {
      const normStatus = (c.status || "").trim().toLowerCase();
      if (statusFilter === "Pending") {
        if (
          !["pending", "pending_redirect", "payment_pending", "payment_initiated"].includes(
            normStatus
          )
        ) {
          return false;
        }
      } else if (statusFilter === "Failed") {
        if (!["failed", "payment_failed", "cancelled", "rejected"].includes(normStatus)) {
          return false;
        }
      } else if (statusFilter !== "ALL") {
        if (formatInvestorStatusLabel(c.status) !== statusFilter) {
          return false;
        }
      }
      if (!q) return true;
      const haystack = [
        c.campaign?.startup?.brand_name,
        c.campaign?.title,
        c.aif_reference,
        c.mock_aif_ref,
        c._id,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [portfolioCommitments, statusFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#172B4D] tracking-tight">
            My commitments
          </h1>
          <p className="text-[13.5px] text-[#6B778C] mt-1">
            Review every simulated capital commitment, allocation ratio, and merchant banker reference.
          </p>
        </div>

        <Link
          href="/investor/explore"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#3563E9] hover:bg-[#2851C8] text-white text-[13px] font-semibold transition-colors self-start sm:self-auto"
        >
          <span>New commitment</span>
        </Link>
      </div>

      {errorMessage && (
        <ErrorBanner message={errorMessage} onRetry={refreshInvestorDashboard} />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <DashboardStatCard
          title="Total committed"
          value={formatInrCurrency(dashboardSummary.totalCommittedAmount)}
          icon={Wallet}
          tone="blue"
          loading={loading}
        />
        <DashboardStatCard
          title="Total commitments"
          value={dashboardSummary.totalCommitments}
          icon={FileCheck2}
          tone="purple"
          loading={loading}
        />
        <DashboardStatCard
          title="Pending / Processing"
          value={dashboardSummary.pendingCommitments}
          icon={Clock}
          tone="amber"
          loading={loading}
        />
        <DashboardStatCard
          title="Confirmed / Allocated"
          value={dashboardSummary.acceptedOrAllocatedCommitments}
          icon={CheckCircle2}
          tone="green"
          loading={loading}
        />
      </div>

      <div className="bg-white rounded-[18px] border border-[#E9EDF4] shadow-[0_2px_10px_rgba(23,43,77,0.03)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#F1F4F9] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {["ALL", "Pending", "Sent to Merchant Banker", "Allocated", "Failed"].map(
              (status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 rounded-xl text-[12.5px] font-semibold transition-colors ${
                    statusFilter === status
                      ? "bg-[#EEF3FF] text-[#3563E9]"
                      : "bg-[#F8FAFD] text-[#5E6C84] hover:text-[#172B4D]"
                  }`}
                >
                  {status === "ALL" ? "All" : status}
                </button>
              )
            )}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="h-4 w-4 text-[#8993A4] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search startup or reference..."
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
              description={
                portfolioCommitments.length === 0
                  ? "You have not placed any investment commitments yet."
                  : "No commitments match your current filter."
              }
              action={
                <Link
                  href="/investor/explore"
                  className="px-4 py-2 rounded-xl bg-[#3563E9] text-white text-[13px] font-semibold"
                >
                  Explore live campaigns
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1F4F9] bg-[#FAFBFD] text-[11.5px] uppercase tracking-wider text-[#8993A4] font-semibold">
                  <th className="py-3.5 px-5">Startup / Campaign</th>
                  <th className="py-3.5 px-4">Committed</th>
                  <th className="py-3.5 px-4">Equity</th>
                  <th className="py-3.5 px-4">Shares</th>
                  <th className="py-3.5 px-4">Reference</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F4F9] text-[13.5px]">
                {filteredCommitments.map((item) => {
                  const startupName =
                    item.campaign?.startup?.brand_name ||
                    item.campaign?.title ||
                    `Campaign #${item.campaign_id.slice(-6)}`;
                  const sector =
                    item.campaign?.startup?.sector || "Startup";
                  const statusLabel = formatInvestorStatusLabel(item.status);
                  const equityVal = item.equity_allocated ?? item.equity_expected;
                  const sharesVal =
                    item.shares_allocated && item.shares_allocated > 0
                      ? item.shares_allocated
                      : item.estimated_shares ?? 0;
                  const normStatus = (item.status || "").trim().toLowerCase();
                  const normPayment = (item.payment_status || "").trim().toLowerCase();
                  const isPendingPayment =
                    ["pending_redirect", "payment_pending", "payment_initiated", "pending"].includes(
                      normStatus
                    ) || ["payment_pending", "payment_initiated", "pending"].includes(normPayment);
                  const isRowBusy = simulatingActionKey !== null;

                  return (
                    <tr key={item._id} className="hover:bg-[#FAFBFD] transition-colors">
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-[#172B4D]">{startupName}</p>
                        <p className="text-[12px] text-[#8993A4]">{sector}</p>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#172B4D] tabular-nums">
                        {formatInrCurrency(item.amount_committed)}
                      </td>
                      <td className="py-3.5 px-4 text-[#5E6C84] tabular-nums">
                        {typeof equityVal === "number" ? `${equityVal.toFixed(3)}%` : "—"}
                      </td>
                      <td className="py-3.5 px-4 text-[#172B4D] tabular-nums">
                        {sharesVal > 0 ? (
                          <span>
                            <strong>{sharesVal.toLocaleString("en-IN")}</strong>{" "}
                            <span className="text-[11px] text-[#8993A4]">
                              {item.shares_allocated && item.shares_allocated > 0 ? "Alloc." : "Est."}
                            </span>
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[12px] text-[#5E6C84]">
                        {item.aif_reference || item.mock_aif_ref || item._id.slice(-8)}
                      </td>
                      <td className="py-3.5 px-4 text-[#5E6C84]">
                        {formatDisplayDate(item.commitment_date || item.created_at)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={statusLabel} />
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {isPendingPayment && (
                            <>
                              <button
                                type="button"
                                disabled={isRowBusy}
                                onClick={() => void handleSimulatePayment(item, "success")}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EAF8F4] text-[#1D886B] hover:bg-[#D5F2EA] text-[12px] font-semibold disabled:opacity-50"
                              >
                                <CreditCard className="h-3 w-3" />
                                <span>
                                  {simulatingActionKey === `${item._id}:success`
                                    ? "Processing..."
                                    : "Simulate Success"}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={isRowBusy}
                                onClick={() => void handleSimulatePayment(item, "fail")}
                                className="px-2 py-1 rounded-lg bg-[#FFF4F2] text-[#B42318] hover:bg-[#FFE6E2] text-[11.5px] font-semibold disabled:opacity-50"
                              >
                                Fail
                              </button>
                              <button
                                type="button"
                                disabled={isRowBusy}
                                onClick={() => void handleSimulatePayment(item, "cancel")}
                                className="px-2 py-1 rounded-lg bg-[#F5F7FC] text-[#5E6C84] hover:bg-[#E9EDF4] text-[11.5px] font-semibold disabled:opacity-50"
                              >
                                Cancel
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedCommitment(item)}
                            className="text-[13px] font-semibold text-[#3563E9] hover:text-[#2851C8] pl-1"
                          >
                            Inspect
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Commitment Detail Modal */}
      {selectedCommitment && (
        <div className="fixed inset-0 z-50 bg-[#172B4D]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-[20px] bg-white border border-[#E9EDF4] shadow-2xl p-6">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#F1F4F9]">
              <div>
                <p className="text-[11.5px] font-bold uppercase tracking-wider text-[#3563E9]">
                  Commitment record
                </p>
                <h3 className="text-[18px] font-bold text-[#172B4D] mt-0.5">
                  {selectedCommitment.campaign?.startup?.brand_name ||
                    selectedCommitment.campaign?.title ||
                    "Campaign Commitment"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCommitment(null)}
                className="h-8 w-8 rounded-lg hover:bg-[#F5F7FC] flex items-center justify-center text-[#5E6C84]"
                aria-label="Close commitment details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-[13.5px]">
              <div className="flex justify-between py-2 border-b border-[#F8FAFD]">
                <span className="text-[#8993A4]">Status</span>
                <StatusBadge status={formatInvestorStatusLabel(selectedCommitment.status)} />
              </div>
              <div className="flex justify-between py-2 border-b border-[#F8FAFD]">
                <span className="text-[#8993A4]">Amount committed</span>
                <span className="font-bold text-[#172B4D] tabular-nums">
                  {formatInrCurrency(selectedCommitment.amount_committed)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-[#F8FAFD]">
                <span className="text-[#8993A4]">Expected / Allocated equity</span>
                <span className="font-semibold text-[#172B4D] tabular-nums">
                  {typeof (selectedCommitment.equity_allocated ??
                    selectedCommitment.equity_expected) === "number"
                    ? `${(
                        selectedCommitment.equity_allocated ??
                        selectedCommitment.equity_expected ??
                        0
                      ).toFixed(4)}%`
                    : "Pending allocation"}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-[#F8FAFD]">
                <span className="text-[#8993A4]">Allocated / Estimated Shares</span>
                <span className="font-semibold text-[#172B4D] tabular-nums">
                  {(selectedCommitment.shares_allocated && selectedCommitment.shares_allocated > 0
                    ? selectedCommitment.shares_allocated
                    : selectedCommitment.estimated_shares ?? 0
                  ).toLocaleString("en-IN")}{" "}
                  {selectedCommitment.shares_allocated && selectedCommitment.shares_allocated > 0
                    ? "(Allocated)"
                    : "(Estimated)"}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-[#F8FAFD]">
                <span className="text-[#8993A4]">AIF / Reference ID</span>
                <span className="font-mono text-[12.5px] text-[#172B4D]">
                  {selectedCommitment.aif_reference ||
                    selectedCommitment.mock_aif_ref ||
                    selectedCommitment._id}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[#8993A4]">Recorded at</span>
                <span className="text-[#172B4D]">
                  {formatDisplayDateTime(
                    selectedCommitment.commitment_date || selectedCommitment.created_at
                  )}
                </span>
              </div>
            </div>

            {(["pending_redirect", "payment_pending", "payment_initiated", "pending"].includes(
              (selectedCommitment.status || "").trim().toLowerCase()
            ) ||
              ["payment_pending", "payment_initiated", "pending"].includes(
                (selectedCommitment.payment_status || "").trim().toLowerCase()
              )) && (
              <div className="mt-4 pt-4 border-t border-[#F1F4F9] space-y-2.5">
                <p className="text-[12px] font-semibold text-[#8F5B14] bg-[#FDF6E9] border border-[#F6DFB5] rounded-xl px-3.5 py-2">
                  Simulated Payment Action Required — resolve how this payment completes:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={simulatingActionKey !== null}
                    onClick={() => void handleSimulatePayment(selectedCommitment, "success")}
                    className="px-3 py-2 rounded-xl bg-[#1D886B] hover:bg-[#176E57] text-white text-[12px] font-semibold disabled:opacity-50"
                  >
                    {simulatingActionKey === `${selectedCommitment._id}:success`
                      ? "Processing..."
                      : "Simulate Success"}
                  </button>
                  <button
                    type="button"
                    disabled={simulatingActionKey !== null}
                    onClick={() => void handleSimulatePayment(selectedCommitment, "fail")}
                    className="px-3 py-2 rounded-xl bg-[#FFF4F2] border border-[#FFD6D0] text-[#B42318] hover:bg-[#FFE6E2] text-[12px] font-semibold disabled:opacity-50"
                  >
                    {simulatingActionKey === `${selectedCommitment._id}:fail`
                      ? "Processing..."
                      : "Simulate Failed"}
                  </button>
                  <button
                    type="button"
                    disabled={simulatingActionKey !== null}
                    onClick={() => void handleSimulatePayment(selectedCommitment, "cancel")}
                    className="px-3 py-2 rounded-xl border border-[#DCE3EF] text-[#5E6C84] hover:bg-[#F5F7FC] text-[12px] font-semibold disabled:opacity-50"
                  >
                    {simulatingActionKey === `${selectedCommitment._id}:cancel`
                      ? "Cancelling..."
                      : "Cancel Commitment"}
                  </button>
                </div>
              </div>
            )}

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedCommitment(null)}
                className="px-4 py-2 rounded-xl border border-[#DCE3EF] text-[13px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD]"
              >
                Close
              </button>
              <Link
                href={`/campaigns/${selectedCommitment.campaign_id}`}
                onClick={() => setSelectedCommitment(null)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3563E9] text-white text-[13px] font-semibold hover:bg-[#2851C8]"
              >
                <span>Open campaign</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

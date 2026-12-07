"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  CheckCircle2,
  Clock,
  Download,
  Search,
  Wallet,
} from "lucide-react";
import toast from "react-hot-toast";

import {
  EmptyStateCard,
  ErrorBanner,
  StatusBadge,
} from "@/components/dashboard/CommonStates";
import { DashboardStatCard } from "@/components/dashboard/DashboardStatCard";
import { useInvestorWorkspace } from "@/contexts/InvestorWorkspaceContext";
import { formatDisplayDateTime, formatInrCurrency } from "@/lib/utils";
import { formatInvestorStatusLabel } from "@/services/investor/investorDashboardService";

const PAGE_SIZE = 8;

export default function InvestorTransactionsPage() {
  const {
    portfolioCommitments,
    dashboardSummary,
    loading,
    errorMessage,
    refreshInvestorDashboard,
  } = useInvestorWorkspace();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...portfolioCommitments]
      .sort(
        (a, b) =>
          new Date(b.commitment_date || b.created_at).getTime() -
          new Date(a.commitment_date || a.created_at).getTime()
      )
      .filter((item) => {
        const label = formatInvestorStatusLabel(item.status);
        if (statusFilter !== "ALL" && label !== statusFilter) return false;
        if (!q) return true;
        return [
          item._id,
          item.aif_reference,
          item.mock_aif_ref,
          item.campaign?.startup?.brand_name,
          item.campaign?.title,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q);
      });
  }, [portfolioCommitments, searchQuery, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / PAGE_SIZE));
  const paginatedRows = useMemo(() => {
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredTransactions.slice(start, start + PAGE_SIZE);
  }, [filteredTransactions, currentPage, totalPages]);

  const handleExportLedger = () => {
    if (filteredTransactions.length === 0) {
      toast("No ledger transactions to export.");
      return;
    }
    const headers = ["Transaction Ref", "Startup", "Amount (INR)", "Status", "Timestamp"];
    const rows = filteredTransactions.map((tx) => [
      tx.aif_reference || tx.mock_aif_ref || tx._id,
      tx.campaign?.startup?.brand_name || tx.campaign?.title || tx.campaign_id,
      String(tx.amount_committed),
      formatInvestorStatusLabel(tx.status),
      formatDisplayDateTime(tx.commitment_date || tx.created_at),
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.setAttribute("download", "growmore-transactions.csv");
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    toast.success("Transaction ledger downloaded.");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#172B4D] tracking-tight">
            Transactions
          </h1>
          <p className="text-[13.5px] text-[#6B778C] mt-1">
            Audit ledger of your simulated AIF investment commitments and settlement references.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportLedger}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCE3EF] bg-white text-[13px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD] transition-colors self-start sm:self-auto"
        >
          <Download className="h-4 w-4 text-[#5E6C84]" />
          <span>Download CSV</span>
        </button>
      </div>

      {errorMessage && (
        <ErrorBanner message={errorMessage} onRetry={refreshInvestorDashboard} />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <DashboardStatCard
          title="Committed volume"
          value={formatInrCurrency(dashboardSummary.totalCommittedAmount)}
          icon={Wallet}
          tone="blue"
          loading={loading}
        />
        <DashboardStatCard
          title="Settled / Allocated"
          value={dashboardSummary.acceptedOrAllocatedCommitments}
          icon={CheckCircle2}
          tone="green"
          loading={loading}
        />
        <DashboardStatCard
          title="Pending verification"
          value={dashboardSummary.pendingCommitments}
          icon={Clock}
          tone="amber"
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
                  onClick={() => {
                    setStatusFilter(status);
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[12.5px] font-semibold transition-colors ${
                    statusFilter === status
                      ? "bg-[#EEF3FF] text-[#3563E9]"
                      : "bg-[#F8FAFD] text-[#5E6C84] hover:text-[#172B4D]"
                  }`}
                >
                  {status === "ALL" ? "All entries" : status}
                </button>
              )
            )}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="h-4 w-4 text-[#8993A4] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search reference ID or startup..."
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
        ) : paginatedRows.length === 0 ? (
          <div className="p-6">
            <EmptyStateCard
              icon={Wallet}
              title="No transactions recorded"
              description="Simulated investment commitment ledger entries appear automatically as soon as you commit to a campaign."
              action={
                <Link
                  href="/investor/explore"
                  className="px-4 py-2 rounded-xl bg-[#3563E9] text-white text-[13px] font-semibold"
                >
                  Browse startups
                </Link>
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#F1F4F9] bg-[#FAFBFD] text-[11.5px] uppercase tracking-wider text-[#8993A4] font-semibold">
                    <th className="py-3.5 px-5">Transaction / Reference</th>
                    <th className="py-3.5 px-4">Counterparty Startup</th>
                    <th className="py-3.5 px-4">Type</th>
                    <th className="py-3.5 px-4">Amount</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-5 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F4F9] text-[13.5px]">
                  {paginatedRows.map((tx) => {
                    const startupName =
                      tx.campaign?.startup?.brand_name ||
                      tx.campaign?.title ||
                      `Campaign #${tx.campaign_id.slice(-6)}`;
                    const ref = tx.aif_reference || tx.mock_aif_ref || tx._id;
                    const statusLabel = formatInvestorStatusLabel(tx.status);

                    return (
                      <tr key={tx._id} className="hover:bg-[#FAFBFD] transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-2.5">
                            <span className="h-8 w-8 rounded-lg bg-[#EEF3FF] text-[#3563E9] flex items-center justify-center shrink-0">
                              <ArrowDownLeft className="h-4 w-4" />
                            </span>
                            <span className="font-mono text-[12.5px] font-semibold text-[#172B4D]">
                              {ref}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-[#172B4D]">
                          {startupName}
                        </td>
                        <td className="py-3.5 px-4 text-[#5E6C84]">
                          Simulated AIF Commitment
                        </td>
                        <td className="py-3.5 px-4 font-bold text-[#172B4D] tabular-nums">
                          {formatInrCurrency(tx.amount_committed)}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={statusLabel} />
                        </td>
                        <td className="py-3.5 px-5 text-right text-[#5E6C84] text-[12.5px]">
                          {formatDisplayDateTime(tx.commitment_date || tx.created_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="px-5 py-3.5 border-t border-[#F1F4F9] flex items-center justify-between text-[13px] text-[#5E6C84]">
                <span>
                  Page {currentPage} of {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-lg border border-[#E9EDF4] disabled:opacity-45 hover:bg-[#F8FAFD]"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3 py-1.5 rounded-lg border border-[#E9EDF4] disabled:opacity-45 hover:bg-[#F8FAFD]"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

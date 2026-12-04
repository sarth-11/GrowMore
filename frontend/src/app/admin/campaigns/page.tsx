"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Megaphone,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

import Button from "@/components/ui/Button";
import { getApiErrorMessage } from "@/lib/api";
import {
  formatAdminDateTime,
  formatCommitmentAmount,
  fetchAdminCampaigns,
  getCampaignStatusLabel,
  updateAdminCampaignStatus,
} from "@/services/admin/adminDashboardService";
import type { AdminCampaignRecord, AdminCampaignStatus } from "@/types/admin";

const PAGE_LIMIT = 15;
const CAMPAIGN_STATUSES: AdminCampaignStatus[] = ["Draft", "Active", "Closed"];

function getStatusBadgeClass(status: AdminCampaignStatus): string {
  switch (status) {
    case "Active":
      return "bg-emerald-50 text-emerald-700";
    case "Closed":
      return "bg-slate-100 text-slate-700";
    default:
      return "bg-amber-50 text-amber-700";
  }
}

function AdminCampaignsContent() {
  const searchParams = useSearchParams();
  const initialStatusParam = searchParams.get("status") ?? "";
  const validInitialStatus: "" | AdminCampaignStatus = CAMPAIGN_STATUSES.includes(
    initialStatusParam as AdminCampaignStatus
  )
    ? (initialStatusParam as AdminCampaignStatus)
    : "";

  const [campaigns, setCampaigns] = useState<AdminCampaignRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | AdminCampaignStatus>(validInitialStatus);

  const [selectedCampaign, setSelectedCampaign] = useState<AdminCampaignRecord | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadCampaigns = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const result = await fetchAdminCampaigns({
        search: appliedSearch || undefined,
        status: statusFilter || undefined,
        page,
        limit: PAGE_LIMIT,
      });
      setCampaigns(result.items);
      setTotal(result.total);
    } catch (err) {
      setCampaigns([]);
      setTotal(0);
      setErrorMessage(getApiErrorMessage(err, "Failed to load campaigns."));
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, page, statusFilter]);

  useEffect(() => {
    void loadCampaigns();
  }, [loadCampaigns]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const handleReset = () => {
    setSearchInput("");
    setAppliedSearch("");
    setStatusFilter("");
    setPage(1);
  };

  const handleStatusChange = async (
    campaign: AdminCampaignRecord,
    nextStatus: AdminCampaignStatus
  ) => {
    if (campaign.status === nextStatus) return;
    setUpdatingId(campaign._id);
    try {
      const res = await updateAdminCampaignStatus(campaign._id, nextStatus);
      setCampaigns((prev) =>
        prev.map((item) => (item._id === campaign._id ? { ...item, status: res.status } : item))
      );
      if (selectedCampaign?._id === campaign._id) {
        setSelectedCampaign((prev) => (prev ? { ...prev, status: res.status } : prev));
      }
      toast.success(`Campaign "${campaign.title}" updated to ${nextStatus}.`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Unable to update campaign status."));
    } finally {
      setUpdatingId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Campaigns Management</h2>
          <p className="mt-1 text-sm text-slate-500">
            Monitor fundraising campaigns and govern Draft, Active, and Closed lifecycle statuses.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadCampaigns()}
          disabled={loading}
          className="gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search campaign title or startup..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "" | AdminCampaignStatus);
                setPage(1);
              }}
              aria-label="Filter by campaign status"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="">All statuses</option>
              <option value="Active">Active</option>
              <option value="Draft">Draft</option>
              <option value="Closed">Closed</option>
            </select>
          </div>

          <div className="flex items-center gap-2 md:col-span-2 md:justify-end">
            <Button type="submit" size="sm" className="w-full md:w-auto">
              Search
            </Button>
            {(appliedSearch || statusFilter) && (
              <Button type="button" variant="outline" size="sm" onClick={handleReset}>
                Reset
              </Button>
            )}
          </div>
        </form>
      </div>

      {errorMessage ? (
        <div className="rounded-xl border border-rose-200 bg-white p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Unable to load campaigns</h3>
                <p className="mt-1 text-xs text-slate-600">{errorMessage}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadCampaigns()}>
              Retry
            </Button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <span className="text-xs font-medium text-slate-500">
              {loading
                ? "Loading campaigns..."
                : `${total.toLocaleString("en-IN")} total matching campaigns`}
            </span>
            <span className="text-xs text-slate-400">
              Page {page} of {totalPages}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Campaign</th>
                  <th className="px-4 py-3">Funding Progress</th>
                  <th className="px-4 py-3">Terms</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Manage Lifecycle</th>
                  <th className="px-5 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  Array.from({ length: 6 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td className="px-5 py-3.5">
                        <div className="h-4 w-44 rounded bg-slate-200" />
                        <div className="mt-1.5 h-3 w-32 rounded bg-slate-100" />
                      </td>
                      <td className="px-4 py-3.5"><div className="h-4 w-32 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-4 w-28 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-5 w-16 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-8 w-28 rounded bg-slate-100" /></td>
                      <td className="px-5 py-3.5 text-right"><div className="ml-auto h-7 w-16 rounded bg-slate-100" /></td>
                    </tr>
                  ))
                ) : campaigns.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center">
                      <Megaphone className="mx-auto h-7 w-7 text-slate-300" />
                      <p className="mt-2 text-sm font-medium text-slate-700">No campaigns found</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Try adjusting your search or lifecycle status filter.
                      </p>
                    </td>
                  </tr>
                ) : (
                  campaigns.map((campaign) => (
                    <tr key={campaign._id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">{campaign.title}</p>
                        <p className="text-xs text-slate-500">
                          {campaign.startup_name} · {campaign.sector}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-sm font-medium text-slate-900">
                          {formatCommitmentAmount(campaign.amount_raised)}
                        </p>
                        <p className="text-xs text-slate-500">
                          of {formatCommitmentAmount(campaign.funding_goal)} ({campaign.investors_count} investors)
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <p>{campaign.equity_offered}% equity</p>
                        <p className="text-slate-500">
                          Min: {formatCommitmentAmount(campaign.minimum_investment)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${getStatusBadgeClass(
                            campaign.status
                          )}`}
                        >
                          {getCampaignStatusLabel(campaign.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          aria-label={`Change status for ${campaign.title}`}
                          value={campaign.status}
                          disabled={updatingId === campaign._id}
                          onChange={(e) =>
                            void handleStatusChange(campaign, e.target.value as AdminCampaignStatus)
                          }
                          className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none disabled:opacity-60"
                        >
                          {CAMPAIGN_STATUSES.map((statusOption) => (
                            <option key={statusOption} value={statusOption}>
                              {statusOption}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedCampaign(campaign)}
                          className="h-7 px-2.5 text-xs"
                        >
                          <Eye className="mr-1 h-3.5 w-3.5" />
                          View
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {!loading && totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="mr-1 h-4 w-4" />
                Previous
              </Button>
              <span className="text-xs text-slate-500">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Campaign Details Modal */}
      {selectedCampaign && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          onClick={() => setSelectedCampaign(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">{selectedCampaign.title}</h3>
                <p className="text-xs text-slate-500">
                  {selectedCampaign.startup_name} · {selectedCampaign.sector}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCampaign(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close campaign details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Amount Raised</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {formatCommitmentAmount(selectedCampaign.amount_raised)}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Funding Goal</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {formatCommitmentAmount(selectedCampaign.funding_goal)}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Equity Offered</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {selectedCampaign.equity_offered}%
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Minimum Investment</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {formatCommitmentAmount(selectedCampaign.minimum_investment)}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Start Date</dt>
                <dd className="mt-0.5 text-slate-800">
                  {formatAdminDateTime(selectedCampaign.start_date)}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">End Date</dt>
                <dd className="mt-0.5 text-slate-800">
                  {formatAdminDateTime(selectedCampaign.end_date)}
                </dd>
              </div>
            </dl>

            <div className="mt-4 rounded-lg border border-slate-100 p-3.5 text-sm">
              <p className="text-xs font-medium text-slate-500">Description</p>
              <p className="mt-1 whitespace-pre-line text-slate-700">
                {selectedCampaign.description || "No description provided."}
              </p>
            </div>

            <div className="mt-5 flex justify-end">
              <Button size="sm" onClick={() => setSelectedCampaign(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminCampaignsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Loading campaigns...
        </div>
      }
    >
      <AdminCampaignsContent />
    </Suspense>
  );
}

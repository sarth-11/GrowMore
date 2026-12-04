"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Info,
  Layers,
  RefreshCw,
  Search,
} from "lucide-react";

import Button from "@/components/ui/Button";
import { getApiErrorMessage } from "@/lib/api";
import {
  formatAdminDateTime,
  formatCommitmentAmount,
  fetchAdminMockAifRecords,
  getInvestmentStatusLabel,
} from "@/services/admin/adminDashboardService";
import type { AdminMockAifRecord } from "@/types/admin";

const PAGE_LIMIT = 15;

export default function AdminMockAifPage() {
  const [records, setRecords] = useState<AdminMockAifRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const result = await fetchAdminMockAifRecords({
        search: appliedSearch || undefined,
        status: statusFilter || undefined,
        page,
        limit: PAGE_LIMIT,
      });
      setRecords(result.items);
      setTotal(result.total);
    } catch (err) {
      setRecords([]);
      setTotal(0);
      setErrorMessage(getApiErrorMessage(err, "Failed to load Mock AIF simulation records."));
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, page, statusFilter]);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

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

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Mock AIF Records</h2>
          <p className="mt-1 text-sm text-slate-500">
            Read-only simulated AIF reference allocations tracked for platform oversight.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadRecords()}
          disabled={loading}
          className="gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Compliance & Simulation Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
        <p>
          These entries are simulated Mock AIF records. Shares are distributed through the
          respective AIF by the company, not by GrowMore.
        </p>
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
              placeholder="Search AIF reference, investor, campaign, or startup..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by Mock AIF status"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="">All statuses</option>
              <option value="Recorded">Recorded</option>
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
                <h3 className="text-sm font-semibold text-slate-900">
                  Unable to load Mock AIF records
                </h3>
                <p className="mt-1 text-xs text-slate-600">{errorMessage}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadRecords()}>
              Retry
            </Button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <span className="text-xs font-medium text-slate-500">
              {loading
                ? "Loading Mock AIF records..."
                : `${total.toLocaleString("en-IN")} total Mock AIF records`}
            </span>
            <span className="text-xs text-slate-400">
              Page {page} of {totalPages}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Mock AIF Reference</th>
                  <th className="px-4 py-3">Investor</th>
                  <th className="px-4 py-3">Campaign & Startup</th>
                  <th className="px-4 py-3">Simulated Amount</th>
                  <th className="px-4 py-3">Simulated Equity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3">Allocation Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td className="px-5 py-3.5"><div className="h-4 w-32 rounded bg-slate-200" /></td>
                      <td className="px-4 py-3.5"><div className="h-4 w-36 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-4 w-40 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-4 w-24 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-4 w-16 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-5 w-20 rounded bg-slate-100" /></td>
                      <td className="px-5 py-3.5"><div className="h-3.5 w-28 rounded bg-slate-100" /></td>
                    </tr>
                  ))
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center">
                      <Layers className="mx-auto h-7 w-7 text-slate-300" />
                      <p className="mt-2 text-sm font-medium text-slate-700">
                        No Mock AIF records found
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Simulated allocation entries will appear here once generated.
                      </p>
                    </td>
                  </tr>
                ) : (
                  records.map((record) => (
                    <tr key={record._id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-mono text-xs font-medium text-slate-900">
                        {record.aif_reference}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">{record.investor_name || "—"}</p>
                        <p className="text-xs text-slate-500">{record.investor_email || "—"}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-800">{record.campaign_title || "—"}</p>
                        <p className="text-xs text-slate-500">{record.startup_name || "—"}</p>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-slate-900">
                        {formatCommitmentAmount(record.amount_invested)}
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">
                        {Number(record.equity_allocated || 0).toFixed(4)}%
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                          {getInvestmentStatusLabel(record.status)}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {formatAdminDateTime(record.allocation_date)}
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
    </div>
  );
}

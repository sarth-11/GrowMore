"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Building2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

import Button from "@/components/ui/Button";
import { getApiErrorMessage } from "@/lib/api";
import {
  formatAdminDateTime,
  formatCommitmentAmount,
  fetchAdminStartups,
} from "@/services/admin/adminDashboardService";
import type { AdminStartupRecord } from "@/types/admin";

const PAGE_LIMIT = 15;

export default function AdminStartupsPage() {
  const [startups, setStartups] = useState<AdminStartupRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [sectorFilter, setSectorFilter] = useState("");

  const [selectedStartup, setSelectedStartup] = useState<AdminStartupRecord | null>(null);

  const loadStartups = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const result = await fetchAdminStartups({
        search: appliedSearch || undefined,
        sector: sectorFilter || undefined,
        page,
        limit: PAGE_LIMIT,
      });
      setStartups(result.items);
      setTotal(result.total);
    } catch (err) {
      setStartups([]);
      setTotal(0);
      setErrorMessage(getApiErrorMessage(err, "Failed to load startups."));
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, page, sectorFilter]);

  useEffect(() => {
    void loadStartups();
  }, [loadStartups]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const handleReset = () => {
    setSearchInput("");
    setAppliedSearch("");
    setSectorFilter("");
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Startups Management</h2>
          <p className="mt-1 text-sm text-slate-500">
            Review registered startup profiles, legal metadata, and associated founder records.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadStartups()}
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
              placeholder="Search brand, legal name, sector, or founder..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <input
              type="text"
              value={sectorFilter}
              onChange={(e) => {
                setSectorFilter(e.target.value);
                setPage(1);
              }}
              placeholder="Filter by sector (e.g. Fintech, SaaS)"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 md:col-span-2 md:justify-end">
            <Button type="submit" size="sm" className="w-full md:w-auto">
              Search
            </Button>
            {(appliedSearch || sectorFilter) && (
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
                <h3 className="text-sm font-semibold text-slate-900">Unable to load startups</h3>
                <p className="mt-1 text-xs text-slate-600">{errorMessage}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadStartups()}>
              Retry
            </Button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <span className="text-xs font-medium text-slate-500">
              {loading
                ? "Loading startups..."
                : `${total.toLocaleString("en-IN")} total registered startups`}
            </span>
            <span className="text-xs text-slate-400">
              Page {page} of {totalPages}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Startup</th>
                  <th className="px-4 py-3">Founder</th>
                  <th className="px-4 py-3">Sector & Stage</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Monthly Revenue</th>
                  <th className="px-5 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  Array.from({ length: 6 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td className="px-5 py-3.5">
                        <div className="h-4 w-36 rounded bg-slate-200" />
                        <div className="mt-1.5 h-3 w-44 rounded bg-slate-100" />
                      </td>
                      <td className="px-4 py-3.5"><div className="h-4 w-32 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-5 w-28 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-4 w-24 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-4 w-20 rounded bg-slate-100" /></td>
                      <td className="px-5 py-3.5 text-right"><div className="ml-auto h-7 w-16 rounded bg-slate-100" /></td>
                    </tr>
                  ))
                ) : startups.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center">
                      <Building2 className="mx-auto h-7 w-7 text-slate-300" />
                      <p className="mt-2 text-sm font-medium text-slate-700">No startups found</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Try clearing filters or searching another brand or sector.
                      </p>
                    </td>
                  </tr>
                ) : (
                  startups.map((startup) => (
                    <tr key={startup._id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">{startup.brand_name}</p>
                        <p className="text-xs text-slate-500">{startup.legal_name}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-sm text-slate-800">{startup.founder_name || "—"}</p>
                        <p className="text-xs text-slate-500">{startup.founder_email || "—"}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {startup.custom_sector || startup.sector}
                        </span>
                        <span className="ml-2 text-xs text-slate-500">{startup.stage}</span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {[startup.city, startup.country].filter(Boolean).join(", ") || "—"}
                      </td>
                      <td className="px-4 py-3.5 text-sm font-medium text-slate-800">
                        {formatCommitmentAmount(startup.monthly_revenue || 0)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedStartup(startup)}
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

      {/* Startup Details Modal */}
      {selectedStartup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          onClick={() => setSelectedStartup(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {selectedStartup.brand_name}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedStartup.legal_name} · {selectedStartup.company_type}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStartup(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close startup details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Founder</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {selectedStartup.founder_name || "—"}
                </dd>
                <dd className="text-xs text-slate-500">{selectedStartup.founder_email || "—"}</dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Sector & Stage</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {selectedStartup.custom_sector || selectedStartup.sector} · {selectedStartup.stage}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Registration Number</dt>
                <dd className="mt-0.5 font-mono text-xs text-slate-800">
                  {selectedStartup.registration_number || "Not provided"}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Monthly Revenue</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {formatCommitmentAmount(selectedStartup.monthly_revenue || 0)}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Location</dt>
                <dd className="mt-0.5 text-slate-800">
                  {[selectedStartup.city, selectedStartup.state, selectedStartup.country]
                    .filter(Boolean)
                    .join(", ") || "—"}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Created At</dt>
                <dd className="mt-0.5 text-slate-800">
                  {formatAdminDateTime(selectedStartup.created_at)}
                </dd>
              </div>
            </dl>

            <div className="mt-4 space-y-3 text-sm">
              <div className="rounded-lg border border-slate-100 p-3.5">
                <p className="text-xs font-medium text-slate-500">Product Summary</p>
                <p className="mt-1 whitespace-pre-line text-slate-700">
                  {selectedStartup.product_summary || "No product summary provided."}
                </p>
              </div>
              <div className="rounded-lg border border-slate-100 p-3.5">
                <p className="text-xs font-medium text-slate-500">Traction Summary</p>
                <p className="mt-1 whitespace-pre-line text-slate-700">
                  {selectedStartup.traction_summary || "No traction summary provided."}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-3 text-xs">
                {selectedStartup.website && (
                  <a
                    href={selectedStartup.website}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700"
                  >
                    Website <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {selectedStartup.pitch_deck && (
                  <a
                    href={selectedStartup.pitch_deck}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700"
                  >
                    Pitch Deck <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <Button size="sm" onClick={() => setSelectedStartup(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

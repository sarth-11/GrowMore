"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

import Button from "@/components/ui/Button";
import { getApiErrorMessage } from "@/lib/api";
import {
  formatAdminDateTime,
  fetchAdminAuditLogs,
} from "@/services/admin/adminDashboardService";
import type { RecentAdminActivity } from "@/types/admin";

const PAGE_LIMIT = 20;

const KNOWN_AUDIT_ACTIONS = [
  { value: "", label: "All actions" },
  { value: "user_status_updated", label: "User Status Updated" },
  { value: "campaign_status_updated", label: "Campaign Status Updated" },
  { value: "admin_login", label: "Admin Login" },
  { value: "admin_logout", label: "Admin Logout" },
  { value: "admin_registered", label: "Admin Registered" },
];

function formatActionLabel(action: string): string {
  return action
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function summarizeDetails(details: Record<string, unknown> | string): string {
  if (!details) return "—";
  if (typeof details === "string") return details;
  const entries = Object.entries(details);
  if (entries.length === 0) return "—";
  return entries
    .slice(0, 3)
    .map(([k, v]) => `${k}: ${String(v)}`)
    .join(" · ");
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<RecentAdminActivity[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("");

  const [selectedLog, setSelectedLog] = useState<RecentAdminActivity | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const result = await fetchAdminAuditLogs({
        search: appliedSearch || undefined,
        action: actionFilter || undefined,
        page,
        limit: PAGE_LIMIT,
      });
      setLogs(result.items);
      setTotal(result.total);
    } catch (err) {
      setLogs([]);
      setTotal(0);
      setErrorMessage(getApiErrorMessage(err, "Failed to load administrator audit logs."));
    } finally {
      setLoading(false);
    }
  }, [actionFilter, appliedSearch, page]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const handleReset = () => {
    setSearchInput("");
    setAppliedSearch("");
    setActionFilter("");
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Administrator Audit Logs</h2>
          <p className="mt-1 text-sm text-slate-500">
            Immutable read-only governance trail of administrative reviews, status changes, and sign-ins.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadLogs()}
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
              placeholder="Search action, target type, target ID, or admin email..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by audit action"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              {KNOWN_AUDIT_ACTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 md:col-span-2 md:justify-end">
            <Button type="submit" size="sm" className="w-full md:w-auto">
              Search
            </Button>
            {(appliedSearch || actionFilter) && (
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
                <h3 className="text-sm font-semibold text-slate-900">Unable to load audit logs</h3>
                <p className="mt-1 text-xs text-slate-600">{errorMessage}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadLogs()}>
              Retry
            </Button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <span className="text-xs font-medium text-slate-500">
              {loading
                ? "Loading audit trail..."
                : `${total.toLocaleString("en-IN")} total audit entries`}
            </span>
            <span className="text-xs text-slate-400">
              Page {page} of {totalPages}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Action</th>
                  <th className="px-4 py-3">Administrator</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Details</th>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-5 py-3 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  Array.from({ length: 6 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td className="px-5 py-3.5"><div className="h-5 w-36 rounded bg-slate-200" /></td>
                      <td className="px-4 py-3.5"><div className="h-4 w-32 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-4 w-28 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-4 w-44 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-3.5 w-28 rounded bg-slate-100" /></td>
                      <td className="px-5 py-3.5 text-right"><div className="ml-auto h-7 w-16 rounded bg-slate-100" /></td>
                    </tr>
                  ))
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center">
                      <FileText className="mx-auto h-7 w-7 text-slate-300" />
                      <p className="mt-2 text-sm font-medium text-slate-700">No audit logs found</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Try clearing your search or selecting another action filter.
                      </p>
                    </td>
                  </tr>
                ) : (
                  logs.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <span className="inline-flex rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-800">
                          {formatActionLabel(entry.action)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">{entry.admin_name || "Administrator"}</p>
                        <p className="text-xs text-slate-500">{entry.admin_email || entry.admin_id}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        <p className="capitalize font-medium">{entry.target_type || "—"}</p>
                        <p className="font-mono text-slate-500">{entry.target_id || "—"}</p>
                      </td>
                      <td className="max-w-xs truncate px-4 py-3.5 text-xs text-slate-600">
                        {summarizeDetails(entry.details)}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        {formatAdminDateTime(entry.created_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedLog(entry)}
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

      {/* Audit Detail Modal */}
      {selectedLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          onClick={() => setSelectedLog(null)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {formatActionLabel(selectedLog.action)}
                </h3>
                <p className="text-xs text-slate-500">
                  {formatAdminDateTime(selectedLog.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close audit log detail"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Administrator</dt>
                <dd className="mt-0.5 font-medium text-slate-800">{selectedLog.admin_name}</dd>
                <dd className="text-xs text-slate-500">{selectedLog.admin_email || selectedLog.admin_id}</dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Target</dt>
                <dd className="mt-0.5 capitalize font-medium text-slate-800">
                  {selectedLog.target_type || "—"}
                </dd>
                <dd className="break-all font-mono text-xs text-slate-500">
                  {selectedLog.target_id || "—"}
                </dd>
              </div>
            </dl>

            <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
              <p className="text-xs font-medium text-slate-500">Event Payload</p>
              <pre className="mt-1.5 max-h-60 overflow-auto text-xs text-slate-700">
                {typeof selectedLog.details === "string"
                  ? selectedLog.details
                  : JSON.stringify(selectedLog.details, null, 2)}
              </pre>
            </div>

            <div className="mt-5 flex justify-end">
              <Button size="sm" onClick={() => setSelectedLog(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

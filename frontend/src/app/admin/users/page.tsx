"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";

import Button from "@/components/ui/Button";
import { getApiErrorMessage } from "@/lib/api";
import {
  formatAdminDateTime,
  fetchAdminUsers,
  updateAdminUserStatus,
} from "@/services/admin/adminDashboardService";
import type { AdminUserRecord } from "@/types/admin";

const PAGE_LIMIT = 15;

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "inactive">("");

  const [selectedUser, setSelectedUser] = useState<AdminUserRecord | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{
    user: AdminUserRecord;
    nextActive: boolean;
  } | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const result = await fetchAdminUsers({
        search: appliedSearch || undefined,
        role: roleFilter || undefined,
        is_active:
          statusFilter === "" ? undefined : statusFilter === "active",
        page,
        limit: PAGE_LIMIT,
      });
      setUsers(result.items);
      setTotal(result.total);
    } catch (err) {
      setUsers([]);
      setTotal(0);
      setErrorMessage(getApiErrorMessage(err, "Failed to load platform users."));
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, page, roleFilter, statusFilter]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const handleClearFilters = () => {
    setSearchInput("");
    setAppliedSearch("");
    setRoleFilter("");
    setStatusFilter("");
    setPage(1);
  };

  const handleConfirmStatusChange = async () => {
    if (!confirmTarget) return;
    const { user, nextActive } = confirmTarget;
    setUpdatingId(user._id);
    try {
      const updated = await updateAdminUserStatus(user._id, nextActive);
      setUsers((prev) =>
        prev.map((item) => (item._id === user._id ? { ...item, ...updated } : item))
      );
      if (selectedUser?._id === user._id) {
        setSelectedUser((prev) => (prev ? { ...prev, ...updated } : prev));
      }
      toast.success(
        `${user.name} (${user.email}) has been ${nextActive ? "activated" : "deactivated"}.`
      );
      setConfirmTarget(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Unable to update user account status."));
    } finally {
      setUpdatingId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Users Management</h2>
          <p className="mt-1 text-sm text-slate-500">
            Inspect investor and founder accounts, filter by role or status, and manage account access.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadUsers()}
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
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name or email..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by role"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="">All roles</option>
              <option value="investor">Investor</option>
              <option value="founder">Startup / Founder</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "" | "active" | "inactive");
                setPage(1);
              }}
              aria-label="Filter by active status"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div className="flex items-center gap-2 md:col-span-2 md:justify-end">
            <Button type="submit" size="sm" className="w-full md:w-auto">
              Search
            </Button>
            {(appliedSearch || roleFilter || statusFilter) && (
              <Button type="button" variant="outline" size="sm" onClick={handleClearFilters}>
                Reset
              </Button>
            )}
          </div>
        </form>
      </div>

      {/* Content */}
      {errorMessage ? (
        <div className="rounded-xl border border-rose-200 bg-white p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Unable to load users</h3>
                <p className="mt-1 text-xs text-slate-600">{errorMessage}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadUsers()}>
              Retry
            </Button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <span className="text-xs font-medium text-slate-500">
              {loading ? "Loading users..." : `${total.toLocaleString("en-IN")} total matching users`}
            </span>
            <span className="text-xs text-slate-400">
              Page {page} of {totalPages}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-5 py-3 text-right">Actions</th>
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
                      <td className="px-4 py-3.5"><div className="h-5 w-16 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-5 w-20 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-5 w-16 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-3.5 w-28 rounded bg-slate-100" /></td>
                      <td className="px-5 py-3.5 text-right"><div className="ml-auto h-7 w-24 rounded bg-slate-100" /></td>
                    </tr>
                  ))
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center">
                      <Users className="mx-auto h-7 w-7 text-slate-300" />
                      <p className="mt-2 text-sm font-medium text-slate-700">No users found</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Try adjusting your search query or role/status filters.
                      </p>
                    </td>
                  </tr>
                ) : (
                  users.map((user) => (
                    <tr key={user._id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">{user.name}</p>
                        <p className="text-xs text-slate-500">{user.email}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium capitalize text-slate-700">
                          {user.role}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {user.email_verified ? "Email verified" : "Unverified"} · KYC:{" "}
                        <span className="capitalize">{user.kyc_status || "pending"}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        {user.is_active ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                            <Ban className="h-3 w-3" />
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        {formatAdminDateTime(user.created_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedUser(user)}
                            className="h-7 px-2.5 text-xs"
                          >
                            <Eye className="mr-1 h-3.5 w-3.5" />
                            View
                          </Button>
                          {user.role !== "admin" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setConfirmTarget({ user, nextActive: !user.is_active })
                              }
                              className={`h-7 px-2.5 text-xs ${
                                user.is_active
                                  ? "border-rose-200 text-rose-700 hover:bg-rose-50"
                                  : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                              }`}
                            >
                              {user.is_active ? "Deactivate" : "Activate"}
                            </Button>
                          )}
                        </div>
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

      {/* User Details Drawer / Modal */}
      {selectedUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          onClick={() => setSelectedUser(null)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">{selectedUser.name}</h3>
                <p className="text-xs text-slate-500">{selectedUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">User ID</dt>
                <dd className="mt-0.5 break-all font-mono text-xs text-slate-800">{selectedUser._id}</dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Role</dt>
                <dd className="mt-0.5 font-medium capitalize text-slate-800">{selectedUser.role}</dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Account Status</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {selectedUser.is_active ? "Active" : "Inactive"}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">KYC & Email</dt>
                <dd className="mt-0.5 text-slate-800">
                  {selectedUser.email_verified ? "Verified" : "Unverified"} ·{" "}
                  <span className="capitalize">{selectedUser.kyc_status || "pending"}</span>
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Phone</dt>
                <dd className="mt-0.5 text-slate-800">{selectedUser.phone || "Not provided"}</dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Created At</dt>
                <dd className="mt-0.5 text-slate-800">
                  {formatAdminDateTime(selectedUser.created_at)}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex justify-end gap-2">
              {selectedUser.role !== "admin" && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setConfirmTarget({
                      user: selectedUser,
                      nextActive: !selectedUser.is_active,
                    })
                  }
                  className={
                    selectedUser.is_active
                      ? "border-rose-200 text-rose-700 hover:bg-rose-50"
                      : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                  }
                >
                  {selectedUser.is_active ? "Deactivate User" : "Activate User"}
                </Button>
              )}
              <Button size="sm" onClick={() => setSelectedUser(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          onClick={() => !updatingId && setConfirmTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-slate-900">
              {confirmTarget.nextActive ? "Activate User Account" : "Deactivate User Account"}
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to{" "}
              <span className="font-medium text-slate-900">
                {confirmTarget.nextActive ? "activate" : "deactivate"}
              </span>{" "}
              {confirmTarget.user.name} ({confirmTarget.user.email})? This action is recorded in the
              administrator audit log.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={Boolean(updatingId)}
                onClick={() => setConfirmTarget(null)}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                loading={updatingId === confirmTarget.user._id}
                onClick={() => void handleConfirmStatusChange()}
              >
                Confirm
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

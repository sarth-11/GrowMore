"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";

import Button from "@/components/ui/Button";
import { getApiErrorMessage } from "@/lib/api";
import {
  approvePendingRegistration,
  downloadKycDocumentBlob,
  fetchPendingRegistrations,
  fetchRegistrationDetails,
  fetchRegistrationDocuments,
  formatAdminDateTime,
  rejectPendingRegistration,
} from "@/services/admin/adminDashboardService";
import type {
  AdminKycDocumentRecord,
  AdminPendingRegistrationRecord,
} from "@/types/admin";

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function getStatusBadgeClass(status: string): string {
  const normalized = status.toLowerCase();
  if (normalized === "approved" || normalized === "completed") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (normalized === "rejected") {
    return "bg-rose-50 text-rose-700 border-rose-200";
  }
  return "bg-amber-50 text-amber-800 border-amber-200";
}

export default function AdminRegistrationsReviewPage() {
  const [registrations, setRegistrations] = useState<AdminPendingRegistrationRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState("pending_admin_review");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [selectedApplication, setSelectedApplication] =
    useState<AdminPendingRegistrationRecord | null>(null);
  const [applicationDocuments, setApplicationDocuments] = useState<AdminKycDocumentRecord[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [processingAction, setProcessingAction] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectBox, setShowRejectBox] = useState(false);

  const loadRegistrations = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const items = await fetchPendingRegistrations(
        statusFilter === "default" ? undefined : statusFilter
      );
      setRegistrations(items);
    } catch (err: unknown) {
      setRegistrations([]);
      setErrorMessage(getApiErrorMessage(err, "Failed to load investor KYC registrations."));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadRegistrations();
  }, [loadRegistrations]);

  async function openReviewModal(record: AdminPendingRegistrationRecord) {
    setSelectedApplication(record);
    setApplicationDocuments(record.documents ?? []);
    setShowRejectBox(false);
    setRejectReason("");
    setLoadingDetail(true);

    try {
      const [details, docs] = await Promise.all([
        fetchRegistrationDetails(record._id),
        fetchRegistrationDocuments(record._id),
      ]);
      setSelectedApplication(details);
      setApplicationDocuments(docs);
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Unable to fetch registration documents."));
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleViewDocument(documentRecord: AdminKycDocumentRecord) {
    try {
      const fileBlob = await downloadKycDocumentBlob(documentRecord._id);
      const objectUrl = window.URL.createObjectURL(fileBlob);
      const previewWindow = window.open(objectUrl, "_blank", "noopener,noreferrer");
      if (!previewWindow) {
        const anchor = document.createElement("a");
        anchor.href = objectUrl;
        anchor.download = documentRecord.original_filename;
        anchor.click();
      }
      setTimeout(() => window.URL.revokeObjectURL(objectUrl), 60_000);
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Unable to open uploaded document."));
    }
  }

  async function handleApproveApplication() {
    if (!selectedApplication) return;
    setProcessingAction(true);
    try {
      await approvePendingRegistration(selectedApplication._id);
      toast.success(`Approved ${selectedApplication.name} (${selectedApplication.email}).`);
      setSelectedApplication(null);
      await loadRegistrations();
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Failed to approve registration."));
    } finally {
      setProcessingAction(false);
    }
  }

  async function handleRejectApplication(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedApplication) return;
    if (rejectReason.trim().length < 5) {
      toast.error("Rejection reason must be at least 5 characters.");
      return;
    }

    setProcessingAction(true);
    try {
      await rejectPendingRegistration(selectedApplication._id, rejectReason.trim());
      toast.success(`Rejected ${selectedApplication.name}'s application.`);
      setSelectedApplication(null);
      await loadRegistrations();
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Failed to reject registration."));
    } finally {
      setProcessingAction(false);
    }
  }

  const canActOnSelected = Boolean(
    selectedApplication &&
      (selectedApplication.registration_status === "pending_admin_review" ||
        selectedApplication.registration_status === "pending") &&
      selectedApplication.kyc_status === "pending"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Investor KYC Reviews</h2>
          <p className="mt-1 text-sm text-slate-500">
            Review verified Individual Investor applications, inspect Aadhaar/PAN uploads securely, and approve or reject dashboard access.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter KYC registrations by status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="pending_admin_review">Pending Admin Review</option>
            <option value="default">All Pending Queue</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>

          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadRegistrations()}
            disabled={loading}
            className="gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {errorMessage ? (
        <div className="rounded-xl border border-rose-200 bg-white p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Unable to load KYC applications
                </h3>
                <p className="mt-1 text-xs text-slate-600">{errorMessage}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadRegistrations()}>
              Retry
            </Button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <span className="text-xs font-medium text-slate-500">
              {loading
                ? "Loading applications..."
                : `${registrations.length} registration record(s)`}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Applicant</th>
                  <th className="px-4 py-3">Company & Role</th>
                  <th className="px-4 py-3">Employee ID</th>
                  <th className="px-4 py-3">Email Verified</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-5 py-3 text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  Array.from({ length: 4 }).map((_, index) => (
                    <tr key={index} className="animate-pulse">
                      <td className="px-5 py-3.5"><div className="h-4 w-36 rounded bg-slate-200" /></td>
                      <td className="px-4 py-3.5"><div className="h-4 w-32 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-4 w-20 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-5 w-20 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-5 w-28 rounded bg-slate-100" /></td>
                      <td className="px-4 py-3.5"><div className="h-4 w-24 rounded bg-slate-100" /></td>
                      <td className="px-5 py-3.5 text-right"><div className="ml-auto h-7 w-20 rounded bg-slate-100" /></td>
                    </tr>
                  ))
                ) : registrations.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center">
                      <UserCheck className="mx-auto h-7 w-7 text-slate-300" />
                      <p className="mt-2 text-sm font-medium text-slate-700">
                        No applications in this queue
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Submitted Individual Investor applications with uploaded documents appear here.
                      </p>
                    </td>
                  </tr>
                ) : (
                  registrations.map((item) => (
                    <tr key={item._id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">{item.name}</p>
                        <p className="text-xs text-slate-500">{item.email}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-slate-900">{item.company_name || "—"}</p>
                        <p className="text-xs text-slate-500">{item.designation || "—"}</p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-700">
                        {item.employee_id || "—"}
                      </td>
                      <td className="px-4 py-3.5">
                        {item.email_verified ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Verified
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${getStatusBadgeClass(
                            item.registration_status
                          )}`}
                        >
                          {item.registration_status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        {formatAdminDateTime(item.submitted_for_review_at || item.created_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void openReviewModal(item)}
                          className="h-7 px-2.5 text-xs"
                        >
                          <Eye className="mr-1 h-3.5 w-3.5" />
                          Review
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedApplication && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          onClick={() => !processingAction && setSelectedApplication(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {selectedApplication.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedApplication.email} · {selectedApplication.phone || "No phone"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !processingAction && setSelectedApplication(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close application review"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-slate-500">Company Name</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {selectedApplication.company_name || "—"}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-slate-500">Designation</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {selectedApplication.designation || "—"}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-slate-500">Employee ID</dt>
                <dd className="mt-0.5 font-mono font-semibold text-slate-900">
                  {selectedApplication.employee_id || "—"}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-slate-500">Email Verification</dt>
                <dd className="mt-0.5 font-semibold text-emerald-700">
                  {selectedApplication.email_verified ? "Verified via OTP" : "Not Verified"}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3 sm:col-span-2">
                <dt className="text-slate-500">Location & Residential Address</dt>
                <dd className="mt-0.5 text-slate-800">
                  {selectedApplication.address || "—"} ({[
                    selectedApplication.city,
                    selectedApplication.state,
                    selectedApplication.country,
                  ]
                    .filter(Boolean)
                    .join(", ") || "—"})
                </dd>
              </div>
            </dl>

            {/* Uploaded Documents */}
            <div className="mt-5 space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Uploaded Identity Documents
              </h4>
              {loadingDetail ? (
                <div className="h-16 rounded-lg bg-slate-100 animate-pulse" />
              ) : applicationDocuments.length === 0 ? (
                <p className="rounded-lg border border-slate-200 p-4 text-xs text-slate-500">
                  No documents uploaded for this application.
                </p>
              ) : (
                <div className="space-y-2">
                  {applicationDocuments.map((doc) => (
                    <div
                      key={doc._id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <FileText className="h-4 w-4 text-blue-600 shrink-0" />
                        <div>
                          <p className="font-semibold uppercase text-slate-900">
                            {doc.document_type === "aadhaar"
                              ? "Aadhaar Document"
                              : doc.document_type === "pan"
                                ? "PAN Document"
                                : "KYC Document"}
                          </p>
                          <p className="text-slate-500">
                            {doc.original_filename} · {formatFileSize(doc.file_size)}
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void handleViewDocument(doc)}
                        className="h-7 gap-1 text-xs"
                      >
                        <Download className="h-3.5 w-3.5" />
                        View Document
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selectedApplication.rejection_reason && (
              <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                <strong>Rejection Reason:</strong> {selectedApplication.rejection_reason}
              </div>
            )}

            {showRejectBox && canActOnSelected && (
              <form onSubmit={handleRejectApplication} className="mt-4 space-y-2.5 border-t border-slate-100 pt-4">
                <label className="text-xs font-medium text-slate-700">
                  Rejection Reason (Required)
                </label>
                <textarea
                  required
                  minLength={5}
                  rows={2}
                  value={rejectReason}
                  onChange={(event) => setRejectReason(event.target.value)}
                  placeholder="Provide a clear reason visible to the applicant..."
                  className="w-full rounded-lg border border-slate-200 p-2.5 text-sm"
                />
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={processingAction}
                    onClick={() => setShowRejectBox(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    loading={processingAction}
                    className="bg-rose-600 hover:bg-rose-700 text-white"
                  >
                    Confirm Rejection
                  </Button>
                </div>
              </form>
            )}

            <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
              {canActOnSelected && !showRejectBox && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={processingAction}
                    onClick={() => setShowRejectBox(true)}
                    className="border-rose-200 text-rose-700 hover:bg-rose-50 gap-1.5"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    loading={processingAction}
                    onClick={() => void handleApproveApplication()}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Approve & Activate Investor
                  </Button>
                </>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={processingAction}
                onClick={() => setSelectedApplication(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

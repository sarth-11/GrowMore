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
  Search,
  X,
  XCircle,
} from "lucide-react";

import Button from "@/components/ui/Button";
import { getApiErrorMessage } from "@/lib/api";
import {
  fetchAdminCompanyDocuments,
  formatAdminDateTime,
  reviewAdminCompanyDocument,
} from "@/services/admin/adminDashboardService";
import { openAuthenticatedDocument } from "@/services/documents/companyDocumentService";
import type { CompanyDocumentRecord } from "@/types";

const CATEGORIES = [
  { value: "ALL", label: "All Categories" },
  { value: "COMPANY_REGISTRATION", label: "Company Registration" },
  { value: "BUSINESS_DOCUMENTS", label: "Business Documents" },
  { value: "FINANCIAL_DOCUMENTS", label: "Financial Documents" },
  { value: "LEGAL_DOCUMENTS", label: "Legal Documents" },
];

const STATUS_OPTIONS = [
  { value: "ALL", label: "All Statuses" },
  { value: "pending", label: "Pending Review" },
  { value: "verified", label: "Verified" },
  { value: "rejected", label: "Rejected" },
  { value: "resubmission_required", label: "Resubmission Required" },
];

function getStatusBadge(status: string): string {
  if (status === "verified") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (status === "rejected") return "bg-rose-50 text-rose-700 border-rose-200";
  if (status === "resubmission_required") return "bg-amber-50 text-amber-700 border-amber-200";
  return "bg-blue-50 text-blue-700 border-blue-200";
}

export default function AdminDocumentsPage() {
  const [documents, setDocuments] = useState<CompanyDocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const [reviewDoc, setReviewDoc] = useState<CompanyDocumentRecord | null>(null);
  const [reviewDecision, setReviewDecision] = useState<"reject" | "request_resubmission">("reject");
  const [reviewReason, setReviewReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const items = await fetchAdminCompanyDocuments({
        document_category: categoryFilter,
        verification_status: statusFilter,
        search: searchQuery.trim() || undefined,
      });
      setDocuments(items);
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err, "Failed to load company documents."));
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, statusFilter, searchQuery]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const handleQuickVerify = async (doc: CompanyDocumentRecord) => {
    setSubmitting(true);
    try {
      await reviewAdminCompanyDocument(doc.document_id, { decision: "verify" });
      toast.success(`"${doc.document_name}" verified.`);
      await loadDocuments();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Unable to verify document."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitRejection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewDoc || !reviewReason.trim()) {
      toast.error("A clear reason is required.");
      return;
    }
    setSubmitting(true);
    try {
      await reviewAdminCompanyDocument(reviewDoc.document_id, {
        decision: reviewDecision,
        reason: reviewReason.trim(),
      });
      toast.success("Document decision recorded.");
      setReviewDoc(null);
      setReviewReason("");
      await loadDocuments();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Unable to submit decision."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Document Management</h2>
          <p className="mt-1 text-sm text-slate-500">
            Verify startup registration, business, financial, and legal documents and govern investor visibility.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadDocuments()}
          disabled={loading}
          className="gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by company, founder, or document name..."
            className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700"
        >
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700"
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 flex items-center gap-2 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : documents.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-800">No Company Documents</p>
            <p className="mt-1 text-xs text-slate-500">
              Startup document submissions will appear here for administrative verification.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Company & Founder</th>
                  <th className="px-4 py-3">Document</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Uploaded</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {documents.map((doc) => (
                  <tr key={doc.document_id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900">{doc.company_name || "—"}</p>
                      <p className="text-slate-500">{doc.founder_name || "Founder"}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900">
                        {doc.document_name} <span className="text-slate-400">v{doc.version}</span>
                      </p>
                      <p className="text-slate-500">
                        {doc.document_type} · Visibility: {doc.visibility}
                      </p>
                      {doc.rejection_reason && (
                        <p className="text-rose-600 mt-0.5">Reason: {doc.rejection_reason}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      {doc.document_category.replaceAll("_", " ")}
                    </td>
                    <td className="px-4 py-3.5 text-slate-500 whitespace-nowrap">
                      {formatAdminDateTime(doc.upload_date)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadge(
                          doc.verification_status
                        )}`}
                      >
                        {doc.verification_status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          void openAuthenticatedDocument(
                            `/admin/documents/${doc.document_id}/preview`,
                            doc.document_name,
                            false
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void openAuthenticatedDocument(
                            `/admin/documents/${doc.document_id}/download`,
                            doc.document_name,
                            true
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      {doc.verification_status !== "verified" && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleQuickVerify(doc)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-white font-semibold hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Verify
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setReviewDoc(doc);
                          setReviewDecision("reject");
                          setReviewReason("");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-rose-700 hover:bg-rose-50 font-semibold"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject / Resubmit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Rejection / Resubmission Reason Modal */}
      {reviewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setReviewDoc(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Document Decision</h3>
                <p className="text-xs text-slate-500 mt-0.5">{reviewDoc.document_name}</p>
              </div>
              <button
                type="button"
                onClick={() => setReviewDoc(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitRejection} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Decision
                </label>
                <select
                  value={reviewDecision}
                  onChange={(e) =>
                    setReviewDecision(e.target.value as "reject" | "request_resubmission")
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="reject">Reject Document</option>
                  <option value="request_resubmission">Request Resubmission</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mandatory Reason (visible to founder)
                </label>
                <textarea
                  required
                  rows={3}
                  value={reviewReason}
                  onChange={(e) => setReviewReason(e.target.value)}
                  placeholder="Provide clear correction guidance..."
                  className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setReviewDoc(null)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={submitting}>
                  {submitting ? "Saving..." : "Submit Decision"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

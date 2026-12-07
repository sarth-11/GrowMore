"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  FileText,
  Megaphone,
  MessageSquareWarning,
  RefreshCw,
  Search,
  X,
  XCircle,
} from "lucide-react";

import Button from "@/components/ui/Button";
import { getApiErrorMessage } from "@/lib/api";
import {
  editAdminCampaign,
  fetchAdminCampaignDetail,
  fetchAdminCampaigns,
  formatAdminDateTime,
  formatCommitmentAmount,
  getCampaignStatusLabel,
  reviewAdminCampaign,
  reviewAdminCampaignRevision,
  updateAdminCampaignStatus,
} from "@/services/admin/adminDashboardService";
import { openAuthenticatedDocument } from "@/services/documents/companyDocumentService";
import type {
  AdminCampaignDetail,
  AdminCampaignRecord,
  AdminCampaignStatus,
} from "@/types/admin";

const PAGE_LIMIT = 15;

const FILTER_OPTIONS = [
  { value: "", label: "All Campaigns" },
  { value: "pending_review", label: "Pending Review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "Active", label: "Active" },
  { value: "Closed", label: "Closed" },
  { value: "Draft", label: "Draft" },
];

const LIFECYCLE_STATUSES: AdminCampaignStatus[] = ["Draft", "Active", "Closed"];

function getLifecycleBadgeClass(status: string): string {
  const s = status.toLowerCase();
  if (s === "active" || s === "live") return "bg-emerald-50 text-emerald-700";
  if (s === "allocated") return "bg-blue-50 text-blue-700";
  if (s === "closed") return "bg-slate-100 text-slate-700";
  return "bg-amber-50 text-amber-700";
}

function getVerificationBadgeClass(verif?: string): string {
  const v = (verif || "pending_review").toLowerCase();
  if (v === "approved") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (v === "rejected") return "bg-rose-50 text-rose-700 border-rose-200";
  if (v === "corrections_requested") return "bg-amber-50 text-amber-700 border-amber-200";
  return "bg-blue-50 text-blue-700 border-blue-200";
}

function AdminCampaignsContent() {
  const searchParams = useSearchParams();
  const initialStatusParam = searchParams.get("status") ?? "";

  const [campaigns, setCampaigns] = useState<AdminCampaignRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusParam);

  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<AdminCampaignDetail | null>(null);
  const [reviewReason, setReviewReason] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const [editingMode, setEditingMode] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editFundingGoal, setEditFundingGoal] = useState("");
  const [editEquity, setEditEquity] = useState("");
  const [editReason, setEditReason] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [revisionReason, setRevisionReason] = useState("");
  const [reviewingRevision, setReviewingRevision] = useState(false);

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

  const openCampaignReview = async (campaignId: string) => {
    setDetailLoading(true);
    setEditingMode(false);
    setReviewReason("");
    setEditReason("");
    try {
      const detail = await fetchAdminCampaignDetail(campaignId);
      setSelectedDetail(detail);
      setEditTitle(detail.title);
      setEditFundingGoal(String(detail.fundraising_information.funding_target));
      setEditEquity(String(detail.fundraising_information.equity_offered));
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to load full campaign review details."));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleReviewDecision = async (
    decision: "approve" | "reject" | "request_corrections"
  ) => {
    if (!selectedDetail) return;
    if (decision !== "approve" && !reviewReason.trim()) {
      toast.error("Please enter a reason when rejecting or requesting corrections.");
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await reviewAdminCampaign(selectedDetail.campaign_id, {
        decision,
        reason: reviewReason.trim() || undefined,
      });
      setSelectedDetail((prev) =>
        prev
          ? {
              ...prev,
              verification_status: res.verification_status,
              review_reason: res.review_reason,
            }
          : null
      );
      toast.success(`Campaign review updated to ${res.verification_status.replaceAll("_", " ")}.`);
      await loadCampaigns();
      await openCampaignReview(selectedDetail.campaign_id);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Unable to record campaign review."));
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleAdminEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDetail) return;
    if (!editReason.trim()) {
      toast.error("An audit reason is required to modify campaign fields.");
      return;
    }
    setSavingEdit(true);
    try {
      const updated = await editAdminCampaign(selectedDetail.campaign_id, {
        title: editTitle.trim(),
        funding_goal: Number(editFundingGoal),
        equity_offered: Number(editEquity),
        reason: editReason.trim(),
      });
      setSelectedDetail(updated);
      setEditingMode(false);
      setEditReason("");
      toast.success("Permitted campaign fields updated with audit trail.");
      await loadCampaigns();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Unable to save campaign edits."));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleLifecycleChange = async (
    campaignId: string,
    nextStatus: AdminCampaignStatus
  ) => {
    setUpdatingStatus(true);
    try {
      const res = await updateAdminCampaignStatus(campaignId, nextStatus);
      setSelectedDetail((prev) => (prev ? { ...prev, status: res.status } : null));
      toast.success(`Campaign lifecycle status set to ${nextStatus}.`);
      await loadCampaigns();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Unable to update campaign status."));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleRevisionDecision = async (decision: "approve" | "reject") => {
    if (!selectedDetail) return;
    if (decision === "reject" && !revisionReason.trim()) {
      toast.error("Please enter a reason to reject the proposed financial revision.");
      return;
    }
    setReviewingRevision(true);
    try {
      const updated = await reviewAdminCampaignRevision(selectedDetail.campaign_id, {
        decision,
        reason: revisionReason.trim() || undefined,
      });
      setSelectedDetail(updated);
      setRevisionReason("");
      toast.success(`Proposed financial revision ${decision}d.`);
      await loadCampaigns();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Unable to process revision decision."));
    } finally {
      setReviewingRevision(false);
    }
  };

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
          <h2 className="text-lg font-semibold text-slate-900">Campaign Review & Management</h2>
          <p className="mt-1 text-sm text-slate-500">
            Review founder campaigns, inspect full startup & fundraising terms, verify documents, and maintain audit logs.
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
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap gap-2">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.value || "all"}
              type="button"
              onClick={() => {
                setPage(1);
                setStatusFilter(opt.value);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === opt.value
                  ? "bg-blue-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by campaign ID, title, company, or founder..."
              className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <Button type="submit" size="sm">
              Search
            </Button>
            {(appliedSearch || statusFilter) && (
              <Button type="button" variant="outline" size="sm" onClick={handleReset}>
                Clear
              </Button>
            )}
          </div>
        </form>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-sm text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => void loadCampaigns()}>
            Retry
          </Button>
        </div>
      )}

      {/* Campaigns Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : campaigns.length === 0 ? (
          <div className="p-12 text-center">
            <Megaphone className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-800">No Campaigns Found</p>
            <p className="mt-1 text-xs text-slate-500">
              No fundraising campaigns matched the current filter criteria.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left">
              <thead className="bg-slate-50">
                <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Campaign / Company</th>
                  <th className="px-4 py-3">Industry & Founder</th>
                  <th className="px-4 py-3">Target & Equity</th>
                  <th className="px-4 py-3">Valuations (Pre / Post)</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3">Status & Review</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {campaigns.map((campaign) => {
                  const statusLabel = getCampaignStatusLabel(campaign.status);
                  const verif = campaign.verification_status || "pending_review";
                  return (
                    <tr key={campaign._id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-900">{campaign.title}</p>
                        <p className="text-xs text-slate-500">
                          {campaign.company_name || campaign.startup_name} ·{" "}
                          <span className="font-mono">#{campaign._id.slice(-6)}</span>
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs font-medium text-slate-800">
                          {campaign.founder_name || "Founder"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {campaign.industry || campaign.sector || "—"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-semibold text-slate-900">
                          {formatCommitmentAmount(campaign.funding_target ?? campaign.funding_goal)}
                        </p>
                        <p className="text-slate-500">{campaign.equity_offered}% equity</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="text-slate-700">
                          Pre: {formatCommitmentAmount(campaign.pre_money_valuation ?? 0)}
                        </p>
                        <p className="text-slate-500">
                          Post: {formatCommitmentAmount(campaign.post_money_valuation ?? 0)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                        {formatAdminDateTime(campaign.submission_date || campaign.created_at)}
                      </td>
                      <td className="px-4 py-3.5 space-y-1">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getLifecycleBadgeClass(
                            statusLabel
                          )}`}
                        >
                          {statusLabel}
                        </span>
                        <div>
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${getVerificationBadgeClass(
                              verif
                            )}`}
                          >
                            {verif.replaceAll("_", " ")}
                          </span>
                          {campaign.has_pending_revision && (
                            <span className="ml-1 inline-flex rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                              Revision Pending
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void openCampaignReview(campaign._id)}
                          className="gap-1 text-xs"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Review
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs text-slate-500">
            <span>
              Page <strong className="text-slate-800">{page}</strong> of{" "}
              <strong className="text-slate-800">{totalPages}</strong> ({total} campaigns)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="gap-1"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="gap-1"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Campaign Full Review Modal */}
      {(selectedDetail || detailLoading) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setSelectedDetail(null)}
        >
          <div
            className="w-full max-w-4xl rounded-2xl bg-white shadow-xl border border-slate-200 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {detailLoading || !selectedDetail ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Loading full campaign record...
              </div>
            ) : (
              <>
                <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getLifecycleBadgeClass(
                          selectedDetail.status
                        )}`}
                      >
                        {getCampaignStatusLabel(selectedDetail.status)}
                      </span>
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getVerificationBadgeClass(
                          selectedDetail.verification_status
                        )}`}
                      >
                        Review: {selectedDetail.verification_status.replaceAll("_", " ")}
                      </span>
                    </div>
                    <h3 className="mt-1 text-lg font-bold text-slate-900">
                      {selectedDetail.title}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {selectedDetail.company_information.brand_name} · ID:{" "}
                      <span className="font-mono">{selectedDetail.campaign_id}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedDetail(null)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    aria-label="Close modal"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="p-6 space-y-6 text-sm">
                  {/* Pending Financial Revision Review Banner (if founder edited critical terms on active campaign) */}
                  {selectedDetail.has_pending_revision && selectedDetail.pending_revision && (
                    <section className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900">
                            Pending Financial Revision ({selectedDetail.pending_revision.revision_id})
                          </h4>
                          <p className="text-xs text-amber-800 mt-0.5">
                            Submitted {formatAdminDateTime(selectedDetail.pending_revision.submitted_at)}
                            {selectedDetail.pending_revision.has_existing_commitments
                              ? " · Note: Existing investor commitments are recorded on this campaign."
                              : ""}
                          </p>
                        </div>
                      </div>

                      <div className="overflow-x-auto rounded-lg border border-amber-200 bg-white">
                        <table className="min-w-full text-xs text-left">
                          <thead className="bg-amber-50/70 text-[11px] uppercase text-amber-900">
                            <tr>
                              <th className="px-3 py-2">Field</th>
                              <th className="px-3 py-2">Currently Approved</th>
                              <th className="px-3 py-2">Founder Proposed</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-amber-100">
                            {Object.entries(selectedDetail.pending_revision.changes).map(
                              ([field, diff]) => (
                                <tr key={field}>
                                  <td className="px-3 py-2 font-semibold text-slate-900">{field}</td>
                                  <td className="px-3 py-2 text-slate-600">{String(diff.previous ?? "—")}</td>
                                  <td className="px-3 py-2 font-bold text-blue-700">{String(diff.proposed ?? "—")}</td>
                                </tr>
                              )
                            )}
                          </tbody>
                        </table>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={revisionReason}
                          onChange={(e) => setRevisionReason(e.target.value)}
                          placeholder="Optional approval note or required rejection reason..."
                          className="flex-1 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs"
                        />
                        <Button
                          size="sm"
                          disabled={reviewingRevision}
                          onClick={() => void handleRevisionDecision("approve")}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          Approve Revision
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={reviewingRevision}
                          onClick={() => void handleRevisionDecision("reject")}
                          className="border-rose-300 text-rose-700 hover:bg-rose-50"
                        >
                          Reject Revision
                        </Button>
                      </div>
                    </section>
                  )}

                  {/* Section A: Company Information */}
                  <section className="rounded-xl border border-slate-200 p-4 space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-blue-600">
                      A. Company Information
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <p><span className="text-slate-500">Legal Name:</span> <strong>{selectedDetail.company_information.legal_name || "—"}</strong></p>
                      <p><span className="text-slate-500">Brand Name:</span> <strong>{selectedDetail.company_information.brand_name || "—"}</strong></p>
                      <p><span className="text-slate-500">CIN / Reg No:</span> <strong className="font-mono">{selectedDetail.company_information.cin || "—"}</strong></p>
                      <p><span className="text-slate-500">Industry:</span> <strong>{selectedDetail.company_information.industry || "—"}</strong></p>
                      <p><span className="text-slate-500">Headquarters:</span> <strong>{selectedDetail.company_information.headquarters || "—"}</strong></p>
                      <p><span className="text-slate-500">Founder:</span> <strong>{selectedDetail.company_information.founder_name} ({selectedDetail.company_information.founder_email})</strong></p>
                    </div>
                    {selectedDetail.company_information.description && (
                      <p className="text-xs text-slate-600 pt-1">
                        {selectedDetail.company_information.description}
                      </p>
                    )}
                  </section>

                  {/* Section B: Business Information */}
                  <section className="rounded-xl border border-slate-200 p-4 space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-blue-600">
                      B. Business Information
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <p><span className="text-slate-500">Business Stage / Model:</span> <strong>{selectedDetail.business_information.business_model || "—"}</strong></p>
                      <p><span className="text-slate-500">Target Audience:</span> <strong>{selectedDetail.business_information.target_audience}</strong></p>
                    </div>
                    <div className="text-xs space-y-1.5 pt-1 text-slate-700">
                      <p><span className="font-semibold text-slate-900">Problem / Summary:</span> {selectedDetail.business_information.problem_statement || "—"}</p>
                      <p><span className="font-semibold text-slate-900">Proposed Solution:</span> {selectedDetail.business_information.proposed_solution || "—"}</p>
                      <p><span className="font-semibold text-slate-900">Traction & Advantage:</span> {selectedDetail.business_information.competitive_advantage || "—"}</p>
                    </div>
                  </section>

                  {/* Section C: Fundraising Information (with Audited Admin Edit toggle) */}
                  <section className="rounded-xl border border-slate-200 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-blue-600">
                        C. Fundraising Information
                      </h4>
                      <button
                        type="button"
                        onClick={() => setEditingMode((v) => !v)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        {editingMode ? "Cancel Edit" : "Edit Permitted Fields"}
                      </button>
                    </div>

                    {!editingMode ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                        <p><span className="text-slate-500">Target:</span> <strong>{formatCommitmentAmount(selectedDetail.fundraising_information.funding_target)}</strong></p>
                        <p><span className="text-slate-500">Equity Offered:</span> <strong>{selectedDetail.fundraising_information.equity_offered}%</strong></p>
                        <p><span className="text-slate-500">Pre-Money:</span> <strong>{formatCommitmentAmount(selectedDetail.fundraising_information.pre_money_valuation)}</strong></p>
                        <p><span className="text-slate-500">Post-Money:</span> <strong>{formatCommitmentAmount(selectedDetail.fundraising_information.post_money_valuation)}</strong></p>
                        <p><span className="text-slate-500">Min / Max Ticket:</span> <strong>{formatCommitmentAmount(selectedDetail.fundraising_information.minimum_investment)} / {formatCommitmentAmount(selectedDetail.fundraising_information.maximum_investment)}</strong></p>
                        <p><span className="text-slate-500">Deadline:</span> <strong>{formatAdminDateTime(selectedDetail.fundraising_information.deadline)}</strong></p>
                      </div>
                    ) : (
                      <form onSubmit={handleAdminEditSave} className="space-y-3 rounded-lg bg-slate-50 p-3 border border-slate-200">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Title</label>
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Funding Target (INR)</label>
                            <input
                              type="number"
                              value={editFundingGoal}
                              onChange={(e) => setEditFundingGoal(e.target.value)}
                              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Equity Offered (%)</label>
                            <input
                              type="number"
                              step="0.1"
                              value={editEquity}
                              onChange={(e) => setEditEquity(e.target.value)}
                              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Mandatory Modification Reason (recorded in audit log)
                          </label>
                          <input
                            type="text"
                            required
                            value={editReason}
                            onChange={(e) => setEditReason(e.target.value)}
                            placeholder="Explain why these permitted fields are being modified..."
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div className="flex justify-end">
                          <Button type="submit" size="sm" disabled={savingEdit}>
                            {savingEdit ? "Saving..." : "Save Audited Changes"}
                          </Button>
                        </div>
                      </form>
                    )}
                  </section>

                  {/* Section D: Supporting Documents */}
                  <section className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-blue-600">
                      D. Supporting Documents
                    </h4>
                    {selectedDetail.supporting_documents.documents.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No structured company documents uploaded under Documents yet.
                        {selectedDetail.supporting_documents.legacy_pitch_deck_url &&
                          ` Legacy deck: ${selectedDetail.supporting_documents.legacy_pitch_deck_url}`}
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {selectedDetail.supporting_documents.documents.map((doc) => (
                          <div key={doc.document_id} className="py-2 flex items-center justify-between gap-3 text-xs">
                            <div className="flex items-center gap-2">
                              <FileText className="h-4 w-4 text-blue-600" />
                              <div>
                                <p className="font-semibold text-slate-900">{doc.document_name}</p>
                                <p className="text-slate-500">
                                  {doc.document_category} · {doc.verification_status} · {doc.visibility}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                void openAuthenticatedDocument(
                                  `/admin/documents/${doc.document_id}/preview`,
                                  doc.document_name,
                                  false
                                )
                              }
                              className="text-blue-600 font-semibold hover:underline"
                            >
                              Preview
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Review & Lifecycle Action Controls */}
                  <section className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Campaign Verification & Lifecycle Governance
                    </h4>
                    <textarea
                      rows={2}
                      value={reviewReason}
                      onChange={(e) => setReviewReason(e.target.value)}
                      placeholder="Review feedback or rejection/correction reason (visible to founder when rejected or corrections requested)..."
                      className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          disabled={submittingReview}
                          onClick={() => void handleReviewDecision("approve")}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve Campaign
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={submittingReview}
                          onClick={() => void handleReviewDecision("request_corrections")}
                          className="border-amber-300 text-amber-800 hover:bg-amber-50 gap-1"
                        >
                          <MessageSquareWarning className="h-3.5 w-3.5" />
                          Request Corrections
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={submittingReview}
                          onClick={() => void handleReviewDecision("reject")}
                          className="border-rose-300 text-rose-700 hover:bg-rose-50 gap-1"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject Campaign
                        </Button>
                      </div>

                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-slate-500">Lifecycle Status:</span>
                        {LIFECYCLE_STATUSES.map((st) => (
                          <Button
                            key={st}
                            size="sm"
                            variant={selectedDetail.status === st ? "primary" : "outline"}
                            disabled={updatingStatus}
                            onClick={() => void handleLifecycleChange(selectedDetail.campaign_id, st)}
                          >
                            {st}
                          </Button>
                        ))}
                      </div>
                    </div>
                  </section>

                  {/* Audit Trail */}
                  {selectedDetail.audit_history.length > 0 && (
                    <section className="rounded-xl border border-slate-200 p-4 space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Admin Audit History ({selectedDetail.audit_history.length})
                      </h4>
                      <div className="divide-y divide-slate-100 text-xs max-h-40 overflow-y-auto">
                        {selectedDetail.audit_history.map((log) => (
                          <div key={log.id} className="py-2 flex items-start justify-between gap-3">
                            <div>
                              <p className="font-semibold text-slate-900">{log.action}</p>
                              <p className="text-slate-600">
                                {typeof log.details === "string"
                                  ? log.details
                                  : JSON.stringify(log.details)}
                              </p>
                            </div>
                            <span className="text-slate-400 whitespace-nowrap">
                              {formatAdminDateTime(log.created_at)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              </>
            )}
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
        <div className="rounded-xl border border-slate-200 bg-white p-6 animate-pulse">
          <div className="h-6 w-48 rounded bg-slate-200" />
        </div>
      }
    >
      <AdminCampaignsContent />
    </Suspense>
  );
}

"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  History,
  Plus,
  RefreshCw,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import toast from "react-hot-toast";

import { EmptyStateCard, ErrorBanner, StatusBadge } from "@/components/dashboard/CommonStates";
import { useFounderWorkspace } from "@/contexts/FounderWorkspaceContext";
import { getApiErrorMessage } from "@/lib/api";
import { formatDisplayDate } from "@/lib/utils";
import {
  fetchFounderDocuments,
  openAuthenticatedDocument,
  replaceFounderDocument,
  uploadFounderDocument,
} from "@/services/documents/companyDocumentService";
import type { CompanyDocumentCategory, CompanyDocumentRecord, DocumentVisibility } from "@/types";

const CATEGORY_OPTIONS: Array<{
  value: CompanyDocumentCategory;
  label: string;
  description: string;
  suggestedTypes: string[];
}> = [
  {
    value: "COMPANY_REGISTRATION",
    label: "Company Registration",
    description: "Incorporation certificates, MOA/AOA, PAN, GST & statutory filings",
    suggestedTypes: [
      "Certificate of Incorporation",
      "MOA & AOA",
      "Company PAN / Tax Registration",
      "GST Registration Certificate",
    ],
  },
  {
    value: "BUSINESS_DOCUMENTS",
    label: "Business Documents",
    description: "Investor pitch deck, executive summary & product architecture briefs",
    suggestedTypes: ["Pitch Deck", "Executive Summary", "Product Overview", "Traction Report"],
  },
  {
    value: "FINANCIAL_DOCUMENTS",
    label: "Financial Documents",
    description: "Audited statements, financial projections, valuation & bank references",
    suggestedTypes: [
      "Financial Statements",
      "5-Year Financial Projections",
      "Valuation Report",
      "Cap Table Summary",
    ],
  },
  {
    value: "LEGAL_DOCUMENTS",
    label: "Legal Documents",
    description: "Shareholders agreement, SAFE/equity templates & IP registrations",
    suggestedTypes: [
      "Shareholders Agreement",
      "SAFE / Subscription Agreement",
      "IP / Trademark Filing",
      "Board Resolution",
    ],
  },
];

const VISIBILITY_OPTIONS: Array<{ value: DocumentVisibility; label: string }> = [
  { value: "Investor_Only", label: "Investor Only (verified investors)" },
  { value: "Public", label: "Public (all logged-in platform users)" },
  { value: "Admin_Only", label: "Admin Only (compliance review)" },
  { value: "Founder_Only", label: "Founder Only (private internal vault)" },
  { value: "Restricted", label: "Restricted" },
];

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getCategoryLabel(category: string): string {
  return CATEGORY_OPTIONS.find((item) => item.value === category)?.label || category;
}

export default function FounderDocumentsPage() {
  const {
    startupProfile,
    drafts,
    loading,
    errorMessage,
    refreshFounderDashboard,
  } = useFounderWorkspace();

  const [vaultDocs, setVaultDocs] = useState<CompanyDocumentRecord[]>([]);
  const [docsLoading, setDocsLoading] = useState(true);
  const [docsError, setDocsError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<"ALL" | CompanyDocumentCategory>("ALL");

  // Upload form state
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [uploadCategory, setUploadCategory] =
    useState<CompanyDocumentCategory>("COMPANY_REGISTRATION");
  const [uploadType, setUploadType] = useState("Certificate of Incorporation");
  const [uploadName, setUploadName] = useState("");
  const [uploadVisibility, setUploadVisibility] = useState<DocumentVisibility>("Investor_Only");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Replace / Resubmit modal state
  const [replacingDoc, setReplacingDoc] = useState<CompanyDocumentRecord | null>(null);
  const [replaceName, setReplaceName] = useState("");
  const [replaceVisibility, setReplaceVisibility] = useState<DocumentVisibility>("Investor_Only");
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const [replacing, setReplacing] = useState(false);

  // Version history toggle & download/preview indicator
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);

  const loadVaultDocuments = useCallback(async () => {
    setDocsLoading(true);
    setDocsError(null);
    try {
      const items = await fetchFounderDocuments();
      setVaultDocs(items);
    } catch (err: unknown) {
      setDocsError(getApiErrorMessage(err, "Unable to load uploaded company documents."));
    } finally {
      setDocsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVaultDocuments();
  }, [loadVaultDocuments]);

  const pitchDeckUrl = startupProfile?.pitch_deck_url || startupProfile?.pitch_deck;

  const filteredDocs = useMemo(() => {
    if (activeCategory === "ALL") return vaultDocs;
    return vaultDocs.filter((doc) => doc.document_category === activeCategory);
  }, [activeCategory, vaultDocs]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: vaultDocs.length };
    for (const opt of CATEGORY_OPTIONS) {
      counts[opt.value] = vaultDocs.filter((d) => d.document_category === opt.value).length;
    }
    return counts;
  }, [vaultDocs]);

  const activeCategoryConfig = useMemo(
    () => CATEGORY_OPTIONS.find((c) => c.value === uploadCategory) ?? CATEGORY_OPTIONS[0],
    [uploadCategory]
  );

  const handleCategorySwitch = (nextCategory: CompanyDocumentCategory) => {
    setUploadCategory(nextCategory);
    const cfg = CATEGORY_OPTIONS.find((c) => c.value === nextCategory);
    if (cfg && cfg.suggestedTypes.length > 0) {
      setUploadType(cfg.suggestedTypes[0]);
    }
  };

  const handleUploadSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!uploadFile) {
      toast.error("Please select a file to upload.");
      return;
    }
    if (!uploadName.trim() || !uploadType.trim()) {
      toast.error("Please enter both document name and document type.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("document_name", uploadName.trim());
      formData.append("document_type", uploadType.trim());
      formData.append("document_category", uploadCategory);
      formData.append("visibility", uploadVisibility);
      formData.append("file", uploadFile);

      await uploadFounderDocument(formData);
      toast.success("Document uploaded to your startup vault for admin review.");
      setUploadName("");
      setUploadFile(null);
      setShowUploadForm(false);
      await loadVaultDocuments();
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Document upload failed."));
    } finally {
      setUploading(false);
    }
  };

  const openReplaceModal = (doc: CompanyDocumentRecord) => {
    setReplacingDoc(doc);
    setReplaceName(doc.document_name);
    setReplaceVisibility((doc.visibility as DocumentVisibility) || "Investor_Only");
    setReplaceFile(null);
  };

  const handleReplaceSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!replacingDoc || !replaceFile) {
      toast.error("Please choose a replacement file.");
      return;
    }

    setReplacing(true);
    try {
      const formData = new FormData();
      if (replaceName.trim()) {
        formData.append("document_name", replaceName.trim());
      }
      formData.append("visibility", replaceVisibility);
      formData.append("file", replaceFile);

      await replaceFounderDocument(replacingDoc.document_id, formData);
      toast.success(`Uploaded v${(replacingDoc.version || 1) + 1} and submitted for re-review.`);
      setReplacingDoc(null);
      setReplaceFile(null);
      await loadVaultDocuments();
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Unable to replace document."));
    } finally {
      setReplacing(false);
    }
  };

  const handleOpenFile = async (doc: CompanyDocumentRecord, download: boolean) => {
    setOpeningDocId(doc.document_id);
    try {
      await openAuthenticatedDocument(
        `/founder/documents/${doc.document_id}/download`,
        doc.document_name,
        download
      );
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Unable to access document file."));
    } finally {
      setOpeningDocId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#172B4D] tracking-tight">
            Startup Document Vault
          </h1>
          <p className="text-[13.5px] text-[#6B778C] mt-1">
            Upload, organize, and track admin verification for corporate registration, business, financial, and legal files.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/founder/startup"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCE3EF] bg-white text-[13px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD]"
          >
            <Building2 className="h-4 w-4 text-[#3563E9]" />
            <span>Startup Profile</span>
          </Link>
          <button
            type="button"
            onClick={() => setShowUploadForm((prev) => !prev)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#3563E9] text-white text-[13px] font-semibold hover:bg-[#2952CC] shadow-sm transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>{showUploadForm ? "Close Upload Form" : "Upload Document"}</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <ErrorBanner message={errorMessage} onRetry={refreshFounderDashboard} />
      )}
      {docsError && <ErrorBanner message={docsError} onRetry={loadVaultDocuments} />}

      {/* Entity Verification Summary */}
      <div className="bg-white rounded-[18px] border border-[#E9EDF4] p-6 shadow-[0_2px_10px_rgba(23,43,77,0.03)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-2xl bg-[#EEF3FF] text-[#3563E9] flex items-center justify-center shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-[15.5px] font-bold text-[#172B4D]">
                  Corporate Registration & Verification
                </h3>
                {startupProfile?.verification_status && (
                  <StatusBadge status={startupProfile.verification_status} />
                )}
              </div>
              <p className="text-[13px] text-[#6B778C] mt-1">
                {startupProfile
                  ? `${startupProfile.legal_name} (${startupProfile.company_type || "Registered Entity"})`
                  : "No startup profile registered yet."}
              </p>
              {(startupProfile?.registration_number ||
                startupProfile?.company_registration_number) && (
                <p className="text-[12px] text-[#8993A4] font-mono mt-1">
                  Reg No:{" "}
                  {startupProfile.registration_number ||
                    startupProfile.company_registration_number}
                </p>
              )}
            </div>
          </div>
          <p className="text-[12px] text-[#6B778C] max-w-sm">
            Verified documents marked <strong>Investor Only</strong> or <strong>Public</strong> are shared strictly with authorized stakeholders. Personal KYC files remain isolated.
          </p>
        </div>
      </div>

      {/* Upload Form */}
      {showUploadForm && (
        <form
          onSubmit={handleUploadSubmit}
          className="bg-white rounded-[18px] border border-[#DCE5F7] p-6 shadow-[0_4px_16px_rgba(53,99,233,0.08)] space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-bold text-[#172B4D]">
                Upload Startup Document
              </h2>
              <p className="text-[12.5px] text-[#6B778C] mt-0.5">
                Supported formats include PDF, PNG, JPG, DOC/DOCX, XLS/XLSX, and CSV.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowUploadForm(false)}
              className="p-2 rounded-lg text-[#6B778C] hover:bg-[#F5F7FC]"
              aria-label="Close upload form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-[#172B4D] mb-1.5">
                Document Category
              </label>
              <select
                value={uploadCategory}
                onChange={(e) => handleCategorySwitch(e.target.value as CompanyDocumentCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] bg-white text-[13.5px] text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="text-[11.5px] text-[#8993A4] mt-1">{activeCategoryConfig.description}</p>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#172B4D] mb-1.5">
                Document Type
              </label>
              <select
                value={uploadType}
                onChange={(e) => setUploadType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] bg-white text-[13.5px] text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
              >
                {activeCategoryConfig.suggestedTypes.map((typeName) => (
                  <option key={typeName} value={typeName}>
                    {typeName}
                  </option>
                ))}
                <option value="Other Supporting Document">Other Supporting Document</option>
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#172B4D] mb-1.5">
                Document Display Name
              </label>
              <input
                type="text"
                required
                value={uploadName}
                onChange={(e) => setUploadName(e.target.value)}
                placeholder="e.g. FY26 Audited Financial Statements"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#172B4D] mb-1.5">
                Access Visibility
              </label>
              <select
                value={uploadVisibility}
                onChange={(e) => setUploadVisibility(e.target.value as DocumentVisibility)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] bg-white text-[13.5px] text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
              >
                {VISIBILITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#172B4D] mb-1.5">
              Select File
            </label>
            <input
              type="file"
              required
              accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.csv"
              onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
              className="block w-full text-[13px] text-[#5E6C84] file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-[13px] file:font-semibold file:bg-[#EEF3FF] file:text-[#3563E9] hover:file:bg-[#E1EAFF]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#F1F4F9]">
            <button
              type="button"
              onClick={() => setShowUploadForm(false)}
              className="px-4 py-2 rounded-xl border border-[#DCE3EF] text-[13px] font-semibold text-[#5E6C84] hover:bg-[#F8FAFD]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#3563E9] text-white text-[13px] font-semibold hover:bg-[#2952CC] disabled:opacity-60"
            >
              <Upload className="h-4 w-4" />
              <span>{uploading ? "Uploading..." : "Upload Document"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Categorized Uploaded Company Documents */}
      <div className="bg-white rounded-[18px] border border-[#E9EDF4] shadow-[0_2px_10px_rgba(23,43,77,0.03)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#F1F4F9] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h3 className="text-[15.5px] font-bold text-[#172B4D]">
              Compliance & Data Room Documents
            </h3>
            <p className="text-[12.5px] text-[#8993A4]">
              Centralized files managed per category with version history and admin verification status
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveCategory("ALL")}
              className={`px-3 py-1.5 rounded-xl text-[12px] font-semibold transition-colors ${
                activeCategory === "ALL"
                  ? "bg-[#3563E9] text-white"
                  : "bg-[#F5F7FC] text-[#5E6C84] hover:text-[#172B4D]"
              }`}
            >
              All ({categoryCounts.ALL || 0})
            </button>
            {CATEGORY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setActiveCategory(opt.value)}
                className={`px-3 py-1.5 rounded-xl text-[12px] font-semibold transition-colors ${
                  activeCategory === opt.value
                    ? "bg-[#3563E9] text-white"
                    : "bg-[#F5F7FC] text-[#5E6C84] hover:text-[#172B4D]"
                }`}
              >
                {opt.label.replace(" Documents", "")} ({categoryCounts[opt.value] || 0})
              </button>
            ))}
          </div>
        </div>

        {docsLoading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 rounded-xl bg-[#F5F7FC] animate-pulse" />
            ))}
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="p-6">
            <EmptyStateCard
              icon={FileText}
              title={
                activeCategory === "ALL"
                  ? "No startup documents uploaded yet"
                  : `No files in ${getCategoryLabel(activeCategory)}`
              }
              description="Upload your incorporation certificate, pitch deck, financial statements, or legal agreements so investors and compliance reviewers can inspect verified files."
              action={
                <button
                  type="button"
                  onClick={() => {
                    if (activeCategory !== "ALL") {
                      handleCategorySwitch(activeCategory);
                    }
                    setShowUploadForm(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#3563E9] text-white text-[13px] font-semibold"
                >
                  Upload first document
                </button>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-[#F1F4F9]">
            {filteredDocs.map((doc) => {
              const needsAction =
                doc.verification_status === "rejected" ||
                doc.verification_status === "resubmission_required";
              const hasHistory = Array.isArray(doc.history) && doc.history.length > 0;
              const isExpanded = expandedHistoryId === doc.document_id;

              return (
                <div key={doc.document_id} className="px-6 py-4 space-y-3">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <div className="h-10 w-10 rounded-xl bg-[#EEF3FF] text-[#3563E9] flex items-center justify-center shrink-0 mt-0.5">
                        <FileText className="h-4.5 w-4.5" />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-[14px] font-bold text-[#172B4D]">
                            {doc.document_name}
                          </p>
                          <StatusBadge status={doc.verification_status} />
                          <span className="px-2 py-0.5 rounded-md bg-[#F5F7FC] text-[#5E6C84] text-[11px] font-semibold">
                            v{doc.version || 1}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#EEF3FF] text-[#3563E9] text-[11px] font-semibold">
                            {doc.visibility.replace("_", " ")}
                          </span>
                        </div>
                        <p className="text-[12px] text-[#6B778C]">
                          {getCategoryLabel(doc.document_category)} · {doc.document_type} ·{" "}
                          {formatBytes(doc.file_size)} · Uploaded{" "}
                          {formatDisplayDate(doc.upload_date)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {hasHistory && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedHistoryId(isExpanded ? null : doc.document_id)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE3EF] text-[12px] font-semibold text-[#5E6C84] hover:bg-[#F8FAFD]"
                        >
                          <History className="h-3.5 w-3.5" />
                          <span>History ({doc.history?.length})</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={openingDocId === doc.document_id}
                        onClick={() => handleOpenFile(doc, false)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE3EF] text-[12px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD] disabled:opacity-60"
                      >
                        <Eye className="h-3.5 w-3.5 text-[#3563E9]" />
                        <span>Preview</span>
                      </button>
                      <button
                        type="button"
                        disabled={openingDocId === doc.document_id}
                        onClick={() => handleOpenFile(doc, true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE3EF] text-[12px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD] disabled:opacity-60"
                      >
                        <Download className="h-3.5 w-3.5 text-[#3563E9]" />
                        <span>Download</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openReplaceModal(doc)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EEF3FF] text-[#3563E9] text-[12px] font-semibold hover:bg-[#E1EAFF]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>{needsAction ? "Resubmit" : "Replace"}</span>
                      </button>
                    </div>
                  </div>

                  {doc.rejection_reason && (
                    <div
                      className={`rounded-xl px-4 py-2.5 text-[12.5px] flex items-start gap-2 ${
                        needsAction
                          ? "bg-[#FFF4F2] border border-[#FFD6D0] text-[#B42318]"
                          : "bg-[#F8FAFD] border border-[#E9EDF4] text-[#5E6C84]"
                      }`}
                    >
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold">Reviewer note: </span>
                        <span>{doc.rejection_reason}</span>
                      </div>
                    </div>
                  )}

                  {isExpanded && doc.history && doc.history.length > 0 && (
                    <div className="rounded-xl bg-[#F8FAFD] border border-[#E9EDF4] p-3.5 space-y-2">
                      <p className="text-[11.5px] font-bold uppercase tracking-wider text-[#6B778C]">
                        Previous Versions
                      </p>
                      <div className="space-y-1.5">
                        {doc.history.map((item, idx) => (
                          <div
                            key={`${doc.document_id}-hist-${idx}`}
                            className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#5E6C84]"
                          >
                            <span>
                              v{item.version} · {item.document_name}
                              {typeof item.file_size === "number" ? ` (${formatBytes(item.file_size)})` : ""}
                            </span>
                            <span>
                              Status: {item.verification_status} · Replaced{" "}
                              {formatDisplayDate(item.replaced_at)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Startup Pitch Deck & Draft Links */}
      <div className="bg-white rounded-[18px] border border-[#E9EDF4] shadow-[0_2px_10px_rgba(23,43,77,0.03)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#F1F4F9]">
          <h3 className="text-[15.5px] font-bold text-[#172B4D]">
            External pitch deck & campaign links
          </h3>
          <p className="text-[12.5px] text-[#8993A4]">
            Linked presentations and external data room URLs attached to your startup or draft campaigns
          </p>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-[#F5F7FC] animate-pulse" />
            ))}
          </div>
        ) : !pitchDeckUrl && drafts.every((d) => !d.pitchDeckUrl && !d.financialSummaryUrl) ? (
          <div className="p-6 text-[13px] text-[#6B778C]">
            No external pitch deck or draft data-room URLs linked.
          </div>
        ) : (
          <div className="divide-y divide-[#F1F4F9]">
            {pitchDeckUrl && startupProfile && (
              <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-[#EEF3FF] text-[#3563E9] flex items-center justify-center shrink-0">
                    <FileText className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <p className="text-[14px] font-semibold text-[#172B4D]">
                      {startupProfile.brand_name} — Official Pitch Deck URL
                    </p>
                    <p className="text-[12px] text-[#8993A4]">
                      Updated {formatDisplayDate(startupProfile.updated_at || startupProfile.created_at)}
                    </p>
                  </div>
                </div>
                <a
                  href={pitchDeckUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE3EF] text-[12.5px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD] self-start sm:self-center"
                >
                  <span>Open link</span>
                  <ExternalLink className="h-3.5 w-3.5 text-[#3563E9]" />
                </a>
              </div>
            )}

            {drafts
              .filter((d) => d.pitchDeckUrl || d.financialSummaryUrl)
              .map((draft) => (
                <div
                  key={draft.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-[#F3EFFE] text-[#7C5DFA] flex items-center justify-center shrink-0">
                      <FileText className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <p className="text-[14px] font-semibold text-[#172B4D]">
                        {draft.campaignTitle || draft.startupName} — Draft Data Room
                      </p>
                      <p className="text-[12px] text-[#8993A4]">
                        Draft updated {formatDisplayDate(draft.updatedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {draft.pitchDeckUrl && (
                      <a
                        href={draft.pitchDeckUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#DCE3EF] text-[12px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD]"
                      >
                        Deck <ExternalLink className="h-3 w-3 text-[#3563E9]" />
                      </a>
                    )}
                    {draft.financialSummaryUrl && (
                      <a
                        href={draft.financialSummaryUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#DCE3EF] text-[12px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD]"
                      >
                        Financials <ExternalLink className="h-3 w-3 text-[#3563E9]" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Replace / Resubmit Document Modal */}
      {replacingDoc && (
        <div className="fixed inset-0 z-50 bg-[#172B4D]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleReplaceSubmit}
            className="w-full max-w-lg bg-white rounded-[20px] border border-[#E9EDF4] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-bold text-[#172B4D]">
                  Replace & Resubmit Document
                </h3>
                <p className="text-[12.5px] text-[#6B778C] mt-0.5">
                  Current version (v{replacingDoc.version || 1}) will be preserved in audit history.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReplacingDoc(null)}
                className="p-1.5 rounded-lg text-[#6B778C] hover:bg-[#F5F7FC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#172B4D] mb-1">
                Document Name
              </label>
              <input
                type="text"
                value={replaceName}
                onChange={(e) => setReplaceName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] text-[#172B4D]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#172B4D] mb-1">
                Visibility
              </label>
              <select
                value={replaceVisibility}
                onChange={(e) => setReplaceVisibility(e.target.value as DocumentVisibility)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] bg-white text-[13.5px] text-[#172B4D]"
              >
                {VISIBILITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#172B4D] mb-1">
                Replacement File
              </label>
              <input
                type="file"
                required
                accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.csv"
                onChange={(e) => setReplaceFile(e.target.files?.[0] ?? null)}
                className="block w-full text-[13px] text-[#5E6C84] file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-[13px] file:font-semibold file:bg-[#EEF3FF] file:text-[#3563E9]"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#F1F4F9]">
              <button
                type="button"
                onClick={() => setReplacingDoc(null)}
                className="px-4 py-2 rounded-xl border border-[#DCE3EF] text-[13px] font-semibold text-[#5E6C84]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={replacing}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3563E9] text-white text-[13px] font-semibold hover:bg-[#2952CC] disabled:opacity-60"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{replacing ? "Uploading..." : "Upload Replacement"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

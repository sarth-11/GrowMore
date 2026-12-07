"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  FolderLock,
  ShieldCheck,
} from "lucide-react";
import toast from "react-hot-toast";

import { EmptyStateCard, ErrorBanner, StatusBadge } from "@/components/dashboard/CommonStates";
import { useInvestorWorkspace } from "@/contexts/InvestorWorkspaceContext";
import { getApiErrorMessage } from "@/lib/api";
import { formatDisplayDate, formatInrCurrency } from "@/lib/utils";
import {
  fetchInvestorAuthorizedDocuments,
  openAuthenticatedDocument,
} from "@/services/documents/companyDocumentService";
import { formatInvestorStatusLabel } from "@/services/investor/investorDashboardService";
import type { CompanyDocumentCategory, CompanyDocumentRecord } from "@/types";

const CATEGORY_LABELS: Record<CompanyDocumentCategory, string> = {
  COMPANY_REGISTRATION: "Company Registration",
  BUSINESS_DOCUMENTS: "Business",
  FINANCIAL_DOCUMENTS: "Financial",
  LEGAL_DOCUMENTS: "Legal",
};

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function InvestorDocumentsPage() {
  const {
    investorUser,
    investorProfile,
    portfolioCommitments,
    liveCampaigns,
    loading,
    errorMessage,
    refreshInvestorDashboard,
  } = useInvestorWorkspace();

  const [activeTab, setActiveTab] = useState<
    "all" | "company" | "commitments" | "decks" | "compliance"
  >("all");
  const [authorizedDocs, setAuthorizedDocs] = useState<CompanyDocumentRecord[]>([]);
  const [docsLoading, setDocsLoading] = useState(true);
  const [docsError, setDocsError] = useState<string | null>(null);
  const [selectedStartupId, setSelectedStartupId] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<"ALL" | CompanyDocumentCategory>("ALL");
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);

  const loadAuthorizedDocuments = useCallback(async (startupId?: string) => {
    setDocsLoading(true);
    setDocsError(null);
    try {
      const docs = await fetchInvestorAuthorizedDocuments(startupId || undefined);
      setAuthorizedDocs(docs);
    } catch (err: unknown) {
      setDocsError(getApiErrorMessage(err, "Unable to fetch authorized company documents."));
    } finally {
      setDocsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAuthorizedDocuments(selectedStartupId || undefined);
  }, [loadAuthorizedDocuments, selectedStartupId]);

  const startupFilterOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const doc of authorizedDocs) {
      if (doc.startup_id && !map.has(doc.startup_id)) {
        map.set(doc.startup_id, doc.company_name || `Startup #${doc.startup_id.slice(-6)}`);
      }
    }
    for (const item of portfolioCommitments) {
      const sid = item.campaign?.startup_id || item.campaign?.startup?._id;
      const sname = item.campaign?.startup?.brand_name || item.company_name;
      if (sid && !map.has(sid)) {
        map.set(sid, sname || `Startup #${sid.slice(-6)}`);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [authorizedDocs, portfolioCommitments]);

  const visibleCompanyDocs = useMemo(() => {
    if (selectedCategory === "ALL") return authorizedDocs;
    return authorizedDocs.filter((d) => d.document_category === selectedCategory);
  }, [authorizedDocs, selectedCategory]);

  const pitchDeckDocs = useMemo(() => {
    const seen = new Set<string>();
    const results: {
      id: string;
      startupName: string;
      campaignId: string;
      sector: string;
      url: string;
      updatedAt: string;
    }[] = [];

    for (const c of portfolioCommitments) {
      const deckUrl = c.campaign?.startup?.pitch_deck_url || c.campaign?.startup?.pitch_deck;
      if (deckUrl && !seen.has(c.campaign_id)) {
        seen.add(c.campaign_id);
        results.push({
          id: `deck-${c.campaign_id}`,
          startupName:
            c.campaign?.startup?.brand_name || c.campaign?.title || "Startup Campaign",
          campaignId: c.campaign_id,
          sector: c.campaign?.startup?.sector || "Startup",
          url: deckUrl,
          updatedAt: c.commitment_date || c.created_at,
        });
      }
    }

    for (const cmp of liveCampaigns) {
      const deckUrl = cmp.startup?.pitch_deck_url || cmp.startup?.pitch_deck;
      if (deckUrl && !seen.has(cmp._id)) {
        seen.add(cmp._id);
        results.push({
          id: `deck-live-${cmp._id}`,
          startupName: cmp.startup?.brand_name || cmp.title || "Live Startup",
          campaignId: cmp._id,
          sector: cmp.startup?.sector || "Startup",
          url: deckUrl,
          updatedAt: cmp.updated_at || cmp.created_at,
        });
      }
    }

    return results;
  }, [portfolioCommitments, liveCampaigns]);

  const handleOpenAuthorizedDoc = async (doc: CompanyDocumentRecord, download: boolean) => {
    setOpeningDocId(doc.document_id);
    try {
      await openAuthenticatedDocument(
        `/investor/documents/${doc.document_id}/${download ? "download" : "preview"}`,
        doc.document_name,
        download
      );
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "You are not authorized to access this document."));
    } finally {
      setOpeningDocId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#172B4D] tracking-tight">
            Documents & Data Room
          </h1>
          <p className="text-[13.5px] text-[#6B778C] mt-1">
            Inspect verified startup company documents, commitment confirmation receipts, and pitch decks strictly for your authorized investments.
          </p>
        </div>
      </div>

      {errorMessage && (
        <ErrorBanner message={errorMessage} onRetry={refreshInvestorDashboard} />
      )}
      {docsError && (
        <ErrorBanner
          message={docsError}
          onRetry={() => void loadAuthorizedDocuments(selectedStartupId || undefined)}
        />
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: "all", label: "All documents" },
          { key: "company", label: `Startup data room (${authorizedDocs.length})` },
          { key: "commitments", label: `Commitment confirmations (${portfolioCommitments.length})` },
          { key: "decks", label: `Campaign pitch decks (${pitchDeckDocs.length})` },
          { key: "compliance", label: "KYC & verification" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key as typeof activeTab)}
            className={`px-3.5 py-2 rounded-xl text-[13px] font-semibold transition-colors ${
              activeTab === tab.key
                ? "bg-[#3563E9] text-white"
                : "bg-white border border-[#E9EDF4] text-[#5E6C84] hover:text-[#172B4D]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Compliance Status Section */}
      {(activeTab === "all" || activeTab === "compliance") && (
        <div className="bg-white rounded-[18px] border border-[#E9EDF4] p-5 sm:p-6 shadow-[0_2px_10px_rgba(23,43,77,0.03)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="h-11 w-11 rounded-2xl bg-[#E6F7F2] text-[#1D886B] flex items-center justify-center shrink-0">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="text-[15.5px] font-bold text-[#172B4D]">
                    Investor Identity & KYC Status
                  </h3>
                  <StatusBadge status={investorUser?.kyc_status || "approved"} />
                </div>
                <p className="text-[13px] text-[#6B778C] mt-1">
                  Account verified for {investorUser?.email}. Private KYC identity uploads remain isolated from company data rooms.
                </p>
                {investorProfile?.pan_number && (
                  <p className="text-[12px] text-[#8993A4] mt-1.5 font-mono">
                    PAN on profile: {investorProfile.pan_number}
                  </p>
                )}
              </div>
            </div>

            <Link
              href="/investor/profile"
              className="px-4 py-2 rounded-xl border border-[#DCE3EF] text-[13px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD] shrink-0 self-start sm:self-center"
            >
              Manage profile
            </Link>
          </div>
        </div>
      )}

      {/* Authorized Startup Data Room Documents */}
      {(activeTab === "all" || activeTab === "company") && (
        <div className="bg-white rounded-[18px] border border-[#E9EDF4] shadow-[0_2px_10px_rgba(23,43,77,0.03)] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#F1F4F9] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="text-[15.5px] font-bold text-[#172B4D]">
                Verified Startup Company Documents
              </h3>
              <p className="text-[12.5px] text-[#8993A4]">
                Includes public company disclosures and Investor-Only files for startups where you hold a qualifying investment
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {startupFilterOptions.length > 0 && (
                <select
                  value={selectedStartupId}
                  onChange={(e) => setSelectedStartupId(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-[#DCE3EF] bg-white text-[12.5px] font-semibold text-[#172B4D]"
                >
                  <option value="">All authorized startups</option>
                  {startupFilterOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.name}
                    </option>
                  ))}
                </select>
              )}

              <select
                value={selectedCategory}
                onChange={(e) =>
                  setSelectedCategory(e.target.value as "ALL" | CompanyDocumentCategory)
                }
                className="px-3 py-1.5 rounded-xl border border-[#DCE3EF] bg-white text-[12.5px] font-semibold text-[#172B4D]"
              >
                <option value="ALL">All categories</option>
                <option value="COMPANY_REGISTRATION">Company Registration</option>
                <option value="BUSINESS_DOCUMENTS">Business Documents</option>
                <option value="FINANCIAL_DOCUMENTS">Financial Documents</option>
                <option value="LEGAL_DOCUMENTS">Legal Documents</option>
              </select>
            </div>
          </div>

          {docsLoading ? (
            <div className="p-6 space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="h-16 rounded-xl bg-[#F5F7FC] animate-pulse" />
              ))}
            </div>
          ) : visibleCompanyDocs.length === 0 ? (
            <div className="p-6">
              <EmptyStateCard
                icon={FolderLock}
                title="No authorized company files available"
                description="Verified Investor-Only documents unlock automatically once you hold an eligible investment commitment in a startup."
              />
            </div>
          ) : (
            <div className="divide-y divide-[#F1F4F9]">
              {visibleCompanyDocs.map((doc) => (
                <div
                  key={doc.document_id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAFBFD]"
                >
                  <div className="flex items-start gap-3">
                    <div className="h-10 w-10 rounded-xl bg-[#EEF3FF] text-[#3563E9] flex items-center justify-center shrink-0 mt-0.5">
                      <Building2 className="h-4.5 w-4.5" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-[14px] font-bold text-[#172B4D]">
                          {doc.document_name}
                        </p>
                        <StatusBadge status={doc.verification_status} />
                        <span className="px-2 py-0.5 rounded-md bg-[#EEF3FF] text-[#3563E9] text-[11px] font-semibold">
                          {doc.visibility.replace("_", " ")}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#F5F7FC] text-[#5E6C84] text-[11px] font-semibold">
                          v{doc.version || 1}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#6B778C]">
                        {doc.company_name || "Portfolio Startup"} ·{" "}
                        {CATEGORY_LABELS[doc.document_category as CompanyDocumentCategory] ||
                          doc.document_category} ·{" "}
                        {doc.document_type} · {formatBytes(doc.file_size)} ·{" "}
                        {formatDisplayDate(doc.upload_date)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={openingDocId === doc.document_id}
                      onClick={() => void handleOpenAuthorizedDoc(doc, false)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE3EF] text-[12px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD] disabled:opacity-60"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#3563E9]" />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      disabled={openingDocId === doc.document_id}
                      onClick={() => void handleOpenAuthorizedDoc(doc, true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EEF3FF] text-[#3563E9] text-[12px] font-semibold hover:bg-[#E1EAFF] disabled:opacity-60"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Commitment Confirmation Records */}
      {(activeTab === "all" || activeTab === "commitments") && (
        <div className="bg-white rounded-[18px] border border-[#E9EDF4] shadow-[0_2px_10px_rgba(23,43,77,0.03)] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#F1F4F9] flex items-center justify-between">
            <div>
              <h3 className="text-[15.5px] font-bold text-[#172B4D]">
                Commitment confirmation records
              </h3>
              <p className="text-[12.5px] text-[#8993A4]">
                Official references issued for each investment commitment
              </p>
            </div>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="h-14 rounded-xl bg-[#F5F7FC] animate-pulse" />
              ))}
            </div>
          ) : portfolioCommitments.length === 0 ? (
            <div className="p-6">
              <EmptyStateCard
                icon={FileCheck2}
                title="No commitment documents yet"
                description="When you commit to a startup campaign, your confirmation record and AIF reference will appear here."
              />
            </div>
          ) : (
            <div className="divide-y divide-[#F1F4F9]">
              {portfolioCommitments.map((item) => {
                const name =
                  item.campaign?.startup?.brand_name ||
                  item.campaign?.title ||
                  `Campaign #${item.campaign_id.slice(-6)}`;
                return (
                  <div
                    key={item._id}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAFBFD]"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-[#EEF3FF] text-[#3563E9] flex items-center justify-center shrink-0">
                        <CheckCircle2 className="h-4.5 w-4.5" />
                      </div>
                      <div>
                        <p className="text-[14px] font-semibold text-[#172B4D]">
                          {name} — Confirmation Receipt
                        </p>
                        <p className="text-[12px] text-[#8993A4]">
                          Ref: {item.aif_reference || item.mock_aif_ref || item._id.slice(-8)} ·{" "}
                          {formatInrCurrency(item.amount_committed)} ·{" "}
                          {formatDisplayDate(item.commitment_date || item.created_at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <StatusBadge status={formatInvestorStatusLabel(item.status)} />
                      <Link
                        href="/investor/commitments"
                        className="text-[13px] font-semibold text-[#3563E9] hover:text-[#2851C8]"
                      >
                        View
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Startup Pitch Decks */}
      {(activeTab === "all" || activeTab === "decks") && (
        <div className="bg-white rounded-[18px] border border-[#E9EDF4] shadow-[0_2px_10px_rgba(23,43,77,0.03)] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#F1F4F9]">
            <h3 className="text-[15.5px] font-bold text-[#172B4D]">
              Authorized campaign pitch decks
            </h3>
            <p className="text-[12.5px] text-[#8993A4]">
              Startup pitch materials shared on live fundraising campaigns
            </p>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="h-14 rounded-xl bg-[#F5F7FC] animate-pulse" />
              ))}
            </div>
          ) : pitchDeckDocs.length === 0 ? (
            <div className="p-6">
              <EmptyStateCard
                icon={FileText}
                title="No pitch deck URLs available"
                description="Founders who attach external pitch deck links to their approved campaigns will appear here."
              />
            </div>
          ) : (
            <div className="divide-y divide-[#F1F4F9]">
              {pitchDeckDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAFBFD]"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-[#F3EFFE] text-[#7C5DFA] flex items-center justify-center shrink-0">
                      <FileText className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <p className="text-[14px] font-semibold text-[#172B4D]">
                        {doc.startupName} — Pitch Deck
                      </p>
                      <p className="text-[12px] text-[#8993A4]">
                        {doc.sector} · Updated {formatDisplayDate(doc.updatedAt)}
                      </p>
                    </div>
                  </div>

                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE3EF] text-[12.5px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD] self-start sm:self-center"
                  >
                    <span>Open deck</span>
                    <ExternalLink className="h-3.5 w-3.5 text-[#3563E9]" />
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

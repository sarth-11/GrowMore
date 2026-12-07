"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Building2, CheckCircle2, ExternalLink, Pencil, Plus, X } from "lucide-react";

import Button from "@/components/ui/Button";
import { getApiErrorMessage } from "@/lib/api";
import { formatDisplayDate, formatInrCurrency } from "@/lib/utils";
import {
  createFounderStartup,
  updateFounderStartup,
} from "@/services/founder/founderDashboardService";
import type { FounderStartupCreatePayload, StartupProfile, User } from "@/types";

const STARTUP_SECTOR_OPTIONS = [
  "Fintech",
  "Edtech",
  "Healthtech",
  "Agritech",
  "SaaS",
  "D2C",
  "Deeptech",
  "Cleantech",
  "Logistics",
  "Other",
] as const;

const STARTUP_STAGE_OPTIONS = [
  "Idea",
  "MVP",
  "Early Revenue",
  "Growth",
  "Pre-Series A",
] as const;

const STARTUP_COMPANY_TYPE_OPTIONS = [
  "Private Limited",
  "LLP",
  "OPC",
  "Partnership",
  "Proprietorship",
] as const;

interface FounderStartupOverviewProps {
  founderUser: User | null;
  startupProfile: StartupProfile | null;
  loading: boolean;
  onStartupSaved: (startup: StartupProfile) => void;
  externalCreateTrigger?: number;
}

export default function FounderStartupOverview({
  founderUser,
  startupProfile,
  loading,
  onStartupSaved,
  externalCreateTrigger = 0,
}: FounderStartupOverviewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formState, setFormState] = useState<FounderStartupCreatePayload>({
    brand_name: "",
    legal_name: "",
    sector: "Fintech",
    stage: "MVP",
    company_type: "Private Limited",
    city: "",
    revenue: 0,
    product_summary: "",
    traction_summary: "",
    website: "",
    pitch_deck_url: "",
  });

  const openStartupModal = useCallback(() => {
    if (startupProfile) {
      setFormState({
        brand_name: startupProfile.brand_name || "",
        legal_name: startupProfile.legal_name || "",
        sector: startupProfile.sector || "Fintech",
        stage: startupProfile.stage || "MVP",
        company_type: startupProfile.company_type || "Private Limited",
        city: startupProfile.city || "",
        revenue: Number(startupProfile.monthly_revenue ?? startupProfile.revenue ?? 0),
        product_summary: startupProfile.product_details || startupProfile.product_summary || "",
        traction_summary: startupProfile.traction_summary || "",
        website: startupProfile.website || "",
        pitch_deck_url: startupProfile.pitch_deck || startupProfile.pitch_deck_url || "",
      });
    } else {
      setFormState({
        brand_name: "",
        legal_name: "",
        sector: "Fintech",
        stage: "MVP",
        company_type: "Private Limited",
        city: "",
        revenue: 0,
        product_summary: "",
        traction_summary: "",
        website: "",
        pitch_deck_url: "",
      });
    }
    setModalOpen(true);
  }, [startupProfile]);

  useEffect(() => {
    if (externalCreateTrigger > 0) {
      openStartupModal();
    }
  }, [externalCreateTrigger, openStartupModal]);

  async function handleStartupSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!formState.brand_name.trim() || !formState.legal_name.trim() || !formState.city.trim()) {
      toast.error("Brand name, legal name, and city are required.");
      return;
    }

    setSubmitting(true);
    try {
      const cleanPayload: FounderStartupCreatePayload = {
        ...formState,
        brand_name: formState.brand_name.trim(),
        legal_name: formState.legal_name.trim(),
        city: formState.city.trim(),
        product_summary: formState.product_summary.trim(),
        traction_summary: formState.traction_summary.trim(),
        website: formState.website?.trim() || undefined,
        pitch_deck_url: formState.pitch_deck_url?.trim() || undefined,
      };
      const savedStartup = startupProfile
        ? await updateFounderStartup(cleanPayload)
        : await createFounderStartup(cleanPayload);
      onStartupSaved(savedStartup);
      toast.success(startupProfile ? "Startup details updated." : "Startup registered successfully.");
      setModalOpen(false);
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Unable to save startup details."));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 animate-pulse space-y-4">
        <div className="h-5 w-44 rounded bg-slate-200" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((index) => (
            <div key={index} className="h-14 rounded-lg bg-slate-100" />
          ))}
        </div>
      </section>
    );
  }

  const verificationLabel =
    startupProfile?.verification_status ||
    founderUser?.kyc_status ||
    (founderUser?.is_verified || founderUser?.email_verified ? "Verified Account" : "Pending Review");

  const registrationNumber =
    startupProfile?.registration_number || startupProfile?.company_registration_number;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-blue-600" />
          <h2 className="text-sm font-semibold text-slate-900">Startup Overview</h2>
        </div>
        <Button variant="outline" size="sm" onClick={openStartupModal} className="gap-1.5">
          {startupProfile ? (
            <>
              <Pencil className="h-3.5 w-3.5" />
              Edit Startup
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              Create Startup
            </>
          )}
        </Button>
      </div>

      {!startupProfile ? (
        <div className="py-10 text-center">
          <Building2 className="mx-auto h-8 w-8 text-slate-300" />
          <h3 className="mt-3 text-sm font-semibold text-slate-800">No Startup Registered Yet</h3>
          <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
            Register your company details to unlock campaign creation and investor visibility on GrowMore.
          </p>
          <Button size="sm" onClick={openStartupModal} className="mt-4 gap-1.5">
            <Plus className="h-3.5 w-3.5" />
            Create Startup Profile
          </Button>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">{startupProfile.brand_name}</h3>
              <p className="text-xs text-slate-500">
                {startupProfile.legal_name}
                {startupProfile.company_type ? ` · ${startupProfile.company_type}` : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="h-3 w-3" />
                Registered
              </span>
              <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 font-medium text-blue-700 border border-blue-200 capitalize">
                Verification: {verificationLabel}
              </span>
            </div>
          </div>

          <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
              <dt className="text-slate-500">Industry</dt>
              <dd className="mt-1 font-medium text-slate-900">
                {startupProfile.custom_sector || startupProfile.sector || "Not specified"}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
              <dt className="text-slate-500">Stage & Location</dt>
              <dd className="mt-1 font-medium text-slate-900">
                {[startupProfile.stage, startupProfile.city, startupProfile.country]
                  .filter(Boolean)
                  .join(" · ") || "Not specified"}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
              <dt className="text-slate-500">Monthly Revenue</dt>
              <dd className="mt-1 font-medium text-slate-900">
                {formatInrCurrency(Number(startupProfile.monthly_revenue ?? startupProfile.revenue ?? 0))}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
              <dt className="text-slate-500">Registration ID / Created</dt>
              <dd className="mt-1 font-medium text-slate-900 truncate">
                {registrationNumber || formatDisplayDate(startupProfile.created_at)}
              </dd>
            </div>
          </dl>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
            <div className="rounded-lg border border-slate-100 p-3.5">
              <p className="font-medium text-slate-500">Startup Description</p>
              <p className="mt-1 text-slate-700 leading-relaxed whitespace-pre-line">
                {startupProfile.product_details ||
                  startupProfile.product_summary ||
                  "No startup description provided."}
              </p>
            </div>
            <div className="rounded-lg border border-slate-100 p-3.5">
              <p className="font-medium text-slate-500">Traction Summary</p>
              <p className="mt-1 text-slate-700 leading-relaxed whitespace-pre-line">
                {startupProfile.traction_summary || "No traction summary provided."}
              </p>
            </div>
          </div>

          {(startupProfile.website || startupProfile.pitch_deck || startupProfile.pitch_deck_url) && (
            <div className="flex flex-wrap gap-4 pt-1 text-xs">
              {startupProfile.website && (
                <a
                  href={startupProfile.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline"
                >
                  Website <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {(startupProfile.pitch_deck || startupProfile.pitch_deck_url) && (
                <a
                  href={startupProfile.pitch_deck || startupProfile.pitch_deck_url || "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline"
                >
                  Pitch Deck <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          )}
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          onClick={() => !submitting && setModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-base font-semibold text-slate-900">
                {startupProfile ? "Update Startup Profile" : "Register Startup Profile"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close startup form"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleStartupSubmit} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-slate-700">Brand Name</label>
                <input
                  required
                  type="text"
                  value={formState.brand_name}
                  onChange={(event) =>
                    setFormState((previous) => ({ ...previous, brand_name: event.target.value }))
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700">Legal Name</label>
                <input
                  required
                  type="text"
                  value={formState.legal_name}
                  onChange={(event) =>
                    setFormState((previous) => ({ ...previous, legal_name: event.target.value }))
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700">Industry / Sector</label>
                <select
                  value={formState.sector}
                  onChange={(event) =>
                    setFormState((previous) => ({ ...previous, sector: event.target.value }))
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  {STARTUP_SECTOR_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700">Stage</label>
                <select
                  value={formState.stage}
                  onChange={(event) =>
                    setFormState((previous) => ({ ...previous, stage: event.target.value }))
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  {STARTUP_STAGE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700">Company Type</label>
                <select
                  value={formState.company_type}
                  onChange={(event) =>
                    setFormState((previous) => ({ ...previous, company_type: event.target.value }))
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  {STARTUP_COMPANY_TYPE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700">City</label>
                <input
                  required
                  type="text"
                  value={formState.city}
                  onChange={(event) =>
                    setFormState((previous) => ({ ...previous, city: event.target.value }))
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700">Monthly Revenue (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={formState.revenue}
                  onChange={(event) =>
                    setFormState((previous) => ({
                      ...previous,
                      revenue: Number(event.target.value) || 0,
                    }))
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700">Website (Optional)</label>
                <input
                  type="url"
                  value={formState.website}
                  onChange={(event) =>
                    setFormState((previous) => ({ ...previous, website: event.target.value }))
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-medium text-slate-700">Startup Description</label>
                <textarea
                  required
                  rows={3}
                  value={formState.product_summary}
                  onChange={(event) =>
                    setFormState((previous) => ({
                      ...previous,
                      product_summary: event.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 p-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-medium text-slate-700">Traction Summary</label>
                <textarea
                  required
                  rows={2}
                  value={formState.traction_summary}
                  onChange={(event) =>
                    setFormState((previous) => ({
                      ...previous,
                      traction_summary: event.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 p-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={submitting}
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" loading={submitting}>
                  {startupProfile ? "Save Changes" : "Create Startup"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

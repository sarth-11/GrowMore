"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { CheckCircle2, Pencil, ShieldAlert, UserCheck, X } from "lucide-react";

import Button from "@/components/ui/Button";
import { getApiErrorMessage } from "@/lib/api";
import {
  formatInvestorStatusLabel,
  isInvestorProfileComplete,
  saveInvestorProfile,
} from "@/services/investor/investorDashboardService";
import type { InvestorProfile, User } from "@/types";

const EXPERIENCE_OPTIONS = [
  "None",
  "1-3 years",
  "3-5 years",
  "5-10 years",
  "10+ years",
] as const;

const RISK_APPETITE_OPTIONS = ["Conservative", "Moderate", "Aggressive"] as const;

interface InvestorProfileOverviewProps {
  investorUser: User | null;
  investorProfile: InvestorProfile | null;
  loading: boolean;
  onProfileSaved: (profile: InvestorProfile) => void;
}

export default function InvestorProfileOverview({
  investorUser,
  investorProfile,
  loading,
  onProfileSaved,
}: InvestorProfileOverviewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [panNumber, setPanNumber] = useState("");
  const [netWorth, setNetWorth] = useState("500000");
  const [investmentExperience, setInvestmentExperience] = useState<string>("1-3 years");
  const [riskAppetite, setRiskAppetite] = useState<string>("Moderate");

  function openProfileModal() {
    setPanNumber(investorProfile?.pan_number || "");
    setNetWorth(String(investorProfile?.net_worth ?? 500000));
    setInvestmentExperience(investorProfile?.investment_experience || "1-3 years");
    setRiskAppetite(investorProfile?.risk_appetite || "Moderate");
    setModalOpen(true);
  }

  async function handleProfileUpdate(event: React.FormEvent) {
    event.preventDefault();
    const cleanedPan = panNumber.trim().toUpperCase();
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(cleanedPan)) {
      toast.error("Enter a valid PAN number (e.g., ABCDE1234F).");
      return;
    }

    setSubmitting(true);
    try {
      const savedProfile = await saveInvestorProfile({
        pan_number: cleanedPan,
        net_worth: Math.max(0, Number(netWorth) || 0),
        investment_experience: investmentExperience,
        risk_appetite: riskAppetite,
      });
      onProfileSaved(savedProfile);
      toast.success("Investor profile saved.");
      setModalOpen(false);
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Unable to save investor profile."));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 animate-pulse space-y-4">
        <div className="h-5 w-44 rounded bg-slate-200" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          {[1, 2, 3, 4].map((index) => (
            <div key={index} className="h-14 rounded-lg bg-slate-100" />
          ))}
        </div>
      </section>
    );
  }

  const profileComplete = isInvestorProfileComplete(investorProfile);
  const kycStatusLabel = formatInvestorStatusLabel(
    investorProfile?.verification_status || investorUser?.kyc_status || "Pending"
  );
  const displayName = investorProfile?.full_name || investorUser?.name || "Investor";
  const investorTypeRaw = investorProfile?.investor_type || "individual";
  const investorTypeLabel =
    investorTypeRaw.toLowerCase() === "startup" || investorTypeRaw.toLowerCase() === "company"
      ? "Company / Corporate"
      : "Individual";

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <UserCheck className="h-4 w-4 text-blue-600" />
          <h2 className="text-sm font-semibold text-slate-900">Investor Profile</h2>
        </div>
        <Button variant="outline" size="sm" onClick={openProfileModal} className="gap-1.5">
          <Pencil className="h-3.5 w-3.5" />
          {profileComplete ? "Update Profile" : "Complete Profile"}
        </Button>
      </div>

      {!investorProfile ? (
        <div className="py-8 text-center">
          <ShieldAlert className="mx-auto h-7 w-7 text-amber-500" />
          <h3 className="mt-2.5 text-sm font-semibold text-slate-800">
            Investor Profile Incomplete
          </h3>
          <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
            Complete your investor accreditation and KYC details before submitting simulated
            investment commitments.
          </p>
          <Button size="sm" onClick={openProfileModal} className="mt-4">
            Complete Investor Profile
          </Button>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">{displayName}</h3>
              <p className="text-xs text-slate-500">{investorUser?.email || ""}</p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium ${
                  profileComplete
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}
              >
                <CheckCircle2 className="h-3 w-3" />
                {profileComplete ? "Profile Complete" : "Profile Incomplete"}
              </span>
              <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 font-medium text-blue-700 border border-blue-200">
                KYC: {kycStatusLabel}
              </span>
            </div>
          </div>

          <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
              <dt className="text-slate-500">Investor Type</dt>
              <dd className="mt-1 font-medium text-slate-900">{investorTypeLabel}</dd>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
              <dt className="text-slate-500">Location</dt>
              <dd className="mt-1 font-medium text-slate-900">
                {[investorProfile.city, investorProfile.state, investorProfile.country]
                  .filter(Boolean)
                  .join(", ") || "Not specified"}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
              <dt className="text-slate-500">
                {investorProfile.company_name ? "Organization" : "Risk Appetite"}
              </dt>
              <dd className="mt-1 font-medium text-slate-900">
                {investorProfile.company_name ||
                  investorProfile.risk_appetite ||
                  "Not specified"}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
              <dt className="text-slate-500">
                {investorProfile.registration_number ? "Registration No." : "Experience"}
              </dt>
              <dd className="mt-1 font-medium text-slate-900 truncate">
                {investorProfile.registration_number ||
                  investorProfile.investment_experience ||
                  "Not specified"}
              </dd>
            </div>
          </dl>
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          onClick={() => !submitting && setModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-slate-900">Investor Profile Details</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close investor profile form"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleProfileUpdate} className="mt-4 space-y-3.5">
              <div>
                <label className="text-xs font-medium text-slate-700">PAN Number</label>
                <input
                  required
                  type="text"
                  maxLength={10}
                  value={panNumber}
                  onChange={(event) => setPanNumber(event.target.value.toUpperCase())}
                  placeholder="ABCDE1234F"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm font-mono uppercase"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700">Declared Net Worth (INR)</label>
                <input
                  required
                  type="number"
                  min={0}
                  value={netWorth}
                  onChange={(event) => setNetWorth(event.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700">Investment Experience</label>
                <select
                  value={investmentExperience}
                  onChange={(event) => setInvestmentExperience(event.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  {EXPERIENCE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700">Risk Appetite</label>
                <select
                  value={riskAppetite}
                  onChange={(event) => setRiskAppetite(event.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  {RISK_APPETITE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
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
                  Save Profile
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

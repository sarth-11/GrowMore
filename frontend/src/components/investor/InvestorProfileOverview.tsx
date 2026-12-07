"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Pencil, X } from "lucide-react";

import RoleProfileView from "@/components/shared/RoleProfileView";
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
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3 animate-pulse">
        <div className="h-64 rounded-2xl border border-slate-200 bg-white" />
        <div className="lg:col-span-2 h-80 rounded-2xl border border-slate-200 bg-white" />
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
      : "Individual Investor";

  return (
    <>
      <RoleProfileView
        displayName={displayName}
        email={investorUser?.email || ""}
        roleLabel={investorTypeLabel}
        verificationBadge={`KYC: ${kycStatusLabel}`}
        fields={[
          { label: "Full Name", value: displayName },
          { label: "Email Address", value: investorUser?.email || "" },
          {
            label: "Phone Number",
            value: investorProfile?.phone_no || investorUser?.phone || "Not provided",
          },
          {
            label: "Company / Designation",
            value: [investorProfile?.company_name, investorProfile?.designation]
              .filter(Boolean)
              .join(" · ") || "Not provided",
          },
          {
            label: "Location",
            value: [investorProfile?.city, investorProfile?.state, investorProfile?.country]
              .filter(Boolean)
              .join(", ") || "Not provided",
          },
          { label: "Role", value: "Investor (Non-Editable)" },
        ]}
        actionSlot={
          <Button
            variant="outline"
            size="sm"
            onClick={openProfileModal}
            className="gap-1.5"
          >
            <Pencil className="h-3.5 w-3.5" />
            {profileComplete ? "Update Profile" : "Complete Profile"}
          </Button>
        }
      />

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
                <Button
                  type="submit"
                  size="sm"
                  loading={submitting}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  Save Profile
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

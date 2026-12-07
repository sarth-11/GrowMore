"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  FileText,
  IndianRupee,
  Megaphone,
  Rocket,
  Save,
} from "lucide-react";
import toast from "react-hot-toast";

import { useFounderWorkspace } from "@/contexts/FounderWorkspaceContext";
import { getApiErrorMessage } from "@/lib/api";
import { formatDisplayDate, formatInrCurrency } from "@/lib/utils";
import { CampaignDraftRecord } from "@/services/founder/campaignDraftService";
import { launchFounderCampaign } from "@/services/founder/founderDashboardService";

const STEPS = [
  { id: 1, label: "Startup", icon: Building2 },
  { id: 2, label: "Campaign", icon: Megaphone },
  { id: 3, label: "Funding", icon: IndianRupee },
  { id: 4, label: "Documents", icon: FileText },
  { id: 5, label: "Review", icon: CheckCircle2 },
] as const;

interface MultiStepCampaignFormProps {
  initialDraft?: CampaignDraftRecord | null;
}

export function MultiStepCampaignForm({ initialDraft }: MultiStepCampaignFormProps) {
  const router = useRouter();
  const {
    startupProfile,
    drafts,
    saveDraft,
    removeDraft,
    refreshFounderDashboard,
  } = useFounderWorkspace();

  const [step, setStep] = useState<number>(1);
  const [submitting, setSubmitting] = useState(false);

  const [draftId] = useState<string>(
    () => initialDraft?.id || `draft-${Date.now()}`
  );

  // Step 1: Startup
  const [startupName, setStartupName] = useState(
    initialDraft?.startupName || startupProfile?.brand_name || ""
  );
  const [industry, setIndustry] = useState(
    initialDraft?.industry ||
      startupProfile?.sector ||
      startupProfile?.custom_sector ||
      "Technology"
  );
  const [shortPitch, setShortPitch] = useState(
    initialDraft?.shortPitch || startupProfile?.product_summary || ""
  );

  // Step 2: Campaign
  const [campaignTitle, setCampaignTitle] = useState(
    initialDraft?.campaignTitle ||
      (startupProfile?.brand_name ? `${startupProfile.brand_name} Seed Round` : "")
  );
  const [useOfFunds, setUseOfFunds] = useState(
    initialDraft?.useOfFunds ||
      "Product engineering, customer acquisition, and regulatory operations."
  );

  // Step 3: Funding
  const [fundingGoal, setFundingGoal] = useState(initialDraft?.fundingGoal || "2500000");
  const [minInvestment, setMinInvestment] = useState(
    initialDraft?.minInvestment || "25000"
  );
  const [equityOffered, setEquityOffered] = useState(
    initialDraft?.equityOffered || "8"
  );
  const [deadline, setDeadline] = useState(() => {
    if (initialDraft?.deadline) return initialDraft.deadline;
    const future = new Date();
    future.setDate(future.getDate() + 45);
    return future.toISOString().split("T")[0];
  });

  // Step 4: Documents
  const [pitchDeckUrl, setPitchDeckUrl] = useState(
    initialDraft?.pitchDeckUrl ||
      startupProfile?.pitch_deck_url ||
      startupProfile?.pitch_deck ||
      ""
  );
  const [financialSummaryUrl, setFinancialSummaryUrl] = useState(
    initialDraft?.financialSummaryUrl || ""
  );
  const [incorporationNote, setIncorporationNote] = useState(
    initialDraft?.incorporationNote ||
      (startupProfile?.legal_name ? `Registered entity: ${startupProfile.legal_name}` : "")
  );

  useEffect(() => {
    if (!initialDraft && startupProfile) {
      setStartupName((prev) => prev || startupProfile.brand_name || "");
      setIndustry(
        (prev) =>
          prev || startupProfile.sector || startupProfile.custom_sector || "Technology"
      );
      setShortPitch((prev) => prev || startupProfile.product_summary || "");
      setCampaignTitle((prev) => prev || `${startupProfile.brand_name} Seed Round`);
      setPitchDeckUrl(
        (prev) =>
          prev || startupProfile.pitch_deck_url || startupProfile.pitch_deck || ""
      );
    }
  }, [initialDraft, startupProfile]);

  const numericGoal = Number(fundingGoal) || 0;
  const numericMin = Number(minInvestment) || 0;
  const numericEquity = Number(equityOffered) || 0;

  const validateCurrentStep = (): boolean => {
    if (step === 1) {
      if (!startupName.trim() || !shortPitch.trim()) {
        toast.error("Please fill in your startup name and short pitch.");
        return false;
      }
      return true;
    }
    if (step === 2) {
      if (!campaignTitle.trim() || !useOfFunds.trim()) {
        toast.error("Enter a campaign headline and use of funds summary.");
        return false;
      }
      return true;
    }
    if (step === 3) {
      if (numericGoal < 100000) {
        toast.error("Minimum funding goal is ₹1,00,000.");
        return false;
      }
      if (numericMin < 5000 || numericMin > numericGoal) {
        toast.error("Minimum ticket must be at least ₹5,000 and within the target goal.");
        return false;
      }
      if (numericEquity < 0.1 || numericEquity > 49) {
        toast.error("Equity offered must be between 0.1% and 49%.");
        return false;
      }
      if (!deadline || new Date(deadline).getTime() <= Date.now()) {
        toast.error("Campaign closing deadline must be in the future.");
        return false;
      }
      return true;
    }
    return true;
  };

  const handleSaveDraft = () => {
    saveDraft({
      id: draftId,
      updatedAt: new Date().toISOString(),
      startupName,
      industry,
      shortPitch,
      campaignTitle,
      fundingGoal,
      minInvestment,
      equityOffered,
      deadline,
      useOfFunds,
      pitchDeckUrl,
      financialSummaryUrl,
      incorporationNote,
    });
    toast.success("Campaign draft saved to your founder workspace.");
  };

  const handleLaunchCampaign = async () => {
    setSubmitting(true);
    try {
      await launchFounderCampaign({
        target_amount: numericGoal,
        equity_offered: numericEquity,
        min_investment: numericMin,
        title: campaignTitle.trim() || undefined,
        description: useOfFunds.trim() || shortPitch.trim() || undefined,
        deadline: new Date(deadline).toISOString(),
      });

      if (drafts.some((d) => d.id === draftId)) {
        removeDraft(draftId);
      }
      await refreshFounderDashboard();
      toast.success("Your fundraising campaign has been launched!");
      router.push("/founder/campaigns");
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Failed to launch campaign."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#3563E9]">
            Guided campaign setup
          </span>
          <h1 className="text-[26px] font-bold text-[#172B4D] tracking-tight mt-0.5">
            Let&apos;s build your raise
          </h1>
          <p className="text-[13.5px] text-[#6B778C] mt-1">
            Configure your startup terms, funding goals, and investor documents in 5 clean steps.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveDraft}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCE3EF] bg-white text-[13px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD] self-start sm:self-auto"
        >
          <Save className="h-4 w-4 text-[#5E6C84]" />
          <span>Save draft</span>
        </button>
      </div>

      {/* 5-Step Progress Bar */}
      <div className="bg-white rounded-[18px] border border-[#E9EDF4] p-4 sm:p-5 shadow-[0_2px_10px_rgba(23,43,77,0.03)]">
        <div className="grid grid-cols-5 gap-2">
          {STEPS.map((item) => {
            const Icon = item.icon;
            const isCompleted = step > item.id;
            const isCurrent = step === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id < step) setStep(item.id);
                }}
                className={`flex flex-col items-center text-center gap-2 p-2 rounded-xl transition-colors ${
                  isCurrent
                    ? "bg-[#EEF3FF]"
                    : isCompleted
                    ? "hover:bg-[#F8FAFD] cursor-pointer"
                    : "opacity-65 cursor-default"
                }`}
              >
                <div
                  className={`h-8 w-8 rounded-full flex items-center justify-center text-[12.5px] font-bold transition-colors ${
                    isCompleted
                      ? "bg-[#36A58A] text-white"
                      : isCurrent
                      ? "bg-[#3563E9] text-white shadow-[0_4px_10px_rgba(53,99,233,0.3)]"
                      : "bg-[#EDF1F8] text-[#6B778C]"
                  }`}
                >
                  {isCompleted ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                </div>
                <span
                  className={`text-[12px] font-semibold truncate max-w-full ${
                    isCurrent
                      ? "text-[#3563E9]"
                      : isCompleted
                      ? "text-[#172B4D]"
                      : "text-[#8993A4]"
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Step Card */}
      <div className="bg-white rounded-[20px] border border-[#E9EDF4] p-6 sm:p-8 shadow-[0_2px_12px_rgba(23,43,77,0.04)]">
        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-[18px] font-bold text-[#172B4D]">
                1. Confirm startup identity
              </h2>
              <p className="text-[13px] text-[#8993A4] mt-0.5">
                Investors see your verified startup identity alongside this campaign.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[13px] font-semibold text-[#172B4D] mb-1.5">
                  Startup brand name
                </label>
                <input
                  type="text"
                  value={startupName}
                  onChange={(e) => setStartupName(e.target.value)}
                  placeholder="e.g., Northstar Robotics"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
                />
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-[#172B4D] mb-1.5">
                  Primary sector
                </label>
                <input
                  type="text"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="e.g., FinTech, SaaS, Robotics"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-[#172B4D] mb-1.5">
                Elevator pitch
              </label>
              <textarea
                rows={4}
                value={shortPitch}
                onChange={(e) => setShortPitch(e.target.value)}
                placeholder="Summarize what your startup builds, traction milestones, and market opportunity..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-[18px] font-bold text-[#172B4D]">
                2. Campaign narrative
              </h2>
              <p className="text-[13px] text-[#8993A4] mt-0.5">
                Craft how this specific fundraising round is presented to investors.
              </p>
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-[#172B4D] mb-1.5">
                Campaign headline
              </label>
              <input
                type="text"
                value={campaignTitle}
                onChange={(e) => setCampaignTitle(e.target.value)}
                placeholder="e.g., Seed Extension — Scaling Autonomous Micro-Fulfillment"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
              />
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-[#172B4D] mb-1.5">
                Planned use of funds
              </label>
              <textarea
                rows={4}
                value={useOfFunds}
                onChange={(e) => setUseOfFunds(e.target.value)}
                placeholder="Break down capital allocation across R&D, GTM, and working capital..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
              />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-[18px] font-bold text-[#172B4D]">
                3. Funding terms & target
              </h2>
              <p className="text-[13px] text-[#8993A4] mt-0.5">
                These numeric terms are submitted directly to the GrowMore campaign engine.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[13px] font-semibold text-[#172B4D] mb-1.5">
                  Target funding goal (INR)
                </label>
                <input
                  type="number"
                  min={100000}
                  step={50000}
                  value={fundingGoal}
                  onChange={(e) => setFundingGoal(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
                />
                <p className="text-[11.5px] text-[#8993A4] mt-1">Minimum ₹1,00,000</p>
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-[#172B4D] mb-1.5">
                  Minimum investment ticket (INR)
                </label>
                <input
                  type="number"
                  min={5000}
                  step={1000}
                  value={minInvestment}
                  onChange={(e) => setMinInvestment(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
                />
                <p className="text-[11.5px] text-[#8993A4] mt-1">Minimum ₹5,000</p>
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-[#172B4D] mb-1.5">
                  Equity offered (%)
                </label>
                <input
                  type="number"
                  min={0.1}
                  max={49}
                  step={0.1}
                  value={equityOffered}
                  onChange={(e) => setEquityOffered(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
                />
                <p className="text-[11.5px] text-[#8993A4] mt-1">Between 0.1% and 49%</p>
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-[#172B4D] mb-1.5">
                  Closing deadline
                </label>
                <input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
                />
              </div>
            </div>

            <div className="rounded-2xl bg-[#F8FAFD] border border-[#E9EDF4] p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[12px] text-[#8993A4]">Implied post-money valuation</p>
                <p className="text-[18px] font-bold text-[#172B4D] tabular-nums">
                  {numericEquity > 0
                    ? formatInrCurrency((numericGoal / numericEquity) * 100)
                    : "—"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[12px] text-[#8993A4]">Raise structure</p>
                <p className="text-[13.5px] font-semibold text-[#3563E9]">
                  {formatInrCurrency(numericGoal)} for {numericEquity}% equity
                </p>
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-[18px] font-bold text-[#172B4D]">
                4. Supporting investor documents
              </h2>
              <p className="text-[13px] text-[#8993A4] mt-0.5">
                Link verified pitch materials for investor due diligence.
              </p>
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-[#172B4D] mb-1.5">
                Pitch deck URL
              </label>
              <input
                type="url"
                value={pitchDeckUrl}
                onChange={(e) => setPitchDeckUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
              />
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-[#172B4D] mb-1.5">
                Financial model / data room link (optional)
              </label>
              <input
                type="url"
                value={financialSummaryUrl}
                onChange={(e) => setFinancialSummaryUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
              />
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-[#172B4D] mb-1.5">
                Compliance / incorporation confirmation note
              </label>
              <input
                type="text"
                value={incorporationNote}
                onChange={(e) => setIncorporationNote(e.target.value)}
                placeholder="e.g., Private Limited entity verified under Startup profile"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3EF] text-[13.5px] text-[#172B4D] focus:outline-none focus:border-[#3563E9]"
              />
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-[18px] font-bold text-[#172B4D]">
                5. Review & launch campaign
              </h2>
              <p className="text-[13px] text-[#8993A4] mt-0.5">
                Verify all terms carefully before publishing your raise to investors.
              </p>
            </div>

            <div className="rounded-2xl border border-[#E9EDF4] bg-[#FAFBFD] divide-y divide-[#EEF2F8] text-[13.5px]">
              <div className="p-4 flex justify-between gap-4">
                <span className="text-[#8993A4]">Startup & Sector</span>
                <span className="font-semibold text-[#172B4D]">
                  {startupName} ({industry})
                </span>
              </div>
              <div className="p-4 flex justify-between gap-4">
                <span className="text-[#8993A4]">Campaign headline</span>
                <span className="font-semibold text-[#172B4D] text-right">{campaignTitle}</span>
              </div>
              <div className="p-4 flex justify-between gap-4">
                <span className="text-[#8993A4]">Target funding goal</span>
                <span className="font-bold text-[#3563E9] tabular-nums">
                  {formatInrCurrency(numericGoal)}
                </span>
              </div>
              <div className="p-4 flex justify-between gap-4">
                <span className="text-[#8993A4]">Minimum ticket</span>
                <span className="font-semibold text-[#172B4D] tabular-nums">
                  {formatInrCurrency(numericMin)}
                </span>
              </div>
              <div className="p-4 flex justify-between gap-4">
                <span className="text-[#8993A4]">Equity offered</span>
                <span className="font-semibold text-[#172B4D] tabular-nums">
                  {numericEquity}%
                </span>
              </div>
              <div className="p-4 flex justify-between gap-4">
                <span className="text-[#8993A4]">Deadline</span>
                <span className="font-semibold text-[#172B4D]">
                  {formatDisplayDate(deadline)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Footer Controls */}
        <div className="mt-8 pt-5 border-t border-[#F1F4F9] flex items-center justify-between gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCE3EF] text-[13px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
          ) : (
            <Link
              href="/founder/campaigns"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCE3EF] text-[13px] font-semibold text-[#5E6C84] hover:bg-[#F8FAFD]"
            >
              Cancel
            </Link>
          )}

          {step < 5 ? (
            <button
              type="button"
              onClick={() => {
                if (validateCurrentStep()) {
                  setStep((s) => Math.min(5, s + 1));
                }
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3563E9] hover:bg-[#2851C8] text-white text-[13.5px] font-semibold transition-colors shadow-[0_6px_16px_rgba(53,99,233,0.22)]"
            >
              <span>Continue</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleLaunchCampaign}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3563E9] hover:bg-[#2851C8] disabled:opacity-50 text-white text-[13.5px] font-semibold transition-colors shadow-[0_6px_16px_rgba(53,99,233,0.25)]"
            >
              <Rocket className="h-4 w-4" />
              <span>{submitting ? "Launching campaign..." : "Launch campaign"}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

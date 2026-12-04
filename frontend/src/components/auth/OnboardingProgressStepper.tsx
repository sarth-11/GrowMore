"use client";

import { CheckCircle2 } from "lucide-react";

export const INDIVIDUAL_INVESTOR_STEPS = [
  { stepNumber: 1, title: "Personal & Professional Details" },
  { stepNumber: 2, title: "Email Verification" },
  { stepNumber: 3, title: "Document Upload" },
  { stepNumber: 4, title: "Admin Review" },
] as const;

interface OnboardingProgressStepperProps {
  currentStep: 1 | 2 | 3 | 4;
}

export default function OnboardingProgressStepper({
  currentStep,
}: OnboardingProgressStepperProps) {
  return (
    <nav aria-label="Individual investor registration progress" className="mb-6">
      <ol className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {INDIVIDUAL_INVESTOR_STEPS.map((item) => {
          const isCompleted = currentStep > item.stepNumber;
          const isActive = currentStep === item.stepNumber;
          return (
            <li
              key={item.stepNumber}
              className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                isActive
                  ? "border-emerald-600 bg-emerald-50/70"
                  : isCompleted
                    ? "border-emerald-200 bg-emerald-50/30"
                    : "border-slate-200 bg-slate-50/60"
              }`}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                {isCompleted ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                ) : (
                  <span
                    className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${
                      isActive
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {item.stepNumber}
                  </span>
                )}
                <span className={isActive ? "text-emerald-800" : "text-slate-500"}>
                  Step {item.stepNumber}
                </span>
              </div>
              <p
                className={`mt-1 text-xs font-semibold leading-tight ${
                  isActive || isCompleted ? "text-[#17294D]" : "text-slate-500"
                }`}
              >
                {item.title}
              </p>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

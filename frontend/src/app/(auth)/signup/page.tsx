"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { TrendingUp, User, Building2, Rocket, ShieldCheck } from "lucide-react";
import InvestorIndividualForm from "@/components/auth/InvestorIndividualForm";
import InvestorStartupForm from "@/components/auth/InvestorStartupForm";
import StartupForm from "@/components/auth/StartupForm";

type PrimaryRole = "investor" | "startup";
type InvestorType = "individual" | "startup";

function SignUpContent() {
  const searchParams = useSearchParams();
  const initialRole = (searchParams.get("role") === "founder" || searchParams.get("role") === "startup")
    ? "startup"
    : "investor";

  const [primaryRole, setPrimaryRole] = useState<PrimaryRole>(initialRole);
  const [investorType, setInvestorType] = useState<InvestorType>("individual");

  return (
    <div className="min-h-screen bg-[#F8FAF9] py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        {/* Header / Brand */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 group mb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-2xl font-bold tracking-tight text-[#17294D]">
                GrowMore
              </span>
              <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                Seed
              </span>
            </div>
          </Link>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#17294D]">
            Create your GrowMore account
          </h1>
          <p className="mt-2 text-sm text-[#46536A] max-w-md mx-auto">
            Join India&apos;s transparent startup fundraising and syndicate network
          </p>
        </div>

        {/* Main Card */}
        <div className="rounded-3xl bg-white border border-[#E2E8F0] p-6 sm:p-10 shadow-sm">
          
          {/* Two-Level Role Selector */}
          <div className="space-y-4 mb-8">
            {/* Level 1: Primary Tabs (Investor | Startup) */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#64718A] mb-2 text-center">
                Select Your Onboarding Category
              </label>
              <div className="grid grid-cols-2 gap-3 max-w-md mx-auto p-1.5 bg-[#F1F5F3] rounded-2xl border border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setPrimaryRole("investor")}
                  className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                    primaryRole === "investor"
                      ? "bg-white text-emerald-800 shadow-xs border border-emerald-200"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <User className="h-4 w-4 text-emerald-600" />
                  Investor
                </button>

                <button
                  type="button"
                  onClick={() => setPrimaryRole("startup")}
                  className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                    primaryRole === "startup"
                      ? "bg-white text-emerald-800 shadow-xs border border-emerald-200"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Rocket className="h-4 w-4 text-emerald-600" />
                  Startup
                </button>
              </div>
            </div>

            {/* Level 2: Sub-Tabs (Individual | Startup) - only visible when Investor is selected */}
            {primaryRole === "investor" && (
              <div className="animate-in fade-in-0 duration-200">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#64718A] mb-2 text-center">
                  Investor Legal Structure
                </label>
                <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto p-1 bg-slate-100 rounded-xl border border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={() => setInvestorType("individual")}
                    className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      investorType === "individual"
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <User className="h-3.5 w-3.5" />
                    Individual Angel
                  </button>

                  <button
                    type="button"
                    onClick={() => setInvestorType("startup")}
                    className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      investorType === "startup"
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    Corporate / Entity / HUF
                  </button>
                </div>
              </div>
            )}
          </div>


          {/* Render Active Form Component */}
          {primaryRole === "startup" ? (
            <StartupForm />
          ) : investorType === "individual" ? (
            <InvestorIndividualForm />
          ) : (
            <InvestorStartupForm />
          )}

          {/* Card Footer Link */}
          <div className="mt-8 pt-6 border-t border-[#E2E8F0] text-center">
            <p className="text-sm text-slate-500">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-semibold text-emerald-700 hover:text-emerald-800 hover:underline transition-colors"
              >
                Sign in here
              </Link>
            </p>
          </div>
        </div>

        {/* Bottom Security Note */}
        <p className="mt-6 text-center text-xs text-slate-400">
          GrowMore complies with Ministry of Corporate Affairs (MCA) validation standards.
        </p>
      </div>
    </div>
  );
}

export default function SignUpPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
        </div>
      }
    >
      <SignUpContent />
    </Suspense>
  );
}

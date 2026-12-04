"use client";

import { useState } from "react";
import { Mail, CheckCircle2 } from "lucide-react";

export default function HowItWorks() {
  const [activeTab, setActiveTab] = useState<"investor" | "founder">("investor");

  const investorSteps = [
    {
      step: 1,
      title: "Sign up using your Mobile or Email",
      desc: "Register on the platform by entering your credentials and completing secure OTP email/mobile verification.",
      badge: "Fast Onboarding",
    },
    {
      step: 2,
      title: "Complete KYC and Investor Profile",
      desc: "Submit your investor credentials and accreditation status for swift administrative review and approval.",
      badge: "Admin Verification",
    },
    {
      step: 3,
      title: "Explore Live Startup Campaigns",
      desc: "Analyze vetted startups, review business models, pitch materials, valuation terms, and equity offerings.",
      badge: "Curated Opportunities",
    },
    {
      step: 4,
      title: "Submit Commitments & Track Allocation",
      desc: "Commit intended investment amounts and monitor simulated equity allocations as campaigns progress.",
      badge: "Portfolio Growth",
    },
  ];

  const founderSteps = [
    {
      step: 1,
      title: "Create Founder & Company Profile",
      desc: "Register your company details, sector, operational metrics, and stage of development.",
      badge: "Startup Setup",
    },
    {
      step: 2,
      title: "Submit Fundraising Campaign",
      desc: "Define target funding goal, equity offered, minimum ticket size, and upload your pitch presentation.",
      badge: "Round Parameters",
    },
    {
      step: 3,
      title: "Administrative Verification",
      desc: "Our platform team verifies company filings, registration docs, and campaign parameters.",
      badge: "Vetting Process",
    },
    {
      step: 4,
      title: "Go Live & Connect with Investors",
      desc: "Open your campaign to verified investors, track soft commitments, and coordinate investor updates.",
      badge: "Capital Raised",
    },
  ];

  const currentSteps = activeTab === "investor" ? investorSteps : founderSteps;

  return (
    <section id="how-it-works" className="py-20 lg:py-28 bg-white border-b border-[#E3E8F0]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        
        {/* Section Heading & Subtitle */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center rounded-full bg-[#EAF0FF] px-3.5 py-1 text-xs font-semibold text-[#2457C5] mb-4">
            Step-by-Step Flow
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#17294D]">
            How to get started?
          </h2>
          <p className="mt-4 text-base sm:text-lg text-[#46536A]">
            Enjoy the benefits of a completely transparent, structured and seamless online process.
          </p>

          {/* Tab Selector between Investor and Founder */}
          <div className="mt-8 inline-flex p-1 rounded-xl bg-[#F5F7FB] border border-[#E3E8F0]">
            <button
              type="button"
              onClick={() => setActiveTab("investor")}
              className={`px-6 py-2.5 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                activeTab === "investor"
                  ? "bg-[#2457C5] text-white shadow-xs"
                  : "text-[#46536A] hover:text-[#17294D]"
              }`}
            >
              For Investors
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("founder")}
              className={`px-6 py-2.5 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                activeTab === "founder"
                  ? "bg-[#2457C5] text-white shadow-xs"
                  : "text-[#46536A] hover:text-[#17294D]"
              }`}
            >
              For Startup Founders
            </button>
          </div>
        </div>

        {/* 2-Column Layout matching Reference Image 3 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          
          {/* Left Column: Vertical Stepper with connected blue lines */}
          <div className="lg:col-span-7 space-y-8">
            {currentSteps.map((item, idx) => (
              <div key={item.step} className="relative flex items-start gap-4 sm:gap-6">
                
                {/* Connecting Line between steps */}
                {idx < currentSteps.length - 1 && (
                  <div className="absolute top-10 left-5 -ml-px w-0.5 h-[calc(100%+16px)] bg-[#EAF0FF]" />
                )}

                {/* Step Circle Badge */}
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-bold text-sm z-10 transition-colors ${
                    idx === 0
                      ? "bg-[#2457C5] text-white ring-4 ring-[#EAF0FF]"
                      : "bg-[#F5F7FB] text-[#46536A] border border-[#E3E8F0]"
                  }`}
                >
                  {item.step}
                </div>

                {/* Step Details */}
                <div className="pt-0.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h3 className="text-base sm:text-lg font-bold text-[#17294D]">
                      {item.title}
                    </h3>
                    <span className="text-[11px] font-medium bg-[#EAF0FF] text-[#2457C5] px-2 py-0.5 rounded">
                      {item.badge}
                    </span>
                  </div>
                  <p className="text-sm text-[#46536A] leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Right Column: Recreated Interactive Device Frame (Matches Reference Image 3) */}
          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-sm rounded-[32px] border-8 border-[#17294D] bg-[#F5F7FB] p-6 shadow-2xl relative overflow-hidden">
              
              {/* Phone Speaker Notch */}
              <div className="mx-auto h-4 w-28 rounded-full bg-[#17294D] mb-6" />

              {/* Inside Mobile Card */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#E3E8F0] text-center">
                
                {/* Floating Icon Circle (Matches envelope/icon in reference 3) */}
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#EAF0FF] text-[#2457C5]">
                  <Mail className="h-8 w-8" />
                </div>

                <h4 className="text-lg font-bold text-[#17294D]">
                  {activeTab === "investor" ? "Verify Investor ID" : "Register Startup"}
                </h4>
                <p className="mt-1 text-xs text-[#64718A]">
                  {activeTab === "investor"
                    ? "Verify via official OTP or Corporate Identity"
                    : "Upload company CIN and registration"}
                </p>

                {/* Form Buttons inside preview (Matches Sign up with Google / Email in reference) */}
                <div className="mt-6 space-y-3">
                  <div className="flex items-center justify-center gap-2.5 rounded-lg border border-[#E3E8F0] bg-white py-2.5 px-3 text-xs font-semibold text-[#17294D] shadow-2xs hover:bg-[#F5F7FB]">
                    <svg className="h-4 w-4" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
                    </svg>
                    Continue with Google
                  </div>

                  <div className="relative my-3 text-center">
                    <span className="bg-white px-2 text-[10px] uppercase font-semibold text-[#64718A]">
                      Or
                    </span>
                  </div>

                  <div className="flex items-center justify-center gap-2 rounded-lg border border-[#E3E8F0] bg-[#F5F7FB] py-2.5 px-3 text-xs font-semibold text-[#17294D]">
                    <Mail className="h-4 w-4 text-[#64718A]" />
                    Continue with Work Email
                  </div>
                </div>

                {/* Status indicator */}
                <div className="mt-6 pt-4 border-t border-[#E3E8F0] flex items-center justify-center gap-1.5 text-[11px] text-emerald-600 font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Bank-Grade 256-bit Encryption
                </div>

              </div>

            </div>
          </div>

        </div>

      </div>
    </section>
  );
}

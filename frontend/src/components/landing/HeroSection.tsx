import Link from "next/link";
import Image from "next/image";
import Button from "@/components/ui/Button";
import { ArrowUpRight, CheckCircle2, ShieldCheck } from "lucide-react";

export default function HeroSection() {
  return (
    <section className="relative overflow-hidden bg-white pt-8 pb-16 md:pt-12 md:pb-20 border-b border-[#E3E8F0]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
          {/* Left Column: Headline, Pill, Description & CTAs */}
          <div className="flex flex-col items-start text-left">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#EAF0FF] px-3.5 py-1 text-xs font-semibold text-[#2457C5] mb-5">
              <span className="flex h-2 w-2 rounded-full bg-[#2457C5]" />
              Smart Crowdfunding & Deal Syndication Platform
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[52px] font-bold tracking-tight text-[#17294D] leading-[1.15]">
              Bridging the trust gap between <span className="text-[#2457C5]">Startups</span> and{" "}
              <span className="text-[#2457C5]">Angel Investors</span>
            </h1>

            <p className="mt-5 text-base sm:text-lg text-[#46536A] leading-relaxed max-w-xl">
              Traditional early-stage fundraising lacks verification, transparency, and accessible
              ticket sizes. GrowMore provides structured startup profiles, verified identity
              onboarding, and simulated commitment tracking in one secure ecosystem.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link href="/signup?role=startup">
                <Button
                  size="lg"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm flex items-center gap-2"
                >
                  Raise Funding
                  <ArrowUpRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/signup?role=investor">
                <Button
                  size="lg"
                  variant="outline"
                  className="border-[#E3E8F0] text-[#17294D] hover:bg-[#F5F7FB]"
                >
                  Join as Investor
                </Button>
              </Link>
            </div>
          </div>

          {/* Right Column: Editorial Hero Photograph & Verified Workflow Overview */}
          <div className="w-full max-w-xl mx-auto lg:max-w-none">
            <div className="rounded-2xl bg-white border border-[#E3E8F0] p-4 sm:p-5 shadow-xl shadow-slate-100/70">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E3E8F0]">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#2457C5]" />
                  <span className="text-xs font-semibold text-[#17294D]">
                    Platform Verification & Simulation Architecture
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2457C5] bg-[#EAF0FF] px-2.5 py-0.5 rounded-full border border-[#2457C5]/20">
                  Simulated AIF Flow
                </span>
              </div>

              <div className="relative h-[300px] md:h-[360px] w-full overflow-hidden rounded-xl border border-[#E3E8F0] bg-slate-100">
                <Image
                  src="https://images.unsplash.com/photo-1573496357865-c4c50f4b51f3?auto=format&fit=crop&w=1200&q=80"
                  alt="Software engineer working on a laptop in a bright modern workspace"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 560px"
                  className="object-cover object-top"
                />
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-xl bg-[#F5F7FB] border border-[#E3E8F0] p-3">
                  <div className="flex items-center gap-1.5 font-semibold text-[#17294D]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    Entity Screening
                  </div>
                  <p className="mt-1 text-[11px] text-[#64718A]">
                    CIN, LLPIN, and PAN checks during startup onboarding.
                  </p>
                </div>
                <div className="rounded-xl bg-[#F5F7FB] border border-[#E3E8F0] p-3">
                  <div className="flex items-center gap-1.5 font-semibold text-[#17294D]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    Role Dashboards
                  </div>
                  <p className="mt-1 text-[11px] text-[#64718A]">
                    Dedicated workspaces for founders, investors, and admins.
                  </p>
                </div>
                <div className="rounded-xl bg-[#F5F7FB] border border-[#E3E8F0] p-3">
                  <div className="flex items-center gap-1.5 font-semibold text-[#17294D]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    Transparent Terms
                  </div>
                  <p className="mt-1 text-[11px] text-[#64718A]">
                    Upfront equity targets and simulated AIF commitment records.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

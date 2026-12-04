import Link from "next/link";
import Button from "@/components/ui/Button";
import { ArrowUpRight } from "lucide-react";

export default function FinalCTA() {
  return (
    <section className="py-20 lg:py-28 bg-[#17294D] text-white relative overflow-hidden">
      {/* Background Graphic Grid */}
      <div className="absolute inset-0 opacity-5 bg-[radial-gradient(#FFFFFF_1px,transparent_1px)] [background-size:20px_20px]" />

      <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center">
        
        {/* Pill */}
        <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold text-[#EAF0FF] mb-6 backdrop-blur-xs border border-white/15">
          <span className="flex h-2 w-2 rounded-full bg-[#2457C5]" />
          Join India's Next Generation of Backers & Builders
        </div>

        {/* Heading */}
        <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-tight">
          Your Next Opportunity Starts Here.
        </h2>

        {/* Description */}
        <p className="mt-6 text-base sm:text-lg text-[#EAF0FF]/80 max-w-2xl mx-auto leading-relaxed">
          Whether you're building India's next breakthrough venture or discovering high-potential early-stage opportunities, GrowMore provides the transparent foundation you need.
        </p>

        {/* CTAs */}
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <Link href="/signup?role=investor">
            <Button
              size="lg"
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-2 shadow-lg"
            >
              Explore Startups as Investor
              <ArrowUpRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link href="/signup?role=startup">
            <Button
              size="lg"
              variant="outline"
              className="bg-transparent text-white border-white/20 hover:bg-white/10 hover:text-white"
            >
              Raise Funding as Founder
            </Button>
          </Link>
        </div>

        {/* Bottom meta */}
        <p className="mt-8 text-xs text-slate-400">
          Takes less than 3 minutes to set up your profile · Free to explore
        </p>

      </div>
    </section>
  );
}

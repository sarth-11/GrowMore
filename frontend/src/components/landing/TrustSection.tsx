import { ShieldCheck, FileCheck, Lock, UserCheck, AlertCircle } from "lucide-react";

export default function TrustSection() {
  const trustPillars = [
    {
      title: "Document Verification",
      desc: "All participating companies submit corporate registration (CIN), operational proof, and founding team profiles for administrative review before listing.",
      icon: <FileCheck className="h-6 w-6 text-[#2457C5]" />,
    },
    {
      title: "Investor Accreditation",
      desc: "Investor identity and submitted documents undergo strict administrative review before commitment permissions are activated.",
      icon: <UserCheck className="h-6 w-6 text-[#2457C5]" />,
    },
    {
      title: "Simulated Allocation Logic",
      desc: "Indicative equity computations, over-subscription rules, and allocation simulations operate with complete numerical clarity.",
      icon: <Lock className="h-6 w-6 text-[#2457C5]" />,
    },
    {
      title: "Zero Hidden Charges",
      desc: "Founders and investors receive upfront breakdown of all terms, campaign fees, and minimum ticket thresholds without hidden clauses.",
      icon: <ShieldCheck className="h-6 w-6 text-[#2457C5]" />,
    },
  ];

  return (
    <section id="trust" className="py-20 lg:py-28 bg-white border-b border-[#E3E8F0]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center rounded-full bg-[#EAF0FF] px-3.5 py-1 text-xs font-semibold text-[#2457C5] mb-4">
            Security & Due Diligence
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#17294D]">
            Built with transparency at every stage
          </h2>
          <p className="mt-4 text-base sm:text-lg text-[#46536A]">
            We bridge the information gap between emerging Indian startups and early-stage angel backers through systematic verification.
          </p>
        </div>

        {/* 4 Pillars Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {trustPillars.map((pillar) => (
            <div
              key={pillar.title}
              className="rounded-2xl bg-[#F5F7FB] border border-[#E3E8F0] p-6 text-left flex flex-col justify-between"
            >
              <div>
                <div className="h-12 w-12 rounded-xl bg-white border border-[#E3E8F0] flex items-center justify-center mb-5 shadow-2xs">
                  {pillar.icon}
                </div>
                <h3 className="text-lg font-bold text-[#17294D] mb-2">
                  {pillar.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#46536A] leading-relaxed">
                  {pillar.desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Regulatory & Risk Transparency Banner */}
        <div className="mt-14 rounded-2xl bg-[#F5F7FB] border border-[#E3E8F0] p-6 sm:p-8 flex flex-col sm:flex-row items-start gap-4">
          <div className="p-2 rounded-lg bg-amber-50 text-amber-700 shrink-0 border border-amber-200">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[#17294D]">
              Regulatory Disclosure & Risk Notice
            </h4>
            <p className="mt-1 text-xs text-[#46536A] leading-relaxed">
              GrowMore is an early-stage startup discovery, deal syndication workflow, and investment commitment simulation portal. The platform does not guarantee financial returns, nor does it act as a stock exchange. Early-stage equity investments carry inherent market risks. All listings undergo administrative verification before publication.
            </p>
          </div>
        </div>

      </div>
    </section>
  );
}

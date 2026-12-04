export default function WhyGrowMore() {
  const features = [
    {
      title: "Upfront Risk Transparency, Not Hidden Disclaimers",
      desc: "Most platforms bury risk warnings in fine print. On GrowMore, founders can complete a structured risk assessment that displays a clear Low, Medium, or High risk tier right on the campaign card—so investors evaluate potential with eyes wide open.",
    },
    {
      title: "Fund Specific Products, Not Just a Company Name",
      desc: "One startup can run multiple independent campaigns—each with its own product, pitch story, funding goal, equity offer, and deadline. Founders raise capital for exact milestones, and investors back the specific product they believe in.",
    },
    {
      title: "Built for Both Individuals & Corporate/HUF Capital",
      desc: "Whether you are an individual angel or an Authorized Signatory investing on behalf of a Private Limited company, LLP, or HUF, onboarding adapts to your legal entity without forcing you through clunky, generic forms.",
    },
    {
      title: "Zero Noise, Straight to Traction",
      desc: "Every startup profile puts real fundamentals upfront—incorporation details, monthly revenue, traction summary, and downloadable pitch decks—so you spend less time chasing PDFs and more time making decisions.",
    },
  ];

  return (
    <section id="why-growmore" className="py-20 lg:py-28 bg-[#F5F7FB]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
        
        {/* Pill Badge matching reference exactly */}
        <div className="inline-flex items-center rounded-full bg-[#EAF0FF] px-3.5 py-1 text-xs font-semibold text-[#2457C5] mb-4">
          Key Features
        </div>

        {/* Heading */}
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#17294D]">
          Why Choose GrowMore?
        </h2>

        {/* Subtitle */}
        <p className="mt-4 text-base sm:text-lg text-[#46536A] max-w-2xl mx-auto">
          Our platform combines transparent analytics with founder support to provide comprehensive startup assessments.
        </p>

        {/* Features Cards Grid */}
        <div className="mt-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 text-left">
          {features.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl bg-white border border-[#E3E8F0] p-6 sm:p-7 shadow-2xs hover:shadow-md transition-shadow flex flex-col justify-start"
            >
              <h3 className="text-lg sm:text-xl font-bold text-[#17294D] mb-3 leading-snug">
                {item.title}
              </h3>
              <p className="text-sm text-[#46536A] leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>

        {/* Dual Role Value Proposition */}
        <div className="mt-16 grid grid-cols-1 md:grid-cols-2 gap-8 text-left">
          <div className="bg-white rounded-2xl p-8 border border-[#E3E8F0] shadow-2xs">
            <div className="inline-block px-3 py-1 bg-[#EAF0FF] text-[#2457C5] text-xs font-semibold rounded-md mb-4">
              For Founders
            </div>
            <h4 className="text-xl font-bold text-[#17294D] mb-3">
              Raise capital from verified angel investors
            </h4>
            <ul className="space-y-2.5 text-sm text-[#46536A]">
              <li className="flex items-start gap-2">
                <span className="text-[#2457C5] font-bold">✓</span>
                Create structured campaigns with transparent valuation parameters
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#2457C5] font-bold">✓</span>
                Submit pitch decks, company financials and compliance docs for review
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#2457C5] font-bold">✓</span>
                Track commitments in real-time with simulated allocation management
              </li>
            </ul>
          </div>

          <div className="bg-white rounded-2xl p-8 border border-[#E3E8F0] shadow-2xs">
            <div className="inline-block px-3 py-1 bg-[#EAF0FF] text-[#2457C5] text-xs font-semibold rounded-md mb-4">
              For Investors
            </div>
            <h4 className="text-xl font-bold text-[#17294D] mb-3">
              Access high-potential Indian early-stage ventures
            </h4>
            <ul className="space-y-2.5 text-sm text-[#46536A]">
              <li className="flex items-start gap-2">
                <span className="text-[#2457C5] font-bold">✓</span>
                Review pre-screened startup campaigns verified by platform administrators
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#2457C5] font-bold">✓</span>
                Analyze indicative equity, target valuations, and milestone timelines
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#2457C5] font-bold">✓</span>
                Submit intended investment commitments with clean digital workflow
              </li>
            </ul>
          </div>
        </div>

      </div>
    </section>
  );
}

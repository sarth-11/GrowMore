import HeroSection from "@/components/landing/HeroSection";
import WhyGrowMore from "@/components/landing/WhyGrowMore";
import HowItWorks from "@/components/landing/HowItWorks";
import FeaturedStartups from "@/components/landing/FeaturedStartups";
import TrustSection from "@/components/landing/TrustSection";
import FinalCTA from "@/components/landing/FinalCTA";
import Footer from "@/components/landing/Footer";

export default function HomePage() {
  return (
    <div className="flex flex-col min-h-screen bg-white">
      {/* 1. Hero Section matching Reference 1 (VentureWise screen + layout) */}
      <HeroSection />

      {/* 2. Value Proposition & Features matching Reference 2 */}
      <WhyGrowMore />

      {/* 3. Step-by-Step Flow & Device Interface matching Reference 3 */}
      <HowItWorks />

      {/* 4. Live / Featured Startup Campaigns */}
      <FeaturedStartups />

      {/* 5. Trust, Diligence & Verification */}
      <TrustSection />

      {/* 6. Final Call to Action */}
      <FinalCTA />

      {/* 7. Footer */}
      <Footer />
    </div>
  );
}

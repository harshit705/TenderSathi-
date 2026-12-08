"use client";

import React, { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import LandingLayout from "./landing/LandingLayout";
import LandingNavbar from "./landing/Navbar";
import LiveIngestTicker from "./landing/LiveIngestTicker";
import HeroSection from "./landing/HeroSection";
import SocialProof from "./landing/SocialProof";
import PlatformDemo from "./landing/PlatformDemo";
import TenderFeed from "./landing/TenderFeed";
import HowItWorks from "./landing/HowItWorks";
import FeaturesGrid from "./landing/FeaturesGrid";
import StateCoverage from "./landing/StateCoverage";
import SecuritySection from "./landing/SecuritySection";
import Testimonials from "./landing/Testimonials";
import PricingSection from "./landing/PricingSection";
import FaqSection from "./landing/FaqSection";
import CtaSection from "./landing/CtaSection";
import Footer from "./landing/Footer";
import { Lang } from "@/lib/landingTranslations";

interface LandingPageProps {
  onLogin: () => void;
  onSignup: () => void;
}

export default function LandingPage({ onLogin, onSignup }: LandingPageProps) {
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [lang, setLang] = useState<Lang>("en");

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  const handleRequestDemo = () => {
    triggerToast("Demo request registered! A TenderSathi account executive will contact you shortly.");
  };

  return (
    <LandingLayout>

      {/* Toast Notification Widget */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#1A1A1A] text-white text-xs px-4 py-3 rounded-lg shadow-2xl border border-[#2A2A2A] flex items-center gap-2.5 transition-all duration-300">
          <CheckCircle2 className="w-4 h-4 text-[#F7921A] shrink-0" />
          <span className="font-extrabold">{toastMessage}</span>
        </div>
      )}

      {/* 1. Live ingest ticker */}
      <LiveIngestTicker />

      {/* 2. Navbar */}
      <LandingNavbar onLogin={onLogin} onSignup={onSignup} lang={lang} setLang={setLang} />

      {/* 3. Hero Section */}
      <HeroSection onStartFree={onSignup} onRequestDemo={handleRequestDemo} lang={lang} />

      {/* 4. Trust Strip (sourced directly from) */}
      <SocialProof lang={lang} />

      {/* 5. Platform Demo (interactive tabbed product tour) */}
      <PlatformDemo lang={lang} />

      {/* 6. Latest Tenders (live feed) */}
      <TenderFeed onStartFree={onSignup} lang={lang} />

      {/* 7. Workflow */}
      <HowItWorks lang={lang} />

      {/* 8. Capabilities */}
      <FeaturesGrid lang={lang} />

      {/* 9. Coverage */}
      <StateCoverage lang={lang} />

      {/* 10. Security & Compliance */}
      <SecuritySection lang={lang} />

      {/* 11. Testimonials */}
      <Testimonials />

      {/* 12. Pricing */}
      <PricingSection onStartFree={onSignup} onRequestDemo={handleRequestDemo} lang={lang} />

      {/* 13. FAQ */}
      <FaqSection lang={lang} />

      {/* 14. CTA */}
      <CtaSection onStartFree={onSignup} onRequestDemo={handleRequestDemo} lang={lang} />

      {/* 15. Footer */}
      <div id="footer">
        <Footer />
      </div>

    </LandingLayout>
  );
}

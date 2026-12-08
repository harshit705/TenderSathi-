"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus } from "lucide-react";
import { Lang, t } from "@/lib/landingTranslations";

const FAQ_ITEMS = [
  {
    question: "How is the match score calculated?",
    answer: "We read the eligibility clauses out of the NIT — average annual turnover, similar-works thresholds, registration and local-presence requirements — and compare each one against the profile and documents you have registered. The score is the weighted share of clauses you clear, and every component is shown so you can see exactly what drives it.",
  },
  {
    question: "Which portals and repositories are covered?",
    answer: "CPPP and GeM at the centre, plus 32 state and municipal portals including Maharashtra PWD, MMRDA, CIDCO, Rajasthan PHED and WRD, Gujarat GETCO and GWSSB, UP-PWD, UPSIDC, KPWD, DMRC, CPWD and DJB. New portals are added on request for enterprise accounts.",
  },
  {
    question: "Do you handle joint-venture bids?",
    answer: "Yes. Combined turnover, lead-partner shares and state-registration requirements are evaluated across all JV members. Where a clause fails on your own profile but a partner would clear it, the advisory flags it as a JV opportunity rather than a disqualification.",
  },
  {
    question: "How is our compliance data protected?",
    answer: "Documents are encrypted with AES-256 at rest and in transit, access is role-scoped to client, analyst and administrator, and every read or change is written to an append-only audit log. Infrastructure is aligned to ISO 27001 controls.",
  },
  {
    question: "How long does onboarding take?",
    answer: "Most teams are live the same day. You register your company profile — turnover, works history, registrations — upload the standing documents once, and the index starts scoring bids against them on the next four-hour sync.",
  },
];

export default function FaqSection({ lang }: { lang: Lang }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggleIndex = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <section id="faq" className="w-full bg-white py-16 md:py-24">
      <div className="max-w-7xl mx-auto px-6 md:px-8 grid grid-cols-1 lg:grid-cols-[0.7fr_1.3fr] gap-14 lg:gap-[72px] items-start">
        <div>
          <div className="font-space-mono text-[10px] tracking-[0.2em] uppercase text-[#F7921A] mb-4.5">Questions</div>
          <h2 className="font-syne font-bold text-3xl md:text-4xl leading-[1.15] tracking-tight text-[#0C0C0C]">
            {t("faq_h2", lang)}
          </h2>
        </div>

        <div className="border-t border-[#E0E0E0]">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={idx} className="border-b border-[#E0E0E0]">
                <button
                  onClick={() => toggleIndex(idx)}
                  className="w-full flex justify-between items-center gap-6 py-6 cursor-pointer text-left font-dm-sans text-[17px] font-semibold text-[#0C0C0C]"
                >
                  {item.question}
                  <span
                    className="font-space-mono text-lg text-[#F7921A] shrink-0 transition-transform"
                    style={{ transform: isOpen ? "rotate(45deg)" : "rotate(0deg)" }}
                  >
                    <Plus className="w-4.5 h-4.5" />
                  </span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: "easeInOut" }}
                      className="overflow-hidden"
                    >
                      <p className="text-[15px] leading-relaxed text-[#666666] pb-6.5 pr-15 max-w-2xl">{item.answer}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

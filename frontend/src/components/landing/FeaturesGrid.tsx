"use client";

import React from "react";
import { Lang, t } from "@/lib/landingTranslations";

const CAPABILITIES = [
  { num: "01", title: "Tender matching", desc: "Your turnover, works history and JV covenants are checked against every live bid clause the moment it is indexed." },
  { num: "02", title: "Document intelligence", desc: "A 200-page NIT becomes a one-page checklist. Solvency, GST and MSME terms surfaced in minutes, not days." },
  { num: "03", title: "Bid health score", desc: "One number for whether you qualify, and a plain list of what is missing before you commit an estimating team." },
  { num: "04", title: "Opportunity ranking", desc: "Pipelines ordered by fit, geography and margin benchmark, so the best bids reach your desk first." },
  { num: "05", title: "Competitor history", desc: "Award records, win ratios and alliance patterns for the firms you bid against, drawn from published results." },
  { num: "06", title: "Deadline tracking", desc: "Pre-bid queries, guarantee dates, technical openings and validity windows, with alerts by email, SMS and WhatsApp." },
];

export default function FeaturesGrid({ lang }: { lang: Lang }) {
  return (
    <section id="capabilities" className="w-full bg-white py-16 md:py-24">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <div className="max-w-2xl mb-14">
          <div className="font-space-mono text-[10px] tracking-[0.2em] uppercase text-[#F7921A] mb-4.5">Capabilities</div>
          <h2 className="font-syne font-bold text-3xl md:text-[42px] leading-[1.12] tracking-tight text-[#0C0C0C] mb-4">
            {t("cap_h2", lang)}
          </h2>
          <p className="font-dm-sans text-base md:text-lg leading-relaxed text-[#666666]">
            {t("cap_sub", lang)}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-[#E0E0E0] border border-[#E0E0E0]">
          {CAPABILITIES.map((c) => (
            <div key={c.num} className="bg-white p-5 md:p-9 hover:bg-[#FAFAFA] transition-colors">
              <div className="font-space-mono text-[11px] tracking-[0.18em] text-[#F7921A] mb-5.5">{c.num}</div>
              <h3 className="font-syne font-semibold text-xl text-[#0C0C0C] mb-3">{c.title}</h3>
              <p className="text-[15px] leading-relaxed text-[#666666]">{c.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

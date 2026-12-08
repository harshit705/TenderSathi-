"use client";

import React from "react";
import { Lang, t } from "@/lib/landingTranslations";

const STEPS = [
  { id: "01", title: "Ingest", desc: "CPPP, GeM and 34 state portals crawled every four hours." },
  { id: "02", title: "Parse", desc: "Turnover, experience and deposit clauses read out of the NIT." },
  { id: "03", title: "Qualify", desc: "Compatibility scored against your registered profile." },
  { id: "04", title: "Assemble", desc: "Solvency, MSME and works records pulled from the vault." },
  { id: "05", title: "Submit", desc: "Dossier checked for completeness before it leaves your desk." },
  { id: "06", title: "Monitor", desc: "Corrigendums, openings and award notices tracked to close." },
];

export default function HowItWorks({ lang }: { lang: Lang }) {
  return (
    <section id="workflow" className="w-full bg-[#0C0C0C] py-16 md:py-24 border-b border-[#2A2A2A]">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-6 md:gap-12 mb-10 md:mb-12">
          <h2 className="font-syne font-bold text-2xl md:text-4xl leading-[1.15] tracking-tight text-white max-w-xl">
            {t("flow_h2", lang)}
          </h2>
          <p className="font-dm-sans text-base leading-relaxed text-[#999999] max-w-md">
            {t("flow_sub", lang)}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-0 border-t-2 border-white">
          {STEPS.map((step, idx) => (
            <div
              key={step.id}
              className={`pt-6.5 pr-5.5 ${idx < STEPS.length - 1 ? "md:border-r border-[#2A2A2A]" : ""} ${idx === 0 ? "pl-0" : "pl-5.5 md:pl-5.5"}`}
            >
              <div className="font-space-mono text-[10px] tracking-[0.16em] text-[#F7921A] mb-3">{step.id}</div>
              <div className="font-syne font-semibold text-base text-white mb-2">{step.title}</div>
              <p className="text-[13px] leading-relaxed text-[#999999]">{step.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

"use client";

import React from "react";
import { Lang, t } from "@/lib/landingTranslations";

const JURISDICTIONS = [
  { name: "Maharashtra", portals: "PWD · MMRDA · CIDCO", indexed: "4,592", status: "SYNCED" },
  { name: "Gujarat", portals: "GETCO · GWSSB · R&B", indexed: "3,482", status: "SYNCED" },
  { name: "Uttar Pradesh", portals: "UP-PWD · UPSIDC", indexed: "2,750", status: "SYNCED" },
  { name: "Karnataka", portals: "KPWD · BESCOM · BDA", indexed: "2,420", status: "SYNCED" },
  { name: "Rajasthan", portals: "PHED · WRD · JDA", indexed: "2,120", status: "SYNCING" },
  { name: "Delhi", portals: "DMRC · CPWD · DJB", indexed: "1,890", status: "SYNCED" },
  { name: "Central", portals: "CPPP · GeM · NHAI", indexed: "9,228", status: "SYNCED" },
];

export default function StateCoverage({ lang }: { lang: Lang }) {
  return (
    <section id="coverage" className="w-full bg-[#F2F2F2] py-16 md:py-24 border-t border-b border-[#E0E0E0]">
      <div className="max-w-7xl mx-auto px-4 md:px-8 grid grid-cols-1 lg:grid-cols-[0.85fr_1.15fr] gap-10 lg:gap-[72px] items-start">
        <div>
          <div className="font-space-mono text-[10px] tracking-[0.2em] uppercase text-[#F7921A] mb-4.5">National coverage</div>
          <h2 className="font-syne font-bold text-3xl md:text-4xl leading-[1.12] tracking-tight text-[#0C0C0C] mb-4.5">
            {t("cov_h2", lang)}
          </h2>
          <p className="font-dm-sans text-base leading-relaxed text-[#666666] mb-8">
            {t("cov_sub", lang)}
          </p>
          <div className="flex flex-col gap-3.5 border-t border-[#CCCCCC] pt-6">
            <div className="flex justify-between items-baseline">
              <span className="text-sm text-[#666666]">States and union territories</span>
              <span className="font-syne font-bold text-xl text-[#0C0C0C]">28</span>
            </div>
            <div className="flex justify-between items-baseline">
              <span className="text-sm text-[#666666]">Central departments</span>
              <span className="font-syne font-bold text-xl text-[#0C0C0C]">11</span>
            </div>
            <div className="flex justify-between items-baseline">
              <span className="text-sm text-[#666666]">Median index latency</span>
              <span className="font-syne font-bold text-xl text-[#0C0C0C]">38 min</span>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#CCCCCC]">
          <div className="bg-white min-w-[480px]">
          <div className="grid grid-cols-[1.1fr_1.4fr_0.8fr_0.7fr] gap-4 px-5 py-3.5 border-b border-[#E0E0E0] bg-[#FAFAFA] font-space-mono text-[9px] tracking-[0.16em] uppercase text-[#999999]">
            <span>Jurisdiction</span>
            <span>Portals</span>
            <span>Indexed</span>
            <span>Status</span>
          </div>
          {JURISDICTIONS.map((j, idx) => (
            <div
              key={j.name}
              className={`grid grid-cols-[1.1fr_1.4fr_0.8fr_0.7fr] gap-4 px-5 py-4 items-center ${idx < JURISDICTIONS.length - 1 ? "border-b border-[#E0E0E0]" : ""} ${idx === JURISDICTIONS.length - 1 ? "bg-[#FAFAFA]" : ""}`}
            >
              <span className="text-sm font-semibold text-[#0C0C0C]">{j.name}</span>
              <span className="font-space-mono text-[11px] text-[#666666]">{j.portals}</span>
              <span className="text-[13px] text-[#2D2D2D]">{j.indexed}</span>
              <span className={`font-space-mono text-[10px] ${j.status === "SYNCED" ? "text-[#22C55E]" : "text-[#F7921A]"}`}>{j.status}</span>
            </div>
          ))}
          </div>
        </div>
      </div>
    </section>
  );
}

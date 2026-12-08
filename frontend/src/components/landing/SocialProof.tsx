"use client";

import React from "react";
import { Lang, t } from "@/lib/landingTranslations";

const PORTALS = ["CPPP", "GeM", "MAHA E-PROC", "RAJASTHAN E-PROC", "GUJARAT E-PROC", "UP ELECTRONICS", "+29 STATE PORTALS"];

export default function SocialProof({ lang }: { lang: Lang }) {
  return (
    <div className="w-full bg-[#0C0C0C] border-t border-[#2A2A2A]">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-6 flex items-center gap-6 flex-wrap justify-between">
        <span className="font-space-mono text-[10px] tracking-[0.2em] uppercase text-[#666666]">
          {t("trust_label", lang)}
        </span>
        <div className="flex gap-9 flex-wrap font-syne font-semibold text-sm tracking-[0.08em] text-[#CCCCCC]">
          {PORTALS.map((p) => (
            <span key={p}>{p}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

"use client";

import React from "react";
import { Lang, t } from "@/lib/landingTranslations";

interface CtaSectionProps {
  onStartFree: () => void;
  onRequestDemo: () => void;
  lang: Lang;
}

export default function CtaSection({ onStartFree, onRequestDemo, lang }: CtaSectionProps) {
  return (
    <section className="w-full bg-[#0C0C0C] py-20 md:py-28 text-center">
      <div className="max-w-3xl mx-auto px-6">
        <div className="font-space-mono text-[11px] tracking-[0.2em] uppercase text-[#F7921A] mb-6.5">✦ Start today</div>
        <h2 className="font-syne font-bold text-4xl md:text-[52px] leading-[1.1] tracking-tight text-white mb-2.5">
          {t("cta_h2", lang)}
        </h2>
        <p className="font-instrument-serif italic text-4xl md:text-[52px] leading-[1.1] text-[#F7921A] mb-6.5">
          {t("cta_h2b", lang)}
        </p>
        <p className="font-dm-sans text-lg leading-relaxed text-[#999999] max-w-xl mx-auto mb-10">
          {t("cta_sub", lang)}
        </p>
        <div className="flex gap-3.5 justify-center flex-wrap">
          <button
            onClick={onStartFree}
            className="font-dm-sans text-[15px] font-semibold bg-[#F7921A] hover:bg-[#D4780E] text-[#0C0C0C] px-8.5 py-4.5 rounded transition-colors cursor-pointer"
          >
            {t("hero_cta1", lang)}
          </button>
          <button
            onClick={onRequestDemo}
            className="font-dm-sans text-[15px] font-semibold border border-[#2A2A2A] hover:border-[#F7921A] hover:text-[#F7921A] text-white px-8.5 py-4.5 rounded transition-colors cursor-pointer"
          >
            Book a demo
          </button>
        </div>
      </div>
    </section>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import { fetchAnalytics } from "../../lib/api";
import { Lang, t } from "@/lib/landingTranslations";

interface HeroSectionProps {
  onStartFree: () => void;
  onRequestDemo: () => void;
  lang: Lang;
}

function formatValueIndexed(totalValueInr: number): string {
  if (!totalValueInr) return "₹0 Cr";
  const cr = totalValueInr / 10000000;
  if (cr >= 100000) return `₹${(cr / 100000).toFixed(1)}L Cr`;
  return `₹${Math.round(cr).toLocaleString("en-IN")} Cr`;
}

export default function HeroSection({ onStartFree, lang }: HeroSectionProps) {
  const TENDERS_FLOOR = 2500;
  const [targets, setTargets] = useState({ tenders: 0, portals: 0, valueInr: 0 });
  const [display, setDisplay] = useState({ tenders: TENDERS_FLOOR, portals: 0, valueInr: 0 });

  useEffect(() => {
    fetchAnalytics()
      .then((stats) => {
        if (stats?.overall) {
          setTargets({
            tenders: stats.overall.total_records || 0,
            portals: stats.overall.unique_departments || 0,
            valueInr: stats.overall.total_value_inr || 0,
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const startValues = {
      tenders: Math.min(TENDERS_FLOOR, targets.tenders || TENDERS_FLOOR),
      portals: 0,
      valueInr: 0,
    };
    const start = performance.now();
    const dur = 1800;
    let rafId: number;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay({
        tenders: Math.round(startValues.tenders + (targets.tenders - startValues.tenders) * eased),
        portals: Math.round(startValues.portals + (targets.portals - startValues.portals) * eased),
        valueInr: startValues.valueInr + (targets.valueInr - startValues.valueInr) * eased,
      });
      if (p < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [targets]);

  return (
    <section id="top" className="bg-[#0C0C0C] text-white pt-16 md:pt-24 relative">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-10 lg:gap-16 items-end pb-14 md:pb-[72px]">
          <div>
            <div className="flex items-center gap-3.5 mb-8">
              <span className="h-px w-10 bg-[#F7921A]" />
              <span className="font-space-mono text-[11px] tracking-[0.2em] uppercase text-[#F7921A]">
                Tenders | AI | Compliance | Bids
              </span>
            </div>
            <h1 className="font-syne font-bold text-[36px] sm:text-5xl md:text-[68px] leading-[1.05] tracking-tight text-white mb-2">
              {t("hero_h1", lang)}
            </h1>
            <p className="font-instrument-serif italic text-[36px] sm:text-5xl md:text-[68px] leading-[1.05] text-[#F7921A] mb-7">
              {t("hero_h1b", lang)}
            </p>
            <p className="font-dm-sans text-lg leading-relaxed text-[#999999] max-w-xl mb-10">
              {t("hero_sub", lang)}
            </p>
            <div className="flex gap-3.5 flex-wrap">
              <button
                onClick={onStartFree}
                className="font-dm-sans text-[15px] font-semibold bg-[#F7921A] hover:bg-[#D4780E] text-[#0C0C0C] px-7.5 py-4 rounded transition-colors cursor-pointer"
              >
                {t("hero_cta1", lang)}
              </button>
              <a
                href="#platform"
                className="font-dm-sans text-[15px] font-semibold border border-[#2A2A2A] hover:border-[#F7921A] hover:text-[#F7921A] text-white px-7.5 py-4 rounded transition-colors"
              >
                {t("hero_cta2", lang)}
              </a>
            </div>
          </div>

          <div className="border border-[#2A2A2A] bg-[#1A1A1A] rounded-lg p-7">
            <div className="font-space-mono text-[10px] tracking-[0.2em] uppercase text-[#666666] mb-5">
              Index status — live
            </div>
            <div className="flex flex-col">
              <div className="flex items-baseline justify-between py-3.5 border-b border-[#2A2A2A]">
                <span className="text-[13px] text-[#999999]">Active tenders</span>
                <span className="font-syne font-bold text-[26px] text-white">{display.tenders.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex items-baseline justify-between py-3.5 border-b border-[#2A2A2A]">
                <span className="text-[13px] text-[#999999]">Portals synced</span>
                <span className="font-syne font-bold text-[26px] text-white">{display.portals}</span>
              </div>
              <div className="flex items-baseline justify-between py-3.5 border-b border-[#2A2A2A]">
                <span className="text-[13px] text-[#999999]">Value indexed</span>
                <span className="font-syne font-bold text-[26px] text-white">{formatValueIndexed(display.valueInr)}</span>
              </div>
              <div className="flex items-baseline justify-between py-3.5">
                <span className="text-[13px] text-[#999999]">Sync interval</span>
                <span className="font-syne font-bold text-[26px] text-[#F7921A]">4 hrs</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

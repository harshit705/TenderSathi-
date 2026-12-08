"use client";

import React from "react";

const TICKER_ITEMS = [
  <>CPPP <span className="text-[#F7921A]">128</span> notices ingested</>,
  <>Maharashtra PWD <span className="text-[#F7921A]">42</span> civil tenders</>,
  <>PHED Rajasthan corrigendum published</>,
  <>GeM <span className="text-[#F7921A]">311</span> supply bids</>,
  <>DMRC track works ₹128.5 Cr</>,
  <>Gujarat GETCO integrity check passed</>,
];

export default function LiveIngestTicker() {
  return (
    <div className="w-full bg-[#0C0C0C] border-b border-[#2A2A2A] overflow-hidden h-[34px] flex items-center font-space-mono">
      <div className="flex-none flex items-center gap-2 px-4.5 h-full border-r border-[#2A2A2A] bg-[#111111]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />
        <span className="text-[10px] tracking-[0.2em] uppercase text-[#999999]">Live ingest</span>
      </div>
      <div className="flex-1 overflow-hidden relative">
        <div className="flex w-max animate-[tickerRun_48s_linear_infinite]">
          {[0, 1].map((rep) => (
            <div key={rep} className="flex gap-11 pl-11 text-[10px] tracking-[0.12em] uppercase text-[#666666] whitespace-nowrap">
              {TICKER_ITEMS.map((item, idx) => (
                <span key={idx}>{item}</span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <style>{`
        @keyframes tickerRun {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  );
}

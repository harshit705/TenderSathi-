"use client";

import React from "react";

export default function Footer() {
  return (
    <footer className="w-full bg-[#0C0C0C] text-white border-t border-[#2A2A2A] pt-16 md:pt-[72px] pb-8 px-6 md:px-8">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-14 pb-14 border-b border-[#2A2A2A]">
        <div>
          <div className="flex items-center gap-3 mb-5">
            <span className="w-[34px] h-[34px] border border-[#F7921A] flex items-center justify-center text-[#F7921A] text-[15px]">✦</span>
            <span className="flex flex-col gap-0.5">
              <span className="font-syne font-bold text-[17px] text-white">
                Tender<span className="text-[#F7921A]">Sathi</span>
              </span>
              <span className="font-noto-devanagari text-[9px] tracking-[0.18em] text-[#666666]">टेंडर साथी</span>
            </span>
          </div>
          <p className="text-sm leading-relaxed text-[#666666] max-w-xs mb-6">
            Procurement intelligence for Indian government contracting. Crawled at source, parsed by machine, auditable end to end.
          </p>
          <div className="flex items-center gap-2 font-space-mono text-[10px] tracking-[0.14em] uppercase text-[#666666]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
            All systems operational
          </div>
        </div>

        <div>
          <div className="font-space-mono text-[10px] tracking-[0.18em] uppercase text-white mb-4.5">Platform</div>
          <div className="flex flex-col gap-2.5 text-sm text-[#999999]">
            <a href="#platform" className="hover:text-white transition-colors">Tender search</a>
            <a href="#platform" className="hover:text-white transition-colors">AI matching</a>
            <a href="#coverage" className="hover:text-white transition-colors">Portal coverage</a>
            <a href="#workflow" className="hover:text-white transition-colors">Workflow</a>
          </div>
        </div>

        <div>
          <div className="font-space-mono text-[10px] tracking-[0.18em] uppercase text-white mb-4.5">Company</div>
          <div className="flex flex-col gap-2.5 text-sm text-[#999999]">
            <a href="#top" className="hover:text-white transition-colors">About</a>
            <a href="#top" className="hover:text-white transition-colors">Careers</a>
            <a href="#faq" className="hover:text-white transition-colors">Support</a>
            <a href="#top" className="hover:text-white transition-colors">Contact sales</a>
          </div>
        </div>

        <div>
          <div className="font-space-mono text-[10px] tracking-[0.18em] uppercase text-white mb-4.5">Legal</div>
          <div className="flex flex-col gap-2.5 text-sm text-[#999999]">
            <a href="#top" className="hover:text-white transition-colors">Privacy policy</a>
            <a href="#top" className="hover:text-white transition-colors">Terms of use</a>
            <a href="#top" className="hover:text-white transition-colors">SLA</a>
            <a href="#top" className="hover:text-white transition-colors">Cookie settings</a>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto pt-7 flex flex-col sm:flex-row justify-between gap-6 font-space-mono text-[10px] tracking-[0.14em] uppercase text-[#666666]">
        <span>© {new Date().getFullYear()} TenderSathi</span>
        <span>Tenders | AI | Compliance | Bids</span>
      </div>
    </footer>
  );
}

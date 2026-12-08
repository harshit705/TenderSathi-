"use client";

import React, { useState } from "react";
import { Search, LayoutDashboard, FileText, Sparkles, CalendarRange, FolderOpen, BarChart3 } from "lucide-react";
import { Lang, t } from "@/lib/landingTranslations";

type TabId = "search" | "brief" | "match" | "docs";

const TABS: { id: TabId; label: string }[] = [
  { id: "search", label: "Search" },
  { id: "brief", label: "Tender brief" },
  { id: "match", label: "AI match" },
  { id: "docs", label: "Documents" },
];

const NAV_ITEMS: { label: string; icon: React.ComponentType<{ className?: string }>; forTab?: TabId }[] = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "Tender search", icon: Search, forTab: "search" },
  { label: "AI matcher", icon: Sparkles, forTab: "match" },
  { label: "Bid calendar", icon: CalendarRange },
  { label: "Documents", icon: FolderOpen, forTab: "docs" },
  { label: "Analytics", icon: BarChart3 },
];

const SEARCH_RESULTS = [
  { id: "IN-PHED-89", title: "Jaipur water pipeline sweeping & repair works", meta: "PHED Rajasthan · closes 10 Aug", value: "₹45.2 Cr", match: "94% match", matchColor: "text-[#F7921A]" },
  { id: "IN-GWSSB-12", title: "Supply and commissioning of pumps, Vadodara grid", meta: "Gujarat GWSSB · closes 18 Aug", value: "₹28.4 Cr", match: "88% match", matchColor: "text-[#F7921A]" },
  { id: "IN-PMC-441", title: "Smart city sewer network expansion, phase III", meta: "Pune Municipal Corp · closes 02 Sep", value: "₹88.0 Cr", match: "91% match", matchColor: "text-[#F7921A]" },
  { id: "IN-DMRC-07", title: "Delhi metro airport line track infiltration works", meta: "DMRC · closes 21 Aug", value: "₹128.5 Cr", match: "72% match", matchColor: "text-[#666666]" },
];

const CLAUSES = [
  { text: "Minimum average annual turnover ₹150 Cr", status: "Met · ₹450 Cr", color: "border-l-[#22C55E] text-[#22C55E]" },
  { text: "Three similar works above ₹35 Cr in 7 years", status: "Met · 3 projects", color: "border-l-[#22C55E] text-[#22C55E]" },
  { text: "Registered local office within Rajasthan", status: "JV required", color: "border-l-[#F7921A] text-[#F7921A]" },
  { text: "Bank solvency certificate, ≤6 months old", status: "On file", color: "border-l-[#22C55E] text-[#22C55E]" },
];

const MATCH_BARS = [
  { label: "Financial capacity", pct: 98, color: "text-[#0C0C0C]", bar: "bg-[#0C0C0C]" },
  { label: "Technical experience", pct: 95, color: "text-[#0C0C0C]", bar: "bg-[#0C0C0C]" },
  { label: "Local presence", pct: 61, color: "text-[#F7921A]", bar: "bg-[#F7921A]" },
  { label: "Document readiness", pct: 88, color: "text-[#0C0C0C]", bar: "bg-[#0C0C0C]" },
];

const DOCS = [
  { name: "Bank_Solvency_Certificate.pdf", meta: "1.2 MB · uploaded 2 days ago", status: "Verified", color: "text-[#22C55E]" },
  { name: "MSME_Registration_Ledger.pdf", meta: "850 KB · uploaded 5 days ago", status: "Verified", color: "text-[#22C55E]" },
  { name: "GST_Filings_2026.pdf", meta: "4.5 MB · expires in 9 days", status: "Renew", color: "text-[#F7921A]" },
  { name: "Works_Experience_Ledger_2019-26.pdf", meta: "11.8 MB · uploaded 3 weeks ago", status: "Verified", color: "text-[#22C55E]" },
  { name: "JV_Agreement_Draft_PHED89.docx", meta: "320 KB · awaiting counter-signature", status: "Pending", color: "text-[#999999]" },
];

export default function PlatformDemo({ lang }: { lang: Lang }) {
  const [tab, setTab] = useState<TabId>("search");

  return (
    <section id="platform" className="w-full bg-[#F2F2F2] py-16 md:py-24 border-b border-[#E0E0E0] scroll-mt-16">
      <div className="max-w-7xl mx-auto px-6 md:px-12">
        <div className="flex items-end justify-between gap-10 flex-wrap mb-10">
          <div className="max-w-xl">
            <div className="font-space-mono text-[10px] tracking-[0.2em] uppercase text-[#F7921A] mb-4">Inside the platform</div>
            <h2 className="font-syne font-bold text-3xl md:text-[42px] leading-[1.12] tracking-tight text-[#0C0C0C] mb-3">
              {t("platform_h2", lang)}
            </h2>
            <p className="font-dm-sans text-base md:text-lg leading-relaxed text-[#666666]">
              {t("platform_sub", lang)}
            </p>
          </div>
          <div className="flex border border-[#CCCCCC] bg-white rounded overflow-hidden">
            {TABS.map((tb) => (
              <button
                key={tb.id}
                onClick={() => setTab(tb.id)}
                className={`border-none cursor-pointer px-5 py-3 font-space-mono text-[10px] tracking-[0.14em] uppercase border-r border-[#E0E0E0] last:border-r-0 transition-colors ${
                  tab === tb.id ? "bg-[#0C0C0C] text-white" : "bg-white text-[#666666] hover:bg-[#FAFAFA]"
                }`}
              >
                {tb.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#CCCCCC] rounded-lg shadow-[0_8px_32px_rgba(0,0,0,0.08)] overflow-hidden">
          <div className="flex items-center gap-2.5 px-4.5 py-3 border-b border-[#E0E0E0] bg-[#FAFAFA]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#E0E0E0]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#E0E0E0]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#E0E0E0]" />
            <span className="font-space-mono text-[10px] tracking-[0.14em] text-[#999999] ml-3">app.tendersathi.in</span>
            <span className="ml-auto flex items-center gap-1.5 font-space-mono text-[10px] tracking-[0.14em] uppercase text-[#666666]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />
              API online
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[212px_1fr] min-h-[420px] md:min-h-[520px]">
            <div className="hidden md:block border-r border-[#E0E0E0] bg-[#FBFBFB] py-5.5">
              <div className="px-5 pb-4.5 flex items-center gap-2.5 border-b border-[#E0E0E0] mb-4">
                <span className="w-6.5 h-6.5 border border-[#F7921A] flex items-center justify-center text-[#F7921A] text-xs shrink-0">✦</span>
                <span className="font-syne font-bold text-[13px] text-[#0C0C0C]">TenderSathi</span>
              </div>
              <nav className="space-y-1">
                {NAV_ITEMS.map((n) => {
                  const active = n.forTab === tab;
                  const Icon = n.icon;
                  return (
                    <div
                      key={n.label}
                      className={`flex items-center gap-2.5 px-5 py-2.5 text-[13px] border-l-2 ${
                        active ? "text-[#0C0C0C] bg-[#F2F2F2] border-l-[#F7921A] font-semibold" : "text-[#666666] border-l-transparent"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{n.label}</span>
                    </div>
                  );
                })}
              </nav>
            </div>

            <div className="p-6 md:p-7.5">
              {tab === "search" && (
                <div>
                  <div className="flex items-center justify-between gap-4 mb-5">
                    <div className="font-syne font-bold text-xl text-[#0C0C0C]">Tender search</div>
                    <div className="font-space-mono text-[10px] tracking-[0.14em] uppercase text-[#999999]">2,418 results</div>
                  </div>
                  <div className="border border-[#E0E0E0] rounded px-4 py-3.5 flex items-center gap-2.5 mb-3.5 bg-white">
                    <Search className="w-4 h-4 text-[#F7921A]" />
                    <span className="text-sm text-[#2D2D2D]">water infrastructure</span>
                    <span className="ml-auto font-space-mono text-[10px] text-[#CCCCCC]">↵</span>
                  </div>
                  <div className="flex gap-2 flex-wrap mb-5.5">
                    {["Maharashtra PWD", "PHED Rajasthan", "CPWD Central", "Gujarat GWSSB"].map((tag, idx) => (
                      <span
                        key={tag}
                        className={`font-space-mono text-[10px] tracking-[0.1em] uppercase px-3 py-1.5 rounded border ${
                          idx === 0 ? "bg-[#0C0C0C] border-[#0C0C0C] text-white" : "border-[#E0E0E0] text-[#666666]"
                        }`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <div className="border-t border-[#E0E0E0]">
                    {SEARCH_RESULTS.map((r) => (
                      <div key={r.id} className="grid grid-cols-[1fr_auto] gap-6 py-4.5 border-b border-[#E0E0E0] items-center">
                        <div>
                          <div className="text-[15px] font-semibold text-[#0C0C0C] mb-1">{r.title}</div>
                          <div className="font-space-mono text-[11px] text-[#999999]">{r.id} · {r.meta}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-syne font-bold text-[17px] text-[#0C0C0C]">{r.value}</div>
                          <div className={`font-space-mono text-[10px] ${r.matchColor}`}>{r.match}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === "brief" && (
                <div>
                  <div className="font-space-mono text-[10px] tracking-[0.2em] uppercase text-[#F7921A] mb-2.5">TND-PHED-89</div>
                  <div className="font-syne font-bold text-2xl leading-tight text-[#0C0C0C] mb-1.5">
                    Jaipur water pipeline sweeping &amp; repair works
                  </div>
                  <div className="text-sm text-[#666666] mb-6.5">Rajasthan Public Health Engineering Department (PHED)</div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-[#E0E0E0] border border-[#E0E0E0] rounded overflow-hidden mb-6.5">
                    {[
                      { label: "EMD", value: "₹90.4 L" },
                      { label: "Contract value", value: "₹45.2 Cr" },
                      { label: "Submission", value: "Online" },
                      { label: "Closes in", value: "14 days", accent: true },
                    ].map((m) => (
                      <div key={m.label} className="bg-white p-4">
                        <div className="font-space-mono text-[9px] tracking-[0.14em] uppercase text-[#999999] mb-1.5">{m.label}</div>
                        <div className={`font-syne font-bold text-[17px] ${m.accent ? "text-[#F7921A]" : "text-[#0C0C0C]"}`}>{m.value}</div>
                      </div>
                    ))}
                  </div>
                  <div className="font-space-mono text-[10px] tracking-[0.2em] uppercase text-[#999999] mb-3.5">
                    Clauses extracted from the 214-page NIT
                  </div>
                  <div className="flex flex-col gap-2.5">
                    {CLAUSES.map((c) => (
                      <div key={c.text} className={`border border-[#E0E0E0] border-l-2 rounded px-4 py-3.5 flex justify-between gap-4 items-center ${c.color.split(" ")[0]}`}>
                        <span className="text-sm text-[#2D2D2D]">{c.text}</span>
                        <span className={`font-space-mono text-[10px] tracking-[0.12em] uppercase ${c.color.split(" ")[1]}`}>{c.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === "match" && (
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="font-syne font-bold text-xl text-[#0C0C0C]">Eligibility assessment</div>
                    <span className="font-space-mono text-[10px] tracking-[0.14em] uppercase text-[#22C55E] border border-[#22C55E] rounded px-2.5 py-1">
                      Health: excellent
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-9 items-center border border-[#E0E0E0] rounded-lg p-6.5 mb-6">
                    <div className="text-center">
                      <div className="font-syne font-extrabold text-6xl text-[#0C0C0C] leading-none">
                        92<span className="text-2xl text-[#F7921A]">%</span>
                      </div>
                      <div className="font-space-mono text-[10px] tracking-[0.16em] uppercase text-[#999999] mt-2">Bid match</div>
                    </div>
                    <div className="flex flex-col gap-4">
                      {MATCH_BARS.map((b) => (
                        <div key={b.label}>
                          <div className="flex justify-between text-[13px] text-[#666666] mb-1.5">
                            <span>{b.label}</span>
                            <span className={`font-semibold ${b.color}`}>{b.pct}%</span>
                          </div>
                          <div className="h-[5px] bg-[#F2F2F2] rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${b.bar}`} style={{ width: `${b.pct}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="border border-[#E0E0E0] rounded-lg p-5.5 bg-[#FBFBFB]">
                    <div className="font-space-mono text-[10px] tracking-[0.2em] uppercase text-[#F7921A] mb-3">Advisory</div>
                    <p className="text-[15px] leading-relaxed text-[#2D2D2D]">
                      You qualify on turnover and experience. The only gap is the Rajasthan local-office clause — a joint venture with a registered state partner closes it. Two of your existing partners are eligible.
                    </p>
                  </div>
                </div>
              )}

              {tab === "docs" && (
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="font-syne font-bold text-xl text-[#0C0C0C]">Document vault</div>
                    <span className="font-space-mono text-[10px] tracking-[0.14em] uppercase text-[#666666] flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" /> AES-256 encrypted
                    </span>
                  </div>
                  <div className="border-t border-[#E0E0E0]">
                    {DOCS.map((d) => (
                      <div key={d.name} className="flex items-center justify-between gap-5 py-4.5 border-b border-[#E0E0E0]">
                        <div>
                          <div className="text-sm font-semibold text-[#0C0C0C]">{d.name}</div>
                          <div className="font-space-mono text-[11px] text-[#999999]">{d.meta}</div>
                        </div>
                        <span className={`font-space-mono text-[10px] tracking-[0.12em] uppercase shrink-0 ${d.color}`}>{d.status}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-5.5 font-space-mono text-[11px] text-[#999999]">
                    Every access is written to an immutable audit log.
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

"use client";

import React from "react";
import { Lang, t } from "@/lib/landingTranslations";

const SECURITY_CARDS = [
  { tag: "Data vault", title: "AES-256 encryption", desc: "Encrypted at rest and in transit, with keys rotated on a fixed schedule." },
  { tag: "Standards", title: "ISO 27001 aligned", desc: "Infrastructure and ingestion pipelines built to the controls government vendors are assessed on." },
  { tag: "Access", title: "Role-based control", desc: "Separate clearances for client, analyst and administrator across every bid team." },
  { tag: "Traceability", title: "Immutable audit log", desc: "Every upload, status change and comment sealed in an append-only ledger." },
];

export default function SecuritySection({ lang }: { lang: Lang }) {
  return (
    <section id="security" className="w-full bg-[#0C0C0C] py-16 md:py-24">
      <div className="max-w-7xl mx-auto px-6 md:px-8">
        <div className="max-w-xl mb-14">
          <div className="font-space-mono text-[10px] tracking-[0.2em] uppercase text-[#F7921A] mb-4.5">Security & compliance</div>
          <h2 className="font-syne font-bold text-3xl md:text-[42px] leading-[1.12] tracking-tight text-white mb-4">
            {t("sec_h2", lang)}
          </h2>
          <p className="font-dm-sans text-base md:text-lg leading-relaxed text-[#999999]">
            {t("sec_sub", lang)}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#2A2A2A] border border-[#2A2A2A] rounded-lg overflow-hidden">
          {SECURITY_CARDS.map((card) => (
            <div key={card.title} className="bg-[#1A1A1A] p-8.5">
              <div className="font-space-mono text-[10px] tracking-[0.16em] uppercase text-[#F7921A] mb-5">{card.tag}</div>
              <h3 className="font-syne font-semibold text-lg text-white mb-3">{card.title}</h3>
              <p className="text-sm leading-relaxed text-[#999999]">{card.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

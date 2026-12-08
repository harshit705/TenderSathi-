"use client";

import React from "react";
import { motion } from "framer-motion";
import { Lang, t } from "@/lib/landingTranslations";

interface PricingSectionProps {
  onStartFree: () => void;
  onRequestDemo: () => void;
  lang: Lang;
}

const PLANS = [
  {
    name: "Starter",
    price: "₹0",
    period: "per month",
    desc: "For contractors testing the water on central notices.",
    features: ["Central portal search", "Up to 3 tracked bids", "Daily email digest", "CPPP and GeM sync"],
    cta: "Get started",
    popular: false,
  },
  {
    name: "Professional",
    price: "₹4,999",
    period: "per month",
    desc: "Full national coverage with AI qualification on every bid.",
    features: ["Unlimited national search", "Turnover and works audits", "SMS and WhatsApp alerts", "JV compliance advisories", "Document vault validity checks"],
    cta: "Start free trial",
    popular: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "on quote",
    desc: "For groups bidding across multiple states and subsidiaries.",
    features: ["Dedicated analyst review", "Custom portal scrapers", "SAP and NetSuite APIs", "SLA-backed uptime", "Multi-entity RBAC"],
    cta: "Contact sales",
    popular: false,
  },
];

export default function PricingSection({ onStartFree, onRequestDemo, lang }: PricingSectionProps) {
  return (
    <section id="pricing" className="w-full bg-[#F2F2F2] py-16 md:py-24 border-t border-[#E0E0E0]">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <div className="max-w-xl mb-13">
          <div className="font-space-mono text-[10px] tracking-[0.2em] uppercase text-[#F7921A] mb-4.5">Plans</div>
          <h2 className="font-syne font-bold text-3xl md:text-[42px] leading-[1.12] tracking-tight text-[#0C0C0C] mb-4">
            {t("price_h2", lang)}
          </h2>
          <p className="font-dm-sans text-base md:text-lg leading-relaxed text-[#666666]">
            {t("price_sub", lang)}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
          {PLANS.map((plan, idx) => (
            <motion.div
              key={plan.name}
              initial={{ opacity: 0, y: 15 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.4, delay: idx * 0.1 }}
              className={`rounded-lg p-9 flex flex-col justify-between ${
                plan.popular ? "bg-[#0C0C0C] border border-[#0C0C0C] shadow-[0_8px_32px_rgba(0,0,0,0.16)]" : "bg-white border border-[#CCCCCC]"
              }`}
            >
              <div>
                <div className="flex justify-between items-center mb-3.5">
                  <span className={`font-space-mono text-[10px] tracking-[0.18em] uppercase ${plan.popular ? "text-[#F7921A]" : "text-[#999999]"}`}>
                    {plan.name}
                  </span>
                  {plan.popular && (
                    <span className="font-space-mono text-[9px] tracking-[0.14em] uppercase text-[#0C0C0C] bg-[#F7921A] px-2 py-1 rounded">
                      Most chosen
                    </span>
                  )}
                </div>
                <div className={`font-syne font-bold text-4xl leading-none mb-1.5 ${plan.popular ? "text-white" : "text-[#0C0C0C]"}`}>
                  {plan.price}
                </div>
                <div className={`text-[13px] mb-6.5 ${plan.popular ? "text-[#666666]" : "text-[#999999]"}`}>{plan.period}</div>
                <p className={`text-sm leading-relaxed mb-6.5 ${plan.popular ? "text-[#999999]" : "text-[#666666]"}`}>{plan.desc}</p>
                <div className={`flex flex-col gap-2.5 text-sm mb-8 ${plan.popular ? "text-[#CCCCCC]" : "text-[#2D2D2D]"}`}>
                  {plan.features.map((f) => (
                    <span key={f}>{f}</span>
                  ))}
                </div>
              </div>
              <button
                onClick={plan.name === "Enterprise" ? onRequestDemo : onStartFree}
                className={`w-full py-3.5 rounded text-sm font-semibold transition-colors cursor-pointer ${
                  plan.popular
                    ? "bg-[#F7921A] hover:bg-[#D4780E] text-[#0C0C0C]"
                    : "border border-[#0C0C0C] text-[#0C0C0C] hover:bg-[#0C0C0C] hover:text-white"
                }`}
              >
                {plan.cta}
              </button>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

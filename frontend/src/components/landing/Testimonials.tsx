"use client";

import React from "react";

const QUOTES = [
  {
    quote: "Forty hours of NIT reading on the Maharashtra highway bids went away in a week. We knew which clauses we cleared before the estimating team opened a file.",
    name: "Ramesh G.",
    role: "VP Estimating",
    company: "National Infra Group",
  },
  {
    quote: "We watch 34 portals for pump and grid supply work. Briefs now reach our commercial team days before the competition sees them.",
    name: "Anil K.",
    role: "Director, Bid Operations",
    company: "Urja Power Systems",
  },
  {
    quote: "Vetting solvency letters and JV covenants was our bottleneck. The vault keeps every client's compliance file in one auditable place.",
    name: "Pooja S.",
    role: "Managing Partner",
    company: "Apex Bid Advisory",
  },
];

export default function Testimonials() {
  return (
    <section id="testimonials" className="w-full bg-white py-16 md:py-24">
      <div className="max-w-7xl mx-auto px-6 md:px-8">
        <div className="font-space-mono text-[10px] tracking-[0.2em] uppercase text-[#F7921A] mb-12">From the field</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-14">
          {QUOTES.map((q) => (
            <div key={q.name} className="border-t-2 border-[#0C0C0C] pt-7">
              <p className="font-instrument-serif italic text-[23px] leading-[1.45] text-[#0C0C0C] mb-6">
                &ldquo;{q.quote}&rdquo;
              </p>
              <div className="font-space-mono text-[11px] tracking-[0.12em] uppercase text-[#666666] leading-relaxed">
                {q.name} — {q.role}
                <br />
                {q.company}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

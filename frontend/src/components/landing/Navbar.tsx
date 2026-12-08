"use client";

import React, { useState } from "react";
import { Menu, X } from "lucide-react";
import { Lang, t } from "@/lib/landingTranslations";

interface LandingNavbarProps {
  onLogin: () => void;
  onSignup: () => void;
  onGoToDashboard?: () => void;
  isLoggedIn?: boolean;
  lang: Lang;
  setLang: (lang: Lang) => void;
}

export default function LandingNavbar({ onLogin, onSignup, onGoToDashboard, isLoggedIn = false, lang, setLang }: LandingNavbarProps) {
  const [isOpen, setIsOpen] = useState(false);

  const navLinks: { key: "nav_platform" | "nav_capabilities" | "nav_coverage" | "nav_security" | "nav_pricing"; href: string }[] = [
    { key: "nav_platform", href: "#platform" },
    { key: "nav_capabilities", href: "#capabilities" },
    { key: "nav_coverage", href: "#coverage" },
    { key: "nav_security", href: "#security" },
    { key: "nav_pricing", href: "#pricing" },
  ];

  return (
    <header className="sticky top-0 z-50 w-full bg-[#0C0C0C]/95 backdrop-blur-md border-b border-[#2A2A2A]">
      <div className="max-w-7xl mx-auto px-6 md:px-8 h-[72px] flex items-center justify-between gap-8">
        <a href="#top" className="flex items-center gap-3 shrink-0">
          <span className="w-[34px] h-[34px] border border-[#F7921A] flex items-center justify-center text-[#F7921A] text-[15px] leading-none">✦</span>
          <span className="flex flex-col gap-0.5">
            <span className="font-syne font-bold text-[17px] tracking-tight text-white">
              Tender<span className="text-[#F7921A]">Sathi</span>
            </span>
            <span className="font-noto-devanagari text-[9px] tracking-[0.18em] text-[#666666]">टेंडर साथी</span>
          </span>
        </a>

        <nav className="hidden lg:flex items-center gap-7 min-w-0 font-space-mono text-[11px] tracking-[0.14em] uppercase">
          {navLinks.map((link) => (
            <a key={link.href} href={link.href} className="text-[#CCCCCC] hover:text-[#F7921A] transition-colors">
              {t(link.key, lang)}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3.5 shrink-0">
          <div className="hidden sm:flex border border-[#2A2A2A]">
            <button
              onClick={() => setLang("en")}
              className={`border-none cursor-pointer px-3 py-2 font-space-mono text-[10px] tracking-[0.1em] ${lang === "en" ? "bg-[#F7921A] text-[#0C0C0C]" : "bg-transparent text-[#999999]"}`}
            >
              EN
            </button>
            <button
              onClick={() => setLang("hi")}
              className={`border-none cursor-pointer px-3 py-2 font-noto-devanagari text-[10px] tracking-[0.1em] ${lang === "hi" ? "bg-[#F7921A] text-[#0C0C0C]" : "bg-transparent text-[#999999]"}`}
            >
              हिं
            </button>
          </div>

          {isLoggedIn ? (
            <button
              onClick={onGoToDashboard}
              className="hidden sm:inline-flex font-space-mono text-[11px] tracking-[0.14em] uppercase text-[#F7921A] cursor-pointer"
            >
              Dashboard
            </button>
          ) : (
            <>
              <button onClick={onLogin} className="hidden sm:inline-flex font-space-mono text-[11px] tracking-[0.14em] uppercase text-[#CCCCCC] hover:text-white transition-colors cursor-pointer">
                {t("nav_login", lang)}
              </button>
              <button
                onClick={onSignup}
                className="font-space-mono text-[11px] tracking-[0.14em] uppercase bg-[#F7921A] hover:bg-[#D4780E] text-[#0C0C0C] px-5 py-2.5 rounded font-bold transition-colors cursor-pointer"
              >
                {t("nav_cta", lang)}
              </button>
            </>
          )}

          <button
            onClick={() => setIsOpen(!isOpen)}
            className="lg:hidden p-2 text-[#CCCCCC] hover:text-white rounded border border-[#2A2A2A] transition-colors cursor-pointer"
            aria-label="Toggle Menu"
          >
            {isOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="lg:hidden absolute top-full left-0 w-full bg-[#0C0C0C] border-b border-[#2A2A2A] z-40 py-4 px-6 flex flex-col gap-4">
          <nav className="flex flex-col gap-3 font-space-mono text-[11px] tracking-[0.14em] uppercase text-[#CCCCCC]">
            {navLinks.map((link) => (
              <a key={link.href} href={link.href} onClick={() => setIsOpen(false)} className="hover:text-[#F7921A] py-2 border-b border-[#1A1A1A] transition-colors">
                {t(link.key, lang)}
              </a>
            ))}
          </nav>
          <div className="flex gap-2">
            <button
              onClick={() => setLang("en")}
              className={`flex-1 py-2 font-space-mono text-[10px] border border-[#2A2A2A] ${lang === "en" ? "bg-[#F7921A] text-[#0C0C0C]" : "text-[#999999]"}`}
            >
              EN
            </button>
            <button
              onClick={() => setLang("hi")}
              className={`flex-1 py-2 font-noto-devanagari text-[10px] border border-[#2A2A2A] ${lang === "hi" ? "bg-[#F7921A] text-[#0C0C0C]" : "text-[#999999]"}`}
            >
              हिं
            </button>
          </div>
          <div className="flex flex-col gap-2 pt-2 border-t border-[#2A2A2A]">
            {isLoggedIn ? (
              <button onClick={() => { onGoToDashboard?.(); setIsOpen(false); }} className="w-full py-2.5 bg-[#F7921A] text-[#0C0C0C] rounded text-xs font-bold text-center cursor-pointer">
                Dashboard
              </button>
            ) : (
              <>
                <button onClick={() => { onLogin(); setIsOpen(false); }} className="w-full py-2.5 bg-transparent border border-[#2A2A2A] text-[#CCCCCC] rounded text-xs font-bold cursor-pointer">
                  {t("nav_login", lang)}
                </button>
                <button onClick={() => { onSignup(); setIsOpen(false); }} className="w-full py-2.5 bg-[#F7921A] text-[#0C0C0C] rounded text-xs font-bold text-center cursor-pointer">
                  {t("nav_cta", lang)}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

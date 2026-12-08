"use client";

import React from "react";

interface LandingLayoutProps {
  children: React.ReactNode;
}

export default function LandingLayout({ children }: LandingLayoutProps) {
  return (
    <div className="min-h-screen w-full bg-[#0C0C0C] text-[#111827] font-dm-sans relative overflow-x-clip scroll-smooth selection:bg-[#F7921A]/20 selection:text-white">
      {children}
    </div>
  );
}

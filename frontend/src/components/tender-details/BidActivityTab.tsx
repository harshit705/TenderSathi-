import React, { useState, useEffect } from "react";
import {
  X, MapPin, Building2, Calendar, IndianRupee, Download,
  ExternalLink, Clock, FileText, Sparkles, Bookmark,
  AlertTriangle, CheckCircle2, FileCode, Shield, TrendingUp,
  Info, Hash, Briefcase, Globe, ArrowRight, ChevronRight,
  Target, Zap, Award, AlertCircle, Eye, BarChart2,
  FileSearch, ScrollText, CheckSquare, XCircle, Activity,
  ArrowLeft, Share2, Bell, RefreshCw, Play
} from "lucide-react";
import { Tender } from "@/lib/api";
import { getErpTenders, saveErpTenders, getErpBids, saveErpBids, addNotification, isValidDate } from "@/lib/erpState";
import { safeParseDate, daysRemaining, fmt, safeDateStr, catClass, parsePdfs, docLabel } from "./helpers";

export function BidActivityTab({ tender, days }: { tender: Tender; days: number }) {
  const isExpired = days <= 0;
  const isUrgent = days > 0 && days <= 7;
  const pdfs = parsePdfs(tender.pdf_link);
  const hasCorr = pdfs.some(url => url.toLowerCase().includes("corrig") || url.toLowerCase().includes("addend"));

  const pubDate = safeParseDate(tender.publish_date);
  const closingDate = safeParseDate(tender.closing_date);

  // Construct milestone timeline dynamically
  const activities = [
    {
      title: "Tender Published",
      desc: `Tender notice officially published by ${tender.department} on the state portal.`,
      date: fmt(tender.publish_date),
      type: "published",
      status: "completed",
    }
  ];

  const hasValidPub = pubDate !== null;
  const hasValidClose = closingDate !== null;

  if (hasCorr && hasValidPub && pubDate) {
    const corrDate = new Date(pubDate.getTime() + 3 * 86400000);
    activities.push({
      title: "Corrigendum Issued",
      desc: "An official corrigendum amendment document was uploaded. BOQ parameters or eligibility revised.",
      date: safeDateStr(corrDate, "Jun 15, 2026"),
      type: "corrigendum",
      status: "completed"
    });
    
    // Deadline extension
    const extDate = new Date(pubDate.getTime() + 4 * 86400000);
    activities.push({
      title: "Deadline Extended",
      desc: "Closing date rescheduled forward to allow contractors appropriate bid preparation.",
      date: safeDateStr(extDate, "Jun 16, 2026"),
      type: "extension",
      status: "completed"
    });
  }

  // Pre-bid meeting (simulated 5 days before closing)
  if (days > 5 && hasValidClose && closingDate) {
    const prebidDate = new Date(closingDate.getTime() - 5 * 86400000);
    activities.push({
      title: "Pre-Bid Queries Submission",
      desc: "Clarification submissions regarding BOQ item specs and contractual clauses.",
      date: safeDateStr(prebidDate, "Jun 10, 2026"),
      type: "prebid",
      status: "upcoming"
    });
  }

  activities.push({
    title: "Bid Submission Deadline",
    desc: isExpired ? "Bid submission window is closed." : "Final online portal submission including financial BOQ encrypting.",
    date: fmt(tender.closing_date),
    type: "closing",
    status: isExpired ? "completed" : isUrgent ? "critical" : "upcoming"
  });

  const openDate = safeParseDate(tender.opening_date);
  const hasValidOpen = openDate !== null;

  activities.push({
    title: "Technical Bid Opening",
    desc: "Opening and verification of mandatory bidder qualification credentials, GST, and works experience documents.",
    date: hasValidOpen ? fmt(tender.opening_date) : "Calculated 1 day post-deadline",
    type: "opening",
    status: isExpired ? "completed" : "upcoming"
  });

  // Future calculated milestones
  const finOpening = (hasValidOpen && openDate) 
    ? new Date(openDate.getTime() + 7 * 86400000) 
    : ((hasValidClose && closingDate) ? new Date(closingDate.getTime() + 8 * 86400000) : null);
    
  activities.push({
    title: "Financial Bid Opening",
    desc: "Opening of BOQ cost quote sheets for technically qualified bidders.",
    date: safeDateStr(finOpening, "—"),
    type: "financial",
    status: "upcoming"
  });

  if (finOpening) {
    const awardDate = new Date(finOpening.getTime() + 10 * 86400000);
    activities.push({
      title: "Contract Awarded",
      desc: "Declaration of L1 bidder and final contract award letter issued.",
      date: safeDateStr(awardDate, "—"),
      type: "award",
      status: "upcoming"
    });
  }

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-2xl border border-[var(--surface-border)] bg-[var(--surface)] space-y-2">
        <h3 className="text-sm font-black text-slate-800 dark:text-white flex items-center gap-2">
          <Activity className="w-4 h-4 text-blue-500" />
          Bid Activity & Milestones
        </h3>
        <p className="text-[10px] text-slate-500">Track chronological events, corrigendum releases, and review stages.</p>
      </div>

      <div className="relative pl-6 space-y-6">
        {/* Central connecting bar */}
        <div className="absolute left-[33px] top-4 bottom-4 w-0.5 bg-slate-200 dark:bg-slate-800 pointer-events-none" />

        {activities.map((act, i) => {
          const isDone = act.status === "completed";
          const isCritical = act.status === "critical";

          let circleBg = "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-900 dark:border-slate-800";
          if (isDone) circleBg = "bg-emerald-500 text-white border-emerald-400";
          else if (isCritical) circleBg = "bg-rose-500 text-white border-rose-400 urgency-pulse";

          return (
            <div key={i} className="relative flex items-start gap-4 animate-fade-in-up">
              {/* Outer icon container */}
              <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0 z-10 font-bold text-xs ${circleBg}`}>
                {i + 1}
              </div>
              
              {/* Content Box */}
              <div className="flex-1 p-4 rounded-2xl border border-[var(--surface-border)] bg-[var(--surface)] hover:border-blue-500/20 transition-all">
                <div className="flex items-center justify-between gap-2">
                  <h4 className={`text-xs font-black ${isCritical ? "text-rose-500" : isDone ? "text-slate-800 dark:text-white" : "text-slate-600 dark:text-slate-500"}`}>
                    {act.title}
                  </h4>
                  <span className="text-[10px] font-bold text-slate-500 font-mono shrink-0 bg-slate-50 dark:bg-slate-900/40 px-2 py-0.5 rounded border border-[var(--surface-border)]">
                    {act.date}
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-semibold leading-relaxed mt-2">
                  {act.desc}
                </p>
                <div className="flex gap-2 mt-3 items-center">
                  <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full border ${
                    isDone 
                      ? "bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-950/20"
                      : isCritical 
                      ? "bg-rose-50 text-rose-500 border-rose-100 dark:bg-rose-950/20"
                      : "bg-slate-50 text-slate-500 border-slate-100 dark:bg-slate-900/20"
                  }`}>
                    {act.status}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}


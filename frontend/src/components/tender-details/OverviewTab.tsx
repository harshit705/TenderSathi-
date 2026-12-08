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

export function OverviewTab({ tender, days, similar, onTenderSelect }: {
  tender: Tender; days: number; similar: Tender[]; onTenderSelect?: (id: string) => void;
}) {
  const isUrgent = days > 0 && days <= 7;
  const isExpired = days <= 0;
  const timelineSteps = [
    { label: "Published", date: fmt(tender.publish_date), done: true, color: "bg-emerald-500", ring: "ring-emerald-200 dark:ring-emerald-900" },
    { label: "Bid Window Open", date: fmt(tender.publish_date), done: true, color: "bg-blue-500", ring: "ring-blue-200 dark:ring-blue-900" },
    { label: "Submission Deadline", date: fmt(tender.closing_date), done: isExpired, active: isUrgent, color: isExpired ? "bg-red-500" : isUrgent ? "bg-amber-500" : "bg-rose-500", ring: isUrgent ? "ring-amber-200 dark:ring-amber-900" : "ring-rose-200 dark:ring-rose-900" },
    { label: "Bid Opening", date: fmt(tender.opening_date), done: false, color: "bg-purple-500", ring: "ring-purple-200 dark:ring-purple-900" },
    { label: "Technical Evaluation", date: "TBD", done: false, color: "bg-slate-400", ring: "ring-slate-200 dark:ring-slate-700" },
    { label: "Award", date: "TBD", done: false, color: "bg-slate-400", ring: "ring-slate-200 dark:ring-slate-700" },
  ];

  return (
    <div className="space-y-8">
      {/* Metadata grid */}
      <div>
        <h3 className="detail-section-title mb-4">Tender Details</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {[
            { label: "Tender ID", value: tender.tender_id, mono: true },
            { label: "State / Region", value: tender.state },
            { label: "Department", value: tender.department },
            { label: "Category", value: tender.tender_category },
            { label: "Contract Type", value: tender.contract_type || tender.tender_category },
            { label: "Location", value: tender.location || "N/A" },
            { label: "Published On", value: fmt(tender.publish_date) },
            { label: "Bid Opening", value: fmt(tender.opening_date) },
            { label: "EMD Amount", value: tender.emd && tender.emd !== "N/A" ? `₹ ${tender.emd}` : "Exempted" },
            { label: "Status", value: tender.status || "Active" },
            { label: "Source Portal", value: tender.source_website, mono: true, truncate: true },
            { label: "Last Updated", value: tender.last_updated ? fmt(tender.last_updated) : "—" },
            { label: "Tender Type", value: tender.tender_type || "—" },
            { label: "Product Category", value: tender.product_category || "—" },
            { 
              label: "Tender Fee", 
              value: tender.tender_fee 
                ? (tender.tender_fee.toLowerCase() === "n/a" || tender.tender_fee === "0" 
                  ? "Exempted" 
                  : (tender.tender_fee.startsWith("₹") || tender.tender_fee.toLowerCase().includes("exempt") 
                    ? tender.tender_fee 
                    : `₹ ${tender.tender_fee}`)) 
                : "Exempted" 
            },
            { 
              label: "EMD Percentage", 
              value: tender.emd_percentage 
                ? (tender.emd_percentage.includes("%") ? tender.emd_percentage : `${tender.emd_percentage}%`) 
                : "—" 
            },
            { 
              label: "Bid Validity", 
              value: tender.bid_validity_days 
                ? (tender.bid_validity_days.toLowerCase().includes("day") ? tender.bid_validity_days : `${tender.bid_validity_days} Days`) 
                : "—" 
            },
            { 
              label: "Period Of Work", 
              value: tender.period_of_work_days 
                ? (tender.period_of_work_days.toLowerCase().includes("day") ? tender.period_of_work_days : `${tender.period_of_work_days} Days`) 
                : "—" 
            },
            { label: "Pincode", value: tender.pincode || "—", mono: true },
          ].map(({ label, value, mono, truncate }) => (
            <div key={label} className="detail-meta-card p-3.5 rounded-xl border border-[var(--surface-border)] bg-[var(--surface)]">
              <span className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5">{label}</span>
              <p className={`text-xs font-bold text-slate-800 dark:text-slate-200 leading-snug ${mono ? "font-mono" : ""} ${truncate ? "truncate" : "line-clamp-2"}`}>
                {value || "—"}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Work Description */}
      {tender.work_description && (
        <div>
          <h3 className="detail-section-title mb-4">Scope of Work</h3>
          <div className="p-5 rounded-xl border border-[var(--surface-border)] bg-slate-50/50 dark:bg-slate-900/20">
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {tender.work_description}
            </p>
          </div>
        </div>
      )}

      {/* Lifecycle Timeline */}
      <div>
        <h3 className="detail-section-title mb-4">Tender Lifecycle</h3>
        <div className="relative pl-2">
          <div className="absolute left-[27px] top-6 bottom-6 w-0.5 bg-gradient-to-b from-blue-500/60 via-slate-200 to-transparent dark:via-slate-700 pointer-events-none" />
          <div className="space-y-1">
            {timelineSteps.map((step, i) => (
              <div key={i} className="flex items-start gap-4 py-2.5 pl-1 relative">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ring-4 z-10 ${step.color} ${step.ring} ${step.active ? "urgency-pulse" : ""}`}>
                  {step.done
                    ? <CheckCircle2 className="w-4 h-4 text-white" />
                    : step.active
                    ? <Clock className="w-4 h-4 text-white animate-pulse" />
                    : <Clock className="w-4 h-4 text-white/60" />}
                </div>
                <div className="flex-1 pt-1.5">
                  <p className={`text-xs font-bold leading-none ${step.active ? "text-amber-600 dark:text-amber-400" : "text-slate-700 dark:text-slate-200"}`}>
                    {step.label}
                    {step.active && days > 0 && (
                      <span className="ml-2 text-[9px] bg-amber-100 text-amber-700 border border-amber-200 px-1.5 py-0.5 rounded-full font-bold uppercase dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-900">
                        {days} days left
                      </span>
                    )}
                  </p>
                  <p className="text-[10px] font-mono text-slate-500 mt-1">{step.date}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Similar Tenders */}
      {similar.length > 0 && (
        <div>
          <h3 className="detail-section-title mb-4">Similar Tenders</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {similar.map(s => {
              const sd = daysRemaining(s.closing_date);
              return (
                <button key={s.tender_id} onClick={() => onTenderSelect?.(s.tender_id)}
                  className="similar-card text-left p-4 rounded-xl border border-[var(--surface-border)] bg-[var(--surface)] space-y-3 cursor-pointer group">
                  <div className="flex items-center justify-between">
                    <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${catClass(s.tender_category)}`}>{s.tender_category}</span>
                    <span className="text-[9px] text-slate-500 font-bold uppercase">{s.state}</span>
                  </div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 line-clamp-2 leading-snug group-hover:text-blue-600 transition-colors">{s.title}</p>
                  <div className="flex items-center justify-between border-t border-[var(--surface-border)] pt-3">
                    <p className="text-xs font-extrabold text-blue-600 font-mono">{s.value_formatted || "—"}</p>
                    <p className={`text-[10px] font-bold font-mono ${sd > 0 && sd <= 7 ? "text-amber-500" : "text-slate-500"}`}>
                      {sd > 0 ? `${sd}d left` : "Closed"}
                    </p>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-500 transition-colors" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}


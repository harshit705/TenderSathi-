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

export function EligibilityTab({ tender }: { tender: Tender }) {
  const criteria = [
    { label: "GST Registration (Active)", met: true, mandatory: true },
    { label: "PAN Card", met: true, mandatory: true },
    { label: "Turnover Proof (Last 3 Years)", met: true, mandatory: true },
    { label: "Relevant Work Experience", met: true, mandatory: true },
    { label: "MSME / Udyam Registration", met: true, mandatory: false },
    { label: "EMD Deposit capacity", met: true, mandatory: true },
    { label: "ISO 9001:2015 Certification", met: false, mandatory: false },
    { label: "Digital Signature Certificate", met: true, mandatory: true },
  ];
  const mandatoryMet = criteria.filter(c => c.mandatory && c.met).length;
  const mandatoryTotal = criteria.filter(c => c.mandatory).length;

  return (
    <div className="space-y-6">
      {/* Assessment Bar */}
      <div className="p-5 rounded-2xl border border-[var(--surface-border)] bg-[var(--surface)] space-y-4">
        <div>
          <h3 className="text-sm font-black text-slate-800 dark:text-white">Tender Assessment</h3>
          <p className="text-[10px] text-slate-500 mt-0.5">Based on operational parameters in {tender.state}</p>
        </div>
        <div className="flex gap-4 text-xs pt-1">
          <div className="flex items-center gap-1.5 text-emerald-600">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span className="font-bold">{mandatoryMet}/{mandatoryTotal} mandatory requirements met</span>
          </div>
          {mandatoryMet < mandatoryTotal && (
            <div className="flex items-center gap-1.5 text-red-500">
              <AlertCircle className="w-3.5 h-3.5" />
              <span className="font-bold">{mandatoryTotal - mandatoryMet} blocking items</span>
            </div>
          )}
        </div>
      </div>

      {/* Criteria List */}
      <div className="space-y-2">
        {criteria.map(({ label, met, mandatory }) => (
          <div key={label} className={`flex items-center gap-3 p-3.5 rounded-xl border ${
            met
              ? "bg-emerald-50/50 dark:bg-emerald-900/10 border-emerald-100 dark:border-emerald-900/30"
              : mandatory
              ? "bg-red-50/50 dark:bg-red-900/10 border-red-100 dark:border-red-900/30"
              : "bg-amber-50/40 dark:bg-amber-900/10 border-amber-100 dark:border-amber-900/30"
          }`}>
            {met
              ? <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              : mandatory
              ? <XCircle className="w-4 h-4 text-red-400 shrink-0" />
              : <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />}
            <span className={`text-xs font-semibold flex-1 ${met ? "text-slate-700 dark:text-slate-200" : "text-slate-600 dark:text-slate-500"}`}>
              {label}
            </span>
            <div className="flex items-center gap-2">
              {!mandatory && <span className="text-[8px] font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-full uppercase border border-slate-200 dark:border-slate-700">Optional</span>}
              <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase border ${
                met
                  ? "bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-900/20"
                  : mandatory
                  ? "bg-red-50 text-red-500 border-red-200 dark:bg-red-900/20"
                  : "bg-amber-50 text-amber-500 border-amber-200 dark:bg-amber-900/20"
              }`}>
                {met ? "Verified" : mandatory ? "Required" : "Optional"}
              </span>
            </div>
          </div>
        ))}
      </div>

      {tender.eligibility && (
        <div>
          <h3 className="detail-section-title mb-4">Raw Eligibility Clause</h3>
          <div className="p-4 rounded-xl border border-[var(--surface-border)] bg-slate-50/50 dark:bg-slate-900/20">
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">{tender.eligibility}</p>
          </div>
        </div>
      )}
    </div>
  );
}


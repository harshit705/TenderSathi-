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

export function RequiredDocsPanel({ tender, role }: { tender: Tender; role: string }) {
  const [analysisRequested, setAnalysisRequested] = useState(false);
  const [applied, setApplied] = useState(false);
  const [reviewStarted, setReviewStarted] = useState(false);
  const [clarificationRequested, setClarificationRequested] = useState(false);
  const [reportPublished, setReportPublished] = useState(false);
  const [draftTime, setDraftTime] = useState<string | null>(null);

  useEffect(() => {
    const tenders = getErpTenders();
    const curTender = tenders.find(t => t.tenderId === tender.tender_id);
    if (curTender) {
      if (curTender.status === "Admin Queue") {
        setAnalysisRequested(true);
      }
      if (curTender.status === "Under Review") {
        setReviewStarted(true);
        if (curTender.lastModified) {
          setDraftTime(curTender.lastModified);
        }
      }
      if (curTender.status === "Report Ready" || curTender.status === "Delivered") {
        setReviewStarted(true);
        setReportPublished(true);
      }
    }

    const bids = getErpBids();
    const hasApplied = bids.some(b => b.id === tender.tender_id);
    if (hasApplied) {
      setApplied(true);
    }
  }, [tender.tender_id]);

  const handleRequestAnalysis = () => {
    setAnalysisRequested(true);
    const tenders = getErpTenders();
    const existing = tenders.find(t => t.tenderId === tender.tender_id);
    if (existing) {
      existing.status = "Admin Queue";
      existing.owner = "Admin";
    } else {
      tenders.push({
        tenderId: tender.tender_id,
        title: tender.title,
        assignedTo: "*Unassigned*",
        status: "Admin Queue",
        owner: "Admin",
        daysRemaining: daysRemaining(tender.closing_date),
        priority: "Medium",
        completionPercent: 0,
        lastModified: new Date().toLocaleDateString()
      });
    }
    saveErpTenders(tenders);

    addNotification(
      "Admin",
      "Analysis Request",
      "Client Requested Analysis",
      `A client has requested manual analysis routing for Tender ${tender.tender_id}.`,
      "border-blue-100 bg-blue-50/20 text-blue-600"
    );

    alert("Analysis Requested: Tender has been routed to the Admin Queue for manual assignment.");
  };

  const handleApply = () => {
    setApplied(true);
    const bids = getErpBids();
    const hasApplied = bids.some(b => b.id === tender.tender_id);
    if (!hasApplied) {
      const deadline = (tender.closing_date && isValidDate(tender.closing_date))
        ? tender.closing_date
        : new Date(Date.now() + 10 * 86400000).toISOString().split("T")[0];

      const newBid = {
        id: tender.tender_id,
        title: tender.title,
        department: tender.department || "N/A",
        tender_id: tender.tender_id,
        tenderId: tender.tender_id,
        value: tender.value_formatted || "₹1 Cr",
        deadline: deadline,
        daysLeft: daysRemaining(deadline),
        category: tender.tender_category,
        state: tender.state,
        stage: "applied" as const,
        matchScore: 65,
        submittedOn: new Date().toISOString().split("T")[0]
      };
      saveErpBids([newBid, ...bids]);
    }

    addNotification(
      "Admin",
      "Bid Created",
      "Client Started Bid Draft",
      `Client started a bid draft application for Tender ${tender.tender_id}.`,
      "border-blue-100 bg-blue-50/20 text-blue-600"
    );

    alert("Application Initialized: Tender added to your active applications list as 'Draft'.");
  };

  const handleStartReview = () => {
    setReviewStarted(true);
    const tenders = getErpTenders();
    const existing = tenders.find(t => t.tenderId === tender.tender_id);
    if (existing) {
      existing.status = "Under Review";
      existing.lastModified = new Date().toLocaleTimeString();
      saveErpTenders(tenders);
    }
    alert("Review Started: Tender status set to 'Under Review'.");
  };

  const handleSaveDraft = () => {
    const time = new Date().toLocaleTimeString();
    setDraftTime(time);
    const tenders = getErpTenders();
    const existing = tenders.find(t => t.tenderId === tender.tender_id);
    if (existing) {
      existing.lastModified = time;
      existing.completionPercent = 45;
      saveErpTenders(tenders);
    }
    alert(`Draft Progress Saved: Last Modified at ${time}. Completion: 45%`);
  };

  const handleRequestClarification = () => {
    setClarificationRequested(true);
    addNotification(
      "Client",
      "Clarification Request",
      "Analyst Request Clarification",
      `Analyst Siddharth Jain requested experience/tax clarifications on Tender ${tender.tender_id}.`,
      "border-amber-100 bg-amber-50/20 text-amber-600"
    );
    alert("Clarification Alert: Clarification request transmitted to the Client.");
  };

  const handlePublishReport = () => {
    setReportPublished(true);
    const tenders = getErpTenders();
    const existing = tenders.find(t => t.tenderId === tender.tender_id);
    if (existing) {
      existing.status = "Report Ready";
      existing.owner = "Client";
      existing.completionPercent = 100;
      existing.lastModified = new Date().toLocaleTimeString();
      existing.decision = "Recommended";
      saveErpTenders(tenders);
    }
    addNotification(
      "Client",
      "Analysis Complete",
      "Tender Report Published",
      `Analyst Siddhartha Jain completed and published the compliance brief for Tender ${tender.tender_id}.`,
      "border-emerald-100 bg-emerald-50/20 text-emerald-600"
    );
    alert("Report Published: Status set to 'Report Ready' & 'Delivered'. Client notified.");
  };

  const pdfs = parsePdfs(tender.pdf_link);
  const hasBoq = pdfs.some(url => url.toLowerCase().includes("boq") || url.toLowerCase().includes("quantity"));
  const hasCorr = pdfs.some(url => url.toLowerCase().includes("corrig") || url.toLowerCase().includes("addend"));
  const emdReq = tender.emd && tender.emd !== "N/A" && tender.emd.toLowerCase() !== "exempt";

  const metrics = [
    { name: "Documents Linked", status: pdfs.length > 0 ? "Available" : "Missing", met: pdfs.length > 0, detail: `${pdfs.length} files found` },
    { name: "BOQ spreadsheet", status: hasBoq ? "Available" : "Not Found", met: hasBoq, detail: "Bill of Quantities loaded" },
    { name: "Corrigendum status", status: hasCorr ? "Issued" : "None Issued", met: !hasCorr, detail: hasCorr ? "Revisions available" : "No amendments" },
    { name: "EMD Exempted", status: emdReq ? "Fee Required" : "Exempted", met: !emdReq, detail: emdReq ? `₹${tender.emd} required` : "Exemption active" },
  ];

  const metCount = metrics.filter(m => m.met).length;

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Health Score Ring */}
      <div className="p-4 rounded-2xl border border-[var(--surface-border)] bg-[var(--surface)] space-y-3">
        <p className="text-[10px] font-black text-slate-600 uppercase tracking-widest">Tender Workspace Health</p>
        <div className="flex items-center gap-4">
          <div className="relative w-16 h-16 shrink-0">
            <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90">
              <circle cx="32" cy="32" r="26" fill="none" stroke="currentColor" strokeWidth="7" className="text-slate-100 dark:text-slate-800" />
              <circle cx="32" cy="32" r="26" fill="none"
                stroke="url(#healthGrad)" strokeWidth="7" strokeLinecap="round"
                strokeDasharray={`${(metCount / metrics.length) * 163} 163`} />
              <defs>
                <linearGradient id="healthGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#3b82f6" />
                  <stop offset="100%" stopColor="#10b981" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-base font-black text-slate-800 dark:text-white leading-none">{metCount}</span>
              <span className="text-[8px] text-slate-500 font-bold">/{metrics.length}</span>
            </div>
          </div>
          <div>
            <p className="text-sm font-black text-slate-800 dark:text-white">{Math.round((metCount / metrics.length) * 100)}%</p>
            <p className="text-[10px] text-slate-500 leading-snug">Data indicators<br />verified</p>
          </div>
        </div>
      </div>

      {/* Tender Indicators Checklist */}
      <div className="flex-1 p-4 rounded-2xl border border-[var(--surface-border)] bg-[var(--surface)] space-y-2">
        <p className="text-[10px] font-black text-slate-600 uppercase tracking-widest mb-3">Tender Integrity Checklist</p>
        {metrics.map(({ name, status, met, detail }) => (
          <div key={name} className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-semibold transition-all ${
            met
              ? "bg-emerald-50/60 dark:bg-emerald-900/10 border-emerald-100 dark:border-emerald-900/30 text-slate-700 dark:text-slate-200"
              : "bg-amber-50/60 dark:bg-amber-900/10 border-amber-100 dark:border-amber-900/20 text-slate-700 dark:text-slate-200"
          }`}>
            {met
              ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              : <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
            <div className="flex-1 min-w-0">
              <span className="block leading-tight truncate">{name}</span>
              <span className="text-[9px] text-slate-500 font-medium block mt-0.5">{detail}</span>
            </div>
            <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-full border uppercase shrink-0 ${
              met
                ? "text-emerald-600 bg-emerald-50 border-emerald-200 dark:bg-emerald-900/20"
                : "text-amber-600 bg-amber-50 border-amber-200 dark:bg-amber-900/20"
            }`}>
              {status}
            </span>
          </div>
        ))}
      </div>

      {/* Apply CTA based on Role */}
      <div className="space-y-2 mt-4 pt-4 border-t border-[var(--surface-border)]">
        {role === "Client" && (
          <>
            <button 
              onClick={handleApply}
              disabled={applied}
              className={`w-full py-3 rounded-2xl text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-all shadow-xl shadow-blue-500/25 ${
                applied ? "bg-slate-100 text-slate-500 border border-slate-200" : "bg-gradient-to-r from-blue-600 to-blue-700 text-white"
              }`}
            >
              <Zap className="w-4 h-4" />
              <span>{applied ? "Application Draft Active" : "Apply (Create Draft)"}</span>
            </button>

            <button 
              onClick={handleRequestAnalysis}
              disabled={analysisRequested}
              className="w-full py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-600 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{analysisRequested ? "Queued in Admin List" : "Request Analyst Analysis"}</span>
            </button>

            <button 
              onClick={() => alert("Added to Calendar: Event mapped to your Tender Calendar.")}
              className="w-full py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-600 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Add to Calendar</span>
            </button>
          </>
        )}

        {role === "Analyst" && (
          <>
            {!reviewStarted ? (
              <button 
                onClick={handleStartReview}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Review</span>
              </button>
            ) : (
              <>
                <button 
                  onClick={handleSaveDraft}
                  className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all"
                >
                  <span>Save Draft Progress</span>
                </button>
                {draftTime && (
                  <p className="text-[9px] text-slate-500 font-mono text-center">
                    Last Saved: {draftTime} (Completion: 45%)
                  </p>
                )}

                <button 
                  onClick={handleRequestClarification}
                  disabled={clarificationRequested}
                  className="w-full py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-600 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{clarificationRequested ? "Clarification Pending" : "Request Clarification"}</span>
                </button>

                <button 
                  onClick={handlePublishReport}
                  disabled={reportPublished}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md"
                >
                  <span>{reportPublished ? "Report Published" : "Publish Final Report"}</span>
                </button>
              </>
            )}
          </>
        )}

        {role === "Admin" && (
          <div className="border border-slate-200 bg-slate-50 p-4 rounded-xl space-y-2 text-xs font-semibold text-slate-600">
            <p className="font-bold uppercase text-[9px] text-slate-500">Admin Audit Dossier</p>
            <p>Verification Audit Log: Read-Only</p>
            <p className="font-mono text-[10px]">Tender Status: Verified By Analyst Z</p>
          </div>
        )}
      </div>
    </div>
  );
}


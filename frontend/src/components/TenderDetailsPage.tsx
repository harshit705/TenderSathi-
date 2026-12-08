"use client";

import React, { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, MapPin, Building2, Calendar, IndianRupee, Download,
  ExternalLink, Clock, FileText, Sparkles, Bookmark,
  AlertTriangle, CheckCircle2, FileCode, Shield, TrendingUp,
  Info, Hash, Briefcase, Globe, ArrowRight, ChevronRight,
  Target, Zap, Award, AlertCircle, Eye, BarChart2,
  FileSearch, ScrollText, CheckSquare, XCircle, Activity,
  ArrowLeft, Share2, Bell, RefreshCw, Play
} from "lucide-react";
import { Tender, fetchTenderDetails, fetchSimilarTenders, fetchErpTenders } from "@/lib/api";
import { getErpTenders, saveErpTenders, getErpBids, saveErpBids, addNotification, isValidDate } from "@/lib/erpState";

interface Props {
  tenderId: string | null;
  onClose: () => void;
  onToggleSave: (tender: Tender) => void;
  isSaved: boolean;
  onTenderSelect?: (id: string) => void;
  role?: string;
  onTriggerToast?: (message: string, type?: "success" | "info" | "warning") => void;
}


import { RequiredDocsPanel } from "./tender-details/RequiredDocsPanel";
import { OverviewTab } from "./tender-details/OverviewTab";
import { DocumentsTab } from "./tender-details/DocumentsTab";
import { EligibilityTab } from "./tender-details/EligibilityTab";
import { BOQTab } from "./tender-details/BOQTab";
import { CorrigendumTab } from "./tender-details/CorrigendumTab";
import { BidActivityTab } from "./tender-details/BidActivityTab";
import { daysRemaining, catClass, parsePdfs, safeParseDate, fmt } from "./tender-details/helpers";

type Tab = "overview" | "documents" | "eligibility" | "boq" | "corrigendum" | "bid-activity";

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "overview", label: "Overview", icon: Info },
  { id: "documents", label: "Documents", icon: FileText },
  { id: "eligibility", label: "Eligibility", icon: Shield },
  { id: "boq", label: "BOQ Ledger", icon: FileCode },
  { id: "corrigendum", label: "Corrigendum", icon: AlertTriangle },
  { id: "bid-activity", label: "Bid Activity", icon: Activity },
];

/* ─── MAIN COMPONENT ────────────────────────────────────── */
export default function TenderDetailsPage({ tenderId, onClose, onToggleSave, isSaved, onTenderSelect, role = "Client", onTriggerToast }: Props) {
  const [tender, setTender] = useState<Tender | null>(null);
  const [similar, setSimilar] = useState<Tender[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!tenderId) return;
    setLoading(true);
    setSimilar([]);
    setActiveTab("overview");
    if (scrollRef.current) scrollRef.current.scrollTop = 0;

    async function loadDetails() {
      if (!tenderId) return;
      try {
        const id = tenderId;
        const [d, s] = await Promise.all([
          fetchTenderDetails(id).catch(() => null),
          fetchSimilarTenders(id).catch(() => [])
        ]);

        if (d) {
          setTender(d);
          setSimilar(s);
          return;
        }

        // Fallback for ERP tenders (e.g. TND-RJ-892, TND-DL-104)
        const localTenders = getErpTenders();
        let found = localTenders.find(t => t.tenderId === tenderId);

        if (!found) {
          try {
            const erpList = await fetchErpTenders();
            const raw = erpList.find((t: any) => t.tender_id === tenderId);
            if (raw) {
              found = {
                tenderId: raw.tender_id,
                title: raw.title,
                assignedTo: raw.assigned_to ?? "*Unassigned*",
                status: raw.status ?? "New",
                owner: raw.owner ?? "Admin",
                daysRemaining: 14,
                priority: raw.priority ?? "Medium",
                department: raw.department,
                state: raw.state,
                tenderValue: raw.tender_value,
                publishDate: raw.publish_date,
                closingDate: raw.closing_date,
              };
            }
          } catch (e) {
            console.warn("Could not fetch erp tenders from API fallback", e);
          }
        }

        if (found) {
          setTender({
            tender_id: found.tenderId,
            state: found.state || "N/A",
            department: found.department || "N/A",
            title: found.title || "N/A",
            publish_date: found.publishDate || "N/A",
            closing_date: found.closingDate || "N/A",
            tender_value: found.tenderValue,
            source_website: "https://eproc.gov.in",
            scraped_at: found.lastModified || "",
            tender_category: "Works",
            status: found.status,
            work_description: found.title
          });
        } else {
          setTender(null);
        }
      } catch (err) {
        console.error("Error loading tender details:", err);
        setTender(null);
      } finally {
        setLoading(false);
      }
    }

    loadDetails();
  }, [tenderId]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  if (!tenderId) return null;

  const days = tender ? daysRemaining(tender.closing_date) : 0;
  const isUrgent = days > 0 && days <= 7;
  const isExpired = days <= 0;
  const pdfs = parsePdfs(tender?.pdf_link);

  const hasBoq = pdfs.some(url => url.toLowerCase().includes("boq") || url.toLowerCase().includes("quantity"));
  const hasCorr = pdfs.some(url => url.toLowerCase().includes("corrig") || url.toLowerCase().includes("addend"));
  const emdReq = tender ? (tender.emd && tender.emd !== "N/A" && tender.emd.toLowerCase() !== "exempt") : false;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 flex font-sans"
    >
      {/* Full-screen page */}
      <motion.div
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", stiffness: 280, damping: 30 }}
        className="w-full h-full flex flex-col bg-[var(--background)] overflow-hidden"
      >
        {/* ═══ HERO HEADER ═══════════════════════════════════════ */}
        <div className="command-hero shrink-0 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 rounded-full bg-blue-500/8 blur-3xl -translate-y-1/2 translate-x-1/4 pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-64 h-64 rounded-full bg-violet-500/8 blur-3xl translate-y-1/2 -translate-x-1/4 pointer-events-none" />

          <div className="relative px-6 pt-[calc(1rem+env(safe-area-inset-top))] pb-0 flex items-center justify-between gap-4">
            {/* Back Button */}
            <button onClick={onClose}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white/70 hover:text-white transition-all text-xs font-bold cursor-pointer backdrop-blur-sm shrink-0">
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back to Workspace</span>
            </button>

            <div className="text-[10px] font-black text-white/40 uppercase tracking-widest hidden md:block">
              Tender Workspace Console
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2">
              {tender && (
                <>
                  <button onClick={() => onToggleSave(tender)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      isSaved
                        ? "bg-rose-500/20 border-rose-400/30 text-rose-300"
                        : "bg-white/10 border-white/15 text-white/70 hover:bg-white/15 hover:text-white"
                    }`}>
                    <Bookmark className={`w-3.5 h-3.5 ${isSaved ? "fill-rose-400" : ""}`} />
                    <span className="hidden sm:inline">{isSaved ? "Saved" : "Save"}</span>
                  </button>
                  {tender.details_link && tender.details_link !== "N/A" && (
                    <a href={tender.details_link} target="_blank" rel="noreferrer"
                      onClick={() => {
                        if (tender?.tender_id) {
                          navigator.clipboard.writeText(tender.tender_id);
                          onTriggerToast?.("Opening Portal. Tender ID copied to clipboard. Paste it in portal search if page is empty.", "info");
                        }
                      }}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-blue-500 hover:bg-blue-400 text-white transition-all cursor-pointer shadow-lg shadow-blue-500/30">
                      <Globe className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Open Portal</span>
                      <ExternalLink className="w-3 h-3 opacity-70" />
                    </a>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Hero body */}
          <div className="relative px-6 pt-5 pb-0">
            {loading ? (
              <div className="space-y-3 animate-pulse pb-6">
                <div className="h-4 bg-white/10 rounded w-24" />
                <div className="h-7 bg-white/10 rounded w-2/3" />
                <div className="h-4 bg-white/10 rounded w-1/2" />
              </div>
            ) : tender ? (
              <>
                {/* Badges + Health pills */}
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold border uppercase tracking-wider ${catClass(tender.tender_category)}`}>
                    {tender.tender_category}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-white/10 border border-white/15 text-white/70 uppercase tracking-wider">
                    {tender.state}
                  </span>
                  {isExpired && <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-red-500/20 border border-red-400/30 text-red-300 uppercase">Expired</span>}
                  {isUrgent && !isExpired && <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/20 border border-amber-400/30 text-amber-300 uppercase urgency-pulse">Closing Soon</span>}

                  {/* Real, data-backed Tender Health Indicators */}
                  <div className="flex items-center gap-1.5 ml-auto flex-wrap sm:flex-nowrap">
                    <div className={`flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-black ${
                      pdfs.length > 0 ? "bg-emerald-500/25 border-emerald-400/30 text-emerald-300" : "bg-red-500/25 border-red-400/30 text-red-300"
                    }`}>
                      <FileText className="w-3 h-3" />
                      <span>{pdfs.length > 0 ? "Docs Available" : "No Docs"}</span>
                    </div>

                    <div className={`flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-black ${
                      hasBoq ? "bg-teal-500/25 border-teal-400/30 text-teal-300" : "bg-amber-500/25 border-amber-400/30 text-amber-300"
                    }`}>
                      <ScrollText className="w-3 h-3" />
                      <span>{hasBoq ? "BOQ Available" : "No BOQ"}</span>
                    </div>

                    <div className={`flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-black ${
                      emdReq ? "bg-blue-500/25 border-blue-400/30 text-blue-300" : "bg-slate-500/25 border-slate-400/30 text-slate-300"
                    }`}>
                      <Shield className="w-3 h-3" />
                      <span>{emdReq ? "EMD Required" : "EMD Exempt"}</span>
                    </div>

                    {hasCorr && (
                      <div className="flex items-center gap-1 px-2.5 py-1 rounded-full border bg-amber-500/25 border-amber-400/30 text-amber-300 text-[10px] font-black urgency-pulse">
                        <AlertTriangle className="w-3 h-3" />
                        <span>Corrigendum Issued</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Title */}
                <h1 className="text-lg md:text-xl font-black text-white leading-tight max-w-3xl mb-3">
                  {tender.title}
                </h1>

                {/* Meta row */}
                <div className="flex flex-wrap items-center gap-4 text-white/55 mb-5">
                  <span className="flex items-center gap-1.5 text-xs font-medium">
                    <Building2 className="w-3.5 h-3.5" /> {tender.department}
                  </span>
                  <span className="flex items-center gap-1.5 text-[10px] font-mono">
                    <Hash className="w-3 h-3" /> {tender.tender_id}
                  </span>
                  {tender.location && tender.location !== "N/A" && (
                    <span className="flex items-center gap-1.5 text-[10px] font-medium">
                      <MapPin className="w-3 h-3" /> {tender.location}
                    </span>
                  )}
                </div>

                {/* Quick stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-5">
                  <div className="bg-white/7 border border-white/10 rounded-xl p-3 space-y-1 backdrop-blur-sm">
                    <span className="text-[9px] font-black text-white/40 uppercase tracking-widest flex items-center gap-1">
                      <IndianRupee className="w-3 h-3" /> Value
                    </span>
                    <p className="text-base font-black text-white font-mono leading-none">{tender.value_formatted || "—"}</p>
                  </div>
                  <div className="bg-white/7 border border-white/10 rounded-xl p-3 space-y-1 backdrop-blur-sm">
                    <span className="text-[9px] font-black text-white/40 uppercase tracking-widest flex items-center gap-1">
                      <Shield className="w-3 h-3" /> EMD
                    </span>
                    <p className="text-sm font-black text-white font-mono leading-none">
                      {tender.emd && tender.emd !== "N/A" ? `₹${tender.emd}` : "Exempt"}
                    </p>
                  </div>
                  <div className={`border rounded-xl p-3 space-y-1 backdrop-blur-sm ${isUrgent ? "bg-amber-500/15 border-amber-400/30" : isExpired ? "bg-red-500/15 border-red-400/30" : "bg-white/7 border-white/10"}`}>
                    <span className={`text-[9px] font-black uppercase tracking-widest flex items-center gap-1 ${isUrgent ? "text-amber-300/70" : isExpired ? "text-red-300/70" : "text-white/40"}`}>
                      <Calendar className="w-3 h-3" /> Closes
                    </span>
                    <p className={`text-sm font-black font-mono leading-none ${isUrgent ? "text-amber-200" : isExpired ? "text-red-200" : "text-white"}`}>
                      {fmt(tender.closing_date)}
                    </p>
                  </div>
                  <div className={`border rounded-xl p-3 space-y-1 backdrop-blur-sm ${isExpired ? "bg-red-500/15 border-red-400/30" : isUrgent ? "bg-amber-500/15 border-amber-400/30" : "bg-emerald-500/15 border-emerald-400/30"}`}>
                    <span className={`text-[9px] font-black uppercase tracking-widest flex items-center gap-1 ${isExpired ? "text-red-300/70" : isUrgent ? "text-amber-300/70" : "text-emerald-300/70"}`}>
                      <Clock className="w-3 h-3" /> Remaining
                    </span>
                    <p className={`text-base font-black font-mono leading-none ${isExpired ? "text-red-200" : isUrgent ? "text-amber-200" : "text-emerald-200"}`}>
                      {isExpired ? "Closed" : `${days}d`}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-white/40 text-sm pb-6">Tender not found.</p>
            )}
          </div>

          {/* Tab bar */}
          {tender && (
            <div className="relative px-4 flex items-end gap-0 border-t border-white/8 overflow-x-auto tab-scrollbar">
              {TABS.map(tab => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-4 py-3.5 text-[11px] font-bold transition-all border-b-2 whitespace-nowrap cursor-pointer shrink-0 ${
                      isActive ? "text-white border-blue-400" : "text-white/40 border-transparent hover:text-white/65"
                    }`}>
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                    {tab.id === "documents" && pdfs.length > 0 && (
                      <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-white/15 font-black">{pdfs.length}</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* ═══ SCROLLABLE BODY (two-column layout) ════════════════ */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {loading ? (
            <LoadingSkeleton />
          ) : tender ? (
            <div className="flex gap-0 h-full">
              {/* Main content area */}
              <div className="flex-1 min-w-0 px-4 sm:px-8 py-8">
                <AnimatePresence mode="wait">
                  <motion.div key={activeTab}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}>
                    {activeTab === "overview" && (
                      <div className="space-y-8">
                        <OverviewTab tender={tender} days={days} similar={similar} onTenderSelect={onTenderSelect} />
                        <div className="lg:hidden mt-8 pt-8 border-t border-[var(--surface-border)]">
                          <RequiredDocsPanel tender={tender} role={role} />
                        </div>
                      </div>
                    )}
                    {activeTab === "documents" && <DocumentsTab tender={tender} />}
                    {activeTab === "eligibility" && <EligibilityTab tender={tender} />}
                    {activeTab === "boq" && <BOQTab tender={tender} />}
                    {activeTab === "corrigendum" && <CorrigendumTab tender={tender} />}
                    {activeTab === "bid-activity" && <BidActivityTab tender={tender} days={days} />}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Right panel — fixed width */}
              <div className="w-72 xl:w-80 shrink-0 border-l border-[var(--surface-border)] px-4 py-8 hidden lg:block overflow-y-auto bg-slate-50/30 dark:bg-slate-950/20">
                <RequiredDocsPanel tender={tender} role={role} />
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full space-y-4 text-center px-8">
              <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                <FileSearch className="w-8 h-8 text-slate-300" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-600 dark:text-slate-300">Tender not found</p>
                <p className="text-xs text-slate-500 mt-1">This record may have been removed or is unavailable.</p>
              </div>
              <button onClick={onClose}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition-colors cursor-pointer">
                Go Back
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ─── Loading Skeleton ──────────────────────────────────── */
function LoadingSkeleton() {
  return (
    <div className="flex gap-0 h-full">
      <div className="flex-1 px-4 sm:px-8 py-8 space-y-8 animate-pulse">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[...Array(8)].map((_, i) => <div key={i} className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800/60 shimmer-skeleton" />)}
        </div>
        <div className="space-y-3">
          <div className="h-4 bg-slate-100 dark:bg-slate-800/60 rounded w-32 shimmer-skeleton" />
          <div className="h-32 bg-slate-100 dark:bg-slate-800/60 rounded-xl shimmer-skeleton" />
        </div>
        <div className="space-y-3">
          <div className="h-4 bg-slate-100 dark:bg-slate-800/60 rounded w-28 shimmer-skeleton" />
          <div className="h-52 bg-slate-100 dark:bg-slate-800/60 rounded-xl shimmer-skeleton" />
        </div>
      </div>
      <div className="w-72 xl:w-80 border-l border-[var(--surface-border)] p-6 space-y-4 hidden lg:block animate-pulse">
        <div className="h-32 rounded-xl bg-slate-100 dark:bg-slate-800/60 shimmer-skeleton" />
        <div className="h-64 rounded-xl bg-slate-100 dark:bg-slate-800/60 shimmer-skeleton" />
        <div className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800/60 shimmer-skeleton" />
      </div>
    </div>
  );
}

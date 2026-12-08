"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Briefcase, Clock, IndianRupee, ChevronRight, Plus,
  CheckCircle2, AlertCircle, XCircle, FileSearch,
  Calendar, Building2, ArrowUpRight, Trophy,
  BarChart2, Target, TrendingUp, CheckSquare, Search, Loader2
} from "lucide-react";
import { getErpBids, saveErpBids, addNotification, addAuditLogEntry, BidCard } from "@/lib/erpState";
import { fetchErpBids, createErpBid, updateErpBidStage, fetchTenders, Tender } from "@/lib/api";

const COLUMNS = [
  {
    id: "applied",
    label: "Applied",
    icon: FileSearch,
    color: "text-blue-500",
    bg: "bg-blue-500/10 border-blue-500/20",
    dot: "bg-blue-500",
  },
  {
    id: "under_review",
    label: "Under Review",
    icon: Clock,
    color: "text-amber-500",
    bg: "bg-amber-500/10 border-amber-500/20",
    dot: "bg-amber-500",
  },
  {
    id: "qualified",
    label: "Qualified",
    icon: CheckCircle2,
    color: "text-indigo-500",
    bg: "bg-indigo-500/10 border-indigo-500/20",
    dot: "bg-indigo-500",
  },
  {
    id: "awarded",
    label: "Awarded",
    icon: Trophy,
    color: "text-emerald-500",
    bg: "bg-emerald-500/10 border-emerald-500/20",
    dot: "bg-emerald-500",
  },
  {
    id: "rejected",
    label: "Rejected",
    icon: XCircle,
    color: "text-red-400",
    bg: "bg-red-500/10 border-red-500/20",
    dot: "bg-red-400",
  },
];

function getCategoryColor(cat: string) {
  switch (cat) {
    case "Works": return "bg-amber-500/10 text-amber-600 border-amber-500/20";
    case "Goods": return "bg-teal-500/10 text-teal-600 border-teal-500/20";
    case "Services": return "bg-violet-500/10 text-violet-600 border-violet-500/20";
    default: return "bg-slate-500/10 text-slate-600 border-slate-500/20";
  }
}

function ScoreDot({ score }: { score: number }) {
  const color = score >= 80 ? "text-emerald-500" : score >= 65 ? "text-amber-500" : "text-red-400";
  return (
    <span className={`text-xs font-black ${color}`}>{score}%</span>
  );
}

export default function BidManagementView() {
  const [bids, setBids] = useState<BidCard[]>([]);
  const [selectedBid, setSelectedBid] = useState<BidCard | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoadingBids, setIsLoadingBids] = useState(true);

  const loadBidsFromApi = async () => {
    setIsLoadingBids(true);
    try {
      const apiBids = await fetchErpBids();
      setBids(apiBids);
      saveErpBids(apiBids);
      console.log("[BID_TRACE] Board Data After Refresh:", apiBids.map(b => ({ id: b.id, tender_id: b.tender_id || b.tenderId })));
    } catch (err) {
      console.error("[BID_TRACE] Failed loading bids from API, falling back to local:", err);
      setBids(getErpBids());
    } finally {
      setIsLoadingBids(false);
    }
  };

  useEffect(() => {
    loadBidsFromApi();
  }, []);

  useEffect(() => {
    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === "erp_bids") {
        setBids(getErpBids());
        if (selectedBid) {
          const freshBids = getErpBids();
          const freshSelected = freshBids.find(b => b.id === selectedBid.id);
          if (freshSelected) {
            setSelectedBid(freshSelected);
          }
        }
      }
    };
    window.addEventListener("storage", handleStorageSync);
    return () => window.removeEventListener("storage", handleStorageSync);
  }, [selectedBid]);

  const handleStageChange = async (bidId: string, newStage: BidCard["stage"]) => {
    try {
      const updatedBid = await updateErpBidStage(bidId, newStage);
      await loadBidsFromApi();
      if (selectedBid && selectedBid.id === bidId) {
        setSelectedBid(updatedBid);
      }

      const stageLabels: Record<string, string> = {
        applied: "Applied (Draft)",
        under_review: "Under Evaluation (Review)",
        qualified: "Qualified",
        awarded: "Awarded",
        rejected: "Rejected"
      };

      addNotification(
        "Client",
        "Bid Update",
        `Bid Stage Changed: ${stageLabels[newStage]}`,
        `Your bid for "${updatedBid.title}" has transitioned to stage ${stageLabels[newStage]}.`,
        newStage === "awarded" ? "border-emerald-100 bg-emerald-50/20 text-emerald-600" : newStage === "rejected" ? "border-rose-100 bg-rose-50/20 text-rose-500" : "border-blue-100 bg-blue-50/20 text-blue-600"
      );

      addAuditLogEntry(
        "Client Portfolio",
        "Bid Status Shift",
        bidId,
        newStage === "awarded" ? "Approved" : newStage === "rejected" ? "Rejected" : "Under Review",
        "Procurement Committee",
        `Bid changed stage to ${stageLabels[newStage]}`
      );
    } catch (err: any) {
      alert(`Failed to update stage: ${err.message}`);
    }
  };

  const stats = {
    total: bids.length,
    active: bids.filter(b => b.stage !== "rejected").length,
    qualified: bids.filter(b => b.stage === "qualified" || b.stage === "awarded").length,
    avgScore: bids.length > 0 ? Math.round(bids.reduce((a, b) => a + (b.matchScore ?? b.match_score ?? 0), 0) / bids.length) : 0,
  };

  return (
    <div className="flex-1 overflow-y-auto font-sans h-full">
      {/* Header */}
      <div className="px-6 pt-6 pb-4 border-b border-[var(--surface-border)] bg-[var(--surface)]">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Briefcase className="w-5 h-5 text-blue-500" />
              Bid Workspace Board
            </h2>
            <p className="text-xs font-medium mt-0.5" style={{ color: 'var(--text-muted)' }}>Track your active government bids through submission, review, opening, and final award.</p>
          </div>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-500/20 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Log New Bid Setup
          </button>
        </div>

        {/* Stats Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
          {[
            { label: "Logged Bids", value: stats.total, icon: Briefcase, color: "text-blue-500 bg-blue-500/10" },
            { label: "Active Reviewing", value: stats.active, icon: TrendingUp, color: "text-emerald-500 bg-emerald-500/10" },
            { label: "Qualified / Awarded", value: stats.qualified, icon: Trophy, color: "text-amber-500 bg-amber-500/10" },
            { label: "Avg Doc Checklist", value: `${stats.avgScore}%`, icon: Target, color: "text-violet-500 bg-violet-500/10" },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="flex items-center gap-3 p-3 rounded-xl border border-[var(--surface-border)] bg-[var(--background)]">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${color}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div>
                <p className="text-base font-black leading-none" style={{ color: 'var(--text-primary)' }}>{value}</p>
                <p className="text-[10px] text-slate-500 font-medium mt-0.5">{label}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Kanban Board */}
      <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 min-h-0">
        {COLUMNS.map((col) => {
          const cards = bids.filter(b => b.stage === col.id);
          const Icon = col.icon;
          return (
            <div key={col.id} className="flex flex-col gap-3">
              {/* Column Header */}
              <div className={`flex items-center justify-between px-3 py-2 rounded-xl border ${col.bg}`}>
                <div className="flex items-center gap-2">
                  <Icon className={`w-3.5 h-3.5 ${col.color}`} />
                  <span className={`text-xs font-bold ${col.color}`}>{col.label}</span>
                </div>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${col.bg} ${col.color}`}>
                  {cards.length}
                </span>
              </div>

              {/* Cards */}
              <div className="space-y-3">
                <AnimatePresence>
                  {cards.map((bid, i) => {
                    const tenderIdDisp = bid.tender_id || bid.tenderId || "N/A";
                    console.log(`[BID_TRACE] Rendered Card Bid ID: ${bid.id} | Rendered Card Tender ID: ${tenderIdDisp}`);
                    return (
                      <motion.div
                        key={bid.id}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.06 }}
                        onClick={() => setSelectedBid(bid)}
                        className="bid-card group p-4 rounded-xl cursor-pointer space-y-3" style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)' }}
                      >
                        {/* Category + Match + Tender ID */}
                        <div className="flex items-center justify-between">
                          <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${getCategoryColor(bid.category)}`}>
                            {bid.category}
                          </span>
                          <div className="flex items-center gap-1">
                            <CheckSquare className="w-3 h-3 text-blue-500" />
                            <ScoreDot score={bid.matchScore ?? bid.match_score ?? 75} />
                          </div>
                        </div>

                        {/* Tender ID Badge */}
                        <div className="inline-block px-1.5 py-0.5 rounded bg-slate-500/10 text-slate-600 dark:text-slate-300 font-mono text-[9.5px] font-bold">
                          {tenderIdDisp}
                        </div>

                        {/* Title */}
                        <p className="text-xs font-bold line-clamp-2 leading-snug group-hover:text-blue-500 transition-colors" style={{ color: 'var(--text-primary)' }}>
                          {bid.title}
                        </p>

                        {/* Department */}
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-medium">
                          <Building2 className="w-3 h-3 shrink-0" />
                          <span className="truncate">{bid.department} · {bid.state}</span>
                        </div>

                        {/* Bottom row */}
                        <div className="flex items-center justify-between pt-3 mt-1" style={{ borderTop: '1px solid var(--border)' }}>
                          <div className="flex items-center gap-1 text-[10px] font-bold text-blue-600 font-mono">
                            <IndianRupee className="w-3 h-3" />
                            {bid.value}
                          </div>
                          <div className={`flex items-center gap-1 text-[10px] font-bold ${
                            (bid.daysLeft ?? bid.days_left ?? 0) <= 0 ? "text-red-500" : (bid.daysLeft ?? bid.days_left ?? 0) <= 7 ? "text-amber-500" : "text-slate-500"
                          }`}>
                            <Calendar className="w-3 h-3" />
                            {(bid.daysLeft ?? bid.days_left ?? 0) <= 0 ? "Closed" : `${bid.daysLeft ?? bid.days_left}d`}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>

              {/* Empty state */}
              {cards.length === 0 && (
                <div className="border border-dashed border-[var(--surface-border)] rounded-xl p-6 text-center">
                  <Icon className={`w-6 h-6 mx-auto mb-2 ${col.color} opacity-30`} />
                  <p className="text-[10px] text-slate-500">No bids in this stage</p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Log New Bid Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <LogNewBidModal 
            onClose={() => setIsModalOpen(false)} 
            onSuccess={async () => {
              setIsModalOpen(false);
              await loadBidsFromApi();
            }}
          />
        )}
      </AnimatePresence>

      {/* Bid Detail Drawer */}
      <AnimatePresence>
        {selectedBid && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedBid(null)}
              className="fixed inset-0 bg-black/40 z-40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="drawer-panel fixed right-0 top-0 h-full w-[420px] z-50 flex flex-col shadow-2xl" style={{ backgroundColor: 'var(--bg-card)', borderLeft: '1px solid var(--border)' }}
            >
              {/* Header */}
              <div className="p-6 space-y-3" style={{ borderBottom: '1px solid var(--border)', backgroundColor: 'var(--bg-secondary)' }}>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${getCategoryColor(selectedBid.category)}`}>
                      {selectedBid.category}
                    </span>
                    <span className="font-mono text-[10px] font-extrabold text-blue-600 bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 rounded border border-blue-200">
                      {selectedBid.tender_id || selectedBid.tenderId}
                    </span>
                  </div>
                  <button onClick={() => setSelectedBid(null)} className="p-1.5 rounded-lg cursor-pointer transition-colors" style={{ color: 'var(--text-muted)' }} onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)')} onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}>
                    <XCircle className="w-4 h-4" />
                  </button>
                </div>
                <h3 className="text-sm font-extrabold leading-snug" style={{ color: 'var(--text-primary)' }}>
                  {selectedBid.title}
                </h3>
                <p className="text-xs text-slate-500 flex items-center gap-1.5 font-medium">
                  <Building2 className="w-3 h-3" />
                  {selectedBid.department} · {selectedBid.state}
                </p>
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                {/* Compliance completeness */}
                <div className="p-4 rounded-xl bg-gradient-to-br from-blue-500/5 to-indigo-500/5 border border-blue-500/10 space-y-3">
                  <p className="text-[10px] font-bold text-blue-500 uppercase tracking-wider flex items-center gap-1.5">
                    <CheckSquare className="w-3.5 h-3.5 text-blue-500" /> Compliance Document Completeness
                  </p>
                  <div className="flex items-center gap-4">
                    <div className="text-3xl font-black text-blue-600">{selectedBid.matchScore ?? selectedBid.match_score}%</div>
                    <div className="flex-1">
                      <div className="h-2 rounded-full bg-blue-100 overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${selectedBid.matchScore ?? selectedBid.match_score}%` }}
                          transition={{ duration: 1, ease: "easeOut" }}
                          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500"
                        />
                      </div>
                      <p className="text-[9px] text-slate-500 mt-1">
                        {(selectedBid.matchScore ?? selectedBid.match_score ?? 0) >= 80 ? "Docs Verified & Complete" : (selectedBid.matchScore ?? selectedBid.match_score ?? 0) >= 65 ? "Minor Docs Pending" : "Incomplete Submission Setup"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Key Info */}
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: "Contract Value", value: selectedBid.value, icon: IndianRupee },
                    { label: "Days Left", value: (selectedBid.daysLeft ?? selectedBid.days_left ?? 0) <= 0 ? "Closed" : `${selectedBid.daysLeft ?? selectedBid.days_left} days`, icon: Clock },
                    { label: "Submitted On", value: selectedBid.submittedOn ?? selectedBid.submitted_on, icon: Calendar },
                    { label: "Current Stage", value: COLUMNS.find(c => c.id === selectedBid.stage)?.label || selectedBid.stage, icon: BarChart2 },
                  ].map(({ label, value, icon: Icon }) => (
                    <div key={label} className="p-3 rounded-xl space-y-1" style={{ border: '1px solid var(--border)', backgroundColor: 'var(--bg-secondary)' }}>
                      <p className="text-[9px] text-slate-500 uppercase font-bold tracking-wider flex items-center gap-1">
                        <Icon className="w-3 h-3" /> {label}
                      </p>
                      <p className="text-xs font-extrabold font-mono" style={{ color: 'var(--text-primary)' }}>{value}</p>
                    </div>
                  ))}
                </div>

                {/* Stage Update Controls */}
                <div className="p-4 rounded-lg space-y-2" style={{ border: '1px solid var(--border)', backgroundColor: 'var(--bg-secondary)' }}>
                  <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Update Bid Status</label>
                  <select 
                    value={selectedBid.stage}
                    onChange={(e) => handleStageChange(selectedBid.id, e.target.value as any)}
                    className="w-full rounded px-3 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none font-semibold" style={{ border: '1px solid var(--border)', backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                  >
                    <option value="applied">Applied (Draft)</option>
                    <option value="under_review">Under Evaluation (Review)</option>
                    <option value="qualified">Qualified</option>
                    <option value="awarded">Awarded</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
              </div>

              {/* Footer CTA */}
              <div className="p-4 space-y-2" style={{ borderTop: '1px solid var(--border)', backgroundColor: 'var(--bg-secondary)' }}>
                <button onClick={() => setSelectedBid(null)} className="w-full py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer" style={{ border: '1px solid var(--border)', color: 'var(--text-secondary)' }} onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)')} onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}>
                  Close
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

// Modal component for selecting real tenders and submitting bid setup
function LogNewBidModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTender, setSelectedTender] = useState<Tender | null>(null);
  const [stage, setStage] = useState<"applied">("applied");
  const [matchScore, setMatchScore] = useState<number>(80);
  const [isLoadingTenders, setIsLoadingTenders] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    async function loadCandidateTenders() {
      setIsLoadingTenders(true);
      try {
        const res = await fetchTenders({ page: 1, limit: 100, search: searchQuery });
        setTenders(res.data);
      } catch (err: any) {
        console.error("Failed to load candidate tenders:", err);
      } finally {
        setIsLoadingTenders(false);
      }
    }
    loadCandidateTenders();
  }, [searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTender) {
      setErrorMessage("Please select a tender from the list.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const traceId = `BID_TRACE_${Date.now()}`;
    const payload = {
      tender_id: selectedTender.tender_id,
      stage,
      match_score: matchScore
    };

    console.log(`[${traceId}]`);
    console.log(`Selected Tender ID: ${selectedTender.tender_id}`);
    console.log(`Selected Tender Title: ${selectedTender.title}`);
    console.log(`Form Values:`, { stage, matchScore });
    console.log(`Frontend Request Payload:`, payload);
    console.log(`API Endpoint: POST /api/erp/bids`);

    try {
      const createdBid = await createErpBid(payload);
      console.log(`Backend Response:`, createdBid);
      console.log(`Frontend Received Response:`, createdBid);
      console.log(`Created Bid ID: ${createdBid.id}`);
      
      addNotification(
        "Admin",
        "Bid Created",
        "Official Tender Bid Initialized",
        `Bid registered for "${selectedTender.title}" (ID: ${selectedTender.tender_id})`,
        "border-blue-100 bg-blue-50/20 text-blue-600"
      );

      onSuccess();
    } catch (err: any) {
      console.error(`[${traceId}] Submission Error:`, err);
      setErrorMessage(err.message || "Failed to create bid. Duplicate tender or network error.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-2xl rounded-2xl p-6 shadow-2xl space-y-5 flex flex-col max-h-[90vh]"
        style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)' }}
      >
        <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border)' }}>
          <div>
            <h3 className="text-base font-extrabold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Plus className="w-4 h-4 text-blue-500" />
              Log New Bid Setup
            </h3>
            <p className="text-xs font-medium mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Select an official government tender from database to initialize tracking.
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
            <XCircle className="w-5 h-5" />
          </button>
        </div>

        {errorMessage && (
          <div className="p-3 text-xs font-semibold rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 flex-1 overflow-y-auto pr-1">
          {/* Search Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
              1. Search & Select Tender <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search by Tender ID, Title, Department or State..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                style={{ border: '1px solid var(--border)', backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>

          {/* Tender Candidate List */}
          <div className="h-44 overflow-y-auto border rounded-xl p-2 space-y-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-secondary)' }}>
            {isLoadingTenders ? (
              <div className="h-full flex items-center justify-center gap-2 text-xs text-slate-500 font-medium">
                <Loader2 className="w-4 h-4 animate-spin text-blue-500" /> Loading database tenders...
              </div>
            ) : tenders.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 font-medium">
                No tenders found matching search query.
              </div>
            ) : (
              tenders.map((t) => {
                const isSelected = selectedTender?.tender_id === t.tender_id;
                return (
                  <div
                    key={t.tender_id}
                    onClick={() => setSelectedTender(t)}
                    className={`p-3 rounded-lg cursor-pointer transition-all border ${
                      isSelected
                        ? "bg-blue-500/10 border-blue-500 text-blue-600"
                        : "border-[var(--border)] hover:bg-[var(--bg-card-hover)] text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-500">
                        {t.tender_id}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400">
                        {t.state} · {t.tender_category}
                      </span>
                    </div>
                    <p className="text-xs font-bold mt-1 line-clamp-1">{t.title}</p>
                    <div className="flex items-center justify-between mt-1 text-[10px] text-slate-500">
                      <span>{t.department}</span>
                      <span className="font-mono font-bold text-blue-600">{t.value_formatted || `₹${t.tender_value ?? 'N/A'}`}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Selected Tender Summary */}
          {selectedTender && (
            <div className="p-3 rounded-xl bg-blue-500/5 border border-blue-500/20 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-bold text-blue-600 uppercase tracking-wider">
                <span>Selected Tender Context</span>
                <span className="font-mono">{selectedTender.tender_id}</span>
              </div>
              <p className="text-xs font-extrabold line-clamp-1 text-slate-900 dark:text-slate-100">{selectedTender.title}</p>
              <div className="text-[10px] text-slate-500 flex justify-between font-medium">
                <span>{selectedTender.department} ({selectedTender.state})</span>
                <span>Deadline: {selectedTender.closing_date}</span>
              </div>
            </div>
          )}

          {/* Setup Config */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="space-y-1">
              <label className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>Initial Stage</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as any)}
                className="w-full p-2 text-xs rounded-xl font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                style={{ border: '1px solid var(--border)', backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
              >
                <option value="applied">Applied (Draft)</option>
              </select>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>Compliance Match Score</label>
                <span className="text-xs font-black text-blue-600">{matchScore}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={matchScore}
                onChange={(e) => setMatchScore(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600 mt-2"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold rounded-xl border border-[var(--border)] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!selectedTender || isSubmitting}
              className="flex items-center gap-2 px-5 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 transition-all shadow-lg shadow-blue-500/20 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving Bid...
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" /> Initialize Bid Setup
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

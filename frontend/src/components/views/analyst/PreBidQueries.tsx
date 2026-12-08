"use client";

import React, { useState, useEffect } from "react";
import { BookOpen, AlertCircle, CheckCircle2, ClipboardList, HelpCircle } from "lucide-react";
import { getErpTenders, getFilteredTendersForAnalyst, TenderWorkflow } from "@/lib/erpState";
import { fetchPreBidQueries, createPreBidQuery } from "@/lib/api";

export interface PreBidQuery {
  id: string;
  tender_id: string;
  question: string;
  created_by: string;
  created_at: string;
  status: "Draft" | "Submitted" | "Answered" | "Closed";
  answer?: string;
}

export default function PreBidQueries() {
  const [analystName] = useState(() =>
    typeof window !== "undefined" ? localStorage.getItem("tendersathi_username") || "Harshit" : "Harshit"
  );

  const [queries, setQueries] = useState<PreBidQuery[]>([]);
  const [loading, setLoading] = useState(true);
  const [assignedTenders, setAssignedTenders] = useState<TenderWorkflow[]>([]);
  const [targetTenderId, setTargetTenderId] = useState("");
  const [newQuestion, setNewQuestion] = useState("");
  const [queryStatus, setQueryStatus] = useState<"Draft" | "Submitted">("Submitted");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    fetchPreBidQueries(analystName + " (Analyst)")
      .then(data => {
        setQueries(data);
      })
      .finally(() => setLoading(false));

    const allTenders = getErpTenders();
    const filtered = getFilteredTendersForAnalyst(allTenders, analystName);
    setAssignedTenders(filtered);
    if (filtered.length > 0) setTargetTenderId(filtered[0].tenderId);
  }, [analystName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestion.trim() || !targetTenderId) return;

    const now = new Date();
    const createdAt = now.toLocaleDateString("en-IN") + " " + now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });

    const newItem: PreBidQuery = {
      id: `q-${Date.now()}`,
      tender_id: targetTenderId,
      question: newQuestion.trim(),
      created_by: `${analystName} (Analyst)`,
      created_at: createdAt,
      status: queryStatus,
      answer: queryStatus === "Submitted" ? "Awaiting authority response." : "Draft query saved.",
    };

    await createPreBidQuery({
      id: newItem.id,
      tender_id: newItem.tender_id,
      question: newItem.question,
      created_by: newItem.created_by,
      created_at: newItem.created_at,
      status: newItem.status,
    });

    setQueries(prev => [newItem, ...prev]);
    setNewQuestion("");
    setSuccess(true);
    setTimeout(() => setSuccess(false), 3000);
  };

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] p-6 space-y-6 overflow-y-auto font-sans">
      <div className="space-y-1">
        <h2 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-slate-600" />
          Pre-Bid Clarifications & Queries
        </h2>
        <p className="text-[10px] text-slate-500 font-medium">Log and track pre-bid clarifications submitted to procurement authority boards.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-grow">
        {/* Queries List */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between shadow-sm min-h-[400px]">
          <div className="space-y-1 mb-4">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-blue-500" />
              Submitted Clarification Log
            </h3>
          </div>
          <div className="flex-grow overflow-y-auto space-y-4 max-h-[500px] pr-2">
            {loading ? (
              <p className="text-xs text-slate-500 text-center py-16">Loading queries…</p>
            ) : queries.length === 0 ? (
              <div className="text-center py-20 text-slate-500 italic text-xs space-y-2">
                <HelpCircle className="w-8 h-8 text-slate-300 mx-auto" />
                <p>No queries logged yet in the evaluation workspace.</p>
              </div>
            ) : (
              queries.map((q) => (
                <div key={q.id} className="border border-slate-200 rounded-lg p-4 space-y-2.5 bg-[#F8FAFC] hover:shadow-sm transition-shadow">
                  <div className="flex justify-between items-center text-[10px] font-semibold">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-700 bg-slate-200/50 px-1.5 py-0.5 rounded">{q.tender_id}</span>
                      <span className="text-slate-500">Logged on {q.created_at}</span>
                    </div>
                    <span className={`px-2 py-0.5 rounded font-extrabold uppercase border ${
                      q.status === "Answered"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-600"
                        : q.status === "Draft"
                        ? "bg-slate-100 border-slate-200 text-slate-600"
                        : "bg-amber-50 border-amber-200 text-amber-600 animate-pulse"
                    }`}>
                      {q.status}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-800 leading-normal">{q.question}</p>
                  <div className="border-t border-slate-200/80 pt-2 text-[10px] font-semibold">
                    <span className="text-slate-500 font-bold block">Authority Response:</span>
                    <p className="text-slate-600 mt-0.5 italic leading-relaxed">{q.answer || "N/A"}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Create Query */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between shadow-sm">
          <div>
            <div className="space-y-1 mb-4">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Log Clarification Query</h3>
            </div>
            {assignedTenders.length === 0 ? (
              <div className="text-center py-12 text-slate-500 italic text-xs leading-normal">
                <p>No assigned tenders found. Assign a tender in the Admin portal to select a query target.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 font-semibold text-xs">
                <div className="space-y-1">
                  <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Target Tender</label>
                  <select value={targetTenderId} onChange={e => setTargetTenderId(e.target.value)} className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-white text-slate-800 font-semibold shadow-sm">
                    {assignedTenders.map(t => (
                      <option key={t.tenderId} value={t.tenderId}>[{t.tenderId}] {t.title.substring(0, 30)}...</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Submission Target</label>
                  <select value={queryStatus} onChange={e => setQueryStatus(e.target.value as any)} className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-white text-slate-800 font-semibold shadow-sm">
                    <option value="Submitted">Submit directly to Authority board</option>
                    <option value="Draft">Save query draft for local review</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Query / Clarification Text</label>
                  <textarea rows={5} value={newQuestion} onChange={e => setNewQuestion(e.target.value)} placeholder="Details of contradiction, missing documents, or clarification requested..." className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none text-slate-800 font-medium leading-relaxed" />
                </div>
                <button type="submit" className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded text-xs transition-colors flex items-center justify-center cursor-pointer shadow-sm shadow-blue-500/10">
                  <span>Log Query Entry</span>
                </button>
              </form>
            )}
          </div>
          <div className="mt-6 border-t border-slate-100 pt-4 flex items-start gap-2 text-[10px] text-slate-500 font-semibold leading-normal">
            <AlertCircle className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
            <span>Pre-bid queries must conform to format outlines defined in authority guidelines.</span>
          </div>
        </div>
      </div>

      {success && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded shadow bg-slate-900 border border-slate-800 text-white flex items-center gap-2 text-xs font-bold font-sans animate-bounce">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Clarification Query logged successfully!</span>
        </div>
      )}
    </div>
  );
}

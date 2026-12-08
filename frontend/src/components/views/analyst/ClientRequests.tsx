"use client";

import React, { useState, useEffect } from "react";
import {
  HelpCircle,
  Search,
  MessageSquare,
  CheckCircle2,
  Send,
  ChevronRight
} from "lucide-react";
import { fetchClientRequests, replyToClientRequest } from "@/lib/api";

export interface ClientRequest {
  id: string;
  tender_id: string;
  client_name: string;
  request_type: string;
  question: string;
  created_at: string;
  status: "Pending" | "Resolved";
  assigned_analyst: string;
  answer?: string;
  answered_at?: string;
}

export default function ClientRequests() {
  const [analystName] = useState(() =>
    typeof window !== "undefined" ? localStorage.getItem("tendersathi_username") || "Harshit" : "Harshit"
  );

  const [requests, setRequests] = useState<ClientRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRequestId, setSelectedRequestId] = useState<string>("");
  const [responseText, setResponseText] = useState("");
  const [searchText, setSearchText] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchClientRequests(analystName + " (Analyst)")
      .then(data => {
        setRequests(data);
        if (data.length > 0) setSelectedRequestId(data[0].id);
      })
      .finally(() => setLoading(false));
  }, [analystName]);

  const activeRequest = requests.find(r => r.id === selectedRequestId);

  const handleSubmitResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRequest || !responseText.trim()) return;

    const now = new Date();
    const answeredAt = now.toLocaleDateString("en-IN") + " " + now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });

    await replyToClientRequest(activeRequest.id, responseText.trim(), answeredAt);
    setRequests(prev => prev.map(r => r.id === activeRequest.id
      ? { ...r, status: "Resolved" as const, answer: responseText.trim(), answered_at: answeredAt }
      : r
    ));
    setResponseText("");
    setSuccessMsg("Response submitted and client notified!");
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  const filteredList = requests.filter(r => {
    const matchesSearch =
      r.tender_id.toLowerCase().includes(searchText.toLowerCase()) ||
      r.client_name.toLowerCase().includes(searchText.toLowerCase()) ||
      r.question.toLowerCase().includes(searchText.toLowerCase());
    const matchesType = typeFilter === "ALL" || r.request_type === typeFilter;
    const matchesStatus = statusFilter === "ALL" || r.status === statusFilter;
    return matchesSearch && matchesType && matchesStatus;
  });

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] p-6 space-y-6 overflow-y-auto font-sans">
      <div className="space-y-1">
        <h2 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-slate-600" />
          Client Opportunity Requests
        </h2>
        <p className="text-[10px] text-slate-500 font-medium">
          Address clarifications and eligibility evaluation questions submitted by bidding clients.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-grow min-h-[500px]">
        {/* Left Panel */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between shadow-sm">
          <div className="space-y-4 flex-grow flex flex-col">
            {/* Filter Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-slate-100 pb-4 shrink-0">
              <div className="relative w-full sm:max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-600 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search requests..."
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded text-xs text-slate-800 placeholder-slate-400 font-semibold focus:outline-blue-500 shadow-sm bg-slate-50/50 focus:bg-white transition-colors"
                />
              </div>
              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border border-slate-200 rounded px-2.5 py-1.5 text-xs text-slate-600 bg-white font-semibold cursor-pointer hover:border-slate-300">
                  <option value="ALL">All Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Resolved">Resolved</option>
                </select>
                <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="border border-slate-200 rounded px-2.5 py-1.5 text-xs text-slate-600 bg-white font-semibold cursor-pointer hover:border-slate-300">
                  <option value="ALL">All Query Types</option>
                  <option value="EMD Waiver Check">EMD Waiver Check</option>
                  <option value="JV Eligibility">JV Eligibility</option>
                  <option value="Technical Bid Review">Technical Bid Review</option>
                  <option value="General Query">General Query</option>
                </select>
              </div>
            </div>

            {/* List */}
            <div className="flex-grow overflow-y-auto space-y-3 max-h-[450px] pr-1 mt-2">
              {loading ? (
                <p className="text-xs text-slate-500 text-center py-16">Loading requests…</p>
              ) : filteredList.length === 0 ? (
                <div className="text-center py-24 text-slate-500 italic text-xs space-y-2">
                  <MessageSquare className="w-8 h-8 text-slate-355 mx-auto" />
                  <p>No client requests match your criteria.</p>
                </div>
              ) : (
                filteredList.map((req) => (
                  <div
                    key={req.id}
                    onClick={() => setSelectedRequestId(req.id)}
                    className={`border rounded-lg p-4 cursor-pointer transition-all ${
                      selectedRequestId === req.id
                        ? "border-blue-500 bg-blue-50/10 shadow-sm"
                        : "border-slate-200 bg-[#F8FAFC] hover:border-slate-300 hover:bg-white"
                    }`}
                  >
                    <div className="flex justify-between items-center text-[10px] font-bold">
                      <div className="flex items-center gap-2">
                        <span className="font-mono bg-slate-200/50 text-slate-700 px-1.5 py-0.5 rounded">{req.tender_id}</span>
                        <span className="text-slate-600">{req.client_name}</span>
                      </div>
                      <span className={`px-2 py-0.5 rounded uppercase border text-[9px] ${
                        req.status === "Resolved"
                          ? "bg-emerald-50 border-emerald-200 text-emerald-600"
                          : "bg-amber-50 border-amber-200 text-amber-600 animate-pulse"
                      }`}>
                        {req.status}
                      </span>
                    </div>
                    <div className="mt-2.5 flex justify-between items-start gap-4">
                      <div className="space-y-1">
                        <span className="text-[9px] font-extrabold text-blue-600 uppercase tracking-wider block">{req.request_type}</span>
                        <p className="text-xs text-slate-800 font-semibold line-clamp-2 leading-relaxed">{req.question}</p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-500 mt-2 shrink-0" />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Panel */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm flex flex-col justify-between min-h-[400px]">
          {activeRequest ? (
            <div className="flex flex-col h-full justify-between space-y-4">
              <div className="space-y-4 overflow-y-auto max-h-[360px] pr-1">
                <div className="border-b border-slate-100 pb-3">
                  <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider block">Target Opportunity</span>
                  <h4 className="text-xs font-bold text-slate-800 leading-snug">{activeRequest.client_name}</h4>
                  <p className="text-[10px] font-mono text-slate-600 font-bold mt-1">ID: {activeRequest.tender_id}</p>
                </div>
                <div className="space-y-2">
                  <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider block">Clarification Question</span>
                  <div className="bg-slate-50 border border-slate-200 rounded p-3 text-xs font-semibold text-slate-700 leading-relaxed">{activeRequest.question}</div>
                  <span className="text-[9px] text-slate-500 font-medium block text-right">Submitted at: {activeRequest.created_at}</span>
                </div>
                {activeRequest.status === "Resolved" && (
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <span className="text-[9px] text-emerald-600 font-bold uppercase tracking-wider flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Resolved Answer
                    </span>
                    <div className="bg-emerald-50/20 border border-emerald-200 rounded p-3 text-xs font-semibold text-slate-700 leading-relaxed">{activeRequest.answer}</div>
                    <span className="text-[9px] text-slate-500 font-medium block text-right">Replied at: {activeRequest.answered_at}</span>
                  </div>
                )}
              </div>
              {activeRequest.status === "Pending" ? (
                <form onSubmit={handleSubmitResponse} className="space-y-3 pt-3 border-t border-slate-100 shrink-0">
                  <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Write Response Clarification</label>
                  <textarea rows={4} value={responseText} onChange={(e) => setResponseText(e.target.value)} placeholder="Type your compliance audit or instructions response here..." className="w-full border border-slate-200 rounded p-2.5 text-xs text-slate-800 font-semibold focus:outline-blue-500 focus:bg-white bg-slate-50/50 shadow-sm leading-relaxed" required />
                  <button type="submit" className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-md cursor-pointer">
                    <Send className="w-3.5 h-3.5" />
                    <span>Submit Response</span>
                  </button>
                </form>
              ) : (
                <div className="pt-3 border-t border-slate-100 shrink-0">
                  <div className="bg-emerald-50 border border-emerald-100 rounded p-2.5 text-emerald-700 text-[10px] font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Response sent to client dashboard. Record locked.</span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-20 text-slate-500 italic text-xs space-y-2 my-auto">
              <HelpCircle className="w-8 h-8 text-slate-300 mx-auto" />
              <p>Select a request from the list to view details and submit responses.</p>
            </div>
          )}
        </div>
      </div>

      {successMsg && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-lg shadow-xl bg-slate-900 border border-slate-800 text-white flex items-center gap-2.5 text-xs font-bold font-sans">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}
    </div>
  );
}

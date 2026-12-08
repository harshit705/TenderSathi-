"use client";

import React, { useState, useEffect, useMemo } from "react";
import { 
  FileText, 
  Search, 
  Play, 
  CheckCircle2, 
  Clock, 
  AlertTriangle,
  ClipboardList,
  SlidersHorizontal,
  ChevronRight
} from "lucide-react";
import { getErpTenders, getFilteredTendersForAnalyst, TenderWorkflow, useStorageSync, STORAGE_KEYS } from "@/lib/erpState";
import { fetchTenders } from "@/lib/api";

interface AssignedTendersProps {
  onTenderEvaluate: (tenderId: string) => void;
  setActiveTab: (tab: string) => void;
}

export default function AssignedTenders({ onTenderEvaluate, setActiveTab }: AssignedTendersProps) {
  const [analystName] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("tendersathi_username") || "Harshit";
    }
    return "Harshit";
  });

  const [tenders, setTenders] = useState<TenderWorkflow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");

  useEffect(() => {
    async function loadAssignedTenders() {
      setLoading(true);
      try {
        const res = await fetchTenders({ limit: 150 });
        const localTenders = getErpTenders();
        const localMap = new Map(localTenders.map(t => [t.tenderId, t]));

        const backendTenderIds = new Set(res.data.map((t: any) => t.tender_id));
        const mergedFromBackend = res.data.map((t: any) => {
          const local = localMap.get(t.tender_id);
          if (local) {
            return {
              ...local,
              title: t.title || local.title,
              department: t.department || local.department,
              state: t.state || local.state,
              tenderValue: t.tender_value || local.tenderValue,
            };
          }
          return {
            tenderId: t.tender_id,
            title: t.title,
            assignedTo: "*Unassigned*",
            status: "New" as const,
            owner: "Admin" as const,
            daysRemaining: 14,
            priority: "Medium" as const,
            completionPercent: 0,
            lastModified: "Never",
            department: t.department,
            state: t.state,
            tenderValue: t.tender_value,
            publishDate: t.publish_date,
            closingDate: t.closing_date,
          };
        });

        const extraLocal = localTenders.filter(lt => !backendTenderIds.has(lt.tenderId));
        const merged = [...mergedFromBackend, ...extraLocal];

        const filtered = getFilteredTendersForAnalyst(merged, analystName);
        setTenders(filtered);
      } catch (err) {
        console.error("Error loading assigned tenders:", err);
        setTenders(getFilteredTendersForAnalyst(getErpTenders(), analystName));
      } finally {
        setLoading(false);
      }
    }
    loadAssignedTenders();
  }, [analystName]);

  const formatTenderValue = (val?: number) => {
    if (!val) return "Estimating...";
    if (val >= 10000000) return `₹ ${(val / 10000000).toFixed(2)} Cr`;
    if (val >= 100000) return `₹ ${(val / 100000).toFixed(2)} L`;
    return `₹ ${val.toLocaleString("en-IN")}`;
  };

  // Filter list based on search term, status, and priority
  const filteredTenders = tenders.filter(t => {
    const matchesSearch = 
      t.tenderId.toLowerCase().includes(searchText.toLowerCase()) ||
      t.title.toLowerCase().includes(searchText.toLowerCase()) ||
      (t.department || "").toLowerCase().includes(searchText.toLowerCase()) ||
      (t.state || "").toLowerCase().includes(searchText.toLowerCase());
    
    const matchesStatus = statusFilter === "ALL" || t.status === statusFilter;
    const matchesPriority = priorityFilter === "ALL" || t.priority === priorityFilter;

    return matchesSearch && matchesStatus && matchesPriority;
  });

  const handleEvaluateClick = (tenderId: string) => {
    onTenderEvaluate(tenderId);
    setActiveTab("tender-analysis");
  };

  useStorageSync(STORAGE_KEYS.TENDERS, () => {
    try {
      const localTenders = getErpTenders();
      const filtered = getFilteredTendersForAnalyst(localTenders, analystName);
      setTenders(prev => {
        if (JSON.stringify(prev) !== JSON.stringify(filtered)) {
          return filtered;
        }
        return prev;
      });
    } catch (err) {
      console.error(err);
    }
  });

  // KPI Calculations with useMemo
  const kpiData = useMemo(() => {
    const totalAssigned = tenders.length;
    const underReview = tenders.filter(t => t.status === "Under Review" || t.status === "Assigned").length;
    const completed = tenders.filter(t => t.status === "Report Ready" || t.status === "Delivered").length;
    const urgent = tenders.filter(t => t.priority === "High" && t.status !== "Closed" && t.status !== "Delivered").length;
    return { totalAssigned, underReview, completed, urgent };
  }, [tenders]);

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] p-6 space-y-6 overflow-y-auto font-sans">
      
      {/* 1. Page Header */}
      <div className="space-y-1">
        <h2 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-slate-600" />
          Assigned Opportunities Queue
        </h2>
        <p className="text-[10px] text-slate-500 font-medium">
          Manage and review tenders allocated to you for criteria assessment. Select any item to begin checking compliance.
        </p>
      </div>

      {/* 2. Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 shrink-0">
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between hover:shadow-sm transition-shadow">
          <div className="flex justify-between items-center text-slate-500">
            <span className="text-[9px] font-bold uppercase tracking-wider">Total Allocated</span>
            <FileText className="w-4 h-4 text-blue-500" />
          </div>
          <div className="mt-2">
            <h3 className="text-lg font-black text-slate-900 font-mono">{kpiData.totalAssigned}</h3>
            <span className="text-[8px] text-slate-600 font-bold block mt-0.5">Tenders assigned to workspace</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between hover:shadow-sm transition-shadow">
          <div className="flex justify-between items-center text-slate-500">
            <span className="text-[9px] font-bold uppercase tracking-wider">Under Review</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2">
            <h3 className="text-lg font-black text-slate-900 font-mono">{kpiData.underReview}</h3>
            <span className="text-[8px] text-slate-600 font-bold block mt-0.5">Awaiting recommendation locks</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between hover:shadow-sm transition-shadow">
          <div className="flex justify-between items-center text-slate-500">
            <span className="text-[9px] font-bold uppercase tracking-wider">Completed Reviews</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2">
            <h3 className="text-lg font-black text-slate-900 font-mono">{kpiData.completed}</h3>
            <span className="text-[8px] text-slate-600 font-bold block mt-0.5">Report compiled and delivered</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between hover:shadow-sm transition-shadow">
          <div className="flex justify-between items-center text-slate-500">
            <span className="text-[9px] font-bold uppercase tracking-wider">Urgent Warnings</span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-2">
            <h3 className="text-lg font-black text-slate-900 font-mono">{kpiData.urgent}</h3>
            <span className="text-[8px] text-slate-600 font-bold block mt-0.5">High priority active timelines</span>
          </div>
        </div>
      </div>

      {/* 3. Search and Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shrink-0 shadow-sm">
        <div className="relative w-full sm:max-w-xs">
          <Search className="w-3.5 h-3.5 text-slate-600 absolute left-3 top-2.5" />
          <input 
            type="text" 
            placeholder="Search assigned tenders..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded text-xs text-slate-800 placeholder-slate-400 font-semibold focus:outline-blue-500 shadow-sm bg-slate-50/50 focus:bg-white transition-colors"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="flex items-center gap-1.5 text-slate-500 text-xs font-bold">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters:</span>
          </div>

          <select 
            value={statusFilter} 
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-slate-200 rounded px-2.5 py-1.5 text-xs text-slate-600 focus:outline-none bg-white font-semibold cursor-pointer hover:border-slate-300"
          >
            <option value="ALL">All Statuses</option>
            <option value="Assigned">Assigned</option>
            <option value="Under Review">Under Review</option>
            <option value="Report Ready">Report Ready</option>
            <option value="Delivered">Delivered</option>
          </select>

          <select 
            value={priorityFilter} 
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="border border-slate-200 rounded px-2.5 py-1.5 text-xs text-slate-600 focus:outline-none bg-white font-semibold cursor-pointer hover:border-slate-300"
          >
            <option value="ALL">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>
      </div>

      {/* 4. Table Queue */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 min-h-[350px] flex flex-col justify-between flex-grow shadow-sm">
        <div className="flex-grow overflow-x-auto">
          {loading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-11 bg-slate-50 rounded animate-pulse w-full border border-slate-100" />
              ))}
            </div>
          ) : filteredTenders.length === 0 ? (
            <div className="text-center py-24 text-slate-500 italic text-xs space-y-2">
              <ClipboardList className="w-8 h-8 text-slate-600 mx-auto" />
              <p>No matching assigned tenders found.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[9px] tracking-wider bg-slate-50/50">
                  <th className="py-2.5 px-3">Tender ID</th>
                  <th className="py-2.5 px-3">State Source</th>
                  <th className="py-2.5 px-3">Tender Title Details</th>
                  <th className="py-2.5 px-3">Valuation</th>
                  <th className="py-2.5 px-3">Priority</th>
                  <th className="py-2.5 px-3">Progress</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredTenders.map((tender) => {
                  const percent = tender.completionPercent || 0;
                  return (
                    <tr 
                      key={tender.tenderId} 
                      className="hover:bg-slate-50/50 transition-colors group"
                    >
                      <td className="py-3 px-3 font-mono font-bold text-slate-600">{tender.tenderId}</td>
                      <td className="py-3 px-3 font-bold text-slate-600 uppercase text-[10px]">{tender.state || "N/A"}</td>
                      <td className="py-3 px-3 text-slate-800">
                        <div className="font-semibold text-slate-800 truncate max-w-[280px]" title={tender.title}>
                          {tender.title}
                        </div>
                        <div className="text-[9px] text-slate-500 font-medium truncate max-w-[280px]">
                          {tender.department || "N/A"}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-900 font-mono font-bold">{formatTenderValue(tender.tenderValue)}</td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${
                          tender.priority === "High" 
                            ? "bg-rose-50 border-rose-200 text-rose-500" 
                            : tender.priority === "Medium"
                            ? "bg-amber-50 border-amber-200 text-amber-500"
                            : "bg-slate-50 border-slate-200 text-slate-600"
                        }`}>
                          {tender.priority}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2 w-24">
                          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                            <div 
                              className={`h-full rounded-full transition-all ${
                                percent === 100 ? "bg-emerald-500" : "bg-blue-600"
                              }`} 
                              style={{ width: `${percent}%` }} 
                            />
                          </div>
                          <span className="font-mono text-[10px] text-slate-600 font-bold shrink-0">{percent}%</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            tender.status === "Report Ready" || tender.status === "Delivered"
                              ? "bg-emerald-500" 
                              : "bg-amber-500 animate-pulse"
                          }`} />
                          <span className="font-semibold">{tender.status}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => handleEvaluateClick(tender.tenderId)}
                          className={`px-3 py-1 rounded font-bold text-[10px] uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer transition-all border ${
                            tender.evaluationSubmitted
                              ? "border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 text-emerald-600"
                              : "border-blue-200 bg-blue-50/50 hover:bg-blue-50 text-blue-600"
                          }`}
                        >
                          <span>{tender.evaluationSubmitted ? "View Report" : "Evaluate"}</span>
                          <ChevronRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

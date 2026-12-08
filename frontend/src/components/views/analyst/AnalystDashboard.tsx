"use client";

import React, { useEffect, useState, useMemo } from "react";
import { 
  FileText, 
  AlertTriangle, 
  CheckSquare, 
  Clock, 
  TrendingUp, 
  ClipboardList
} from "lucide-react";
import { fetchTenders } from "@/lib/api";
import { getErpTenders, getFilteredTendersForAnalyst, useStorageSync, STORAGE_KEYS } from "@/lib/erpState";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

interface AnalystDashboardProps {
  onTenderSelect: (tenderId: string) => void;
  setActiveTab: (tab: string) => void;
}

export default function AnalystDashboard({ onTenderSelect, setActiveTab }: AnalystDashboardProps) {
  const [assignedTenders, setAssignedTenders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);

  // Lazy load current analyst name
  const [analystName] = useState(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("tendersathi_username");
      return stored || "Harshit";
    }
    return "Harshit";
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    async function loadAnalystData() {
      setLoading(true);
      try {
        // Fetch live tenders from PostgreSQL backend
        const res = await fetchTenders({ limit: 150 });
        const localTenders = getErpTenders();
        const localMap = new Map(localTenders.map(t => [t.tenderId, t]));

        // Combine local ERP tenders and backend scraped tenders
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

        // Include any local ERP tenders not in the backend response
        const extraLocal = localTenders.filter(lt => !backendTenderIds.has(lt.tenderId));
        const merged = [...mergedFromBackend, ...extraLocal];

        // Filter queue specifically for logged in analyst
        const filtered = getFilteredTendersForAnalyst(merged, analystName);
        setAssignedTenders(filtered);
      } catch (err) {
        console.error("Error loading analyst dashboard queue:", err);
        // Fallback to local storage state
        setAssignedTenders(getFilteredTendersForAnalyst(getErpTenders(), analystName));
      } finally {
        setLoading(false);
      }
    }
    loadAnalystData();
  }, [analystName]);

  useStorageSync(STORAGE_KEYS.TENDERS, () => {
    try {
      const localTenders = getErpTenders();
      const filtered = getFilteredTendersForAnalyst(localTenders, analystName);
      setAssignedTenders(prev => {
        if (JSON.stringify(prev) !== JSON.stringify(filtered)) {
          return filtered;
        }
        return prev;
      });
    } catch (err) {
      console.error(err);
    }
  });

  // Compute live local KPIs for the active analyst with useMemo
  const kpiData = useMemo(() => {
    const localTenders = getErpTenders();
    const analystMasterList = getFilteredTendersForAnalyst(localTenders, analystName);
    
    const assignedCount = analystMasterList.length;
    const pendingReviews = analystMasterList.filter(t => t.status === "Assigned" || t.status === "Under Review").length;
    const completedReviews = analystMasterList.filter(t => t.status === "Report Ready" || t.status === "Delivered").length;
    const highPriorityCount = analystMasterList.filter(t => t.priority === "High" && t.status !== "Closed" && t.status !== "Delivered").length;

    return { assignedCount, pendingReviews, completedReviews, highPriorityCount };
  }, [assignedTenders, analystName]);

  const kpis = [
    { label: "Assigned Tenders", value: kpiData.assignedCount.toString(), sub: "Allocated for evaluation", icon: FileText, color: "text-emerald-600 bg-emerald-50" },
    { label: "Pending Reviews", value: kpiData.pendingReviews.toString(), sub: "Awaiting recommendation", icon: Clock, color: "text-amber-600 bg-amber-50" },
    { label: "Completed Reviews", value: kpiData.completedReviews.toString(), sub: "Verified this month", icon: CheckSquare, color: "text-emerald-600 bg-emerald-50" },
    { label: "High Priority", value: kpiData.highPriorityCount.toString(), sub: "Closing in 48 hours", icon: AlertTriangle, color: "text-rose-600 bg-rose-50" },
  ];

  // Map valuation into clean INR Crore/Lakh format
  const formatTenderValue = (val?: number) => {
    if (!val) return "Estimating...";
    if (val >= 10000000) return `₹ ${(val / 10000000).toFixed(2)} Cr`;
    if (val >= 100000) return `₹ ${(val / 100000).toFixed(2)} L`;
    return `₹ ${val.toLocaleString("en-IN")}`;
  };

  // Trailing weekly evaluation telemetry
  const chartData = [
    { day: "Mon", reviews: 1 },
    { day: "Tue", reviews: 2 },
    { day: "Wed", reviews: 3 },
    { day: "Thu", reviews: kpiData.pendingReviews },
    { day: "Fri", reviews: kpiData.completedReviews },
    { day: "Sat", reviews: 0 },
    { day: "Sun", reviews: 0 }
  ];

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] p-4 md:p-6 space-y-4 md:space-y-6 overflow-y-auto pb-24 md:pb-6">
      {/* 1. Header Information */}
      <div className="space-y-1">
        <h2 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-slate-600" />
          Analyst Console Overview
        </h2>
        <p className="text-[10px] text-slate-500 font-medium">
          Welcome back, <span className="text-slate-600 font-bold">{analystName}</span>. Track your active audits, checkmarks, and log findings.
        </p>
      </div>

      {/* 2. Dynamic KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 shrink-0">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div 
              key={idx} 
              className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between hover:shadow-md transition-shadow relative"
            >
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-[10px] font-bold uppercase tracking-wider">{kpi.label}</span>
                <div className={`p-2 rounded-lg ${kpi.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2">
                <h3 className="text-xl font-black text-slate-900 font-mono leading-none">{kpi.value}</h3>
                <span className="text-[9px] text-slate-600 font-semibold block mt-1">{kpi.sub}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 3. Main Assignment Table (70% height area) */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 md:p-6 flex flex-col justify-between min-h-[220px] md:min-h-[350px] flex-grow">
        <div className="space-y-1 mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-slate-600" />
              Active Assignment Queue
            </h3>
            <p className="text-[10px] text-slate-500 font-medium">Verify eligibility constraints, technical checkmarks, and upload recommendations.</p>
          </div>
          {kpiData.highPriorityCount > 0 && (
            <span className="text-[9px] px-2 py-0.5 rounded font-extrabold border border-rose-200 bg-rose-50/40 text-rose-600 uppercase animate-pulse">
              {kpiData.highPriorityCount} Urgent Checks
            </span>
          )}
        </div>

        <div className="flex-grow overflow-x-auto">
          {loading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-10 bg-slate-100 rounded animate-pulse w-full" />
              ))}
            </div>
          ) : assignedTenders.length === 0 ? (
            <div className="text-center py-20 text-slate-500 italic text-xs space-y-2">
              <ClipboardList className="w-8 h-8 text-slate-600 mx-auto" />
              <p>No active tenders are assigned to you for review.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[9px] tracking-wider bg-slate-50/50">
                  <th className="py-2.5 px-3">Tender ID</th>
                  <th className="py-2.5 px-3">State Source</th>
                  <th className="py-2.5 px-3">Tender Details</th>
                  <th className="py-2.5 px-3">Valuation</th>
                  <th className="py-2.5 px-3">Priority</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {assignedTenders.map((tender) => {
                  return (
                    <tr 
                      key={tender.tenderId} 
                      onClick={() => onTenderSelect(tender.tenderId)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-3 font-mono font-bold text-slate-600">{tender.tenderId}</td>
                      <td className="py-3 px-3 font-bold text-slate-600 uppercase text-[10px]">{tender.state || "N/A"}</td>
                      <td className="py-3 px-3 text-slate-800">
                        <div className="truncate max-w-[350px] font-semibold" title={tender.title}>{tender.title}</div>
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
                      <td className="py-3 px-3 text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            tender.status === "Report Ready" || tender.status === "Delivered"
                              ? "bg-emerald-500" 
                              : "bg-amber-500 animate-pulse"
                          }`} />
                          <span>{tender.status}</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* 4. Weekly Workload Evaluation Metric Log */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shrink-0">
        <div className="space-y-0.5">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-slate-600" />
            Weekly Evaluation Metric Log
          </h3>
          <p className="text-[10px] text-slate-500 font-medium">Compliance reviews and risk briefs currently monitored.</p>
        </div>

        <div className="w-full md:w-96 h-16">
          {!mounted ? (
            <div className="h-full bg-slate-50 animate-pulse rounded border border-slate-100 flex items-center justify-center text-[10px] text-slate-500 font-bold uppercase">
              Loading evaluation telemetry...
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={64}>
              <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorReviews" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f7921a" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#f7921a" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" tick={{ fontSize: 8, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 8, fill: '#94a3b8' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ fontSize: '10px', borderRadius: '4px', border: '1px solid #e2e8f0' }} />
                <Area type="monotone" dataKey="reviews" stroke="#f7921a" strokeWidth={2} fillOpacity={1} fill="url(#colorReviews)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}

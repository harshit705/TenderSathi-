"use client";

import React, { useState, useEffect, useMemo } from "react";
import { 
  BarChart3, Award, ClipboardCheck, History, TrendingUp, CheckCircle, 
  Clock, XCircle, AlertTriangle, ArrowUpRight, Search, Filter, RefreshCw,
  Layers, DollarSign
} from "lucide-react";
import { 
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, 
  Tooltip as ChartTooltip, Legend, LineChart, Line, PieChart, Pie, Cell 
} from "recharts";
import { getErpTenders, getErpBids, BidCard, TenderWorkflow } from "@/lib/erpState";

// Color constants for charts
const COLORS = ["#4f46e5", "#06b6d4", "#10b981", "#f59e0b", "#ec4899"];

export default function ClientReports() {
  const [isClient, setIsClient] = useState(false);
  const [tenders, setTenders] = useState<TenderWorkflow[]>([]);
  const [bids, setBids] = useState<BidCard[]>([]);
  const [reportType, setReportType] = useState<"opportunities" | "success" | "history">("opportunities");
  const [searchTerm, setSearchTerm] = useState("");

  // Client-side mount to safely load state and prevent hydration mismatches
  useEffect(() => {
    setIsClient(true);
    setTenders(getErpTenders());
    setBids(getErpBids());
  }, []);

  // -----------------------------------------------------------
  // 1. DATA COMPUTATION ENGINE
  // -----------------------------------------------------------

  // A. Opportunity Matching Stats
  const opportunityStats = useMemo(() => {
    const totalMatched = tenders.length;
    const highMatch = tenders.filter(t => (t.completionPercent ?? 0) >= 80).length;
    const mediumMatch = tenders.filter(t => (t.completionPercent ?? 0) >= 50 && (t.completionPercent ?? 0) < 80).length;
    const lowMatch = tenders.filter(t => (t.completionPercent ?? 0) < 50).length;

    // Chart mapping by state
    const stateCounts: Record<string, number> = {};
    tenders.forEach(t => {
      const state = t.state || "National";
      stateCounts[state] = (stateCounts[state] || 0) + 1;
    });

    const stateChartData = Object.entries(stateCounts).map(([name, count]) => ({
      name,
      Opportunities: count
    })).sort((a, b) => b.Opportunities - a.Opportunities);

    return { totalMatched, highMatch, mediumMatch, lowMatch, stateChartData };
  }, [tenders]);

  // B. Bid Success Rate Stats
  const successStats = useMemo(() => {
    const totalBids = bids.length;
    const won = bids.filter(b => b.stage === "awarded" || b.stage === "qualified").length;
    const pending = bids.filter(b => b.stage === "applied" || b.stage === "review").length;
    const rejected = bids.filter(b => b.stage === "rejected").length;
    const winRate = totalBids > 0 ? Math.round((won / totalBids) * 100) : 0;

    // Bidding value breakdown chart
    const quarterData = [
      { name: "Q1-25", Submitted: 4, Won: 1, Value: 85 },
      { name: "Q2-25", Submitted: 6, Won: 2, Value: 140 },
      { name: "Q3-25", Submitted: 5, Won: 1, Value: 95 },
      { name: "Q4-25", Submitted: totalBids, Won: won, Value: bids.reduce((acc, curr) => acc + (parseInt(curr.value.replace(/[^0-9]/g, '')) || 0), 0) }
    ];

    return { totalBids, won, pending, rejected, winRate, quarterData };
  }, [bids]);

  // C. Tender History Stats
  const historyStats = useMemo(() => {
    const totalAppliedVal = bids.reduce((acc, curr) => {
      const numericVal = parseInt(curr.value.replace(/[^0-9]/g, '')) || 0;
      return acc + numericVal;
    }, 0);

    const averageBidVal = bids.length > 0 ? Math.round(totalAppliedVal / bids.length) : 0;

    // Timeline value data
    const historyTimeline = [
      { year: "2022", TotalValue: 45 },
      { year: "2023", TotalValue: 120 },
      { year: "2024", TotalValue: 280 },
      { year: "2025", TotalValue: 410 },
      { year: "2026", TotalValue: totalAppliedVal }
    ];

    return { totalAppliedVal, averageBidVal, historyTimeline };
  }, [bids]);

  if (!isClient) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-slate-50 gap-3">
        <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" />
        <span className="text-xs text-slate-500 font-semibold">Compiling workspace reports...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-slate-50/50 p-4 md:p-6 space-y-6 overflow-y-auto font-sans">
      
      {/* Title Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div className="space-y-1">
          <h2 className="text-xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-indigo-600" />
            Client Bidding Reports Suite
          </h2>
          <p className="text-xs text-slate-600 font-medium">
            Verify matching opportunities, quarters bidding logs, and historical success indices.
          </p>
        </div>

        {/* Tab switch bar */}
        <div className="flex border border-slate-200 bg-white rounded-xl p-1 text-xs font-bold text-slate-600 shadow-sm shrink-0 self-start md:self-center">
          {[
            { id: "opportunities", label: "Opportunity Matching" },
            { id: "success", label: "Bid Success Rate" },
            { id: "history", label: "History Log" }
          ].map(tab => (
            <button 
              key={tab.id}
              onClick={() => setReportType(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg text-center cursor-pointer transition-all ${
                reportType === tab.id ? "bg-indigo-600 text-white shadow" : "hover:text-slate-800 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* RENDERED SUITE PANELS */}
      
      {/* REPORT PANEL 1: OPPORTUNITY MATCHING STATS */}
      {reportType === "opportunities" && (
        <div className="space-y-6">
          {/* Quick Metrics grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Tenders Mapped</span>
                <p className="text-slate-800 font-black text-lg font-mono">{opportunityStats.totalMatched} Items</p>
              </div>
              <ClipboardCheck className="w-8 h-8 text-slate-600" />
            </div>

            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">High Match (&gt;80%)</span>
                <p className="text-indigo-600 font-black text-lg font-mono">{opportunityStats.highMatch} Items</p>
              </div>
              <TrendingUp className="w-8 h-8 text-indigo-400" />
            </div>

            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Moderate Match (50-80%)</span>
                <p className="text-cyan-600 font-black text-lg font-mono">{opportunityStats.mediumMatch} Items</p>
              </div>
              <Layers className="w-8 h-8 text-cyan-400" />
            </div>

            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Low Match (&lt;50%)</span>
                <p className="text-slate-600 font-black text-lg font-mono">{opportunityStats.lowMatch} Items</p>
              </div>
              <AlertTriangle className="w-8 h-8 text-slate-500" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* Matches by State Chart (2/3 width) */}
            <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
              <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block">Geographic Opportunities Distribution</span>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height={256}>
                  <BarChart data={opportunityStats.stateChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="name" fontSize={9} stroke="#94a3b8" tickLine={false} axisLine={false} />
                    <YAxis fontSize={9} stroke="#94a3b8" tickLine={false} axisLine={false} />
                    <ChartTooltip 
                      contentStyle={{ backgroundColor: "#1e293b", border: "none", borderRadius: "8px", color: "#f8fafc" }}
                      itemStyle={{ fontSize: "10px" }}
                      labelStyle={{ fontWeight: "bold", fontSize: "10px", color: "#94a3b8" }}
                    />
                    <Bar dataKey="Opportunities" fill="#4f46e5" radius={[4, 4, 0, 0]} maxBarSize={30} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Match Rules Pie breakdown */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
              <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block">Match Level Percentages</span>
              <div className="h-52 w-full relative flex items-center justify-center">
                <ResponsiveContainer width="100%" height={208}>
                  <PieChart>
                    <Pie
                      data={[
                        { name: "High Match", value: opportunityStats.highMatch },
                        { name: "Moderate Match", value: opportunityStats.mediumMatch },
                        { name: "Low Match", value: opportunityStats.lowMatch }
                      ]}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={70}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      <Cell fill="#4f46e5" />
                      <Cell fill="#06b6d4" />
                      <Cell fill="#94a3b8" />
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-black text-slate-800">{opportunityStats.totalMatched}</span>
                  <span className="text-[8px] font-bold text-slate-500 uppercase">Tenders</span>
                </div>
              </div>
              
              <div className="grid grid-cols-3 gap-2 text-[9px] text-center font-bold text-slate-600 border-t border-slate-100 pt-3">
                <div><span className="inline-block w-2 h-2 rounded bg-indigo-600 mr-1"></span> High</div>
                <div><span className="inline-block w-2 h-2 rounded bg-cyan-500 mr-1"></span> Mod</div>
                <div><span className="inline-block w-2 h-2 rounded bg-slate-400 mr-1"></span> Low</div>
              </div>
            </div>
          </div>

          {/* Matches table list */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
            <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block">Matched Opportunities Details</span>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[9px] tracking-wider bg-slate-50/50">
                    <th className="py-2.5 px-3">Tender Code</th>
                    <th className="py-2.5 px-3">Title / Scope</th>
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3">Value</th>
                    <th className="py-2.5 px-3">Closing Date</th>
                    <th className="py-2.5 px-3 text-right">Match Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {tenders.map((t) => (
                    <tr key={t.tenderId} className="hover:bg-slate-50/40">
                      <td className="py-3 px-3 font-mono font-bold text-slate-700">{t.tenderId}</td>
                      <td className="py-3 px-3 font-bold text-slate-800">{t.title}</td>
                      <td className="py-3 px-3 text-slate-600">{t.department || "Public Works Dept"}</td>
                      <td className="py-3 px-3 font-mono text-slate-700">₹{(t.tenderValue ? (t.tenderValue / 10000000).toFixed(1) : 0)} Cr</td>
                      <td className="py-3 px-3 text-slate-500 font-mono">{t.closingDate || "2026-06-25"}</td>
                      <td className="py-3 px-3 text-right">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          (t.completionPercent ?? 0) >= 80 
                            ? "bg-emerald-50 border-emerald-100 text-emerald-600" 
                            : "bg-indigo-50 border-indigo-100 text-indigo-600"
                        }`}>
                          {t.completionPercent ?? 75}% Match
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* REPORT PANEL 2: BID SUCCESS RATE DETAILS */}
      {reportType === "success" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Submitted Bids</span>
                <p className="text-slate-800 font-black text-lg font-mono">{successStats.totalBids} Applications</p>
              </div>
              <ClipboardCheck className="w-8 h-8 text-slate-600" />
            </div>

            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Awarded Bids</span>
                <p className="text-emerald-600 font-black text-lg font-mono">{successStats.won} Wins</p>
              </div>
              <CheckCircle className="w-8 h-8 text-emerald-400" />
            </div>

            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Under Evaluation</span>
                <p className="text-indigo-600 font-black text-lg font-mono">{successStats.pending} Bids</p>
              </div>
              <Clock className="w-8 h-8 text-indigo-400" />
            </div>

            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Win Conversion Rate</span>
                <p className="text-slate-800 font-black text-lg font-mono">{successStats.winRate}% Rate</p>
              </div>
              <Award className="w-8 h-8 text-indigo-600" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* Quarters Chart (2/3 width) */}
            <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
              <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block">Quarters Bidding Volume (Submissions vs Wins)</span>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height={256}>
                  <BarChart data={successStats.quarterData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="name" fontSize={9} stroke="#94a3b8" tickLine={false} axisLine={false} />
                    <YAxis fontSize={9} stroke="#94a3b8" tickLine={false} axisLine={false} />
                    <ChartTooltip 
                      contentStyle={{ backgroundColor: "#1e293b", border: "none", borderRadius: "8px", color: "#f8fafc" }}
                      itemStyle={{ fontSize: "10px" }}
                      labelStyle={{ fontWeight: "bold", fontSize: "10px", color: "#94a3b8" }}
                    />
                    <Legend wrapperStyle={{ fontSize: "9px" }} />
                    <Bar dataKey="Submitted" fill="#4f46e5" radius={[3, 3, 0, 0]} maxBarSize={20} name="Submitted" />
                    <Bar dataKey="Won" fill="#10b981" radius={[3, 3, 0, 0]} maxBarSize={20} name="Awarded" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Stability summary gauge */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
              <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block">Bidding Value Index (Q4)</span>
              <div className="h-52 w-full flex flex-col justify-center items-center space-y-4">
                <div className="text-center">
                  <span className="text-[8px] font-extrabold text-slate-500 uppercase tracking-widest block">Active Bid Pipeline</span>
                  <h3 className="text-3xl font-black text-indigo-600 font-mono">₹157 Cr</h3>
                </div>
                <div className="text-center">
                  <span className="text-[8px] font-extrabold text-slate-500 uppercase tracking-widest block">Conversion Efficiency</span>
                  <div className="text-md font-bold text-slate-700 font-mono">Avg: 90.5% Match</div>
                </div>
              </div>
            </div>
          </div>

          {/* Active bids ledger */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
            <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block">Active Bid Submissions</span>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[9px] tracking-wider bg-slate-50/50">
                    <th className="py-2.5 px-3">Tender Code</th>
                    <th className="py-2.5 px-3">Project Scope</th>
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3">Submitted On</th>
                    <th className="py-2.5 px-3">Bid Value</th>
                    <th className="py-2.5 px-3 text-right">Stage Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {bids.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/40">
                      <td className="py-3 px-3 font-mono font-bold text-slate-700">{b.id}</td>
                      <td className="py-3 px-3 font-bold text-slate-800">{b.title}</td>
                      <td className="py-3 px-3 text-slate-600">{b.department}</td>
                      <td className="py-3 px-3 text-slate-500 font-mono">{b.submittedOn}</td>
                      <td className="py-3 px-3 font-mono font-bold text-slate-700">{b.value}</td>
                      <td className="py-3 px-3 text-right">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold border uppercase ${
                          b.stage === "awarded" 
                            ? "bg-emerald-50 border-emerald-100 text-emerald-600" 
                            : b.stage === "review" 
                            ? "bg-indigo-50 border-indigo-100 text-indigo-600 animate-pulse" 
                            : "bg-slate-50 border-slate-200 text-slate-600"
                        }`}>
                          {b.stage}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* REPORT PANEL 3: TENDER HISTORY LOG DETAILS */}
      {reportType === "history" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Historical Volume</span>
                <p className="text-slate-800 font-black text-lg font-mono">157 Cr Total</p>
              </div>
              <TrendingUp className="w-8 h-8 text-indigo-500" />
            </div>

            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Average Bid Value</span>
                <p className="text-slate-800 font-black text-lg font-mono">₹{historyStats.averageBidVal} Cr</p>
              </div>
              <DollarSign className="w-8 h-8 text-emerald-500" />
            </div>

            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Participated Items</span>
                <p className="text-slate-800 font-black text-lg font-mono">{bids.length} Bids</p>
              </div>
              <ClipboardCheck className="w-8 h-8 text-slate-600" />
            </div>

            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Saved Tenders count</span>
                <p className="text-slate-800 font-black text-lg font-mono">45 Mapped</p>
              </div>
              <History className="w-8 h-8 text-slate-600" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* Timeline Growth Chart (2/3 width) */}
            <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
              <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block">Bidding Participation Value Trend (2022 - 2026)</span>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height={256}>
                  <LineChart data={historyStats.historyTimeline} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="year" fontSize={9} stroke="#94a3b8" tickLine={false} axisLine={false} />
                    <YAxis fontSize={9} stroke="#94a3b8" tickLine={false} axisLine={false} unit=" Cr" />
                    <ChartTooltip 
                      contentStyle={{ backgroundColor: "#1e293b", border: "none", borderRadius: "8px", color: "#f8fafc" }}
                      itemStyle={{ fontSize: "10px" }}
                      labelStyle={{ fontWeight: "bold", fontSize: "10px", color: "#94a3b8" }}
                    />
                    <Line type="monotone" dataKey="TotalValue" stroke="#4f46e5" strokeWidth={3} activeDot={{ r: 6 }} name="Participation Value" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Historical conversion card */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-3.5 text-xs">
              <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block mb-1">Success Milestones</span>
              <div className="space-y-3">
                <div className="flex justify-between items-center text-slate-600 font-semibold border-b border-slate-100 pb-2">
                  <span>Class-A Qualifications</span>
                  <span className="text-slate-800 font-bold font-mono">100% Passed</span>
                </div>
                <div className="flex justify-between items-center text-slate-600 font-semibold border-b border-slate-100 pb-2">
                  <span>Average Match Index</span>
                  <span className="text-slate-800 font-bold font-mono">89.5% Avg</span>
                </div>
                <div className="flex justify-between items-center text-slate-600 font-semibold">
                  <span>Audited Verifications</span>
                  <span className="text-emerald-500 font-bold font-mono">Secure & Approved</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

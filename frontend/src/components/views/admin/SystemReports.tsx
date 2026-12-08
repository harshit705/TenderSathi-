"use client";

import React, { useState, useEffect } from "react";
import { BarChart3, TrendingUp, DollarSign, Database, Server, Info } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { fetchAnalytics, fetchSystemMetrics, fetchRevenueByMonth } from "@/lib/api";
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid, 
  BarChart, 
  Bar, 
  LineChart, 
  Line 
} from "recharts";

export default function SystemReports() {
  const [reportType, setReportType] = useState<"usage" | "scrapers" | "revenue">("usage");
  const [analytics, setAnalytics] = useState<any>(null);
  const [systemMetrics, setSystemMetrics] = useState<any>(null);
  const [revenueData, setRevenueData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    async function loadStats() {
      try {
        const [data, metrics, revenue] = await Promise.all([
          fetchAnalytics(),
          fetchSystemMetrics().catch(() => null),
          fetchRevenueByMonth().catch(() => []),
        ]);
        setAnalytics(data);
        if (metrics) setSystemMetrics(metrics);
        setRevenueData(revenue || []);
      } catch (err) {
        console.error("Failed to load analytics in reports page:", err);
      } finally {
        setLoading(false);
      }
    }
    loadStats();
  }, []);

  const usageData: any[] = systemMetrics || [];

  const latestUsage = usageData.length > 0 ? usageData[usageData.length - 1] : { logins: 0, duration: 0 };
  const avgDuration = usageData.length > 0
    ? (usageData.reduce((acc: number, val: any) => acc + val.duration, 0) / usageData.length).toFixed(1)
    : "0";

  const scraperData = analytics?.portals_breakdown
    ? Object.entries(analytics.portals_breakdown).map(([state, count]) => ({
        name: state.replace("India Central", "Central"),
        tenders: count,
      }))
    : [];

  const totalRecords = analytics?.overall?.total_records || 0;

  const latestRevenue = revenueData.length > 0 ? revenueData[revenueData.length - 1] : { mrr: 0, clients: 0 };
  const mrrFormatted = latestRevenue.mrr
    ? `₹ ${latestRevenue.mrr.toLocaleString("en-IN")}`
    : "₹ 0";
  const activeClients = latestRevenue.clients || 0;

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] p-6 space-y-6 overflow-y-auto font-sans">
      
      {/* Page Header */}
      <div className="space-y-1">
        <h2 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-slate-600" />
          Platform System Reports
        </h2>
        <p className="text-xs text-slate-500 font-medium">Verify login frequencies, API execution loads, and billing forecasts.</p>
      </div>

      {/* Sub-tab bar */}
      <div className="flex border border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider bg-white rounded-lg p-1.5 w-fit">
        {[
          { id: "usage", label: "User System Usage" },
          { id: "scrapers", label: "Scraper Audits" },
          { id: "revenue", label: "Revenue & Billing" }
        ].map(tab => (
          <button 
            key={tab.id}
            onClick={() => setReportType(tab.id as any)}
            className={`px-4 py-2 rounded text-center cursor-pointer transition-colors ${
              reportType === tab.id ? "bg-blue-600 text-white shadow-sm" : "hover:text-slate-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Content Area */}
      <Card className="p-6 flex flex-col justify-between space-y-6 min-h-[450px]">
        
        {reportType === "usage" && (
          <div className="space-y-6 flex-grow flex flex-col justify-between">
            <div className="space-y-1 border-b border-slate-100 pb-2">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">User Ingestion Audits</h3>
              <p className="text-[10px] text-slate-500 font-medium">Daily login frequency and active session durations across accounts.</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="p-4 bg-slate-50 flex items-center justify-between shadow-none">
                <div className="space-y-1.5">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Active Session Frequency</span>
                  <p className="text-slate-800 font-black text-xl leading-none">{latestUsage.logins} Logins <span className="text-xs font-semibold text-slate-500">/24h</span></p>
                </div>
                <Server className="w-8 h-8 text-blue-600/30" />
              </Card>
              <Card className="p-4 bg-slate-50 flex items-center justify-between shadow-none">
                <div className="space-y-1.5">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Trailing Average Session</span>
                  <p className="text-slate-800 font-black text-xl leading-none">{avgDuration} Mins</p>
                </div>
                <Server className="w-8 h-8 text-indigo-600/30" />
              </Card>
            </div>

            {/* Area Chart for User Sessions */}
            <Card className="h-[250px] w-full mt-4 p-2 bg-slate-50/20 shadow-none border-slate-100">
              {mounted ? (
                <ResponsiveContainer width="100%" height={250}>
                  <AreaChart data={usageData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorLogins" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="day" tick={{ fontSize: 10, fontWeight: "bold" }} stroke="#94a3b8" />
                    <YAxis tick={{ fontSize: 10, fontWeight: "bold" }} stroke="#94a3b8" />
                    <Tooltip contentStyle={{ fontSize: "11px", fontWeight: "bold", background: "rgba(255, 255, 255, 0.9)", border: "1px solid #e2e8f0", borderRadius: "6px" }} />
                    <Area type="monotone" dataKey="logins" name="Daily Logins" stroke="#2563eb" strokeWidth={2} fillOpacity={1} fill="url(#colorLogins)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full w-full bg-slate-50 animate-pulse rounded" />
              )}
            </Card>
          </div>
        )}

        {reportType === "scrapers" && (
          <div className="space-y-6 flex-grow flex flex-col justify-between">
            <div className="space-y-1 border-b border-slate-100 pb-2">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Scraper Ingestion Volume</h3>
              <p className="text-[10px] text-slate-500 font-medium">Record volumes parsed from state procurement servers.</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="p-4 bg-slate-50 flex items-center justify-between shadow-none">
                <div className="space-y-1.5">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Database Rows Indexed</span>
                  <p className="text-slate-800 font-black text-xl leading-none">{totalRecords.toLocaleString("en-IN")} Records</p>
                </div>
                <Database className="w-8 h-8 text-emerald-600/30" />
              </Card>
              <Card className="p-4 bg-slate-50 flex items-center justify-between shadow-none">
                <div className="space-y-1.5">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Total Sync Queries Run</span>
                  <p className="text-slate-800 font-black text-xl leading-none">{totalRecords.toLocaleString("en-IN")} Runs</p>
                </div>
                <Database className="w-8 h-8 text-teal-600/30" />
              </Card>
            </div>

            {/* Bar Chart for Scraper Records */}
            <Card className="h-[250px] w-full mt-4 p-2 bg-slate-50/20 shadow-none border-slate-100">
              {mounted ? (
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={scraperData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fontWeight: "bold" }} stroke="#94a3b8" />
                    <YAxis tick={{ fontSize: 10, fontWeight: "bold" }} stroke="#94a3b8" />
                    <Tooltip contentStyle={{ fontSize: "11px", fontWeight: "bold", background: "rgba(255, 255, 255, 0.9)", border: "1px solid #e2e8f0", borderRadius: "6px" }} />
                    <Bar dataKey="tenders" name="Active Tenders" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full w-full bg-slate-50 animate-pulse rounded" />
              )}
            </Card>
          </div>
        )}

        {reportType === "revenue" && (
          <div className="space-y-6 flex-grow flex flex-col justify-between">
            <div className="space-y-1 border-b border-slate-100 pb-2">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Revenue & Subscription Logs</h3>
              <p className="text-[10px] text-slate-500 font-medium">MRR billing and commercial enterprise subscriber logs.</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="p-4 bg-slate-50 flex items-center justify-between shadow-none">
                <div className="space-y-1.5">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Monthly Recurring Revenue</span>
                  <p className="text-slate-800 font-black text-xl leading-none">{mrrFormatted}</p>
                </div>
                <DollarSign className="w-8 h-8 text-amber-600/30" />
              </Card>
              <Card className="p-4 bg-slate-50 flex items-center justify-between shadow-none">
                <div className="space-y-1.5">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Active Enterprise Clients</span>
                  <p className="text-slate-800 font-black text-xl leading-none">{activeClients} Accounts</p>
                </div>
                <DollarSign className="w-8 h-8 text-orange-600/30" />
              </Card>
            </div>

            {/* Line Chart for MRR Growth */}
            <Card className="h-[250px] w-full mt-4 p-2 bg-slate-50/20 shadow-none border-slate-100">
              {mounted ? (
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={revenueData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="month" tick={{ fontSize: 10, fontWeight: "bold" }} stroke="#94a3b8" />
                    <YAxis tick={{ fontSize: 10, fontWeight: "bold" }} stroke="#94a3b8" />
                    <Tooltip contentStyle={{ fontSize: "11px", fontWeight: "bold", background: "rgba(255, 255, 255, 0.9)", border: "1px solid #e2e8f0", borderRadius: "6px" }} />
                    <Line type="monotone" dataKey="mrr" name="MRR (INR)" stroke="#f59e0b" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full w-full bg-slate-50 animate-pulse rounded" />
              )}
            </Card>
          </div>
        )}
      </Card>
    </div>
  );
}

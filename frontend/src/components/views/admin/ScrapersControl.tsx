"use client";

import React, { useEffect, useState } from "react";
import { Activity, ShieldAlert, CheckCircle2, Play, Clock, RefreshCw } from "lucide-react";
import { fetchScrapers, triggerScraper } from "@/lib/api";
import { getErpAdminSettings } from "@/lib/erpState";

export default function ScrapersControl() {
  const [scrapers, setScrapers] = useState<any[]>([]);
  const [currentStatus, setCurrentStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);
  const [success, setSuccess] = useState(false);
  const [settings] = useState(() => getErpAdminSettings());

  async function loadScrapers() {
    setLoading(true);
    try {
      const data = await fetchScrapers();
      if (data) {
        setScrapers(data.history || []);
        setCurrentStatus(data.current || null);
      }
    } catch (err) {
      console.error("Error loading scrapers:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadScrapers();
  }, []);

  const handleTrigger = async () => {
    setTriggering(true);
    try {
      await triggerScraper();
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
      loadScrapers();
    } catch (err) {
      console.error("Failed to trigger scraper:", err);
    } finally {
      setTriggering(false);
    }
  };

  const totalPortals = scrapers.length;
  const totalIngested = scrapers.reduce((acc, s) => acc + (s.records_upserted || 0), 0);
  const totalFailed = scrapers.reduce((acc, s) => acc + (s.failed_rows || 0), 0);
  const avgDuration = scrapers.length > 0
    ? (scrapers.reduce((acc, s) => acc + (s.duration_seconds || 0), 0) / scrapers.length).toFixed(1)
    : "0";
  const successRate = scrapers.length > 0
    ? ((scrapers.filter(s => s.status?.toUpperCase() === "SUCCESS" || s.status === "Success").length / scrapers.length) * 100).toFixed(0)
    : "100";

  return (

    <div className="flex flex-col h-full bg-[#F8FAFC] p-6 space-y-6 overflow-y-auto font-sans">
      <div className="space-y-1 flex justify-between items-start">
        <div>
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
            <Activity className="w-4 h-4 text-slate-600" />
            Crawler Scraper Management
            {settings && (
              <span className={`ml-2 px-1.5 py-0.5 text-[9px] border rounded-full font-bold uppercase tracking-wider ${settings.frequency === "hourly"
                ? "bg-amber-50 border-amber-200 text-amber-700"
                : settings.frequency === "daily"
                  ? "bg-blue-50 border-blue-200 text-blue-700"
                  : "bg-slate-100 border-slate-200 text-slate-600"
                }`}>
                {settings.frequency === "hourly" ? "Hourly Sync" : settings.frequency === "daily" ? "Daily Sync" : "Weekly Sync"}
              </span>
            )}
          </h2>
          <p className="text-xs text-slate-500 font-medium">Verify portal sync timelines, error logs, and trigger direct ingestion sweeps.</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={loadScrapers}
            className="p-2 border border-slate-200 hover:border-slate-300 text-slate-600 rounded bg-white cursor-pointer"
            title="Refresh Status"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleTrigger}
            disabled={triggering || (currentStatus && currentStatus.is_running)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{(triggering || (currentStatus && currentStatus.is_running)) ? "Crawling Portals..." : "Trigger Manual Sweep"}</span>
          </button>
        </div>
      </div>

      <div className="space-y-6">


        {/* Quick Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            {
              label: "Active Portals",
              value: totalPortals,
              sub: settings.frequency === "hourly"
                ? "Online • Hourly"
                : settings.frequency === "daily"
                  ? "Online • Daily"
                  : "Online • Weekly",
              color: settings.frequency === "hourly"
                ? "text-amber-700 border-amber-200"
                : settings.frequency === "daily"
                  ? "text-blue-600 border-blue-200"
                  : "text-slate-600 border-slate-200",
              bg: settings.frequency === "hourly"
                ? "bg-amber-50/40"
                : settings.frequency === "daily"
                  ? "bg-blue-50/40"
                  : "bg-slate-50/40"
            },
            { label: "Total Ingested", value: totalIngested.toLocaleString("en-IN"), sub: "Tenders synced", color: "text-emerald-600 border-emerald-200", bg: "bg-emerald-50/40" },
            { label: "Failed Rows", value: totalFailed.toLocaleString("en-IN"), sub: "Error logs bypassed", color: "text-rose-600 border-rose-200", bg: "bg-rose-50/40" },
            { label: "Avg Sync Time", value: `${avgDuration}s`, sub: "Execution duration", color: "text-purple-600 border-purple-200", bg: "bg-purple-50/40" },
            { label: "Scraper Health", value: `${successRate}%`, sub: "Ingestion success rate", color: "text-teal-600 border-teal-200", bg: "bg-teal-50/40" }
          ].map((stat, idx) => (
            <div key={idx} className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow relative">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-[10px] font-bold uppercase tracking-wider">{stat.label}</span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <h3 className="text-2xl font-black text-slate-800 font-mono leading-none">{stat.value}</h3>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${stat.color} ${stat.bg}`}>
                  {stat.sub}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Pipeline Current Status Bar */}
        {currentStatus && (
          <div className="p-4 rounded-lg border border-slate-200 bg-white flex items-center justify-between text-xs font-semibold">
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Pipeline Status</span>
              <div className="flex items-center gap-2 font-bold text-slate-700">
                <span className={`w-2.5 h-2.5 rounded-full ${currentStatus.is_running ? "bg-amber-500 animate-pulse" : "bg-emerald-500"}`} />
                <span>{currentStatus.last_run_status}</span>
                <span className="text-xs text-slate-500 font-medium">({currentStatus.last_run_message})</span>
              </div>
            </div>
            {currentStatus.last_run_time && (
              <div className="text-right">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Last Run Started</span>
                <p className="font-mono text-slate-600 font-semibold text-xs">{new Date(currentStatus.last_run_time).toLocaleString()}</p>
              </div>
            )}
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between min-h-[400px]">
          <div className="space-y-1 mb-4">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Indexed eProcurement Portals</h3>
          </div>

          <div className="flex-grow overflow-x-auto">
            {loading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="h-10 bg-slate-100 rounded animate-pulse w-full" />
                ))}
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[11px] tracking-wider bg-slate-50/50">
                    <th className="py-2.5 px-3">Portal Name</th>
                    <th className="py-2.5 px-3">Ingestion Status</th>
                    <th className="py-2.5 px-3">Records Upserted</th>
                    <th className="py-2.5 px-3">Failed Rows</th>
                    <th className="py-2.5 px-3">Sync Duration</th>
                    <th className="py-2.5 px-3 text-right">Last Execution</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {scrapers.map((s, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="py-3 px-3 text-slate-800 font-bold text-xs">{s.portal_name}</td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold border ${s.status?.toUpperCase() === "SUCCESS" || s.status === "Success"
                          ? "bg-emerald-50 border-emerald-200 text-emerald-600"
                          : "bg-rose-50 border-rose-200 text-rose-600"
                          }`}>
                          {s.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-900 font-mono font-bold text-xs">{s.records_upserted}</td>
                      <td className="py-3 px-3 text-slate-500 font-mono text-xs">{s.failed_rows}</td>
                      <td className="py-3 px-3 text-slate-600 font-mono text-xs">{s.duration_seconds}s</td>
                      <td className="py-3 px-3 text-right text-slate-500 font-mono text-xs">{s.run_time}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {success && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded shadow bg-slate-900 border border-slate-800 text-white flex items-center gap-2 text-xs font-bold font-sans animate-bounce">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Manual sweep job successfully registered! Ingesting data...</span>
        </div>
      )}
    </div>
  );
}


"use client";

import React, { useEffect, useState } from "react";
import { 
  Play, 
  Activity, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  ShieldAlert, 
  FileCheck,
  RefreshCcw,
  Zap,
  CheckCircle,
  Database
} from "lucide-react";
import confetti from "canvas-confetti";
import { fetchScrapers, triggerScraper, ScraperLog } from "@/lib/api";
import { getErpAdminSettings } from "@/lib/erpState";

export default function MonitoringView() {
  const [logs, setLogs] = useState<ScraperLog[]>([]);
  const [currentStatus, setCurrentStatus] = useState<any>(null);
  const [scraperData, setScraperData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);
  const [settings] = useState(() => getErpAdminSettings());
  const [currentPage, setCurrentPage] = useState(1);

  async function loadMonitoring() {
    setLoading(true);
    try {
      const data = await fetchScrapers();
      setLogs(data?.history || []);
      setCurrentStatus(data?.current || null);
      setScraperData(data || null);
    } catch (err) {
      console.error("Error loading scraper logs:", err);
      setLogs([]);
      setCurrentStatus(null);
      setScraperData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMonitoring();
  }, []);

  const handleTriggerScraper = async () => {
    setTriggering(true);
    try {
      const data = await triggerScraper();
      setCurrentStatus(data || null);

      // Poll every 5s while the scraper is running
      const poll = setInterval(async () => {
        try {
          const refreshed = await fetchScrapers();
          setLogs(refreshed?.history || []);
          setCurrentStatus(refreshed?.current || null);
          setScraperData(refreshed || null);

          if (!refreshed?.current?.is_running) {
            clearInterval(poll);
            setTriggering(false);
            confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
          }
        } catch {
          // keep polling even on transient network error
        }
      }, 5000);
    } catch (err) {
      console.error("Failed triggering scraper:", err);
      setTriggering(false);
    }
  };
  const totalPortals = logs.length;
  const totalIngested = logs.reduce((acc, s) => acc + (s.records_found || 0), 0);
  const totalFailed = logs.reduce((acc, s) => acc + (s.failed_rows || 0), 0);
  const avgDuration = logs.length > 0 
    ? (logs.reduce((acc, s) => acc + (s.duration_seconds || 0), 0) / logs.length).toFixed(1)
    : "0";
  const successRate = logs.length > 0
    ? ((logs.filter(s => s.status?.toUpperCase() === "SUCCESS" || s.status === "Success").length / logs.length) * 100).toFixed(0)
    : "100";

  return (
    <div className="flex-1 p-8 space-y-8 overflow-y-auto font-sans h-full">
      
      {/* 1. MONITOR HEADER ACTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--surface-border)] pb-6 shrink-0">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-extrabold text-slate-800 dark:text-white tracking-tight">
              Scraper Monitoring Dashboard
            </h2>
            {settings && (
              <span className={`px-1.5 py-0.5 text-[9px] border rounded-full font-bold uppercase tracking-wider ${
                settings.frequency === "hourly"
                  ? "bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-400"
                  : settings.frequency === "daily"
                  ? "bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/40 dark:border-blue-900 dark:text-blue-400"
                  : "bg-slate-100 border-slate-200 text-slate-600 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-500"
              }`}>
                {settings.frequency === "hourly" ? "Hourly Sync" : settings.frequency === "daily" ? "Daily Sync" : "Weekly Sync"}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 font-medium">
            Monitor crawler pipelines, database ingestion health, and portal query speeds in real time.
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <button 
            onClick={loadMonitoring}
            className="p-2.5 rounded-lg border border-[var(--surface-border)] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
          >
            <RefreshCcw className={`w-4 h-4 ${loading && !triggering ? "animate-spin" : ""}`} />
          </button>
          
          <button
            onClick={handleTriggerScraper}
            disabled={triggering || currentStatus?.is_running}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all disabled:opacity-50 disabled:pointer-events-none flex items-center gap-2 shadow-lg shadow-blue-500/10 cursor-pointer"
          >
            {triggering || currentStatus?.is_running ? (
              <>
                <RefreshCcw className="w-4 h-4 animate-spin" />
                <span>Running Scrapers...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>Trigger Scraper Run</span>
              </>
            )}
          </button>
        </div>
      </div>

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
              ? "text-amber-700 border-amber-200 dark:border-amber-850"
              : settings.frequency === "daily"
              ? "text-blue-600 border-blue-200 dark:border-blue-850"
              : "text-slate-600 border-slate-200 dark:border-slate-850", 
            bg: settings.frequency === "hourly"
              ? "bg-amber-50/40"
              : settings.frequency === "daily"
              ? "bg-blue-50/40"
              : "bg-slate-50/40"
          },
          { label: "Total Ingested", value: totalIngested.toLocaleString("en-IN"), sub: "Tenders synced", color: "text-emerald-600 border-emerald-200 dark:border-emerald-850", bg: "bg-emerald-50/40" },
          { label: "Failed Rows", value: totalFailed.toLocaleString("en-IN"), sub: "Error logs bypassed", color: "text-rose-600 border-rose-200 dark:border-rose-850", bg: "bg-rose-50/40" },
          { label: "Avg Sync Time", value: `${avgDuration}s`, sub: "Execution duration", color: "text-purple-600 border-purple-200 dark:border-purple-850", bg: "bg-purple-50/40" },
          { label: "Scraper Health", value: `${successRate}%`, sub: "Ingestion success rate", color: "text-teal-600 border-teal-200 dark:border-teal-850", bg: "bg-teal-50/40" }
        ].map((stat, idx) => (
          <div key={idx} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow relative">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[10px] font-bold uppercase tracking-wider">{stat.label}</span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <h3 className="text-2xl font-black text-slate-800 dark:text-white font-mono leading-none">{stat.value}</h3>
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${stat.color} ${stat.bg}`}>
                {stat.sub}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* 2. CURRENT RUN STATUS CARD */}
      {currentStatus && (
        <div className={`p-6 rounded-xl border flex flex-col gap-4 ${
          currentStatus.is_running
            ? "border-blue-200 bg-blue-50/20 dark:border-blue-900"
            : currentStatus.last_run_status === "Failed"
            ? "border-rose-200 bg-rose-50/20 dark:border-rose-900"
            : "border-[var(--surface-border)] bg-[var(--surface)]"
        }`}>
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="space-y-1.5 max-w-xl">
              <span className="text-[9px] text-slate-500 font-bold uppercase tracking-widest leading-none block">
                Current Run Status
              </span>
              <div className="flex items-center gap-2">
                <div className={`w-2.5 h-2.5 rounded-full ${
                  currentStatus.is_running ? "bg-blue-500 animate-pulse" 
                  : (currentStatus.last_run_status === "Failed" ? "bg-rose-500" : "bg-emerald-500")
                }`} />
                <h3 className="text-base font-extrabold text-slate-800 dark:text-white leading-none">
                  {currentStatus.is_running ? "Processing Pipelines" 
                    : (currentStatus.last_run_status === "Failed" ? "Scraper Failed" : "Active & Synchronized")}
                </h3>
              </div>
              <p className={`text-xs font-medium leading-relaxed ${
                currentStatus.last_run_status === "Failed" ? "text-rose-600 dark:text-rose-400" : "text-slate-600 dark:text-slate-500"
              }`}>
                {currentStatus.last_run_message}
              </p>
            </div>
            <div className="text-left md:text-right shrink-0">
              <span className="text-[9px] text-slate-500 font-bold uppercase tracking-widest leading-none block">
                Last Sync Timestamp
              </span>
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300 font-mono mt-1">
                {currentStatus.last_run_time ? new Date(currentStatus.last_run_time).toLocaleString() : "N/A"}
              </p>
            </div>
          </div>

          {/* Progress Summary if available */}
          {scraperData?.live_progress && (
            <div className="grid grid-cols-4 gap-4 pt-3 border-t border-[var(--surface-border)]">
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-500 uppercase font-bold">Portals Done</span>
                <span className="text-lg font-bold text-slate-800 dark:text-white">{scraperData.live_progress.portals_done}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-500 uppercase font-bold">Portals Failed</span>
                <span className={`text-lg font-bold ${scraperData.live_progress.portals_failed > 0 ? "text-rose-500" : "text-slate-800 dark:text-white"}`}>{scraperData.live_progress.portals_failed}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-500 uppercase font-bold">Remaining</span>
                <span className="text-lg font-bold text-slate-800 dark:text-white">{scraperData.live_progress.portals_remaining}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-500 uppercase font-bold">Tenders Synced</span>
                <span className="text-lg font-bold text-emerald-600">{scraperData.live_progress.tenders_flushed_so_far}</span>
              </div>
            </div>
          )}

          {/* Per-portal live progress badges */}

          {currentStatus.portal_progress && Object.keys(currentStatus.portal_progress).length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--surface-border)]">
              {Object.entries(currentStatus.portal_progress as Record<string, { status: string; tenders: number }>).map(
                ([state, info]) => (
                  <span
                    key={state}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                      info.status === "done"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-400"
                        : "bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-400"
                    }`}
                  >
                    {info.status === "done" ? (
                      <CheckCircle className="w-3 h-3" />
                    ) : (
                      <XCircle className="w-3 h-3" />
                    )}
                    {state}
                    {info.status === "done" && (
                      <span className="opacity-70">· {info.tenders}</span>
                    )}
                  </span>
                )
              )}
            </div>
          )}
        </div>
      )}

      {/* 3. HISTORICAL PORTALS LOGS TABLE */}
      <div className="border border-[var(--surface-border)] rounded-xl bg-[var(--surface)] p-6 space-y-4">
        <h3 className="font-bold text-xs text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
          <Database className="w-4 h-4 text-slate-500" />
          Government Portal Crawler Logs
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse font-sans min-w-[700px]">
            <thead>
              <tr className="border-b border-[var(--surface-border)]">
                <th className="py-3 px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Portal Name</th>
                <th className="py-3 px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-center">Status</th>
                <th className="py-3 px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Scraped Time</th>
                <th className="py-3 px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-right">Notices Found</th>
                <th className="py-3 px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-right">Failed Rows</th>
                <th className="py-3 px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-right">Uptime Rate</th>
                <th className="py-3 px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-right">Query Speed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--surface-border)]">
              {logs.slice((currentPage - 1) * 10, currentPage * 10).map((log, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors">
                  <td className="py-3.5 px-3 font-bold text-xs text-slate-800 dark:text-slate-200">
                    {log.portal_name}
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border inline-block ${
                      log.status === "Success"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : log.status === "RUNNING"
                        ? "bg-blue-50 text-blue-700 border-blue-200 animate-pulse"
                        : "bg-rose-50 text-rose-700 border-rose-200"
                    }`}>
                      {log.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-xs text-slate-600 dark:text-slate-500 font-mono">
                    {log.run_time || "Pending"}
                  </td>
                  <td className="py-3.5 px-3 text-xs font-bold text-slate-800 dark:text-slate-200 text-right font-mono">
                    {log.records_found.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-3 text-xs font-bold text-rose-500 text-right font-mono">
                    {log.failed_rows}
                  </td>
                  <td className="py-3.5 px-3 text-xs font-bold text-emerald-500 text-right font-mono">
                    99.8%
                  </td>
                  <td className="py-3.5 px-3 text-xs text-slate-600 dark:text-slate-500 text-right font-mono">
                    {log.duration_seconds.toFixed(1)}s
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        {/* Pagination Controls */}
        {logs.length > 10 && (
          <div className="flex items-center justify-between border-t border-[var(--surface-border)] pt-4 mt-2">
            <span className="text-xs text-slate-500 font-medium">
              Showing {(currentPage - 1) * 10 + 1} to {Math.min(currentPage * 10, logs.length)} of {logs.length} portals
            </span>
            <div className="flex gap-2">
              <button 
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
              >
                Previous
              </button>
              <button 
                onClick={() => setCurrentPage(p => Math.min(Math.ceil(logs.length / 10), p + 1))}
                disabled={currentPage >= Math.ceil(logs.length / 10)}
                className="px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}

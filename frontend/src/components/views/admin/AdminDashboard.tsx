"use client";

import React, { useEffect, useState, useMemo } from "react";
import { 
  FileCode, 
  Activity, 
  Clock, 
  Users, 
  FileCheck2, 
  TrendingUp, 
  Database,
  UserCheck
} from "lucide-react";
import { fetchAnalytics, fetchTenders, fetchScrapers, fetchCrawlRateByDay } from "@/lib/api";
import { getErpDocuments, getErpMembers, STORAGE_KEYS, useStorageSync } from "@/lib/erpState";

interface AdminDashboardProps {
  onTenderSelect: (tenderId: string) => void;
  setActiveTab: (tab: string) => void;
}

export default function AdminDashboard({ onTenderSelect, setActiveTab }: AdminDashboardProps) {
  const [stats, setStats] = useState<any>(null);
  const [recentTenders, setRecentTenders] = useState<any[]>([]);
  const [scraperLogs, setScraperLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalUsers, setTotalUsers] = useState(0);
  const [crawlRateData, setCrawlRateData] = useState<{day: string; count: number}[]>([]);

  useEffect(() => {
    setTotalUsers(getErpMembers().length);
  }, []);

  useStorageSync(STORAGE_KEYS.MEMBERS, () => {
    setTotalUsers(getErpMembers().length);
  });

  useEffect(() => {
    async function loadAdminData() {
      setLoading(true);
      try {
        const statsData = await fetchAnalytics();
        setStats(statsData);

        const tendersData = await fetchTenders({ page: 1, limit: 50 });
        // Select a diverse set of states (at most 2 from any single state to show variety)
        const diverse: any[] = [];
        const stateCounts: Record<string, number> = {};
        for (const t of tendersData.data) {
          const state = t.state || "Unknown";
          if (!stateCounts[state]) stateCounts[state] = 0;
          if (stateCounts[state] < 2 && diverse.length < 6) {
            diverse.push(t);
            stateCounts[state]++;
          }
        }
        if (diverse.length < 6) {
          setRecentTenders(tendersData.data.slice(0, 6));
        } else {
          setRecentTenders(diverse);
        }

        const scraperData = await fetchScrapers();
        setScraperLogs(scraperData?.history || []);

        const crawlData = await fetchCrawlRateByDay();
        setCrawlRateData(crawlData);
      } catch (err) {
        console.error("Error loading admin dashboard stats:", err);
      } finally {
        setLoading(false);
      }
    }
    loadAdminData();
  }, []);

  const totalTenders = stats?.overall?.total_records || 0;
  const activeTenders = stats?.overall?.total_records || 0;
  const expiringSoon = stats?.overall?.closing_soon_count || 0;

  const kpis = useMemo(() => [
    { label: "Total Tenders", value: totalTenders.toLocaleString(), sub: "Ingested notices", icon: FileCode },
    { label: "Active Tenders", value: activeTenders.toLocaleString(), sub: "Bidding open", icon: Activity },
    { label: "Expiring Soon", value: expiringSoon.toString(), sub: "Closes in 7 days", icon: Clock },
    { label: "Total Users", value: totalUsers.toString(), sub: "Platform members", icon: Users },
  ], [totalTenders, activeTenders, expiringSoon, totalUsers]);

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] p-4 md:p-6 space-y-4 md:space-y-6 overflow-y-auto pb-24 md:pb-6">
      {/* 20% KPI Cards Section */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 min-h-[120px]">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div 
              key={idx} 
              className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">{kpi.label}</span>
                <Icon className="w-4 h-4 text-slate-600" />
              </div>
              <div className="mt-2">
                <h3 className="text-2xl font-bold text-slate-900 font-mono leading-none">{kpi.value}</h3>
                <span className="text-xs text-slate-500 font-semibold block mt-1">{kpi.sub}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 70% Table Content Section */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 min-h-[300px] md:min-h-[400px]">
        {/* Recent Ingested Tenders (2/3 width) */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div className="space-y-1 mb-4">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
              <Database className="w-4 h-4 text-slate-600" />
              Recent Ingested Tender Notices
            </h3>
            <p className="text-xs text-slate-500 font-medium">Real-time listing of incoming state procurement notifications.</p>
          </div>

          <div className="flex-1 overflow-x-auto w-full">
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
                    <th className="py-2.5 px-3">Tender ID</th>
                    <th className="py-2.5 px-3">Portal / State</th>
                    <th className="py-2.5 px-3">Title</th>
                    <th className="py-2.5 px-3">Budget (INR)</th>
                    <th className="py-2.5 px-3">Closing Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {recentTenders.map((tender) => (
                    <tr 
                      key={tender.tender_id} 
                      onClick={() => onTenderSelect(tender.tender_id)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-3 font-mono font-bold text-slate-600 text-xs">{tender.tender_id}</td>
                      <td className="py-3 px-3 font-bold text-slate-600 uppercase text-xs">{tender.state}</td>
                      <td className="py-3 px-3 text-slate-800 text-xs">
                        <div className="truncate max-w-[450px]" title={tender.title}>{tender.title}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-900 font-mono font-bold text-xs">{tender.value_formatted || "Estimating..."}</td>
                      <td className="py-3 px-3 text-slate-600 font-mono text-xs">{tender.closing_date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* System & Scraper Log Feed (1/3 width) */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div className="space-y-1 mb-4">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
              <Activity className="w-4 h-4 text-slate-600" />
              Platform Execution Logs
            </h3>
            <p className="text-xs text-slate-500 font-medium">Automated pipeline activity ledger.</p>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto pr-1">
            {scraperLogs.length === 0 ? (
              <p className="text-xs text-slate-500 font-medium">No crawler sweeps executed yet.</p>
            ) : (
              scraperLogs.slice(0, 5).map((log, idx) => (
                <div 
                  key={idx} 
                  className={`border-l-2 pl-3 ${
                    log.status === "Success" || log.status === "SUCCESS"
                      ? "border-emerald-500" 
                      : "border-rose-500"
                  }`}
                >
                  <p className="text-xs font-bold text-slate-800">{log.portal_name} Sync {log.status}</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Upserted {log.records_upserted} records in {log.duration_seconds.toFixed(1)}s (failed: {log.failed_rows}).
                  </p>
                  <span className="text-[11px] text-slate-500 font-mono block mt-1">{log.run_time}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 10% Charts Section */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 md:p-5 min-h-[90px] flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-slate-600" />
            Weekly Crawler Ingestion Rate
          </h3>
          <p className="text-xs text-slate-500 font-medium">Record additions per day over the trailing 7 days.</p>
        </div>

        {/* Dynamic crawl rate chart */}
        <div className="w-full md:w-96 h-10 flex items-end gap-1 font-mono">
          {crawlRateData.map((d, i) => {
            const maxCount = Math.max(1, ...crawlRateData.map(x => x.count));
            const pct = d.count / maxCount;
            const heightPx = Math.max(2, Math.round(pct * 40));
            return (
              <div key={d.day} className="flex-1 flex flex-col items-center">
                <div
                  className="w-full bg-slate-200 rounded-t-sm hover:bg-slate-600 transition-colors"
                  style={{ height: `${heightPx}px` }}
                  title={`${d.day}: ${d.count} Tenders`}
                />
                <span className="text-[8px] text-slate-500 mt-1">{d.day[0]}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

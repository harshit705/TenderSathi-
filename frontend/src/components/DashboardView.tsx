"use client";

import React, { useEffect, useState } from "react";
import { 
  ShieldCheck, 
  ChartNoAxesColumnIncreasing,
  Clock, 
  Activity, 
  IndianRupee, 
  ArrowUpRight,
  Map,
  Sparkles,
  FileCode
} from "lucide-react";
import { fetchAnalytics, fetchTenders } from "@/lib/api";
import type { Tender, Analytics } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { SCRAPER_STATES } from "@/lib/constants";

interface DashboardViewProps {
  onTenderSelect: (tenderId: string) => void;
  setActiveTab: (tab: string) => void;
  username?: string;
}

export default function DashboardView({ onTenderSelect, setActiveTab, username }: DashboardViewProps) {
  const [stats, setStats] = useState<Analytics | null>(null);
  const [closingSoon, setClosingSoon] = useState<Tender[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadDashboard() {
      setLoading(true);
      try {
        const statsData = await fetchAnalytics();
        setStats(statsData);

        const closingData = await fetchTenders({ page: 1, limit: 3, closingSoon: true });
        setClosingSoon(closingData.data);
      } catch (err) {
        console.error("Error loading dashboard stats:", err);
        setError("Unable to load dashboard analytics. Please try again.");
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();
  }, []);

  const formatLargeCurrency = (value: number) => {
    if (!value) return "₹ 0";
    if (value >= 10000000) {
      return `₹ ${(value / 10000000).toFixed(1)} Cr`;
    }
    if (value >= 100000) {
      return `₹ ${(value / 100000).toFixed(1)} Lakh`;
    }
    if (value >= 1000) {
      return `₹ ${Math.round(value / 1000)}K`;
    }
    return `₹ ${value.toLocaleString()}`;
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good Morning";
    if (hour < 17) return "Good Afternoon";
    return "Good Evening";
  };

  const coveredCount = stats && stats.portals_breakdown
    ? SCRAPER_STATES.filter(s => (stats.portals_breakdown[s] ?? 0) > 0).length
    : 0;

  const dashboardCards = stats ? [
    {
      title: "Total Active Tenders",
      value: stats.overall.total_records.toLocaleString(),
      sub: "Live tender count",
      icon: FileCode,
      color: "text-blue-600 bg-blue-50 dark:bg-blue-950/20 dark:text-blue-400"
    },
    {
      title: "Average Tender Value",
      value: formatLargeCurrency(stats.overall.average_value_inr),
      sub: "Mean bid value across active tenders",
      icon: ChartNoAxesColumnIncreasing,
      color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20 dark:text-emerald-400"
    },
    {
      title: "Contracts Closing Soon",
      value: stats.overall.closing_soon_count.toLocaleString(),
      sub: "Bids closing in 7 days",
      icon: Clock,
      color: "text-amber-600 bg-amber-50 dark:bg-amber-950/20 dark:text-amber-400"
    },
    {
      title: "Estimated Tender Value",
      value: formatLargeCurrency(stats.overall.total_value_inr),
      sub: "INR cumulative budget",
      icon: IndianRupee,
      color: "text-purple-600 bg-purple-50 dark:bg-purple-950/20 dark:text-purple-400"
    },
    {
      title: "State Portals Covered",
      value: `${coveredCount} / ${SCRAPER_STATES.length}`,
      sub: "Portals reporting active tenders",
      icon: Map,
      color: "text-rose-600 bg-rose-50 dark:bg-rose-950/20 dark:text-rose-400"
    },
    {
      title: "Unique Departments",
      value: stats.overall.unique_departments.toLocaleString(),
      sub: "Departments represented in live tenders",
      icon: ShieldCheck,
      color: "text-teal-600 bg-teal-50 dark:bg-teal-950/20 dark:text-teal-400"
    }
  ] : [];

  return (
    <div className="flex-1 p-8 space-y-8 overflow-y-auto font-sans h-full">
      
      {/* 1. HERO BANNER */}
      <div className="p-8 rounded-2xl bg-gradient-to-br from-slate-900 to-[#0b1329] text-white relative overflow-hidden shadow-xl shadow-slate-950/10">
        {/* Subtle grid background */}
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#3b82f6_1px,transparent_1px)] [background-size:16px_16px]" />
        
        <div className="relative space-y-4 max-w-xl">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold text-blue-400 bg-blue-500/10 w-fit uppercase tracking-widest border border-blue-500/20">
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Procurement Intelligence</span>
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight leading-tight md:text-3xl">
            {getGreeting()}, {username || 'Harshit'} 👋
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed font-medium">
            Track and analyze {stats ? stats.overall.total_records.toLocaleString() : '—'} active procurement opportunities across India state portals in real-time.
          </p>
          <div className="flex items-center gap-3 pt-2">
            <button 
              onClick={() => setActiveTab("tenders")}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all shadow-lg shadow-blue-500/20 cursor-pointer"
            >
              Discover Tenders
            </button>
            <button 
              onClick={() => setActiveTab("monitoring")}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-xs font-bold transition-all cursor-pointer"
            >
              Monitor Scrapers
            </button>
          </div>
        </div>
      </div>

      {/* 2. STATS CARDS GRID */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <Card key={i} className="h-28 p-5 animate-pulse flex flex-col justify-between">
              <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/3 shimmer-skeleton" />
              <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-1/2 shimmer-skeleton" />
            </Card>
          ))}
        </div>
      ) : (
        <>
          {error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {dashboardCards.map((card, idx) => {
              const Icon = card.icon;
              return (
                <Card 
                  key={idx}
                  className="p-6 flex items-center justify-between hover:shadow-xl hover:shadow-slate-100/50 transition-all duration-300"
                >
                  <div className="space-y-2">
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest leading-none block">
                      {card.title}
                    </span>
                    <h3 className="text-xl font-extrabold text-slate-800 dark:text-white tracking-tight leading-none">
                      {card.value}
                    </h3>
                    <span className="text-[10px] font-semibold text-slate-600 block leading-none">
                      {card.sub}
                    </span>
                  </div>
                  <div className={`p-3.5 rounded-xl ${card.color} shadow-inner`}>
                    <Icon className="w-5 h-5" />
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* 3. RECENT ACTIVITY & CLOSING SOON TENDERS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Closing soon widget */}
        <Card className="lg:col-span-2 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-xs text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              Closing Soon Checklist
            </h3>
            <button 
              onClick={() => setActiveTab("tenders")}
              className="text-xs text-blue-600 font-bold hover:underline flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-14 w-full bg-slate-50 rounded-lg shimmer-skeleton animate-pulse" />
              ))}
            </div>
          ) : closingSoon.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No tenders are closing within the next 7 days.
            </div>
          ) : (
            <div className="divide-y divide-[var(--surface-border)]">
              {closingSoon.map((tender) => (
                <div 
                  key={tender.tender_id}
                  onClick={() => onTenderSelect(tender.tender_id)}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between cursor-pointer group"
                >
                  <div className="space-y-1 max-w-[70%]">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200 line-clamp-1 group-hover:text-blue-600 transition-colors leading-tight">
                      {tender.title}
                    </p>
                    <span className="text-[10px] text-slate-600 font-medium">
                      Portal: <span className="font-semibold">{tender.state}</span> | Category: <span className="font-semibold">{tender.tender_category}</span>
                    </span>
                  </div>
                  
                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200 font-mono leading-none">
                      {tender.closing_date}
                    </p>
                    <span className="text-[9px] px-1.5 py-0.2 bg-rose-50 text-rose-500 font-bold rounded mt-1.5 inline-block">
                      Closing Soon
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6 space-y-4">
          <h3 className="font-bold text-xs text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-500" />
            Operational Insights
          </h3>

          <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4 dark:border-slate-700/80 dark:bg-slate-950/40">
            <p className="text-[10px] font-semibold text-slate-800 dark:text-slate-200 leading-tight">
              Live scraper health and activity logs are not yet available.
            </p>
            <p className="text-[10px] text-slate-600 dark:text-slate-400 mt-2 leading-normal">
              This section will show backend telemetry when the corresponding analytics endpoint is implemented.
            </p>
          </div>
        </Card>

      </div>

    </div>
  );
}

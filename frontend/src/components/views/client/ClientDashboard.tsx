"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import dynamic from "next/dynamic";

const DepartmentChart = dynamic(() => import("./DepartmentChart"), {
  ssr: false,
  loading: () => <div className="h-44 bg-[#F8FAFC] rounded animate-pulse" />
});

const CategoryPieChart = dynamic(() => import("./CategoryPieChart"), {
  ssr: false,
  loading: () => <div className="h-44 bg-[#F8FAFC] rounded animate-pulse flex items-center justify-center text-xs text-[#94A3B8]">Loading chart...</div>
});
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  Clock,
  TrendingUp,
  ChevronRight,
  Search,
  AlertCircle,
  ClipboardList,
  Eye,
  Bookmark,
  Bell,
  IndianRupee,
  BarChart2,
  Loader2,
  RefreshCw,
  Building2,
  MapPin,
  Wifi,
  WifiOff,
  CheckCircle2,
  XCircle,
  Database,
  Zap,
  Target,
  ArrowUpRight,
  ShieldCheck,
  ChevronLeft,
  MessageSquare,
  HelpCircle,
  Plus,
  SlidersHorizontal,
  ChevronDown,
  Users,
  X
} from "lucide-react";
import { fetchTenders, fetchAnalytics, fetchScrapers, fetchAiChat, Tender, Analytics } from "@/lib/api";
import {
  getErpBids,
  getErpNotifications,
  BidCard,
  NotificationItem,
  useStorageSync,
  STORAGE_KEYS,
} from "@/lib/erpState";

interface ClientDashboardProps {
  onTenderSelect: (tenderId: string) => void;
  setActiveTab: (tab: string) => void;
  savedIds: Set<string>;
  onToggleSave: (tender: Tender) => void;
  onTriggerToast?: (message: string, type?: "success" | "info" | "warning") => void;
  onOpenMobileAi?: () => void;
}

// Formatting helpers
function fmtCr(val?: number): string {
  if (!val || val <= 0) return "—";
  if (val >= 10_000_000) return `₹${(val / 10_000_000).toFixed(1)} Cr`;
  if (val >= 100_000) return `₹${(val / 100_000).toFixed(1)} L`;
  return `₹${(val / 1_000).toFixed(0)}k`;
}

function daysUntil(dateStr?: string): number | null {
  if (!dateStr) return null;
  const clean = dateStr.includes("T") ? dateStr : `${dateStr}T23:59:59`;
  const diffMs = new Date(clean).getTime() - Date.now();
  if (diffMs < 0) {
    return Math.floor(diffMs / 86_400_000);
  }
  return Math.ceil(diffMs / 86_400_000);
}

function closingLabel(dateStr?: string): string {
  const d = daysUntil(dateStr);
  if (d === null) return "N/A";
  if (d < 0) return "EXPIRED";
  if (d === 0) return "Today";
  if (d === 1) return "1 day";
  if (d <= 7) return `${d} days`;
  if (d <= 30) return `${Math.ceil(d / 7)} wks`;
  return `${Math.ceil(d / 30)} mo`;
}

function closingClass(dateStr?: string): string {
  const d = daysUntil(dateStr);
  if (d === null) return "text-slate-600 bg-slate-500/10 border-slate-500/20";
  if (d < 0) return "text-rose-500 bg-rose-500/10 border-rose-500/20";
  if (d <= 2)  return "text-rose-500 bg-rose-500/10 border-rose-500/20";
  if (d <= 7)  return "text-amber-500 bg-amber-500/10 border-amber-500/20";
  return "text-emerald-500 bg-emerald-500/10 border-emerald-500/20";
}

function dataScore(t: Tender): number {
  const fields = [!!t.tender_value && t.tender_value > 0, !!t.emd, !!t.location, !!t.pdf_link, !!t.opening_date, !!t.work_description];
  return Math.min(50 + fields.filter(Boolean).length * 8, 98);
}

function dataScoreClass(s: number): string {
  if (s >= 85) return "text-emerald-500 bg-emerald-500/10 border-emerald-500/20";
  if (s >= 70) return "text-[#2563EB] bg-[#2563EB]/10 border-[#2563EB]/20";
  return "text-slate-500 bg-slate-500/10 border-slate-500/20";
}

function getRiskLevel(score: number): { label: string; color: string } {
  if (score >= 85) return { label: "Low Risk", color: "text-emerald-500 bg-emerald-50 bg-emerald-500/8 border-emerald-500/20" };
  if (score >= 70) return { label: "Medium Risk", color: "text-[#2563EB] bg-[#2563EB]/5 bg-[#2563EB]/8 border-[#2563EB]/20" };
  return { label: "High Risk", color: "text-rose-500 bg-rose-50 bg-rose-500/8 border-rose-500/20" };
}

function stageBadge(stage: BidCard["stage"]): string {
  switch (stage) {
    case "awarded":   return "bg-emerald-500/15 text-emerald-500 animate-pulse";
    case "review":    return "bg-amber-500/15 text-amber-500";
    case "applied":   return "bg-emerald-500/15 text-emerald-500";
    case "qualified": return "bg-indigo-500/15 text-indigo-500";
    default:          return "bg-rose-500/15 text-rose-500";
  }
}
function stageLabel(s: BidCard["stage"]): string {
  if (s === "review") return "Under Review";
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function timeAgo(isoStr?: string | null): string {
  if (!isoStr) return "Never";
  const clean = isoStr.includes("T") ? isoStr : `${isoStr.replace(" ", "T")}`;
  const diff = Date.now() - new Date(clean).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

// Recharts Custom Tooltip
function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="px-3 py-2 rounded-xl text-xs font-semibold shadow-soft-lg bg-white border border-[#E5E7EB] text-[#0F172A]">
      <p className="font-extrabold mb-1">{label}</p>
      <p className="text-[#F7921A]">Records: {payload[0]?.value?.toLocaleString()}</p>
    </div>
  );
}

export default function ClientDashboard({
  onTenderSelect,
  setActiveTab,
  savedIds,
  onToggleSave,
  onTriggerToast,
  onOpenMobileAi
}: ClientDashboardProps) {
  const [tenders, setTenders]       = useState<Tender[]>([]);
  const [analytics, setAnalytics]   = useState<Analytics | null>(null);
  const [scraperData, setScraperData] = useState<any | null>(null);
  const [loading, setLoading]        = useState(true);
  const [error, setError]            = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  const [workflowBids, setWorkflowBids]   = useState<BidCard[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  
  // Custom Table Filter States
  const [searchFilter, setSearchFilter] = useState("");
  const [stateFilter, setStateFilter] = useState("All");
  const [activeChip, setActiveChip] = useState<string>("Active");

  const chips = [
    { id: "Active", label: "Active" },
    { id: "Closing Soon", label: "Closing Soon" },
    { id: "High Value", label: "High Value" },
    { id: "Construction", label: "Construction" },
    { id: "Electrical", label: "Electrical" },
    { id: "Road", label: "Road" },
    { id: "AI Recommended", label: "AI Recommended" },
  ];

  // Collapsible AI Assistant Side Panel
  const [isAiPanelOpen, setIsAiPanelOpen] = useState(true);
  const [aiMessage, setAiMessage] = useState("");
  const [aiHistory, setAiHistory] = useState<Array<{ sender: "user" | "ai"; text: string }>>([
    { sender: "ai", text: "Hello! Ask me to summarize document files, match experience values, or compare tender entries." }
  ]);
  const [isAiAnswering, setIsAiAnswering] = useState(false);

  const isInitialMount = useRef(true);

  // Load Data from Backend
  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [tRes, aRes, sRes] = await Promise.all([
        fetchTenders({ page: 1, limit: 16 }),
        fetchAnalytics(),
        fetchScrapers().catch(() => null),
      ]);
      setTenders(tRes.data ?? []);
      setAnalytics(aRes);
      setScraperData(sRes);
      setLastRefresh(new Date());
      if (!isInitialMount.current) {
        onTriggerToast?.("Dashboard data synchronized successfully!", "success");
      }
    } catch (e: any) {
      setError(e.message ?? "Failed to fetch data from backend.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    isInitialMount.current = false;
    setWorkflowBids(getErpBids());
    setNotifications(getErpNotifications("Client"));
  }, []);

  useStorageSync(STORAGE_KEYS.BIDS, () => {
    const next = getErpBids();
    setWorkflowBids(p => JSON.stringify(p) !== JSON.stringify(next) ? next : p);
  });
  useStorageSync(STORAGE_KEYS.NOTIFICATIONS, () => {
    const next = getErpNotifications("Client");
    setNotifications(p => JSON.stringify(p) !== JSON.stringify(next) ? next : p);
  });

  // Derived Analytics Data
  const kpis = useMemo(() => {
    const total       = analytics?.overall?.total_records ?? 0;
    const closingSoon = analytics?.overall?.closing_soon_count ?? 0;
    const totalValCr  = analytics?.overall?.total_value_inr
      ? `₹${(analytics.overall.total_value_inr / 10_000_000).toFixed(0)} Cr`
      : "—";
    const depts = analytics?.overall?.unique_departments ?? 0;
    return [
      { label: "Active Tenders",   value: total > 0 ? total.toLocaleString() : "—",  sub: "Live from database",   icon: Database,   accent: "text-[#F7921A]",    bg: "bg-[#F7921A]/8"    },
      { label: "Closing This Week", value: closingSoon > 0 ? closingSoon.toLocaleString() : "—", sub: "Require urgent action", icon: Clock, accent: "text-rose-500", bg: "bg-rose-500/8" },
      { label: "Total Tender Value", value: totalValCr,                                sub: "Aggregate INR budget", icon: IndianRupee, accent: "text-emerald-500", bg: "bg-emerald-500/8" },
      { label: "Unique Departments", value: depts > 0 ? depts.toLocaleString() : "—", sub: "Across all registries", icon: Building2,  accent: "text-violet-500",   bg: "bg-violet-500/8"  },
    ];
  }, [analytics]);

  const portalHealth = useMemo(() => {
    if (!scraperData?.history) return { online: 0, total: 0, lastRun: null, totalUpserted: 0 };
    const history: any[] = scraperData.history;
    const online = history.filter(h => h.status?.toUpperCase() === "SUCCESS").length;
    const times = history.map(h => h.run_time).filter(Boolean).sort().reverse();
    const lastRun = times[0] ?? null;
    const totalUpserted = history.reduce((sum, h) => sum + (h.records_upserted ?? 0), 0);
    return { online, total: history.length, lastRun, totalUpserted };
  }, [scraperData]);

  const topPortals = useMemo(() => {
    if (!analytics?.portals_breakdown) return [];
    return Object.entries(analytics.portals_breakdown)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [analytics]);

  const barData = useMemo(() =>
    topPortals.map(([name, count]) => ({
      name: name.length > 10 ? name.slice(0, 10) + "…" : name,
      count,
    })),
  [topPortals]);

  // Pie chart category distribution
  const catDistribution = useMemo(() => {
    if (!analytics?.category_distribution) return [];
    return Object.entries(analytics.category_distribution)
      .sort((a, b) => b[1] - a[1])
      .map(([name, value]) => ({ name, value }));
  }, [analytics]);

  const COLORS = ["#F7921A", "#2563EB", "#7C3AED", "#F59E0B", "#94A3B8"];

  const savedCount  = savedIds.size;
  const savedAppliedBids = workflowBids.filter(b => b.stage !== "rejected" && savedIds.has(b.id)).length;
  const conversionPct = savedCount > 0 ? Math.round((savedAppliedBids / savedCount) * 100) : 0;

  // Filtered Table Data
  const filteredTenders = useMemo(() => {
    return tenders.filter((t) => {
      const matchesSearch = t.title.toLowerCase().includes(searchFilter.toLowerCase()) || 
                            t.department?.toLowerCase().includes(searchFilter.toLowerCase()) ||
                            t.tender_id.toLowerCase().includes(searchFilter.toLowerCase());
      const matchesState = stateFilter === "All" || t.state === stateFilter;
      if (!matchesSearch || !matchesState) return false;

      if (activeChip === "Active") return true;
      if (activeChip === "Closing Soon") {
        const days = daysUntil(t.closing_date);
        return days !== null && days >= 0 && days <= 7;
      }
      if (activeChip === "High Value") {
        return t.tender_value !== undefined && t.tender_value >= 100_000_000;
      }
      if (activeChip === "Construction") {
        return (t.tender_category?.toLowerCase() === "construction" ||
                t.title.toLowerCase().includes("construction") ||
                t.title.toLowerCase().includes("civil") ||
                t.title.toLowerCase().includes("work"));
      }
      if (activeChip === "Electrical") {
        return (t.tender_category?.toLowerCase() === "electrical" ||
                t.title.toLowerCase().includes("electrical") ||
                t.title.toLowerCase().includes("power") ||
                t.title.toLowerCase().includes("grid"));
      }
      if (activeChip === "Road") {
        return (t.title.toLowerCase().includes("road") ||
                t.title.toLowerCase().includes("highway") ||
                t.title.toLowerCase().includes("bridge"));
      }
      if (activeChip === "AI Recommended") {
        return dataScore(t) >= 85;
      }
      return true;
    });
  }, [tenders, searchFilter, stateFilter, activeChip]);

  // Quick Action Handler
  const handleQuickAction = (action: string) => {
    if (action === "upload") {
      onTriggerToast?.("Vault document uploads are managed in 'My Documents' section.", "info");
      setActiveTab("my-documents");
    } else if (action === "new-search") {
      setActiveTab("tender-search");
    } else if (action === "create-alliance") {
      setActiveTab("company-profile");
      onTriggerToast?.("JV alliances can be customized in Company Profile.", "info");
    }
  };

  // AI Assistant suggestion action
  const handleAiSuggestion = (suggestion: string) => {
    setAiMessage(suggestion);
    triggerAiAnswering(suggestion);
  };

  const triggerAiAnswering = async (msg: string) => {
    if (!msg.trim()) return;
    const userMsg = { sender: "user" as const, text: msg };
    const nextHistory = [...aiHistory, userMsg];
    setAiHistory(nextHistory);
    setAiMessage("");
    setIsAiAnswering(true);

    try {
      const apiMessages = nextHistory.map(h => ({
        sender: h.sender,
        text: h.text
      }));
      const reply = await fetchAiChat(apiMessages);
      setAiHistory(prev => [...prev, { sender: "ai" as const, text: reply }]);
    } catch (err: any) {
      console.error("AI Error:", err);
      const errorReply = `Error: ${err.message || "Could not reach the AI Copilot. Please check your network or try again."}`;
      setAiHistory(prev => [...prev, { sender: "ai" as const, text: errorReply }]);
    } finally {
      setIsAiAnswering(false);
    }
  };

  return (
    <div className="flex h-full w-full overflow-hidden bg-[#F8FAFC] font-dm-sans text-[#0F172A]">
      
      {/* ========================================================
          MOBILE VIEWPORT (block md:hidden) - Mobile-First SaaS Layout
          ======================================================== */}
      <div className="flex md:hidden flex-col w-full h-full overflow-y-auto bg-[#F8FAFC] px-4 py-4 space-y-4 pb-24 select-none scrollbar-none">
        
        {/* 1. Search Bar */}
        <div className="relative flex items-center bg-white border border-[#E5E7EB] rounded-[14px] px-3.5 h-12 shadow-soft-sm focus-within:ring-2 focus-within:ring-[#F7921A]/20 transition-all shrink-0">
          <Search className="w-4.5 h-4.5 text-[#94A3B8] shrink-0" />
          <input 
            type="text" 
            placeholder="Search tenders, departments, bid IDs..." 
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="text-sm text-[#0F172A] bg-transparent outline-none w-full px-2.5 placeholder-[#94A3B8] font-medium"
          />
          {searchFilter && (
            <button onClick={() => setSearchFilter("")} className="text-xs text-[#64748B] hover:underline cursor-pointer font-bold shrink-0">
              Clear
            </button>
          )}
        </div>

        {/* 2. AI Tender Assistant CTA Card */}
        <div className="w-full bg-gradient-to-br from-[#FFF8F0] to-[#FFF0E0] border border-[#F7921A]/20 rounded-[18px] p-4 shadow-soft-sm space-y-3 shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#F7921A]" />
            <span className="font-syne font-extrabold text-[#0F172A] text-[16px]">✨ AI Tender Assistant</span>
          </div>
          <p className="text-slate-600 text-[13px] font-medium leading-relaxed">
            Ask anything about active tender status, turnover eligibility margins, or bid checklists.
          </p>
          <button
            onClick={() => onOpenMobileAi?.()}
            className="w-full h-12 rounded-[14px] bg-[#F7921A] hover:bg-[#D4780E] text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Start Chat</span>
          </button>
        </div>

        {/* 3. Horizontal Scrollable Chip Filters */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none w-full -mx-4 px-4 shrink-0">
          {chips.map((chip) => {
            const isSelected = activeChip === chip.id;
            return (
              <button
                key={chip.id}
                onClick={() => setActiveChip(chip.id)}
                className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all cursor-pointer ${
                  isSelected
                    ? "bg-[#F7921A] text-white border-[#F7921A] shadow-soft-sm"
                    : "bg-white text-[#64748B] border-[#E5E7EB] hover:text-[#0F172A]"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {/* 4. Quick Actions */}
        <div className="grid grid-cols-2 gap-3 shrink-0">
          <button
            onClick={() => handleQuickAction("new-search")}
            className="h-20 bg-white border border-[#E5E7EB] rounded-[18px] p-3.5 shadow-soft-sm flex flex-col justify-between items-start text-left hover:border-[#F7921A] transition-colors cursor-pointer"
          >
            <div className="p-1.5 rounded-lg bg-[#F7921A]/8">
              <Plus className="w-4 h-4 text-[#F7921A]" />
            </div>
            <span className="text-xs font-bold text-[#0F172A]">➕ New Query</span>
          </button>
          <button
            onClick={() => handleQuickAction("upload")}
            className="h-20 bg-white border border-[#E5E7EB] rounded-[18px] p-3.5 shadow-soft-sm flex flex-col justify-between items-start text-left hover:border-[#F7921A] transition-colors cursor-pointer"
          >
            <div className="p-1.5 rounded-lg bg-blue-600/8">
              <Database className="w-4 h-4 text-blue-600" />
            </div>
            <span className="text-xs font-bold text-[#0F172A]">📄 Upload</span>
          </button>
        </div>

        {/* 5. Statistics (Compact 2-per-row cards) */}
        <div className="grid grid-cols-2 gap-3 shrink-0">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="bg-white border border-[#E5E7EB] rounded-[18px] p-4 shadow-soft-sm flex flex-col justify-between">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-bold text-[#94A3B8] uppercase truncate">{k.label}</span>
                  <Icon className={`w-3.5 h-3.5 ${k.accent} shrink-0`} />
                </div>
                <div className="mt-2.5">
                  <p className="text-[30px] font-black text-[#0F172A] leading-none font-mono tracking-tight">{k.value}</p>
                  <span className="text-[9px] text-[#94A3B8] block mt-1 font-semibold truncate">{k.sub}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* 6. Tender Card List */}
        {loading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-28 bg-white border border-[#E5E7EB] rounded-[18px] animate-pulse" />
            ))}
          </div>
        ) : filteredTenders.length === 0 ? (
          <div className="bg-white border border-[#E5E7EB] rounded-[18px] p-8 text-center space-y-3 shadow-soft-sm">
            <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
            <p className="text-xs font-bold text-[#0F172A]">No tenders match this filter.</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex justify-between items-center px-1">
              <h3 className="font-syne text-[15px] font-bold text-[#0F172A]">Tenders ({filteredTenders.length})</h3>
              <span className="text-[10px] text-[#64748B] font-bold">{stateFilter === "All" ? "All States" : stateFilter}</span>
            </div>
            {filteredTenders.slice(0, 15).map((t) => {
              const score = dataScore(t);
              const risk = getRiskLevel(score);
              const isBookmarked = savedIds.has(t.tender_id);
              return (
                <div
                  key={t.tender_id}
                  onClick={() => onTenderSelect(t.tender_id)}
                  className="bg-white border border-[#E5E7EB] rounded-[18px] p-4 shadow-soft-sm space-y-3 cursor-pointer hover:border-[#F7921A]/30 transition-all"
                >
                  <div className="flex justify-between items-start gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[9px] font-bold text-[#F7921A] bg-[#F7921A]/8 border border-[#F7921A]/20 px-1.5 py-0.5 rounded uppercase">{t.state}</span>
                        <span className="text-[9px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded uppercase truncate max-w-[120px]">{t.tender_category}</span>
                      </div>
                      <h4 className="text-[14px] font-bold text-[#0F172A] leading-snug line-clamp-2">{t.title}</h4>
                      <span className="text-[11px] text-[#64748B] font-medium block truncate">{t.department || "No Department listed"}</span>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); onToggleSave(t); }}
                      className="p-2 rounded-full hover:bg-slate-50 text-[#94A3B8] hover:text-amber-500 transition-colors cursor-pointer shrink-0"
                    >
                      <Bookmark className={`w-4 h-4 ${isBookmarked ? "fill-amber-500 text-amber-500" : ""}`} />
                    </button>
                  </div>
                  <div className="border-t border-slate-100 pt-3 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-[9px] text-[#94A3B8] font-bold uppercase block">Budget</span>
                      <span className="font-mono font-extrabold text-[#2563EB]">{t.value_formatted}</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <span className="text-[9px] text-[#94A3B8] font-bold uppercase block">AI Fit</span>
                        <span className="font-extrabold text-emerald-600">{score}%</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[9px] text-[#94A3B8] font-bold uppercase block">Risk</span>
                        <span className={`font-extrabold ${risk.label === "Low Risk" ? "text-emerald-500" : risk.label === "Medium Risk" ? "text-amber-500" : "text-rose-500"}`}>
                          {risk.label.replace(" Risk", "")}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ========================================================
          DESKTOP VIEWPORT (hidden md:flex) - Unchanged desktop layout
          ======================================================== */}
      <div className="hidden md:flex flex-1 flex-col h-full overflow-y-auto">

        {/* Top Header Controls */}
        <div className="sticky top-0 z-10 px-6 py-4 flex items-center justify-between border-b border-[#E5E7EB] bg-[#F8FAFC]/90 backdrop-blur-md shrink-0">
          <div>
            <h1 className="font-syne text-lg font-bold tracking-tight flex items-center gap-2 text-[#0F172A]">
              <Zap className="w-4 h-4 text-[#F7921A]" />
              Opportunity Intelligence Console
            </h1>
            <p className="font-space-mono text-[10.5px] font-semibold text-[#94A3B8] mt-1 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {portalHealth.lastRun ? `Portal directories synced ${timeAgo(portalHealth.lastRun)}` : "Portal sync pending"}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={loadData} disabled={loading} title="Sync" className="p-2 rounded-lg border border-[#E5E7EB] bg-white text-[#64748B] hover:text-[#0F172A] transition-all cursor-pointer focus-accessible">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={() => setIsAiPanelOpen(!isAiPanelOpen)}
              className={`px-3 py-2 rounded-lg border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer focus-accessible ${isAiPanelOpen ? "bg-[#F7921A]/8 text-[#F7921A] border-[#F7921A]/25" : "bg-white text-[#64748B] border-[#E5E7EB]"}`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Chat</span>
            </button>
          </div>
        </div>

        {/* Inner Scrollable Workspace */}
        <div className="p-6 space-y-6">

          {error && (
            <div className="px-4 py-3 rounded-xl border border-rose-500/30 bg-rose-500/5 text-rose-600 text-xs font-semibold flex items-center justify-between">
              <div className="flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /><span>{error}</span></div>
              <button onClick={loadData} className="underline font-bold cursor-pointer">Retry</button>
            </div>
          )}

          {/* Search + Actions Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-6 relative flex items-center bg-white border border-[#E5E7EB] rounded-xl px-3 py-2 focus-within:ring-2 focus-within:ring-[#F7921A]/20 transition-all">
              <Search className="w-4 h-4 text-[#94A3B8] shrink-0" />
              <input type="text" placeholder="Filter tenders by title or ref..." value={searchFilter} onChange={(e) => setSearchFilter(e.target.value)} className="text-xs text-[#0F172A] bg-transparent outline-none w-full px-2.5 placeholder-[#94A3B8]" />
              {searchFilter && (<button onClick={() => setSearchFilter("")} className="text-[10px] text-[#64748B] hover:underline cursor-pointer">Clear</button>)}
            </div>
            <div className="lg:col-span-6 flex flex-wrap gap-2 lg:justify-end">
              <button onClick={() => handleQuickAction("new-search")} className="px-3.5 py-2 bg-white hover:bg-[#F8FAFC] border border-[#E5E7EB] text-[#64748B] hover:text-[#0F172A] rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-soft-sm flex items-center gap-1.5 focus-accessible">
                <Plus className="w-3.5 h-3.5" /><span>New Query</span>
              </button>
              <button onClick={() => handleQuickAction("upload")} className="px-3.5 py-2 bg-white hover:bg-[#F8FAFC] border border-[#E5E7EB] text-[#64748B] hover:text-[#0F172A] rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-soft-sm flex items-center gap-1.5 focus-accessible">
                <Database className="w-3.5 h-3.5" /><span>Upload Document</span>
              </button>
              <button onClick={() => handleQuickAction("create-alliance")} className="px-3.5 py-2 bg-[#F7921A] hover:bg-[#D4780E] text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-soft-md flex items-center gap-1.5 focus-accessible">
                <Users className="w-3.5 h-3.5" /><span>Create Alliance JV</span>
              </button>
            </div>
          </div>

          {/* KPI counters Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {kpis.map((k) => {
              const Icon = k.icon;
              return (
                <div key={k.label} className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-soft-sm flex flex-col justify-between hover:shadow-soft-md hover:border-[#F7921A]/25 transition-all">
                  <div className="flex items-start justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">{k.label}</span>
                    <div className={`p-2 rounded-lg ${k.bg}`}><Icon className={`w-3.5 h-3.5 ${k.accent}`} /></div>
                  </div>
                  <div className="mt-3">
                    {loading ? <div className="h-7 w-20 bg-[#F1F5F9] rounded animate-pulse" /> : <p className="text-xl sm:text-2xl font-black font-mono leading-none text-[#0F172A]">{k.value}</p>}
                    <p className="text-[9px] mt-1.5 flex items-center gap-1 font-semibold text-[#94A3B8]"><span className="w-1 h-1 rounded-full bg-emerald-500" />{k.sub}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Data Freshness Banner */}
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-6 shadow-soft-sm">
            {[
              { icon: SlidersHorizontal, accent: "text-[#F7921A]", bg: "bg-[#F7921A]/8", label: "Active Notices", value: loading ? "..." : `${(analytics?.overall?.total_records ?? 0).toLocaleString()} notices` },
              { icon: Bookmark, accent: "text-[#2563EB]", bg: "bg-[#2563EB]/8", label: "Saved Tenders", value: loading ? "..." : `${savedCount} saved` },
              { icon: Bell, accent: "text-amber-500", bg: "bg-amber-500/8", label: "Tender Alerts", value: loading ? "..." : `${notifications.filter(a => !a.isRead).length} unread` },
              { icon: Clock, accent: "text-rose-500", bg: "bg-rose-500/8", label: "Deadlines Warning", value: loading ? "..." : `${analytics?.overall?.closing_soon_count ?? 0} bids closing` },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="flex items-start gap-3">
                  <div className={`p-2 rounded-lg ${item.bg} shrink-0`}><Icon className={`w-4 h-4 ${item.accent}`} /></div>
                  <div>
                    <span className="text-[9px] font-bold text-[#94A3B8] uppercase block">{item.label}</span>
                    <span className="text-xs font-black text-[#0F172A] mt-0.5 block">{item.value}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Analytics Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-soft-sm space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-xs font-black uppercase tracking-wider text-[#0F172A] flex items-center gap-1.5"><BarChart2 className="w-4 h-4 text-[#F7921A]" />Department Bid Volume</h3>
                <span className="text-[8px] font-black text-[#F7921A] bg-[#F7921A]/10 px-2 py-0.5 rounded uppercase">Weekly</span>
              </div>
              {loading ? <div className="h-44 bg-[#F8FAFC] rounded animate-pulse" /> : <DepartmentChart data={barData} />}
            </div>
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-soft-sm space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-xs font-black uppercase tracking-wider text-[#0F172A] flex items-center gap-1.5"><Sparkles className="w-4 h-4 text-violet-500" />Opportunities by Category</h3>
                <span className="text-[8px] font-black text-[#2563EB] bg-[#2563EB]/10 px-2 py-0.5 rounded uppercase">Interactive</span>
              </div>
              {loading ? (
                <div className="h-44 bg-[#F8FAFC] rounded animate-pulse flex items-center justify-center text-xs text-[#94A3B8]">Loading chart...</div>
              ) : (
                <div className="flex items-center justify-around h-[180px]">
                  <CategoryPieChart data={catDistribution} colors={COLORS} />
                  <div className="space-y-1.5 text-[11px] font-semibold text-[#64748B]">
                    {catDistribution.slice(0, 4).map((entry, idx) => (
                      <div key={entry.name} className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                        <span className="truncate max-w-[120px] text-[#0F172A]">{entry.name}</span>
                        <span className="font-mono text-[#94A3B8]">({entry.value})</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Tender Table */}
          <div className="bg-white border border-[#E5E7EB] rounded-2xl shadow-soft-sm overflow-hidden">
            <div className="border-b border-[#E5E7EB] px-5 py-4 bg-[#F8FAFC] flex flex-wrap gap-4 items-center justify-between">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-[#0F172A]">Audited Tender Directory</h3>
                <p className="text-[10px] text-[#64748B] mt-0.5">Showing indexed entries satisfying experience benchmarks</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-[#94A3B8] font-bold uppercase">Filter state:</span>
                <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} className="bg-white border border-[#E5E7EB] rounded-lg text-xs font-semibold px-2 py-1 cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#F7921A]">
                  <option value="All">All States</option>
                  <option value="Rajasthan">Rajasthan</option>
                  <option value="Gujarat">Gujarat</option>
                  <option value="Delhi">Delhi</option>
                  <option value="Maharashtra">Maharashtra</option>
                  <option value="Uttar Pradesh">Uttar Pradesh</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="p-8 space-y-3">{[...Array(6)].map((_, i) => <div key={i} className="h-10 bg-[#F8FAFC] rounded-lg animate-pulse" />)}</div>
            ) : filteredTenders.length === 0 ? (
              <div className="p-12 text-center space-y-4">
                <div className="w-12 h-12 bg-rose-50 border border-rose-100 rounded-full flex items-center justify-center mx-auto text-rose-500"><XCircle className="w-6 h-6" /></div>
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-[#0F172A]">No tenders found matching filters.</p>
                  <p className="text-[11px] text-[#64748B] max-w-sm mx-auto">Try refining your search keyword or selecting a different state.</p>
                </div>
                <div className="text-xs text-[#64748B] flex flex-wrap items-center justify-center gap-1.5 pt-2">
                  <span>Try:</span>
                  {["Railway", "PWD", "Construction", "Medical", "Solar"].map((tag) => (
                    <button key={tag} onClick={() => setSearchFilter(tag)} className="px-2 py-1 bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#E5E7EB] rounded-lg text-[10px] font-bold text-[#0F172A]">{tag}</button>
                  ))}
                  <button onClick={() => { setSearchFilter(""); setStateFilter("All"); }} className="text-[#F7921A] underline font-bold px-1.5 hover:text-[#D4780E]">Reset Filters</button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[#64748B] font-bold uppercase tracking-wider text-[9px]">
                      <th className="py-3 px-4">Tender Ref & Agency</th>
                      <th className="py-3 px-4">Tender Title</th>
                      <th className="py-3 px-4 text-right">Value (INR)</th>
                      <th className="py-3 px-4 text-right">EMD</th>
                      <th className="py-3 px-4 text-center">Closing</th>
                      <th className="py-3 px-4 text-center">AI Fit</th>
                      <th className="py-3 px-4 text-center">Risk</th>
                      <th className="py-3 px-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTenders.map((t) => {
                      const score = dataScore(t);
                      const risk = getRiskLevel(score);
                      return (
                        <tr key={t.tender_id} className="border-b border-[#E5E7EB] hover:bg-[#F8FAFC] transition-colors cursor-pointer group">
                          <td className="py-3 px-4 whitespace-nowrap" onClick={() => onTenderSelect(t.tender_id)}>
                            <p className="font-bold text-[#0F172A]">{t.tender_id.substring(0, 16)}</p>
                            <span className="text-[8px] font-bold text-[#F7921A] bg-[#F7921A]/8 border border-[#F7921A]/20 px-1.5 py-0.2 rounded mt-1 inline-block uppercase">{t.state}</span>
                          </td>
                          <td className="py-3 px-4 max-w-[200px]" onClick={() => onTenderSelect(t.tender_id)}>
                            <p className="font-bold text-[#0F172A] truncate group-hover:text-[#F7921A] transition-colors">{t.title}</p>
                            <span className="text-[9px] text-[#64748B] font-medium block truncate mt-0.5">{t.department || "No Department listed"}</span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-[#0F172A]" onClick={() => onTenderSelect(t.tender_id)}>{t.value_formatted}</td>
                          <td className="py-3 px-4 text-right font-mono text-[#64748B]" onClick={() => onTenderSelect(t.tender_id)}>{t.emd ? `₹${t.emd}` : "—"}</td>
                          <td className="py-3 px-4 text-center whitespace-nowrap" onClick={() => onTenderSelect(t.tender_id)}>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${closingClass(t.closing_date)}`}>{closingLabel(t.closing_date)}</span>
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap" onClick={() => onTenderSelect(t.tender_id)}>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${dataScoreClass(score)}`}>{score}%</span>
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap" onClick={() => onTenderSelect(t.tender_id)}>
                            <span className={`px-2 py-0.5 rounded text-[9.5px] font-bold border ${risk.color}`}>{risk.label}</span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button onClick={(e) => { e.stopPropagation(); onTenderSelect(t.tender_id); }} className="p-1 rounded bg-[#F8FAFC] border border-[#E5E7EB] hover:border-[#F7921A] text-[#64748B] hover:text-[#F7921A] transition-all cursor-pointer" title="View Details"><Eye className="w-3 h-3" /></button>
                              <button onClick={(e) => { e.stopPropagation(); onToggleSave(t); }} className="p-1 rounded bg-[#F8FAFC] border border-[#E5E7EB] hover:border-amber-500 text-[#64748B] hover:text-amber-500 transition-all cursor-pointer" title="Toggle Bookmark"><Bookmark className={`w-3 h-3 ${savedIds.has(t.tender_id) ? "fill-amber-500" : ""}`} /></button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Live Activity Timeline */}
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-soft-sm space-y-4 mt-6">
              <h3 className="text-xs font-black uppercase tracking-wider text-[#0F172A] flex items-center gap-1.5"><Clock className="w-4 h-4 text-[#F7921A]" />Live Bid Operations Timeline</h3>
              <div className="space-y-4 relative pl-4 border-l border-slate-200 ml-2 py-1 text-xs">
                {[
                  { desc: "CPPP Central Scraper finished indexing Gujarat GETCO substation tenders", time: "12 mins ago" },
                  { desc: "AI Bid Assistant processed credentials eligibility for Delhi Metro contracts", time: "1 hour ago" },
                  { desc: "WhatsApp Notification dispatched for Howrah Station platform electrification corrigenda", time: "3 hours ago" },
                  { desc: "Enterprise Oracle ERP bridge synced 14 bookmarked tenders to active bidding pipeline", time: "5 hours ago" }
                ].map((act, i) => (
                  <div key={i} className="relative group">
                    <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-white border-2 border-[#F7921A] group-hover:bg-[#F7921A] transition-colors" />
                    <div className="flex justify-between items-start gap-4">
                      <p className="font-semibold text-[#0F172A]">{act.desc}</p>
                      <span className="text-[9px] text-[#94A3B8] font-mono shrink-0 mt-0.5">{act.time}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

        </div>

      </div>

      {/* AI Assistant Side Panel (Desktop only) */}
      <AnimatePresence>
        {isAiPanelOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 320, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 25 }}
            className="hidden md:flex flex-col h-full bg-[#FFFFFF] border-l border-[#E5E7EB] shrink-0 font-inter text-xs"
          >
            <div className="p-4 border-b border-[#E5E7EB] flex items-center justify-between shrink-0 bg-[#F8FAFC]">
              <div className="flex items-center gap-1.5 text-[#0F172A] font-bold">
                <Sparkles className="w-4 h-4 text-[#F7921A]" /><span>AI Bid Assistant</span>
              </div>
              <button onClick={() => setIsAiPanelOpen(false)} className="p-1 rounded-lg hover:bg-[#F1F5F9] text-[#64748B] cursor-pointer" title="Collapse Panel">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 p-4 overflow-y-auto space-y-4">
              {aiHistory.map((item, idx) => (
                <div key={idx} className={`flex flex-col space-y-1.5 max-w-[85%] ${item.sender === "user" ? "ml-auto items-end" : "mr-auto items-start"}`}>
                  <span className="text-[9px] font-bold text-[#94A3B8]">{item.sender === "user" ? "You" : "TenderSathi AI"}</span>
                  <div className={`p-3 rounded-2xl shadow-soft-sm leading-relaxed ${item.sender === "user" ? "bg-[#F7921A] text-white" : "bg-[#F8FAFC] border border-[#E5E7EB] text-[#0F172A]"}`}>
                    {(() => {
                      const lines = item.text.split("\n");
                      return lines.map((line, i) => {
                        const isBullet = line.trim().startsWith("* ") || line.trim().startsWith("- ");
                        const content = isBullet ? line.trim().substring(2) : line;
                        const parts = content.split(/\*\*([^*]+)\*\*/g);
                        const elements = parts.map((part, index) => index % 2 === 1 ? <strong key={index} className="font-bold">{part}</strong> : part);
                        if (isBullet) return <li key={i} className="ml-4 list-disc mt-1 text-[#334155]">{elements}</li>;
                        return <p key={i} className="mt-1.5 first:mt-0 text-[#334155]">{elements}</p>;
                      });
                    })()}
                  </div>
                </div>
              ))}
              {isAiAnswering && (
                <div className="flex items-center gap-1.5 text-[#94A3B8] pl-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F7921A]" /><span>AI is auditing...</span>
                </div>
              )}
            </div>

            <div className="p-3 border-t border-[#E5E7EB] space-y-2 bg-[#F8FAFC]">
              <span className="text-[9px] font-black text-[#94A3B8] uppercase tracking-wider block">Auditor Prompts</span>
              <div className="flex flex-col gap-1.5">
                {["Find tenders above ₹10 crore", "Compare Rajasthan and Delhi metro bids", "Explain turnover eligibility margins", "Summarize required bid checklist covenants"].map((sug) => (
                  <button key={sug} onClick={() => handleAiSuggestion(sug)} className="px-2.5 py-1.5 bg-white border border-[#E5E7EB] hover:border-[#F7921A] hover:text-[#F7921A] text-left rounded-lg transition-all text-[10px] font-semibold text-[#64748B] truncate cursor-pointer">{sug}</button>
                ))}
              </div>
            </div>

            <div className="p-3 border-t border-[#E5E7EB] bg-white shrink-0">
              <form onSubmit={(e) => { e.preventDefault(); triggerAiAnswering(aiMessage); }} className="flex items-center p-1 border border-[#E5E7EB] focus-within:border-[#F7921A] rounded-xl bg-[#F8FAFC]">
                <input type="text" placeholder="Ask anything..." value={aiMessage} onChange={(e) => setAiMessage(e.target.value)} className="text-xs text-[#0F172A] bg-transparent outline-none w-full px-2" />
                <button type="submit" className="p-1.5 bg-[#F7921A] text-white rounded-lg cursor-pointer hover:bg-[#D4780E] transition-colors"><ArrowUpRight className="w-3.5 h-3.5" /></button>
              </form>
            </div>

          </motion.aside>
        )}
      </AnimatePresence>

    </div>
  );
}

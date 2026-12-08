"use client";

import React, { useState } from "react";
import {
  Search,
  Bell,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  Sparkles,
  Clock,
  ChevronRight,
  Filter,
  CheckSquare,
  FileText,
  FolderLock,
  BarChart3,
  ShieldCheck
} from "lucide-react";
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip,
  BarChart,
  Bar
} from "recharts";

// Mock data
const TENDER_TREND_DATA = [
  { month: "Jan", value: 120 },
  { month: "Feb", value: 145 },
  { month: "Mar", value: 190 },
  { month: "Apr", value: 165 },
  { month: "May", value: 210 },
  { month: "Jun", value: 240 }
];

const MOCK_TENDERS = [
  { id: "TND-2026-089", title: "Jaipur Water Pipeline Sweeping & Main Works", dept: "Public Health Engineering Dept (PHED)", value: "₹45.2 Cr", match: 94, state: "Rajasthan", deadline: "2026-08-10" },
  { id: "TND-2026-112", title: "Delhi Metro Airport Line Track Infiltration", dept: "Delhi Metro Rail Corp (DMRC)", value: "₹128.5 Cr", match: 89, state: "Delhi", deadline: "2026-08-15" },
  { id: "TND-2026-045", title: "Smart City Sewer Network Expansion Phase III", dept: "Pune Municipal Corporation", value: "₹88.0 Cr", match: 91, state: "Maharashtra", deadline: "2026-08-22" },
  { id: "TND-2026-201", title: "Construction of 4-Lane Bypass Highway NH-12", dept: "National Highways Authority of India (NHAI)", value: "₹420.0 Cr", match: 78, state: "Uttar Pradesh", deadline: "2026-08-29" },
  { id: "TND-2026-302", title: "Solar Power Grid Integration Works", dept: "Gujarat Energy Transmission Corp (GETCO)", value: "₹62.4 Cr", match: 85, state: "Gujarat", deadline: "2026-09-02" }
];

const MOCK_NOTIFICATIONS = [
  { id: 1, text: "New Match: Jaipur Water Pipeline satisfies experience criteria", time: "10m ago", read: false },
  { id: 2, text: "Deadline Warning: Delhi Metro bid submission closes in 5 days", time: "2h ago", read: false },
  { id: 3, text: "CPWD Portal Sync Completed - 128 new notices indexed", time: "4h ago", read: true }
];

// Nav labels mirror the real per-role sidebar (components/Sidebar.tsx) so this
// marketing preview reads consistently with the actual app for each role.
const ROLE_CONFIG = {
  client: {
    nav: [
      { id: "dashboard", label: "Dashboard", icon: Sparkles },
      { id: "search", label: "Tender Search", icon: Search },
      { id: "ai", label: "AI Matcher", icon: CheckCircle2 },
      { id: "calendar", label: "Bid Calendar", icon: Calendar },
      { id: "analytics", label: "Analytics", icon: TrendingUp }
    ],
    user: { name: "Suresh Kumar", subtitle: "L&T Infra Division" },
    kpis: [
      { label: "Active Tenders", value: "27,482", trend: "+12.4%", status: "up" },
      { label: "Total Value", value: "₹24,000 Cr", trend: "+8.1%", status: "up" },
      { label: "AI Match Rating", value: "94%", trend: "Optimal", status: "neutral" },
      { label: "Deadlines", value: "4 Bids", trend: "7 Days", status: "warn" }
    ],
    matchesTitle: "Top AI-Recommended Matches",
    matchesLinkLabel: "View Tender Search"
  },
  analyst: {
    nav: [
      { id: "dashboard", label: "Dashboard", icon: Sparkles },
      { id: "search", label: "Assigned Tenders", icon: FileText },
      { id: "ai", label: "Tender Analysis", icon: ShieldCheck },
      { id: "calendar", label: "Deadline Tracker", icon: Clock },
      { id: "analytics", label: "Reports", icon: BarChart3 }
    ],
    user: { name: "Priya Menon", subtitle: "Tender Analysis Team" },
    kpis: [
      { label: "Assigned Tenders", value: "38", trend: "+6 This Week", status: "up" },
      { label: "Pending Evaluations", value: "12", trend: "Due Soon", status: "warn" },
      { label: "AI Match Rating", value: "91%", trend: "Optimal", status: "neutral" },
      { label: "Deadlines", value: "5 Bids", trend: "3 Days", status: "warn" }
    ],
    matchesTitle: "Top Assigned Matches",
    matchesLinkLabel: "View Assigned Tenders"
  },
  admin: {
    nav: [
      { id: "dashboard", label: "Dashboard", icon: Sparkles },
      { id: "search", label: "Tender Management", icon: FileText },
      { id: "ai", label: "Document Audit", icon: FolderLock },
      { id: "calendar", label: "Notifications", icon: Bell },
      { id: "analytics", label: "Reports", icon: BarChart3 }
    ],
    user: { name: "Admin User", subtitle: "Platform Owner" },
    kpis: [
      { label: "Active Tenders", value: "27,482", trend: "+12.4%", status: "up" },
      { label: "Total Value", value: "₹24,000 Cr", trend: "+8.1%", status: "up" },
      { label: "Scrapers Online", value: "18/20", trend: "90% Uptime", status: "up" },
      { label: "Pending Audits", value: "7", trend: "Review", status: "neutral" }
    ],
    matchesTitle: "Recent Platform Activity",
    matchesLinkLabel: "View Tender Management"
  }
} as const;

export default function DashboardPreview({
  role = "client",
  compact = false
}: {
  role?: "client" | "analyst" | "admin";
  compact?: boolean;
}) {
  const config = ROLE_CONFIG[role];
  const [activeTab, setActiveTab] = useState<"dashboard" | "search" | "ai" | "calendar" | "analytics">("dashboard");
  const [searchQuery, setSearchQuery] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState(MOCK_NOTIFICATIONS);
  const [selectedTender, setSelectedTender] = useState(MOCK_TENDERS[0]);

  const unreadCount = notifications.filter(n => !n.read).length;

  const markAllRead = () => {
    setNotifications(notifications.map(n => ({ ...n, read: true })));
  };

  const filteredTenders = MOCK_TENDERS.filter(t => 
    t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.state.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.dept.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className={`w-full bg-[#FFFFFF] border border-[#E5E7EB] rounded-[20px] overflow-hidden shadow-lg flex text-[#111827] text-left font-sans select-none ${compact ? "h-[380px]" : "h-[540px]"}`}>
      
      {/* 1. SIDEBAR */}
      <div className={`bg-[#FFFFFF] border-r border-[#E5E7EB] flex flex-col justify-between shrink-0 ${compact ? "w-[60px] p-2" : "w-[64px] md:w-[220px] p-4"}`}>
        <div className={compact ? "space-y-4" : "space-y-6"}>
          {/* Logo */}
          <div className={`flex items-center gap-2 ${compact ? "px-1 py-0.5 justify-center" : "px-2 py-1"}`}>
            <div className="w-8 h-8 rounded-lg bg-[#F7921A] flex items-center justify-center text-white font-extrabold text-lg shadow-sm">
              T
            </div>
            <span className={`text-sm font-bold text-[#111827] tracking-tight ${compact ? "hidden" : "hidden md:inline"}`}>TenderSathi</span>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1">
            {config.nav.map(item => {
              const IconComponent = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as any)}
                  className={`w-full flex items-center gap-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    compact ? "p-2 justify-center" : "px-3 py-2.5"
                  } ${
                    isActive 
                      ? "bg-[#F7921A]/10 text-[#F7921A] font-bold" 
                      : "text-[#6B7280] hover:bg-[#F8FAFC] hover:text-[#111827]"
                  }`}
                >
                  <IconComponent className={`w-4 h-4 shrink-0 ${isActive ? "text-[#F7921A]" : "text-[#6B7280]"}`} />
                  <span className={compact ? "hidden" : "hidden md:inline"}>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* User tag */}
        <div className={`flex items-center gap-3 border-t border-[#E5E7EB] shrink-0 ${compact ? "p-1 pt-2 justify-center" : "p-2 pt-4"}`}>
          <div className="w-8 h-8 rounded-full bg-[#2563EB] flex items-center justify-center text-white font-bold text-xs uppercase shadow-sm">
            TS
          </div>
          <div className={`text-left text-xs leading-none ${compact ? "hidden" : "hidden md:block"}`}>
            <p className="font-semibold text-[#111827]">{config.user.name}</p>
            <p className="text-[10px] text-[#6B7280] mt-1">{config.user.subtitle}</p>
          </div>
        </div>
      </div>

      {/* 2. MAIN APP CONTAINER */}
      <div className="flex-1 flex flex-col overflow-hidden bg-[#F8FAFC]">
        {/* Top Navbar */}
        <header className="h-14 bg-[#FFFFFF] border-b border-[#E5E7EB] px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 bg-[#F8FAFC] border border-[#E5E7EB] rounded-lg px-3 py-1.5 w-72">
            <Search className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
            <input 
              type="text" 
              placeholder="Search tenders, states, or agencies..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (activeTab !== "search") setActiveTab("search");
              }}
              className="text-xs text-[#111827] bg-transparent focus:outline-none w-full"
            />
          </div>
          
          <div className="flex items-center gap-4">
            {/* Notification Bell */}
            <div className="relative">
              <button 
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                className="p-1.5 hover:bg-[#F8FAFC] rounded-lg border border-[#E5E7EB] transition-colors relative cursor-pointer"
              >
                <Bell className="w-4 h-4 text-[#6B7280]" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 bg-[#22C55E] rounded-full" />
                )}
              </button>

              {/* Notifications Dropdown */}
              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white border border-[#E5E7EB] rounded-xl shadow-xl z-50 p-3 space-y-3">
                  <div className="flex justify-between items-center border-b border-[#E5E7EB] pb-2">
                    <span className="text-xs font-bold text-[#111827]">Live Alerts</span>
                    <button onClick={markAllRead} className="text-[10px] text-[#F7921A] font-bold hover:underline cursor-pointer">
                      Mark all read
                    </button>
                  </div>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {notifications.map(n => (
                      <div key={n.id} className={`p-2 rounded-lg text-[10px] leading-snug ${n.read ? "bg-white" : "bg-[#F7921A]/5 border border-[#F7921A]/10"}`}>
                        <p className={`text-[#111827] ${!n.read && "font-semibold"}`}>{n.text}</p>
                        <span className="text-[8px] text-[#6B7280] block mt-1">{n.time}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <span className="text-xs font-semibold text-[#111827] bg-[#FFFFFF] px-2.5 py-1 rounded-lg border border-[#E5E7EB] uppercase tracking-wide">
              API Online
            </span>
          </div>
        </header>

        {/* Content Body */}
        <main className={`flex-1 overflow-hidden ${compact ? "p-2.5 space-y-3" : "p-6 space-y-6"}`}>
          
          {/* TAB 1: MAIN DASHBOARD */}
          {activeTab === "dashboard" && (
            <div className={compact ? "space-y-3" : "space-y-6"}>
              
              {/* KPIs Grid */}
              <div className={`grid grid-cols-2 lg:grid-cols-4 ${compact ? "gap-2" : "gap-4"}`}>
                {config.kpis.map((kpi, idx) => (
                  <div key={idx} className={`bg-white border border-[#E5E7EB] rounded-xl shadow-sm flex flex-col justify-between ${compact ? "p-2" : "p-4"}`}>
                    <div>
                      <span className={`text-[#6B7280] font-bold uppercase tracking-wider block ${compact ? "text-[7.5px]" : "text-[9px]"}`}>{kpi.label}</span>
                      <p className={`font-black text-[#111827] mt-0.5 leading-none ${compact ? "text-[11px]" : "text-sm sm:text-base"}`}>{kpi.value}</p>
                    </div>
                    <div className={`flex items-center gap-1 text-[8px] ${compact ? "mt-1.5" : "mt-2"}`}>
                      {kpi.status === "up" && <TrendingUp className="w-3 h-3 text-[#F7921A]" />}
                      {kpi.status === "warn" && <Clock className="w-3 h-3 text-[#2563EB]" />}
                      <span className={`${
                        kpi.status === "up" ? "text-[#F7921A] font-bold" : 
                        kpi.status === "warn" ? "text-[#2563EB] font-bold" : "text-[#6B7280]"
                      }`}>{kpi.trend}</span>
                    </div>
                  </div>
                ))}
              </div>
 
              {/* Chart & Alerts Split */}
              <div className={`grid grid-cols-1 lg:grid-cols-12 ${compact ? "gap-3" : "gap-6"}`}>
                
                {/* Trend Chart */}
                <div className={`bg-white border border-[#E5E7EB] rounded-xl shadow-sm flex flex-col ${compact ? "col-span-12 p-2.5" : "lg:col-span-8 p-4"}`}>
                  <div className={`flex justify-between items-center ${compact ? "mb-2" : "mb-4"}`}>
                    <div>
                      <h4 className={`font-bold text-[#111827] ${compact ? "text-[10px]" : "text-xs"}`}>Procurement Ingestion Trend</h4>
                      <p className={`text-[#6B7280] mt-0.5 ${compact ? "text-[8px]" : "text-[9px]"}`}>Tenders indexed daily (Weekly cumulative value)</p>
                    </div>
                    <span className={`font-bold text-[#F7921A] bg-[#F7921A]/10 px-2 py-0.5 rounded-full ${compact ? "text-[8px]" : "text-[9px]"}`}>
                      Live Sync
                    </span>
                  </div>
                  <div className={`${compact ? "h-20" : "h-44"} w-full text-[10px]`}>
                    <ResponsiveContainer width="100%" height={compact ? 80 : 176}>
                      <AreaChart data={TENDER_TREND_DATA} margin={{ top: 5, right: 5, left: -10, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#F7921A" stopOpacity={0.15}/>
                            <stop offset="95%" stopColor="#F7921A" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="month" stroke="#94A3B8" fontSize={8} tickLine={false} />
                        <YAxis stroke="#94A3B8" fontSize={8} tickLine={false} />
                        <Tooltip />
                        <Area type="monotone" dataKey="value" stroke="#F7921A" strokeWidth={2} fillOpacity={1} fill="url(#colorValue)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
 
                {!compact && (
                  <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 shadow-sm lg:col-span-4 flex flex-col space-y-3">
                    <h4 className="text-xs font-bold text-[#111827] border-b border-[#E5E7EB] pb-2">Active State Alerts</h4>
                    <div className="space-y-3 flex-1 overflow-y-auto">
                      {[
                        { state: "Maharashtra", desc: "42 new PWD road tenders indexed", time: "12 mins ago" },
                        { state: "Gujarat", desc: "GETCO electrical works tender modified", time: "30 mins ago" },
                        { state: "Uttar Pradesh", desc: "UPSIDC civil bidding window extended", time: "1 hour ago" }
                      ].map((act, i) => (
                        <div key={i} className="flex gap-2 text-[10px]">
                          <div className="w-1.5 h-1.5 rounded-full bg-[#F7921A] mt-1.5 shrink-0" />
                          <div>
                            <p className="font-bold text-[#111827]">{act.state}</p>
                            <p className="text-[#6B7280] leading-snug mt-0.5">{act.desc}</p>
                            <span className="text-[8px] text-[#94A3B8] block mt-0.5">{act.time}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Top Opportunities List */}
              <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 shadow-sm">
                <div className="flex justify-between items-center mb-3">
                  <h4 className="text-xs font-bold text-[#111827]">{config.matchesTitle}</h4>
                  <button onClick={() => setActiveTab("search")} className="text-[10px] text-[#2563EB] font-semibold hover:underline flex items-center gap-0.5 cursor-pointer">
                    {config.matchesLinkLabel} <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
                <div className="space-y-2 text-[10px]">
                  {MOCK_TENDERS.slice(0, 3).map((t, idx) => (
                    <div 
                      key={idx} 
                      onClick={() => {
                        setSelectedTender(t);
                        setActiveTab("ai");
                      }}
                      className="flex items-center justify-between p-2.5 border border-[#E5E7EB] rounded-lg hover:border-[#F7921A] bg-[#FFFFFF] transition-all cursor-pointer"
                    >
                      <div className="truncate pr-4 max-w-[280px]">
                        <p className="font-bold text-[#111827] truncate hover:text-[#F7921A]">{t.title}</p>
                        <span className="text-[8px] text-[#6B7280] font-medium block mt-1">{t.dept} • {t.state}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-semibold text-[#111827] font-mono">{t.value}</span>
                        <span className="text-[10px] font-bold text-[#F7921A] bg-[#F7921A]/10 border border-[#F7921A]/20 px-2 py-0.5 rounded">
                          {t.match}% Match
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: TENDER SEARCH */}
          {activeTab === "search" && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-sm font-bold text-[#111827]">National Tender Directory</h3>
                  <p className="text-[10px] text-[#6B7280]">Unified indexing from 34+ portals updated in real-time</p>
                </div>
                <div className="flex items-center gap-2">
                  <button className="flex items-center gap-1 text-[10px] font-semibold px-2 py-1 bg-white border border-[#E5E7EB] rounded-lg text-[#6B7280] hover:text-[#111827] cursor-pointer">
                    <Filter className="w-3 h-3" /> Filter States
                  </button>
                </div>
              </div>

              {/* Results Table */}
              <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden shadow-sm">
                <table className="w-full text-left border-collapse text-[10px]">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[#6B7280] font-semibold">
                      <th className="p-3">Tender Ref / Agency</th>
                      <th className="p-3">Tender Title</th>
                      <th className="p-3">Value</th>
                      <th className="p-3 text-center">AI Fit</th>
                      <th className="p-3">Deadline</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTenders.map((t, idx) => (
                      <tr 
                        key={idx} 
                        onClick={() => {
                          setSelectedTender(t);
                          setActiveTab("ai");
                        }}
                        className="border-b border-[#E5E7EB] hover:bg-[#F8FAFC] cursor-pointer last:border-none transition-all"
                      >
                        <td className="p-3 whitespace-nowrap">
                          <p className="font-bold text-[#111827]">{t.id}</p>
                          <span className="text-[8px] text-[#6B7280] block mt-0.5 truncate max-w-[120px]">{t.dept}</span>
                        </td>
                        <td className="p-3">
                          <p className="font-semibold text-[#111827] line-clamp-1">{t.title}</p>
                          <span className="text-[8px] text-[#94A3B8] font-medium block mt-0.5">{t.state}</span>
                        </td>
                        <td className="p-3 font-mono font-bold text-[#111827] whitespace-nowrap">{t.value}</td>
                        <td className="p-3 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                            t.match >= 90 ? "bg-[#F7921A]/10 text-[#F7921A] border border-[#F7921A]/25" :
                            "bg-[#2563EB]/10 text-[#2563EB] border border-[#2563EB]/25"
                          }`}>
                            {t.match}%
                          </span>
                        </td>
                        <td className="p-3 text-[#6B7280] whitespace-nowrap">{t.deadline}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: AI MATCHER (DETAILED VIEW) */}
          {activeTab === "ai" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Tender Overview */}
              <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 shadow-sm lg:col-span-7 space-y-4">
                <div className="flex justify-between items-start">
                  <span className="text-[9px] font-bold text-[#F7921A] bg-[#F7921A]/10 border border-[#F7921A]/20 px-2 py-0.5 rounded-full uppercase">
                    Opportunity Audited
                  </span>
                  <span className="text-xs font-mono font-extrabold text-[#111827]">{selectedTender.id}</span>
                </div>
                
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#111827] leading-snug">{selectedTender.title}</h3>
                  <p className="text-[10px] text-[#6B7280] font-medium">{selectedTender.dept}</p>
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-b border-[#E5E7EB] py-3 text-[10px]">
                  <div>
                    <span className="text-[#6B7280] block">Budget (INR)</span>
                    <strong className="text-xs text-[#111827] font-mono block mt-0.5">{selectedTender.value}</strong>
                  </div>
                  <div>
                    <span className="text-[#6B7280] block">State Jurisdiction</span>
                    <strong className="text-xs text-[#111827] block mt-0.5">{selectedTender.state}</strong>
                  </div>
                  <div>
                    <span className="text-[#6B7280] block">AI Match Score</span>
                    <strong className="text-xs text-[#F7921A] font-black block mt-0.5">{selectedTender.match}% Match</strong>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-[#111827] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#F7921A]" /> AI Eligibility Assessment
                  </h4>
                  <div className="space-y-2 text-[10px] text-[#6B7280] leading-relaxed">
                    <div className="flex items-start gap-2.5 p-2 bg-[#F8FAFC] border border-[#E5E7EB] rounded-lg">
                      <CheckCircle2 className="w-4 h-4 text-[#F7921A] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold text-[#111827]">Financial Credentials Verified</p>
                        <p className="mt-0.5">Bidder average annual turnover of ₹450 Cr satisfies the standard tender condition requiring min ₹150 Cr.</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 p-2 bg-[#F8FAFC] border border-[#E5E7EB] rounded-lg">
                      <CheckCircle2 className="w-4 h-4 text-[#F7921A] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold text-[#111827]">Technical Experience Verified</p>
                        <p className="mt-0.5">Bidder has completed 3 water network expansion projects worth &gt; ₹35 Cr within the last 5 years.</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 p-2 bg-yellow-50/50 border border-yellow-100 rounded-lg">
                      <AlertTriangle className="w-4 h-4 text-yellow-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold text-yellow-800">JV Covenants Alert</p>
                        <p className="mt-0.5">Section 4.2 requires a local partner office in {selectedTender.state}. Recommendation is to draft a Joint Venture agreement.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sidebar Checklist */}
              <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 shadow-sm lg:col-span-5 flex flex-col space-y-4">
                <h4 className="text-xs font-bold text-[#111827] border-b border-[#E5E7EB] pb-2 flex items-center gap-1.5">
                  <CheckSquare className="w-4 h-4 text-[#F7921A]" /> Bid Preparation Checklist
                </h4>
                <div className="space-y-3 flex-1 text-[10px]">
                  {[
                    { label: "MSME Registration Certificate", checked: true },
                    { label: "Annual Profitability Audit Ledger", checked: true },
                    { label: "Bank Solvency Certificate (PHED Format)", checked: false },
                    { label: "Performance Bank Guarantee Draft", checked: false },
                    { label: "JV Address Verification Record", checked: false }
                  ].map((chk, i) => (
                    <div key={i} className="flex items-center gap-2.5">
                      <input 
                        type="checkbox" 
                        checked={chk.checked} 
                        readOnly 
                        className="rounded border-[#E5E7EB] text-[#F7921A] focus:ring-[#F7921A] w-3.5 h-3.5 shrink-0" 
                      />
                      <span className={`font-semibold ${chk.checked ? "text-[#94A3B8] line-through" : "text-[#111827]"}`}>
                        {chk.label}
                      </span>
                    </div>
                  ))}
                </div>
                <button className="w-full py-2.5 bg-[#F7921A] hover:bg-[#D4780E] text-white rounded-lg text-xs font-bold transition-all shadow-md shadow-emerald-500/10 cursor-pointer flex items-center justify-center gap-1">
                  Draft Proposal with AI <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

            </div>
          )}

          {/* TAB 4: CALENDAR */}
          {activeTab === "calendar" && (
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex justify-between items-center border-b border-[#E5E7EB] pb-3">
                <h3 className="text-xs font-bold text-[#111827]">Active Bid Deadlines Agenda</h3>
                <span className="text-[10px] text-[#6B7280]">August 2026</span>
              </div>
              
              {/* Calendar Grid Representation */}
              <div className="space-y-3">
                {[
                  { date: "Aug 10", day: "Monday", title: "Jaipur Water Pipeline Bidding Closes", desc: "PHED Rajasthan • Value: ₹45.2 Cr", type: "critical" },
                  { date: "Aug 15", day: "Saturday", title: "Delhi Metro Airport Line Technical Query Submission", desc: "DMRC Delhi • Value: ₹128.5 Cr", type: "warning" },
                  { date: "Aug 22", day: "Saturday", title: "Smart City Sewer Expansion Bid Submission", desc: "PMC Maharashtra • Value: ₹88.0 Cr", type: "normal" }
                ].map((ev, i) => (
                  <div key={i} className="flex gap-4 items-center p-3 border border-[#E5E7EB] rounded-lg bg-[#F8FAFC]">
                    <div className="text-center w-12 shrink-0 border-r border-[#E5E7EB] pr-4">
                      <p className="font-bold text-[#111827] text-xs leading-none">{ev.date.split(" ")[1]}</p>
                      <p className="text-[8px] text-[#6B7280] font-semibold mt-1 uppercase">{ev.date.split(" ")[0]}</p>
                    </div>
                    <div className="flex-1 text-[10px]">
                      <p className="font-bold text-[#111827] leading-snug">{ev.title}</p>
                      <p className="text-[#6B7280] mt-0.5">{ev.desc}</p>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider ${
                      ev.type === "critical" ? "bg-red-50 text-red-600 border border-red-100" :
                      ev.type === "warning" ? "bg-yellow-50 text-yellow-600 border border-yellow-100" :
                      "bg-blue-50 text-[#2563EB] border border-blue-100"
                    }`}>
                      {ev.type}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: ANALYTICS */}
          {activeTab === "analytics" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-[10px]">
              
              {/* Category Breakdown */}
              <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 shadow-sm lg:col-span-6 flex flex-col">
                <h4 className="text-xs font-bold text-[#111827] mb-3">Tenders by Category</h4>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height={176}>
                    <BarChart data={[
                      { name: "Works/Civil", count: 1250 },
                      { name: "Electrical", count: 850 },
                      { name: "Services", count: 420 },
                      { name: "Supply", count: 710 }
                    ]} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                      <XAxis dataKey="name" stroke="#94A3B8" fontSize={8} tickLine={false} />
                      <YAxis stroke="#94A3B8" fontSize={8} tickLine={false} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#F7921A" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Portal Breakdown */}
              <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 shadow-sm lg:col-span-6 flex flex-col justify-between">
                <h4 className="text-xs font-bold text-[#111827] mb-3">Top Procurement Portals</h4>
                <div className="space-y-2.5">
                  {[
                    { name: "CPPP (Central Procurement)", count: "12,482 active", pct: 75 },
                    { name: "GeM (Government e-Marketplace)", count: "8,910 active", pct: 60 },
                    { name: "State PWDs (Cumulative)", count: "4,590 active", pct: 40 },
                    { name: "Railways (IREPS)", count: "1,500 active", pct: 20 }
                  ].map((port, i) => (
                    <div key={i} className="space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-[#111827]">{port.name}</span>
                        <span className="text-[#6B7280]">{port.count}</span>
                      </div>
                      <div className="h-1.5 w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-[#F7921A] rounded-full" 
                          style={{ width: `${port.pct}%` }} 
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}

        </main>
      </div>

    </div>
  );
}

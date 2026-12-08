"use client";

import React, { useState } from "react";
import {
  LayoutDashboard,
  FileText,
  Users,
  Activity,
  FolderLock,
  BarChart3,
  ScrollText,
  Bell,
  CreditCard,
  Settings,
  ShieldCheck,
  Search,
  Award,
  Bookmark,
  Briefcase,
  Calendar,
  Clock,
  HelpCircle,
  FolderOpen,
  BookOpen,
  X,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Sparkles
} from "lucide-react";

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  selectedState: string;
  setSelectedState: (state: string) => void;
  savedCount: number;
  role?: string;
  onCloseMobile?: () => void;
  isCollapsed?: boolean;
  setIsCollapsed?: (collapsed: boolean) => void;
}

interface MenuItem {
  id: string;
  label: string;
  icon: React.ComponentType<any>;
  badge?: number | string;
}

interface MenuSection {
  title: string;
  items: MenuItem[];
}

export default function Sidebar({
  activeTab,
  setActiveTab,
  savedCount,
  role = "Client",
  onCloseMobile,
  isCollapsed = false,
  setIsCollapsed,
}: SidebarProps) {
  // Collapsible section state
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});

  const toggleSection = (title: string) => {
    setCollapsedSections(prev => ({
      ...prev,
      [title]: !prev[title]
    }));
  };



  const adminSections: MenuSection[] = [
    {
      title: "Operations",
      items: [
        { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
        { id: "tenders", label: "Tender Management", icon: FileText },
        { id: "scrapers", label: "Scrapers", icon: Activity },
      ],
    },
    {
      title: "Users & Access",
      items: [
        { id: "users", label: "Users", icon: Users },
      ],
    },
    {
      title: "Monitoring",
      items: [
        { id: "document-audit", label: "Document Audit", icon: FolderLock },
        { id: "reports", label: "Reports", icon: BarChart3 },
        { id: "audit-logs", label: "Audit Logs", icon: ScrollText },
        { id: "notifications", label: "Notifications", icon: Bell },
      ],
    },
    {
      title: "System Settings",
      items: [
        { id: "subscription-plans", label: "Subscription Plans", icon: CreditCard },
        { id: "settings", label: "Settings", icon: Settings },
      ],
    },
  ];

  const analystSections: MenuSection[] = [
    {
      title: "Workspace",
      items: [
        { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
        { id: "assigned-tenders", label: "Assigned Tenders", icon: FileText },
      ],
    },
    {
      title: "Evaluation Suite",
      items: [
        { id: "tender-analysis", label: "Tender Analysis", icon: ShieldCheck },
      ],
    },
    {
      title: "Collaboration",
      items: [
        { id: "competitor-analysis", label: "Competitor Analysis", icon: BarChart3 },
        { id: "pre-bid-queries", label: "Pre-Bid Queries", icon: BookOpen },
        { id: "client-requests", label: "Client Requests", icon: HelpCircle },
      ],
    },
    {
      title: "Monitoring & Profile",
      items: [
        { id: "document-review", label: "Document Review", icon: FolderLock },
        { id: "reports", label: "Reports", icon: BarChart3 },
        { id: "notifications", label: "Notifications", icon: Bell },
        { id: "profile", label: "Profile", icon: Users },
      ],
    },
  ];

  const clientSections: MenuSection[] = [
    {
      title: "Opportunities",
      items: [
        { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
        { id: "tender-search", label: "Tender Search", icon: Search },
        { id: "recommended-tenders", label: "Recommended Tenders", icon: Award },
        { id: "saved-tenders", label: "Saved Tenders", icon: Bookmark, badge: savedCount > 0 ? savedCount : undefined },
      ],
    },
    {
      title: "Workflow",
      items: [
        { id: "my-applications", label: "My Applications", icon: Briefcase },
        { id: "tender-calendar", label: "Tender Calendar", icon: Calendar },
        { id: "deadline-tracker", label: "Deadline Tracker", icon: Clock },
      ],
    },
    {
      title: "Company",
      items: [
        { id: "my-documents", label: "My Documents", icon: FolderOpen },
        { id: "company-profile", label: "Company Profile", icon: Users },
        { id: "team-members", label: "Team Members", icon: Users },
      ],
    },
    {
      title: "Account",
      items: [
        { id: "reports", label: "Reports", icon: BarChart3 },
        { id: "subscription", label: "Subscription", icon: CreditCard },
        { id: "support", label: "Support", icon: HelpCircle },
        { id: "settings", label: "Settings", icon: Settings },
      ],
    },
  ];

  const sections = role === "Admin" ? adminSections : role === "Analyst" ? analystSections : clientSections;

  return (
    <aside
      className={`bg-[var(--sidebar-bg)] text-[var(--sidebar-text)] flex flex-col h-screen sticky top-0 border-r border-[var(--sidebar-border)] shrink-0 z-30 font-dm-sans transition-all duration-300 ${
        isCollapsed ? "w-18" : "w-64"
      }`}
    >
      {/* Brand Logo Header */}
      <div className="h-16 flex items-center px-4 border-b border-[var(--sidebar-border)] justify-between shrink-0">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="w-8 h-8 rounded-lg bg-[#F7921A] flex items-center justify-center text-white font-black text-xs relative shadow-lg shrink-0 select-none">
            TS
            <span className="absolute top-0.5 right-0.5 text-[6px] text-white leading-none">✦</span>
          </div>
          {!isCollapsed && (
            <div className="transition-all duration-300">
              <h1 className="font-syne font-bold text-[var(--sidebar-text-active)] tracking-tight text-[15px] leading-none">TenderSathi</h1>
              <span className="font-space-mono text-[10px] text-[#F7921A] font-bold uppercase tracking-wider block mt-1.5 whitespace-nowrap">
                {role} Console
              </span>
            </div>
          )}
        </div>

        {/* Mobile close button / Collapse toggle button */}
        {onCloseMobile ? (
          <button
            onClick={onCloseMobile}
            className="p-1.5 rounded-lg text-[var(--sidebar-text-muted)] hover:text-[var(--sidebar-text-active)] hover:bg-[var(--sidebar-hover)] transition-colors lg:hidden cursor-pointer"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          setIsCollapsed && (
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="hidden lg:flex p-1.5 rounded-lg text-[var(--sidebar-text-muted)] hover:text-[var(--sidebar-text-active)] hover:bg-[var(--sidebar-hover)] transition-colors cursor-pointer focus-accessible"
              aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          )
        )}
      </div>

      {/* Main Navigation Item Scroll Panel */}
      <div className="flex-1 overflow-y-auto px-2.5 py-6 space-y-6 sidebar-scroll">
        


        {/* 2. Structured Sections */}
        {sections.map((section) => {
          const isSectionCollapsed = !!collapsedSections[section.title];
          return (
            <div key={section.title} className="space-y-1">
              {!isCollapsed ? (
                <div 
                  onClick={() => toggleSection(section.title)}
                  className="px-3 mb-2 flex items-center justify-between cursor-pointer group/sec select-none"
                >
                  <span className="font-space-mono text-[10px] font-bold uppercase tracking-[0.15em] text-[var(--sidebar-text-muted)] group-hover/sec:text-[var(--sidebar-text)] transition-colors">
                    {section.title}
                  </span>
                  {isSectionCollapsed ? (
                    <ChevronRight className="w-3 h-3 text-[var(--sidebar-text-muted)] group-hover/sec:text-[var(--sidebar-text)]" />
                  ) : (
                    <ChevronDown className="w-3 h-3 text-[var(--sidebar-text-muted)] group-hover/sec:text-[var(--sidebar-text)]" />
                  )}
                </div>
              ) : (
                <div className="h-px bg-[var(--sidebar-border)] my-4 mx-2" />
              )}
              
              {(!isSectionCollapsed || isCollapsed) && (
                <nav className="space-y-0.5">
                  {section.items.map((item) => {
                    const isActive = activeTab === item.id;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setActiveTab(item.id)}
                        title={isCollapsed ? item.label : undefined}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-[13px] font-semibold transition-all group relative ${
                          isActive
                            ? "bg-[var(--sidebar-hover)] text-[var(--sidebar-text-active)]"
                            : "hover:bg-[var(--sidebar-hover)] text-[var(--sidebar-text)] hover:text-[var(--sidebar-text-active)]"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          {isActive && (
                            <span className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r bg-[#F7921A]" />
                          )}
                          <Icon
                            className={`w-4 h-4 shrink-0 transition-colors ${
                              isActive ? "text-[#F7921A]" : "text-[var(--sidebar-text-muted)] group-hover:text-[var(--sidebar-text)]"
                            }`}
                          />
                          {!isCollapsed && <span className="truncate">{item.label}</span>}
                        </div>
                        {!isCollapsed && item.badge !== undefined && (
                          <span
                            className={`font-space-mono text-[10px] px-1.5 py-0.5 rounded-full font-bold border ${
                              isActive
                                ? "bg-[#F7921A]/10 text-[#F7921A] border-[#F7921A]/20"
                                : "bg-[var(--sidebar-hover)] text-[var(--sidebar-text)] border-[var(--sidebar-border)]"
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer System Status Panel */}
      <div className="p-4 border-t border-[var(--sidebar-border)] bg-[var(--sidebar-bg)]/80 backdrop-blur-md shrink-0 flex items-center gap-3 overflow-hidden">
        <div className="relative shrink-0">
          <div className="w-8 h-8 rounded-lg bg-[var(--sidebar-hover)] border border-[var(--sidebar-border)] flex items-center justify-center font-bold text-[#F7921A] text-[10px]">
            TS
          </div>
          <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-[#10B981] ring-2 ring-[var(--sidebar-bg)] animate-pulse" />
        </div>
        {!isCollapsed && (
          <div className="flex-1 min-w-0 transition-all duration-300">
            <p className="text-[12px] font-bold text-[var(--sidebar-text-active)] leading-none">Connection</p>
            <p className="font-space-mono text-[10px] text-[var(--sidebar-text-muted)] mt-1.5">Secure Tunnel</p>
          </div>
        )}
      </div>
    </aside>
  );
}

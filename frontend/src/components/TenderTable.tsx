"use client";

import React, { useState, useEffect } from "react";
import { 
  ArrowUpDown, 
  ChevronLeft, 
  ChevronRight, 
  Download, 
  FileText, 
  LayoutGrid, 
  List, 
  SlidersHorizontal,
  Bookmark,
  Calendar,
  IndianRupee,
  Building,
  Sparkles,
  Filter,
  RefreshCw,
  Search,
  MapPin,
  TrendingUp,
  Map,
  CheckSquare,
  Send,
  XCircle
} from "lucide-react";
import { Tender, fetchTenders, fetchAnalytics, Analytics } from "@/lib/api";
import { SCRAPER_STATES } from "@/lib/constants";
import { FilterSidebar } from "./tenders/FilterSidebar";
import { PaginationPanel } from "./tenders/PaginationPanel";

interface TenderTableProps {
  onTenderSelect: (tenderId: string) => void;
  selectedState: string;
  globalSearch: string;
  onToggleSave: (tender: Tender) => void;
  savedIds: Set<string>;
  filterPreset?: "closing-soon" | "high-value" | "recommended-opportunities";
  onTriggerToast?: (message: string, type?: "success" | "info" | "warning") => void;
}

function hasDetail(t: Tender, field: keyof Tender): boolean {
  const v = t[field];
  if (v === null || v === undefined) return false;
  if (typeof v === "string") return v.trim() !== "" && v !== "N/A";
  if (typeof v === "number") return v > 0;
  return true;
}

function detailCompleteness(t: Tender): number {
  const checks = [
    hasDetail(t, "tender_value"),
    hasDetail(t, "emd"),
    hasDetail(t, "location"),
    hasDetail(t, "pdf_link"),
    hasDetail(t, "opening_date"),
    hasDetail(t, "work_description"),
    hasDetail(t, "tender_type"),
    hasDetail(t, "product_category"),
    hasDetail(t, "tender_fee"),
    hasDetail(t, "emd_percentage"),
    hasDetail(t, "bid_validity_days"),
    hasDetail(t, "period_of_work_days"),
    hasDetail(t, "pincode"),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

const ALL_STATES: string[] = [...SCRAPER_STATES];

function isTenderExpired(closingDateStr?: string): boolean {
  if (!closingDateStr) return false;
  try {
    const clean = closingDateStr.includes("T") ? closingDateStr : `${closingDateStr}T23:59:59`;
    return new Date(clean).getTime() < Date.now();
  } catch {
    return false;
  }
}

export default function TenderTable({ 
  onTenderSelect, 
  selectedState, 
  globalSearch,
  onToggleSave,
  savedIds,
  filterPreset,
  onTriggerToast
}: TenderTableProps) {
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filtering & Pagination state
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [activeCategory, setActiveCategory] = useState<string>("");
  const [stateFilter, setStateFilter] = useState<string>(selectedState || "");
  const [valueRange, setValueRange] = useState<number>(0); // 0 = all
  const [closingSoonOnly, setClosingSoonOnly] = useState<boolean>(false);
  const [includeExpired, setIncludeExpired] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [showFiltersSidebar, setShowFiltersSidebar] = useState(true);

  // Sorting state
  const [sortBy, setSortBy] = useState("publish_date");
  const [sortOrder, setSortOrder] = useState("DESC");

  // Selection state
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(new Set());

  // Debounced search state
  const [debouncedSearch, setDebouncedSearch] = useState(globalSearch);
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(globalSearch);
    }, 300);
    return () => clearTimeout(handler);
  }, [globalSearch]);

  // Live analytics for summary cards
  const [analytics, setAnalytics] = useState<Analytics | null>(null);

  // Fetch analytics on mount
  useEffect(() => {
    async function loadAnalytics() {
      try {
        const data = await fetchAnalytics();
        setAnalytics(data);
      } catch (err) {
        console.error("Failed fetching analytics for summary cards:", err);
      }
    }
    loadAnalytics();
  }, []);

  // Sync state filter with parent selectedState prop
  useEffect(() => {
    setStateFilter(selectedState || "");
  }, [selectedState]);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const result = await fetchTenders({
          page,
          limit,
          search: debouncedSearch,
          state: stateFilter || selectedState,
          category: activeCategory || undefined,
          minValue: valueRange > 0 ? valueRange : undefined,
          closingSoon: closingSoonOnly || undefined,
          sortBy,
          sortOrder,
          includeExpired,
        });

        setTenders(result.data);
        setTotalRecords(result.pagination.total_records);
        setTotalPages(result.pagination.total_pages);
      } catch (err) {
        console.error("Failed fetching paginated tenders:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [page, limit, selectedState, stateFilter, debouncedSearch, activeCategory, valueRange, closingSoonOnly, sortBy, sortOrder, includeExpired]);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [selectedState, stateFilter, debouncedSearch, activeCategory, valueRange, closingSoonOnly, includeExpired]);

  // Apply filter presets reactively
  useEffect(() => {
    if (filterPreset === "closing-soon") {
      setClosingSoonOnly(true);
      setValueRange(0);
      setActiveCategory("");
    } else if (filterPreset === "high-value") {
      setClosingSoonOnly(false);
      setValueRange(2500000); // 25 Lakhs+
      setActiveCategory("");
    } else if (filterPreset === "recommended-opportunities") {
      setClosingSoonOnly(false);
      setValueRange(1500000); // 15 Lakhs+
      setActiveCategory("Works"); // Works category matching profile
    }
  }, [filterPreset]);

  const handleRowSelectToggle = (id: string) => {
    const newSelected = new Set(selectedRowIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedRowIds(newSelected);
  };

  const handleSelectAllToggle = () => {
    if (selectedRowIds.size === tenders.length) {
      setSelectedRowIds(new Set());
    } else {
      setSelectedRowIds(new Set(tenders.map(t => t.tender_id)));
    }
  };

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "DESC" ? "ASC" : "DESC");
    } else {
      setSortBy(field);
      setSortOrder("DESC");
    }
  };

  const getCategoryClass = (category: string) => {
    switch (category) {
      case "Goods": return "badge-goods";
      case "Services": return "badge-services";
      case "Works": return "badge-works";
      default: return "badge-others";
    }
  };

  const exportSelectionToCSV = () => {
    const exportList = selectedRowIds.size > 0 
      ? tenders.filter(t => selectedRowIds.has(t.tender_id))
      : tenders;

    if (exportList.length === 0) {
      alert("No records to export.");
      return;
    }

    const headers = ["Tender ID", "State", "Department", "Title", "Publish Date", "Closing Date", "Value", "Category"];
    const csvContent = [
      headers.join(","),
      ...exportList.map(t => [
        `"${t.tender_id}"`,
        `"${t.state}"`,
        `"${t.department.replace(/"/g, '""')}"`,
        `"${t.title.replace(/"/g, '""')}"`,
        `"${t.publish_date}"`,
        `"${t.closing_date}"`,
        `"${t.tender_value || 'N/A'}"`,
        `"${t.tender_category}"`
      ].join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Tenders_Export_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    onTriggerToast?.("Tender notices CSV export download complete!", "success");
  };

  const handleBulkSave = () => {
    const selected = tenders.filter(t => selectedRowIds.has(t.tender_id));
    selected.forEach(t => {
      if (!savedIds.has(t.tender_id)) {
        onToggleSave(t);
      }
    });
    setSelectedRowIds(new Set());
    onTriggerToast?.("Bulk tenders bookmarked successfully!", "success");
  };

  const handleBulkAnalyze = () => {
    setSelectedRowIds(new Set());
    onTriggerToast?.("Sending selected tenders to AI Analysis Engine...", "info");
  };

  const resetAllFilters = () => {
    setActiveCategory("");
    setValueRange(0);
    setClosingSoonOnly(false);
    setStateFilter("");
    setIncludeExpired(false);
    onTriggerToast?.("All search filters successfully reset.", "info");
  };

  // Format large numbers for display
  const formatValue = (val: number): string => {
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(1)} Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(1)} L`;
    if (val >= 1000) return `₹${(val / 1000).toFixed(0)}k`;
    return `₹${val.toFixed(0)}`;
  };

  // Live summary card data from analytics
  const activeTendersCount = analytics?.overall?.total_records ?? totalRecords;
  const closingSoonCount = analytics?.overall?.closing_soon_count ?? 0;
  const budgetValue = analytics?.overall?.total_value_inr ?? 0;
  const stateCoverage = analytics?.portals_breakdown ? Object.keys(analytics.portals_breakdown).length : 0;

  return (
    <div className="flex-1 flex font-sans h-full overflow-hidden">
      
      {/* 1. FILTER SIDEBAR (Premium collapsible controls) */}
      {/* 1. FILTER SIDEBAR (Premium collapsible controls) */}
      <FilterSidebar 
        showFiltersSidebar={showFiltersSidebar}
        onClose={() => setShowFiltersSidebar(false)}
        stateFilter={stateFilter}
        setStateFilter={setStateFilter}
        activeCategory={activeCategory}
        setActiveCategory={setActiveCategory}
        valueRange={valueRange}
        setValueRange={setValueRange}
        closingSoonOnly={closingSoonOnly}
        setClosingSoonOnly={setClosingSoonOnly}
        resetAllFilters={resetAllFilters}
        allStates={ALL_STATES}
      />

      {/* 2. MAIN DATA SECTION */}
      <div className="flex-1 flex flex-col h-full bg-[var(--bg-primary)] overflow-hidden">
        
        {/* A. COMPACT METRIC CARDS ABOVE TABLE — NOW LIVE */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 px-6 pt-6 shrink-0">
          <div className="p-4 border border-[var(--border)] rounded-xl bg-[var(--bg-card)] flex items-center justify-between hover:translate-y-[-2px] hover:border-[#3B82F6]/30 transition-all duration-150 shadow-sm">
            <div className="space-y-1.5">
              <span className="text-[9px] text-[var(--text-muted)] font-black uppercase tracking-wider block">Active Tenders</span>
              <p className="text-base font-extrabold text-[var(--text-primary)] leading-none font-mono">{activeTendersCount.toLocaleString()}</p>
            </div>
            <svg className="w-10 h-6 text-[#3B82F6] stroke-current stroke-2 fill-none" viewBox="0 0 40 20">
              <path d="M0,15 Q10,12 20,8 T40,2" />
            </svg>
          </div>

          <div className="p-4 border border-[var(--border)] rounded-xl bg-[var(--bg-card)] flex items-center justify-between hover:translate-y-[-2px] hover:border-amber-500/30 transition-all duration-150 shadow-sm">
            <div className="space-y-1.5">
              <span className="text-[9px] text-[var(--text-muted)] font-black uppercase tracking-wider block">Closing Soon</span>
              <p className="text-base font-extrabold text-[#F59E0B] leading-none font-mono">{closingSoonCount}</p>
            </div>
            <svg className="w-10 h-6 text-[#F59E0B] stroke-current stroke-2 fill-none" viewBox="0 0 40 20">
              <path d="M0,5 Q10,8 20,15 T40,18" />
            </svg>
          </div>

          <div className="p-4 border border-[var(--border)] rounded-xl bg-[var(--bg-card)] flex items-center justify-between hover:translate-y-[-2px] hover:border-emerald-500/30 transition-all duration-150 shadow-sm">
            <div className="space-y-1.5">
              <span className="text-[9px] text-[var(--text-muted)] font-black uppercase tracking-wider block">Budget Value</span>
              <p className="text-base font-extrabold text-[#10B981] leading-none font-mono">{formatValue(budgetValue)}</p>
            </div>
            <svg className="w-10 h-6 text-[#10B981] stroke-current stroke-2 fill-none" viewBox="0 0 40 20">
              <path d="M0,18 Q10,10 20,6 T40,0" />
            </svg>
          </div>

          <div className="p-4 border border-[var(--border)] rounded-xl bg-[var(--bg-card)] flex items-center justify-between hover:translate-y-[-2px] hover:border-purple-500/30 transition-all duration-150 shadow-sm">
            <div className="space-y-1.5">
              <span className="text-[9px] text-[var(--text-muted)] font-black uppercase tracking-wider block">State Coverage</span>
              <p className="text-base font-extrabold text-[#7C3AED] leading-none font-mono">{stateCoverage} States</p>
            </div>
            <svg className="w-10 h-6 text-[#7C3AED] stroke-current stroke-2 fill-none" viewBox="0 0 40 20">
              <path d="M0,10 Q10,10 20,10 T40,10" />
            </svg>
          </div>
        </div>

        {/* B. TABLE TOOLBAR */}
        <div className="mx-6 px-4 py-3 border border-[var(--border)] rounded-xl flex flex-col md:flex-row md:items-center gap-4 justify-between shrink-0 bg-[var(--bg-secondary)] mt-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <button 
              onClick={() => setShowFiltersSidebar(!showFiltersSidebar)}
              className="p-2 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-card-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors flex items-center gap-1.5 text-xs font-bold cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
            </button>

            <div className="text-xs font-semibold text-[var(--text-muted)]">
              Found <strong className="text-[var(--text-secondary)]">{totalRecords}</strong> matching notices
            </div>

            {/* Active state filter indicator */}
            {stateFilter && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-purple-50 text-purple-600 border border-purple-100 dark:bg-purple-950/20 dark:text-purple-400 dark:border-purple-900 flex items-center gap-1">
                <Map className="w-3 h-3" />
                {stateFilter}
                <button onClick={() => setStateFilter("")} className="ml-0.5 hover:text-purple-800">×</button>
              </span>
            )}

            {/* Reset Filters chip */}
            {(activeCategory || valueRange > 0 || closingSoonOnly || stateFilter) && (
              <button
                onClick={resetAllFilters}
                className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-600 border border-blue-100 hover:bg-blue-100 transition-all dark:bg-blue-950/20 dark:text-blue-400 dark:border-blue-900"
              >
                Reset All Filters
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 justify-between md:justify-end w-full md:w-auto">
            {/* Bulk Action Buttons — shown when rows are selected */}
            {selectedRowIds.size > 0 && (
              <div className="flex items-center gap-2 animate-in fade-in duration-200">
                <span className="text-[10px] font-bold text-slate-600">{selectedRowIds.size} selected</span>
                <button
                  onClick={handleBulkSave}
                  className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 text-[10px] font-bold border border-amber-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Bookmark className="w-3 h-3" />
                  Save
                </button>
                <button
                  onClick={handleBulkAnalyze}
                  className="px-3 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 text-[10px] font-bold border border-purple-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3 h-3" />
                  Analyze
                </button>
              </div>
            )}

            {/* Table or Card toggle */}
            <div className="flex items-center border border-[var(--surface-border)] rounded-lg p-0.5 bg-slate-100 dark:bg-slate-800">
              <button 
                onClick={() => setViewMode("table")}
                className={`p-1.5 rounded-md cursor-pointer ${viewMode === "table" ? "bg-white dark:bg-slate-900 text-blue-600 shadow" : "text-slate-500 hover:text-slate-600"}`}
              >
                <List className="w-4 h-4" />
              </button>
              <button 
                onClick={() => setViewMode("card")}
                className={`p-1.5 rounded-md cursor-pointer ${viewMode === "card" ? "bg-white dark:bg-slate-900 text-blue-600 shadow" : "text-slate-500 hover:text-slate-600"}`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>

            {/* Export options */}
            <button 
              onClick={exportSelectionToCSV}
              className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors flex items-center gap-2 cursor-pointer shadow-lg shadow-blue-600/10"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export {selectedRowIds.size > 0 ? `Selected (${selectedRowIds.size})` : "All"}</span>
              <span className="sm:hidden">{selectedRowIds.size > 0 ? `Export (${selectedRowIds.size})` : "Export"}</span>
            </button>
          </div>
        </div>

        {/* C. DYNAMIC DISPLAY AREA */}
        <div className="flex-1 overflow-auto px-6">
          {loading ? (
            // Shimmer row skeleton placeholders
            <div className="space-y-4 py-6">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="h-12 w-full rounded-lg bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800 animate-pulse flex items-center px-4 justify-between">
                  <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/4 shimmer-skeleton" />
                  <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/3 shimmer-skeleton" />
                  <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/12 shimmer-skeleton" />
                  <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/6 shimmer-skeleton" />
                </div>
              ))}
            </div>
          ) : tenders.length === 0 ? (
            // Full-Branded Empty State
            <div className="flex flex-col items-center justify-center py-24 text-center space-y-5 animate-in fade-in duration-300">
              <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/20 flex items-center justify-center border border-rose-100 dark:border-rose-900/50 shadow-soft-sm">
                <XCircle className="w-6 h-6 text-rose-500" />
              </div>
              <div className="space-y-1.5">
                <h4 className="font-extrabold text-sm text-slate-800 dark:text-white">No tenders found</h4>
                <p className="text-xs text-slate-500 max-w-sm leading-normal">
                  Your search filters might be too strict. Try checking other state portals or typing broader terms in the search bar.
                </p>
              </div>
              <div className="text-xs text-slate-500 flex flex-wrap items-center justify-center gap-2 max-w-md">
                <span className="font-semibold">Try:</span>
                {["Railway", "PWD", "Construction", "Medical", "Solar"].map((tag) => (
                  <button
                    key={tag}
                    onClick={() => {
                      const searchInput = document.getElementById("global-search-bar") as HTMLInputElement;
                      if (searchInput) {
                        searchInput.value = tag;
                        searchInput.focus();
                        // Trigger input event
                        const event = new Event("input", { bubbles: true });
                        searchInput.dispatchEvent(event);
                      }
                      onTriggerToast?.(`Try pressing Enter to search for "${tag}"`, "info");
                    }}
                    className="px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-400 rounded-lg text-[10px] font-bold text-slate-700 dark:text-slate-300 transition-all cursor-pointer"
                  >
                    {tag}
                  </button>
                ))}
                <button 
                  onClick={resetAllFilters}
                  className="text-xs text-[#F7921A] underline font-bold px-1 hover:text-[#D4780E] cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            </div>
          ) : viewMode === "table" ? (
            /* D. NOTION/LINEAR GRADE TYPOGRAPHY TABLE */
            <table className="w-full text-left border-collapse font-sans min-w-[800px] relative">
              <thead>
                <tr className="border-b border-[var(--surface-border)] sticky top-0 bg-[var(--surface)] z-10">
                  <th className="py-4 px-2 w-10">
                    <input
                      type="checkbox"
                      checked={selectedRowIds.size === tenders.length && tenders.length > 0}
                      onChange={handleSelectAllToggle}
                      className="w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500/20 cursor-pointer"
                    />
                  </th>
                  <th className="py-4 px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider w-36 hidden md:table-cell">
                    Tender ID
                  </th>
                  <th className="py-4 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider min-w-[250px]">
                    Tender Specifications
                  </th>
                  <th className="py-4 px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider w-40 hidden lg:table-cell">
                    Procuring Agency
                  </th>
                  <th className="py-4 px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider w-24 hidden sm:table-cell">
                    Category
                  </th>
                  <th 
                    onClick={() => handleSort("tender_value")}
                    className="py-4 px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider w-36 cursor-pointer hover:text-slate-800 dark:hover:text-white"
                  >
                    <div className="flex items-center gap-1 justify-end">
                      <span>Value (INR)</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort("closing_date")}
                    className="py-4 px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider w-32 cursor-pointer hover:text-slate-800 dark:hover:text-white"
                  >
                    <div className="flex items-center gap-1 justify-end">
                      <span>Deadline</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </div>
                  </th>
                  <th className="py-4 px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider w-16 text-center">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--surface-border)]">
                {tenders.map((tender) => {
                  const isChecked = selectedRowIds.has(tender.tender_id);
                  const isSaved = savedIds.has(tender.tender_id);
                  return (
                    <tr 
                      key={tender.tender_id}
                      onClick={() => onTenderSelect(tender.tender_id)}
                      className={`relative hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-all duration-200 cursor-pointer group hover:-translate-y-[1px] hover:shadow-sm ${isChecked ? "bg-blue-50/10 dark:bg-blue-950/5" : ""}`}
                    >
                      <td className="py-3.5 px-2" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleRowSelectToggle(tender.tender_id)}
                          className="w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500/20 cursor-pointer"
                        />
                      </td>
                      <td className="py-3.5 px-3 text-[10px] font-mono font-bold text-slate-500 dark:text-slate-600 hidden md:table-cell">
                        {tender.tender_id.split("][")[1] || tender.tender_id.substring(0, 15)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          {/* Darker Semibold Larger Title */}
                          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 line-clamp-2 leading-snug group-hover:text-blue-600 transition-colors">
                            {tender.title}
                          </p>
                          {/* Muted small grey metadata block */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] text-slate-500 dark:text-slate-600 font-medium">
                              {tender.state}
                            </span>
                            {hasDetail(tender, "location") && (
                              <span className="text-[9px] text-slate-500 flex items-center gap-0.5">
                                <MapPin className="w-2.5 h-2.5" /> {String(tender.location).slice(0, 28)}
                              </span>
                            )}
                            <span className={`text-[8px] px-1 py-0.5 rounded font-bold ${
                              detailCompleteness(tender) >= 70
                                ? "bg-emerald-50 text-emerald-600"
                                : detailCompleteness(tender) >= 40
                                ? "bg-amber-50 text-amber-600"
                                : "bg-slate-100 text-slate-500"
                            }`}>
                              {detailCompleteness(tender)}% detail
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-xs font-semibold text-slate-600 dark:text-slate-500 max-w-[150px] truncate hidden lg:table-cell">
                        {tender.department}
                      </td>
                      <td className="py-3.5 px-3 hidden sm:table-cell">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${getCategoryClass(tender.tender_category)}`}>
                          {tender.tender_category}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-xs font-extrabold text-slate-800 dark:text-slate-200 text-right font-mono">
                        {tender.value_formatted}
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        <div className="space-y-0.5">
                          <p className={`text-xs font-bold font-mono flex items-center gap-1 justify-end ${
                            isTenderExpired(tender.closing_date) ? "text-rose-600 dark:text-rose-400" : "text-slate-900 dark:text-slate-200"
                          }`}>
                            {tender.closing_date}
                            {isTenderExpired(tender.closing_date) && (
                              <span className="text-[8px] font-black px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 dark:bg-rose-950/20 text-rose-500 uppercase">Expired</span>
                            )}
                          </p>
                          <span className="text-[9px] text-slate-500 block font-medium">Published: {tender.publish_date}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => onToggleSave(tender)}
                          className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                            isSaved 
                              ? "bg-rose-50 border-rose-100 text-rose-500 dark:bg-rose-950/20"
                              : "bg-white hover:bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-600 dark:bg-slate-900 dark:border-slate-800"
                          }`}
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${isSaved ? "fill-rose-500" : ""}`} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            /* DYNAMIC HIGH-FIDELITY CARD GRID VIEW */
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 py-6 animate-in fade-in duration-300">
              {tenders.map((tender) => {
                const isSaved = savedIds.has(tender.tender_id);
                return (
                  <div 
                    key={tender.tender_id}
                    onClick={() => onTenderSelect(tender.tender_id)}
                    className="border border-[var(--surface-border)] rounded-xl p-5 bg-[var(--surface)] hover:border-blue-500/30 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-350 cursor-pointer group flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${getCategoryClass(tender.tender_category)}`}>
                          {tender.tender_category}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-slate-500 font-bold uppercase">{tender.state}</span>
                          <button
                            onClick={(e) => { e.stopPropagation(); onToggleSave(tender); }}
                            className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                              isSaved 
                                ? "bg-rose-50 border-rose-100 text-rose-500 dark:bg-rose-950/20"
                                : "bg-white hover:bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-600 dark:bg-slate-900 dark:border-slate-800"
                            }`}
                          >
                            <Bookmark className={`w-3 h-3 ${isSaved ? "fill-rose-500" : ""}`} />
                          </button>
                        </div>
                      </div>
                      <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 line-clamp-2 leading-snug group-hover:text-blue-600 transition-colors">
                        {tender.title}
                      </h4>
                      <p className="text-[10px] text-slate-600 dark:text-slate-500 line-clamp-1 flex items-center gap-1">
                        <Building className="w-3 h-3" />
                        {tender.department}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {hasDetail(tender, "emd") && (
                          <span className="text-[8px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 font-bold">EMD</span>
                        )}
                        {hasDetail(tender, "pdf_link") && (
                          <span className="text-[8px] px-1.5 py-0.5 rounded bg-purple-50 text-purple-600 font-bold">Docs</span>
                        )}
                        <span className={`text-[8px] px-1.5 py-0.5 rounded font-bold ${
                          detailCompleteness(tender) >= 70 ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"
                        }`}>
                          {detailCompleteness(tender)}% complete
                        </span>
                      </div>
                    </div>

                    <div className="border-t border-[var(--surface-border)] pt-4 flex items-center justify-between">
                      <div className="space-y-0.5">
                        <span className="text-[9px] text-slate-500 uppercase font-semibold block">Budget (INR)</span>
                        <p className="text-sm font-extrabold text-blue-600 dark:text-blue-400 font-mono">
                          {tender.value_formatted}
                        </p>
                      </div>
                      <div className="space-y-0.5 text-right">
                        <span className="text-[9px] text-slate-500 uppercase font-semibold block">Submission By</span>
                        <p className={`text-xs font-bold font-mono ${
                          isTenderExpired(tender.closing_date) ? "text-rose-600 dark:text-rose-400" : "text-slate-700 dark:text-slate-200"
                        }`}>
                          {tender.closing_date}
                          {isTenderExpired(tender.closing_date) && (
                            <span className="text-[8px] font-black px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 dark:bg-rose-950/20 text-rose-500 uppercase ml-1">Expired</span>
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 3. PAGINATION PANEL */}
        {/* 3. PAGINATION PANEL */}
        <PaginationPanel 
          tendersCount={tenders.length}
          totalRecords={totalRecords}
          page={page}
          totalPages={totalPages}
          setPage={setPage}
        />

      </div>
    </div>
  );
}

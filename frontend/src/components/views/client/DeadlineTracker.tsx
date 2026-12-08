"use client";

import React, { useEffect, useState } from "react";
import { Clock, AlertTriangle, ChevronRight, FileText } from "lucide-react";
import { fetchTenders } from "@/lib/api";
import { SCRAPER_STATES } from "@/lib/constants";

export default function DeadlineTracker() {
  const [closingTenders, setClosingTenders] = useState<any[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    async function loadClosing() {
      setLoading(true);
      try {
        // Fetch up to 100 records for the current filters to calculate metrics accurately
        const data = await fetchTenders({ 
          page: 1, 
          limit: 100, 
          closingSoon: true,
          state: stateFilter || undefined,
          search: searchQuery || undefined
        });
        setClosingTenders(data.data);
        setTotalRecords(data.pagination.total_records);
      } catch (err) {
        console.error("Error loading deadline data:", err);
      } finally {
        setLoading(false);
      }
    }
    loadClosing();
  }, [stateFilter, searchQuery]);

  const todayStr = new Date().toISOString().split("T")[0]; // Dynamically derived from clock

  // Calculate dynamic stats based on closingTenders
  let expiringTodayCount = 0;
  let urgentCount = 0;
  let overdueCount = 0;

  const parsedTenders = closingTenders.map(t => {
    let hoursLeft = -1;
    let daysStr = "";
    let isExpired = false;
    const closingDateStr = t.closing_date;

    if (closingDateStr) {
      try {
        // Parse end of day to give user full submission window
        const clean = closingDateStr.includes("T") ? closingDateStr : `${closingDateStr}T23:59:59`;
        const closingDate = new Date(clean);
        const now = new Date();
        const diffMs = closingDate.getTime() - now.getTime();

        if (diffMs <= 0) {
          isExpired = true;
          overdueCount++;
        } else {
          hoursLeft = Math.ceil(diffMs / (1000 * 60 * 60));
          if (hoursLeft < 24) {
            daysStr = `${hoursLeft} Hours`;
          } else {
            daysStr = `${Math.floor(hoursLeft / 24)} Days`;
          }

          if (hoursLeft <= 48) {
            urgentCount++;
          }

          if (closingDateStr === todayStr) {
            expiringTodayCount++;
          }
        }
      } catch {
        isExpired = true;
        overdueCount++;
      }
    } else {
      isExpired = true;
      overdueCount++;
    }

    return {
      ...t,
      hoursLeft,
      daysStr,
      isExpired
    };
  });

  const totalRecordsCount = parsedTenders.length;
  const totalPages = Math.ceil(totalRecordsCount / 10) || 1;
  const activePage = Math.min(page, totalPages);
  const pageTenders = parsedTenders.slice((activePage - 1) * 10, activePage * 10);

  const formatDeadlineDate = (dateStr?: string) => {
    if (!dateStr) return "—";
    try {
      const clean = dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`;
      const date = new Date(clean);
      if (isNaN(date.getTime())) return dateStr;
      const day = date.getDate();
      const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const month = months[date.getMonth()];
      const year = date.getFullYear();
      return `${day} ${month} ${year}`;
    } catch {
      return dateStr;
    }
  };

  const formatTenderValue = (tender: any) => {
    if (tender.tender_value) {
      return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(tender.tender_value);
    }
    let val = tender.value_formatted || "";
    if (val) {
      if (!val.startsWith("₹")) val = "₹" + val;
      if (val.includes(".")) {
        val = val.split(".")[0];
      }
      return val;
    }
    return "₹1,00,000";
  };

  const getUrgencyBadgeStyles = (isExpired: boolean, hoursLeft: number) => {
    if (isExpired) {
      return "bg-rose-50 border-rose-200 text-rose-600";
    }
    if (hoursLeft < 24) {
      return "bg-rose-50 border-rose-200 text-rose-500 animate-pulse";
    }
    if (hoursLeft <= 72) {
      return "bg-amber-50 border-amber-200 text-amber-500";
    }
    if (hoursLeft <= 168) {
      return "bg-yellow-50 border-yellow-200 text-yellow-600";
    }
    return "bg-emerald-50 border-emerald-200 text-emerald-600";
  };

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] p-6 space-y-6 overflow-y-auto font-sans">
      
      {/* Header and Context-Aware Action Badge */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-600" />
            Submission Deadline Tracker
          </h2>
          <p className="text-[10px] text-slate-500 font-medium">Monitor expiring contracts and track hours remaining for bid document submissions.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-slate-500 font-bold bg-slate-50 border border-slate-200 px-2.5 py-1 rounded flex items-center gap-1">
            Sorted by: Remaining Time ⇡
          </span>
          <span className="text-[9px] px-2.5 py-1 rounded font-extrabold border border-rose-200 bg-rose-50 text-rose-500 uppercase">
            {expiringTodayCount > 0 
              ? `${expiringTodayCount} Due Today` 
              : urgentCount > 0 
              ? `${urgentCount} Expiring Soon`
              : `${totalRecordsCount} Active Trackers`}
          </span>
        </div>
      </div>

      {/* Metric Summary Cards for Viewport Balance */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        {/* Card 1: Expiring Today */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Expiring Today</p>
            <h3 className="text-lg font-bold text-slate-800">{expiringTodayCount}</h3>
            <p className="text-[8px] text-rose-500 font-bold">Requires Immediate Submit</p>
          </div>
          <div className="p-2.5 bg-rose-50 rounded-lg text-rose-500">
            <AlertTriangle className="w-4.5 h-4.5" />
          </div>
        </div>

        {/* Card 2: Urgent Actions */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Urgent (Next 48h)</p>
            <h3 className="text-lg font-bold text-slate-800">{urgentCount}</h3>
            <p className="text-[8px] text-amber-500 font-bold">Closing in 2 Days</p>
          </div>
          <div className="p-2.5 bg-amber-50 rounded-lg text-amber-500">
            <Clock className="w-4.5 h-4.5" />
          </div>
        </div>

        {/* Card 3: Overdue / Expired */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Expired / Overdue</p>
            <h3 className="text-lg font-bold text-slate-800">{overdueCount}</h3>
            <p className="text-[8px] text-slate-500 font-bold">Bidding Window Closed</p>
          </div>
          <div className="p-2.5 bg-slate-100 rounded-lg text-slate-600">
            <FileText className="w-4.5 h-4.5" />
          </div>
        </div>

        {/* Card 4: Total Tracked */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Total Tenders</p>
            <h3 className="text-lg font-bold text-slate-800">{totalRecordsCount}</h3>
            <p className="text-[8px] text-emerald-500 font-bold">Active Tracked List</p>
          </div>
          <div className="p-2.5 bg-emerald-50 rounded-lg text-emerald-500">
            <ChevronRight className="w-4.5 h-4.5 rotate-90" />
          </div>
        </div>
      </div>

      {/* Tenders Checklist Table Container */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between min-h-[450px]">
        
        {/* Filters Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4 border-b border-slate-100 pb-4">
          <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-rose-500" />
            Expiring Tenders List
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            {/* Search Input */}
            <input
              type="text"
              placeholder="Search ID or Title..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 text-xs border border-slate-200 rounded bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-400 w-44 font-medium"
            />
            {/* State Filter */}
            <select
              value={stateFilter}
              onChange={(e) => {
                setStateFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 text-xs border border-slate-200 rounded bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-400 font-bold text-slate-600"
            >
              <option value="">All States</option>
              {SCRAPER_STATES.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
            {/* Clear Button */}
            {(searchQuery || stateFilter) && (
              <button
                onClick={() => {
                  setSearchQuery("");
                  setStateFilter("");
                  setPage(1);
                }}
                className="px-2.5 py-1.5 text-[10px] font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 rounded cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* The Table Grid */}
        <div className="flex-grow overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs table-fixed">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[9px] tracking-wider bg-slate-50/50">
                <th className="py-2.5 px-3 w-[15%]">Tender ID</th>
                <th className="py-2.5 px-3 w-[15%]">Authority / State</th>
                <th className="py-2.5 px-3 w-[40%]">Tender Title</th>
                <th className="py-2.5 px-3 w-[15%]">Value (INR)</th>
                <th className="py-2.5 px-3 w-[15%]">Deadline Date</th>
                <th className="py-2.5 px-3 w-[15%]">Remaining Time ⇡</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i}>
                    <td colSpan={6} className="py-3 px-3">
                      <div className="h-6 bg-slate-100 rounded animate-pulse w-full" />
                    </td>
                  </tr>
                ))
              ) : pageTenders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500 italic font-medium">
                    No expiring tenders found matching criteria.
                  </td>
                </tr>
              ) : (
                pageTenders.map((tender) => (
                  <tr key={tender.tender_id} className="hover:bg-slate-50">
                    <td className="py-3.5 px-3 font-mono font-bold text-slate-600">{tender.tender_id}</td>
                    <td className="py-3.5 px-3 font-bold text-slate-600 uppercase text-[10px]">{tender.state}</td>
                    <td className="py-3.5 px-3 text-slate-800">
                      <div 
                        className="whitespace-normal line-clamp-2 pr-4 font-semibold text-slate-700 leading-snug" 
                        title={tender.title}
                      >
                        {tender.title}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-slate-900 font-mono font-bold">
                      {formatTenderValue(tender)}
                    </td>
                    <td className="py-3.5 px-3 text-slate-600 font-mono font-semibold">
                      {formatDeadlineDate(tender.closing_date)}
                    </td>
                    <td className="py-3.5 px-3">
                      <span className={`px-2.5 py-0.5 rounded-[4px] text-[9px] font-bold border ${getUrgencyBadgeStyles(tender.isExpired, tender.hoursLeft)}`}>
                        {tender.isExpired ? "Expired" : `${tender.daysStr} Remaining`}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="flex items-center justify-between border-t border-slate-100 pt-4 mt-4 text-xs font-semibold text-slate-600">
          <span>
            Showing {pageTenders.length > 0 ? (activePage - 1) * 10 + 1 : 0} to {Math.min(activePage * 10, totalRecordsCount)} of {totalRecordsCount} entries
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={activePage === 1}
              className="px-3 py-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              Previous
            </button>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={activePage === totalPages}
              className="px-3 py-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}

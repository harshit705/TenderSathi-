"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { 
  ClipboardList, 
  UserCheck, 
  Clock, 
  AlertTriangle,
  Search,
  Filter,
  Users,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  User,
  Activity,
  MoreVertical,
  Settings
} from "lucide-react";
import { 
  getErpTenders, 
  saveErpTenders, 
  addNotification, 
  TenderWorkflow, 
  getFilteredTenders, 
  getErpActivities, 
  addErpActivity,
  STORAGE_KEYS,
  useStorageSync
} from "@/lib/erpState";
import { fetchTenders, Tender } from "@/lib/api";
import { SCRAPER_STATES } from "@/lib/constants";

const TODAY_STR = new Date().toISOString().split("T")[0];
const todayDate = new Date(TODAY_STR);

const getDaysRemaining = (closingDateStr?: string) => {
  if (!closingDateStr) return 0;
  try {
    const clean = closingDateStr.includes("T") ? closingDateStr : `${closingDateStr}T00:00:00`;
    const closingDate = new Date(clean);
    const diffTime = closingDate.getTime() - todayDate.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  } catch {
    return 0;
  }
};

const isOverdue = (closingDateStr?: string) => {
  if (!closingDateStr) return false;
  try {
    const clean = closingDateStr.includes("T") ? closingDateStr : `${closingDateStr}T00:00:00`;
    const closingDate = new Date(clean);
    return closingDate < todayDate;
  } catch {
    return false;
  }
};

const formatTenderValue = (val?: number) => {
  if (!val) return "N/A";
  if (val >= 10000000) {
    return `₹ ${(val / 10000000).toFixed(2)} Cr`;
  }
  if (val >= 100000) {
    return `₹ ${(val / 100000).toFixed(2)} L`;
  }
  return `₹ ${val.toLocaleString("en-IN")}`;
};

const getStageLabel = (status: TenderWorkflow["status"]) => {
  switch (status) {
    case "New":
    case "Admin Queue":
      return "Admin Queue";
    case "Assigned":
      return "Analyst Allocated";
    case "Under Review":
      return "Analyst Reviewing";
    case "Report Ready":
      return "Client Delivery";
    case "Delivered":
      return "Report Delivered";
    case "Closed":
      return "Closed / Archived";
    default:
      return "Unknown Stage";
  }
};

// Activity log item type
interface ActivityItem {
  id: string;
  time: string;
  user: string;
  action: string;
  tenderId: string;
}

export default function WorkflowCenter() {
  const [items, setItems] = useState<TenderWorkflow[]>([]);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedTender, setSelectedTender] = useState<TenderWorkflow | null>(null);
  
  // Search and filter states
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [stateFilter, setStateFilter] = useState("ALL");
  const [analystFilter, setAnalystFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(5);

  // Dropdown action menus state
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  // Activity Timeline state
  const [activities, setActivities] = useState<ActivityItem[]>(() => getErpActivities());

  const dropdownRef = useRef<HTMLDivElement>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchLiveTenders = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = {
        limit: 300, // Fetch a rich set of 300 active tenders
      };
      if (stateFilter !== "ALL") {
        params.state = stateFilter;
      }
      if (searchText.trim() !== "") {
        params.search = searchText.trim();
      }

      const res = await fetchTenders(params);
      
      // Get saved workflow items from localStorage "erp_tenders"
      const localTenders = getErpTenders();
      const localMap = new Map(localTenders.map(t => [t.tenderId, t]));

      // Merge backend tenders with workflow states
      const merged: TenderWorkflow[] = res.data.map((t: Tender) => {
        const local = localMap.get(t.tender_id);
        if (local) {
          return {
            ...local,
            title: t.title,
            department: t.department,
            state: t.state,
            tenderValue: t.tender_value,
            publishDate: t.publish_date,
            closingDate: t.closing_date,
            daysRemaining: getDaysRemaining(t.closing_date),
          };
        }
        return {
          tenderId: t.tender_id,
          title: t.title,
          assignedTo: "*Unassigned*",
          status: "New",
          owner: "Admin",
          daysRemaining: getDaysRemaining(t.closing_date),
          priority: "Medium",
          completionPercent: 0,
          lastModified: "Never",
          department: t.department,
          state: t.state,
          tenderValue: t.tender_value,
          publishDate: t.publish_date,
          closingDate: t.closing_date,
        };
      });

      setItems(getFilteredTenders(merged));
      setError(null);
    } catch (err: any) {
      console.error("Error fetching live tenders:", err);
      setError("Failed to fetch live tenders from backend.");
      // Fallback to local storage mock data so it doesn't break if backend is offline
      setItems(getFilteredTenders(getErpTenders()));
    } finally {
      setLoading(false);
    }
  }, [searchText, stateFilter]);
  useStorageSync(STORAGE_KEYS.TENDERS, () => {
    fetchLiveTenders();
  });

  useStorageSync(STORAGE_KEYS.ACTIVITIES, () => {
    setActivities((prev) => {
      const fresh = getErpActivities();
      if (JSON.stringify(prev) !== JSON.stringify(fresh)) {
        return fresh;
      }
      return prev;
    });
  });

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      fetchLiveTenders();
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [searchText, stateFilter, fetchLiveTenders]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpenDropdownId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleAssign = (analystName: string) => {
    if (!selectedTender) return;
    
    // Retrieve the master list from local storage
    const masterTenders = getErpTenders();
    
    // Update the targeted item in the master list
    const updatedMaster = masterTenders.map(item => 
      item.tenderId === selectedTender.tenderId 
        ? { 
            ...item, 
            assignedTo: analystName, 
            status: "Assigned" as const, 
            owner: "Analyst" as const,
            lastModified: `${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
          } 
        : item
    );
    
    // Save master list back
    saveErpTenders(updatedMaster);
    
    // Update the local state using the filtered helper
    setItems(getFilteredTenders(updatedMaster));

    // Track activity log globally
    addErpActivity("Admin", `Assigned ${selectedTender.tenderId} to ${analystName}`, selectedTender.tenderId);
    setActivities(getErpActivities());

    // Trigger notification
    addNotification(
      "Analyst",
      "Tender Assigned",
      "New Tender Assigned",
      `Tender ${selectedTender.tenderId} has been allocated to you for compliance review.`,
      "border-blue-100 bg-blue-50/20 text-blue-600"
    );

    setShowAssignModal(false);
    setSelectedTender(null);
    setOpenDropdownId(null);
  };

  // 1. Calculate Global KPIs (System Wide)
  const kpis = React.useMemo(() => {
    const totalActive = items.filter(i => i.status !== "Closed" && i.status !== "Delivered").length;
    const pendingAssignments = items.filter(i => i.status === "New" || i.status === "Admin Queue").length;
    const underReview = items.filter(i => i.status === "Under Review").length;
    const reportReady = items.filter(i => i.status === "Report Ready").length;
    const overdueTenders = items.filter(i => {
      if (i.status === "Closed" || i.status === "Delivered") return false;
      const days = getDaysRemaining(i.closingDate);
      return days < 5;
    }).length;
    return { totalActive, pendingAssignments, underReview, reportReady, overdueTenders };
  }, [items]);

  // 2. Extract unique lists for filters
  const uniqueStates = [...SCRAPER_STATES].sort();
  const uniqueAnalysts = useMemo(
    () => [...new Set(items.map(i => i.assignedTo).filter(a => a !== "*Unassigned*"))],
    [items]
  );

  // 3. Filter items dynamically based on search and selected options
  const filteredItems = items.filter(item => {
    const matchesSearch = 
      item.tenderId.toLowerCase().includes(searchText.toLowerCase()) ||
      item.title.toLowerCase().includes(searchText.toLowerCase()) ||
      (item.department || "").toLowerCase().includes(searchText.toLowerCase()) ||
      (item.state || "").toLowerCase().includes(searchText.toLowerCase()) ||
      (item.assignedTo || "").toLowerCase().includes(searchText.toLowerCase());

    const matchesStatus = statusFilter === "ALL" || item.status === statusFilter;
    const matchesState = stateFilter === "ALL" || item.state === stateFilter;
    
    let matchesAnalyst = true;
    if (analystFilter !== "ALL") {
      if (analystFilter === "UNASSIGNED") {
        matchesAnalyst = item.assignedTo === "*Unassigned*";
      } else {
        matchesAnalyst = item.assignedTo === analystFilter;
      }
    }

    const matchesPriority = priorityFilter === "ALL" || item.priority === priorityFilter;

    return matchesSearch && matchesStatus && matchesState && matchesAnalyst && matchesPriority;
  });

  // 4. Paginate items
  const indexOfLastRow = currentPage * rowsPerPage;
  const indexOfFirstRow = indexOfLastRow - rowsPerPage;
  const paginatedItems = filteredItems.slice(indexOfFirstRow, indexOfLastRow);
  const totalPages = Math.ceil(filteredItems.length / rowsPerPage);

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchText, statusFilter, stateFilter, analystFilter, priorityFilter]);

  // Calculate workloads for side panel
  const getAnalystWorkload = (name: string) => {
    const active = items.filter(i => i.assignedTo.includes(name) && i.status !== "Closed" && i.status !== "Delivered");
    const completed = items.filter(i => i.assignedTo.includes(name) && (i.status === "Closed" || i.status === "Delivered"));
    return { activeCount: active.length, completedCount: completed.length };
  };

  const harshitWorkload = getAnalystWorkload("Harshit Sharma");
  const siddharthWorkload = getAnalystWorkload("Siddharth Jain");
  const amanWorkload = getAnalystWorkload("Aman Sen");

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] p-6 space-y-6 overflow-y-auto font-sans">
      
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-slate-600" />
            Tender Workflow Dashboard
          </h2>
          <p className="text-xs text-slate-500 font-medium">Platform-wide operation tracker. Monitor analyst workloads, assign tenders, and oversee pipeline statuses.</p>
        </div>
      </div>

      {/* Global KPI Cards Section */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: "Active Tenders", value: kpis.totalActive, sub: "In pipeline", color: "border-blue-200 text-blue-600", bg: "bg-blue-50/40" },
          { label: "Pending Assignment", value: kpis.pendingAssignments, sub: "Awaiting action", color: "border-purple-200 text-purple-600", bg: "bg-purple-50/40" },
          { label: "Under Review", value: kpis.underReview, sub: "By analysts", color: "border-orange-200 text-orange-600", bg: "bg-orange-50/40" },
          { label: "Report Ready", value: kpis.reportReady, sub: "Delivered to draft", color: "border-emerald-200 text-emerald-600", bg: "bg-emerald-50/40" },
          { label: "Overdue Warning", value: kpis.overdueTenders, sub: "Closes < 5 days", color: "border-rose-200 text-rose-600", bg: "bg-rose-50/40", warn: kpis.overdueTenders > 0 }
        ].map((kpi, idx) => (
          <div key={idx} className={`bg-white border rounded-lg p-4 flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow relative ${kpi.warn ? "ring-1 ring-rose-500/20" : ""}`}>
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[10px] font-bold uppercase tracking-wider">{kpi.label}</span>
              {kpi.warn && <AlertTriangle className="w-4 h-4 text-rose-500 animate-pulse" />}
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <h3 className="text-2xl font-black text-slate-800 font-mono leading-none">{kpi.value}</h3>
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${kpi.color} ${kpi.bg}`}>
                {kpi.sub}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Advanced Filter and Search Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row md:items-center gap-3 shadow-sm">
        
        {/* Text Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5 pointer-events-none" />
          <input 
            type="text" 
            placeholder="Search tender ID, title, state, department, analyst..." 
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-600 transition-all font-semibold text-slate-800"
          />
        </div>

        {/* Dropdown Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          
          {/* Status Stage Filter */}
          <div className="flex flex-col">
            <select 
              value={statusFilter} 
              onChange={(e) => setStatusFilter(e.target.value)}
              className="border border-slate-200 rounded px-2.5 py-2 text-xs text-slate-600 focus:outline-none bg-white font-semibold cursor-pointer hover:border-slate-300"
            >
              <option value="ALL">All Stages</option>
              <option value="New">New / Ingested</option>
              <option value="Assigned">Assigned</option>
              <option value="Under Review">Under Review</option>
              <option value="Report Ready">Report Ready</option>
              <option value="Delivered">Delivered</option>
              <option value="Closed">Closed</option>
            </select>
          </div>

          {/* State Filter */}
          <div className="flex flex-col">
            <select 
              value={stateFilter} 
              onChange={(e) => setStateFilter(e.target.value)}
              className="border border-slate-200 rounded px-2.5 py-2 text-xs text-slate-600 focus:outline-none bg-white font-semibold cursor-pointer hover:border-slate-300"
            >
              <option value="ALL">All States</option>
              {uniqueStates.map(state => (
                <option key={state} value={state}>{state}</option>
              ))}
            </select>
          </div>

          {/* Analyst Filter */}
          <div className="flex flex-col">
            <select 
              value={analystFilter} 
              onChange={(e) => setAnalystFilter(e.target.value)}
              className="border border-slate-200 rounded px-2.5 py-2 text-xs text-slate-600 focus:outline-none bg-white font-semibold cursor-pointer hover:border-slate-300"
            >
              <option value="ALL">All Analysts</option>
              <option value="UNASSIGNED">Unassigned</option>
              {uniqueAnalysts.map(analyst => (
                <option key={analyst} value={analyst}>{analyst.replace(" (Analyst)", "")}</option>
              ))}
            </select>
          </div>

          {/* Priority Filter */}
          <div className="flex flex-col">
            <select 
              value={priorityFilter} 
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="border border-slate-200 rounded px-2.5 py-2 text-xs text-slate-600 focus:outline-none bg-white font-semibold cursor-pointer hover:border-slate-300"
            >
              <option value="ALL">All Priorities</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

        </div>

      </div>

      {/* Main 70/30 Command Layout Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-grow">
        
        {/* Left Column: Tender Management Table (70% width - spans 2 columns on lg) */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between shadow-sm min-h-[450px]">
          
          <div className="flex justify-between items-center mb-4">
            <div className="space-y-0.5">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Tender Management Table</h3>
              <p className="text-[10px] text-slate-500 font-medium">Verify timelines, values, and assign workloads.</p>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded font-extrabold border border-blue-200 bg-blue-50 text-blue-600">
              Showing {filteredItems.length} of {items.length} Tenders
            </span>
          </div>

          {/* Table Container */}
          <div className="flex-grow overflow-x-auto relative">
            {loading && (
              <div className="absolute inset-0 bg-white/70 backdrop-blur-[1px] z-10 flex items-center justify-center min-h-[200px]">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-600 bg-white px-4 py-2 border border-slate-200 rounded-full shadow-sm animate-fade-in">
                  <Activity className="w-4 h-4 text-blue-600 animate-spin" />
                  <span>Syncing with live database...</span>
                </div>
              </div>
            )}
            {filteredItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center space-y-3 font-sans h-full">
                <AlertTriangle className="w-10 h-10 text-slate-300" />
                <div>
                  <p className="text-xs font-bold text-slate-800">No matching tenders found</p>
                  <p className="text-[10px] text-slate-500 mt-1 max-w-xs mx-auto">Try adjusting your filters, clearing the search query, or checking database health details.</p>
                </div>
                <button 
                  onClick={() => {
                    setSearchText("");
                    setStatusFilter("ALL");
                    setStateFilter("ALL");
                    setAnalystFilter("ALL");
                    setPriorityFilter("ALL");
                  }}
                  className="px-3 py-1.5 border border-slate-200 hover:border-blue-500 rounded text-[10px] font-bold text-slate-600 hover:text-blue-600 cursor-pointer transition-colors"
                >
                  Clear All Filters
                </button>
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider bg-slate-50/50">
                    <th className="py-2.5 px-3">Tender ID</th>
                    <th className="py-2.5 px-3">State</th>
                    <th className="py-2.5 px-3">Title</th>
                    <th className="py-2.5 px-3">Value</th>
                    <th className="py-2.5 px-3">Closing Date</th>
                    <th className="py-2.5 px-3">Workflow Stage</th>
                    <th className="py-2.5 px-3">Priority</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-xs">
                  {paginatedItems.map((item) => {
                    const daysRemaining = getDaysRemaining(item.closingDate);
                    const overdue = isOverdue(item.closingDate) && item.status !== "Closed" && item.status !== "Delivered";
                    
                    return (
                      <tr key={item.tenderId} className="hover:bg-slate-50 relative group">
                        <td className="py-3 px-3 font-mono font-bold text-slate-600 text-xs">{item.tenderId}</td>
                        <td className="py-3 px-3 font-bold text-slate-600 uppercase text-[10px]">{item.state}</td>
                        <td className="py-3 px-3 text-slate-800 text-xs">
                          <div className="truncate max-w-[180px]" title={item.title}>
                            {item.title}
                          </div>
                          <span className="text-[9px] text-slate-500 block font-normal truncate max-w-[180px]">{item.department}</span>
                        </td>
                        <td className="py-3 px-3 text-slate-900 font-mono font-bold text-xs">{formatTenderValue(item.tenderValue)}</td>
                        <td className="py-3 px-3 text-xs">
                          <span className={`font-mono block ${overdue ? "text-rose-600 font-bold" : "text-slate-600"}`}>
                            {item.closingDate || "N/A"}
                          </span>
                          {item.status !== "Closed" && item.status !== "Delivered" && (
                            <span className={`text-[9px] font-bold block mt-0.5 ${overdue ? "text-rose-500" : daysRemaining <= 3 ? "text-amber-500" : "text-slate-500"}`}>
                              {overdue ? "Overdue" : daysRemaining < 0 ? "Ended" : `${daysRemaining} Days Left`}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-xs">
                          <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${
                            item.status === "New" || item.status === "Admin Queue"
                              ? "bg-blue-50 border-blue-200 text-blue-600"
                              : item.status === "Assigned"
                              ? "bg-purple-50 border-purple-200 text-purple-600"
                              : item.status === "Under Review"
                              ? "bg-amber-50 border-amber-200 text-amber-600 animate-pulse"
                              : item.status === "Report Ready"
                              ? "bg-emerald-50 border-emerald-200 text-emerald-600"
                              : item.status === "Delivered"
                              ? "bg-teal-50 border-teal-200 text-teal-700"
                              : "bg-slate-50 border-slate-200 text-slate-600"
                          }`}>
                            {getStageLabel(item.status)}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-xs">
                          <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${
                            item.priority === "High"
                              ? "bg-rose-50 border-rose-200 text-rose-600"
                              : item.priority === "Medium"
                              ? "bg-amber-50 border-amber-200 text-amber-600"
                              : "bg-slate-50 border-slate-200 text-slate-600"
                          }`}>
                            {item.priority}
                          </span>
                        </td>
                        
                        {/* Dropdown Action Menu */}
                        <td className="py-3 px-3 text-right relative">
                          <div className="flex items-center justify-end gap-1.5">
                            <button 
                              onClick={() => { setSelectedTender(item); setShowDetailModal(true); }}
                              className="p-1 border border-slate-200 hover:border-blue-500 text-slate-600 hover:text-blue-600 rounded cursor-pointer transition-colors"
                              title="View Details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <div className="relative">
                              <button 
                                onClick={() => setOpenDropdownId(openDropdownId === item.tenderId ? null : item.tenderId)}
                                className="p-1 border border-slate-200 hover:border-slate-400 text-slate-600 hover:text-slate-800 rounded cursor-pointer transition-colors"
                              >
                                <MoreVertical className="w-3.5 h-3.5" />
                              </button>
                              
                              {openDropdownId === item.tenderId && (
                                <div ref={dropdownRef} className="absolute right-0 mt-1 w-36 bg-white border border-slate-200 rounded shadow-xl z-50 text-left py-1 text-xs font-semibold text-slate-700">
                                  <button 
                                    onClick={() => { setSelectedTender(item); setShowAssignModal(true); }}
                                    className="w-full px-3 py-1.5 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <User className="w-3.5 h-3.5 text-slate-500" />
                                    <span>{item.status === "New" || item.status === "Admin Queue" ? "Assign Task" : "Reassign Task"}</span>
                                  </button>
                                  {item.status === "Report Ready" && (
                                    <button 
                                      onClick={() => alert(`Opening report for ${item.tenderId}...`)}
                                      className="w-full px-3 py-1.5 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer border-t border-slate-100"
                                    >
                                      <FileText className="w-3.5 h-3.5 text-slate-500" />
                                      <span>Open Report</span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination Section */}
          {filteredItems.length > 0 && (
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-600 mt-4">
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-500 uppercase font-bold">Rows Per Page</span>
                <select 
                  value={rowsPerPage} 
                  onChange={(e) => { setRowsPerPage(Number(e.target.value)); setCurrentPage(1); }}
                  className="border border-slate-200 rounded px-1.5 py-1 text-[11px] focus:outline-none bg-white cursor-pointer hover:border-slate-300"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={15}>15</option>
                </select>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[10px] text-slate-500 uppercase font-bold">Page {currentPage} of {totalPages || 1}</span>
                <div className="flex items-center gap-1">
                  <button 
                    disabled={currentPage === 1}
                    onClick={() => handlePageChange(currentPage - 1)}
                    className="p-1 border border-slate-200 rounded cursor-pointer hover:border-slate-300 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button 
                    disabled={currentPage === totalPages || totalPages === 0}
                    onClick={() => handlePageChange(currentPage + 1)}
                    className="p-1 border border-slate-200 rounded cursor-pointer hover:border-slate-300 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Right Column: Workloads & Activities Command Sidebar (30% width) */}
        <div className="space-y-6 flex flex-col justify-between lg:h-full">
          
          {/* Analyst Workload Widget */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-4">
            <div className="space-y-0.5 border-b border-slate-100 pb-2.5">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Users className="w-4 h-4 text-slate-600" />
                Analyst Workload Tracker
              </h3>
              <p className="text-[9px] text-slate-500 font-medium">Monitor active review capacities and assignment balance.</p>
            </div>

            <div className="space-y-4 font-semibold text-xs">
              
              {/* Harshit Sharma Workload */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-800 font-bold">Harshit Sharma (Lead)</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded border border-emerald-200 bg-emerald-50 text-emerald-600 font-bold">
                    {harshitWorkload.activeCount} Active Reviews
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div 
                    className={`h-full transition-all duration-300 rounded-full ${harshitWorkload.activeCount > 4 ? "bg-rose-500 animate-pulse" : "bg-blue-600"}`}
                    style={{ width: `${Math.min((harshitWorkload.activeCount / 5) * 100, 100)}%` }}
                  />
                </div>
                <div className="flex justify-between items-center text-[9px] text-slate-500">
                  <span>Capacity limits: 5 active reviews</span>
                  <span>{harshitWorkload.completedCount} completed audits</span>
                </div>
              </div>

              {/* Siddharth Jain Workload */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-800 font-bold">Siddharth Jain (Senior)</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded border border-blue-200 bg-blue-50 text-blue-600 font-bold">
                    {siddharthWorkload.activeCount} Active Reviews
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div 
                    className={`h-full transition-all duration-300 rounded-full ${siddharthWorkload.activeCount > 3 ? "bg-amber-500" : "bg-blue-600"}`}
                    style={{ width: `${Math.min((siddharthWorkload.activeCount / 5) * 100, 100)}%` }}
                  />
                </div>
                <div className="flex justify-between items-center text-[9px] text-slate-500">
                  <span>Capacity limits: 5 active reviews</span>
                  <span>{siddharthWorkload.completedCount} completed audits</span>
                </div>
              </div>

              {/* Aman Sen Workload */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-800 font-bold">Aman Sen (Associate)</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded border border-amber-200 bg-amber-50 text-amber-600 font-bold">
                    {amanWorkload.activeCount} Active Reviews
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div 
                    className={`h-full transition-all duration-300 rounded-full ${amanWorkload.activeCount > 4 ? "bg-rose-500 animate-pulse" : "bg-blue-600"}`}
                    style={{ width: `${Math.min((amanWorkload.activeCount / 5) * 100, 100)}%` }}
                  />
                </div>
                <div className="flex justify-between items-center text-[9px] text-slate-500">
                  <span>Capacity limits: 5 active reviews</span>
                  <span>{amanWorkload.completedCount} completed audits</span>
                </div>
              </div>

            </div>
          </div>

          {/* Recent Ingestion/Workflow Activities Timeline */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm flex-1 flex flex-col justify-between min-h-[200px]">
            <div className="space-y-0.5 border-b border-slate-100 pb-2.5 mb-3">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-slate-600" />
                Pipeline Activities Log
              </h3>
              <p className="text-[9px] text-slate-500 font-medium">Real-time ledger of crawler status and allocations.</p>
            </div>

            <div className="space-y-3 overflow-y-auto flex-grow max-h-48 pr-1 font-sans">
              {activities.map((act) => (
                <div key={act.id} className="flex gap-2.5 items-start">
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0 mt-1.5" />
                  <div className="flex-grow min-w-0">
                    <p className="text-xs font-semibold text-slate-800 leading-tight truncate">{act.action}</p>
                    <div className="flex items-center gap-1.5 text-[9px] text-slate-500 mt-0.5 font-semibold">
                      <span>{act.user}</span>
                      <span>•</span>
                      <span>{act.time}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>

      {/* 👤 Assignment Modal Dialog */}
      {showAssignModal && selectedTender && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-100 pb-2">
              <UserCheck className="w-4 h-4 text-slate-600" />
              Assign Analyst Workload
            </h4>
            <p className="text-xs text-slate-500 font-medium">Select an active analyst to manage Tender ID <strong className="text-slate-800">{selectedTender.tenderId}</strong>.</p>
            
            <div className="space-y-2">
              <button 
                onClick={() => handleAssign("Harshit Sharma (Analyst)")}
                className="w-full text-left p-3 border border-slate-200 rounded hover:bg-slate-50 text-xs font-semibold text-slate-700 flex justify-between cursor-pointer items-center"
              >
                <div>
                  <p className="font-bold text-slate-800">Harshit Sharma</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">Lead Evaluator</p>
                </div>
                <span className="text-[10px] font-bold text-slate-600">{harshitWorkload.activeCount}/5 active</span>
              </button>
              <button 
                onClick={() => handleAssign("Siddharth Jain (Analyst)")}
                className="w-full text-left p-3 border border-slate-200 rounded hover:bg-slate-50 text-xs font-semibold text-slate-700 flex justify-between cursor-pointer items-center"
              >
                <div>
                  <p className="font-bold text-slate-800">Siddharth Jain</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">Senior Evaluator</p>
                </div>
                <span className="text-[10px] font-bold text-slate-600">{siddharthWorkload.activeCount}/5 active</span>
              </button>
              <button 
                onClick={() => handleAssign("Aman Sen (Analyst)")}
                className="w-full text-left p-3 border border-slate-200 rounded hover:bg-slate-50 text-xs font-semibold text-slate-700 flex justify-between cursor-pointer items-center"
              >
                <div>
                  <p className="font-bold text-slate-800">Aman Sen</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">Associate Evaluator</p>
                </div>
                <span className="text-[10px] font-bold text-slate-600">{amanWorkload.activeCount}/5 active</span>
              </button>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button 
                onClick={() => { setShowAssignModal(false); setSelectedTender(null); }}
                className="px-3 py-1.5 border border-slate-200 rounded hover:bg-slate-50 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🔍 Details Modal Dialog */}
      {showDetailModal && selectedTender && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-md w-full space-y-4 shadow-2xl font-sans">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-widest flex items-center gap-1.5 border-b border-slate-100 pb-2">
              <Eye className="w-4 h-4 text-slate-600" />
              Tender Workflow Dossier
            </h4>
            
            <div className="space-y-3 text-xs font-semibold">
              <div>
                <span className="text-[9px] text-slate-500 font-bold uppercase block">Tender ID</span>
                <p className="text-slate-700 font-mono mt-0.5">{selectedTender.tenderId}</p>
              </div>
              <div>
                <span className="text-[9px] text-slate-500 font-bold uppercase block">Title</span>
                <p className="text-slate-800 mt-0.5">{selectedTender.title}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[9px] text-slate-500 font-bold uppercase block">State Portal</span>
                  <p className="text-slate-700 mt-0.5 uppercase">{selectedTender.state || "N/A"}</p>
                </div>
                <div>
                  <span className="text-[9px] text-slate-500 font-bold uppercase block">Estimated Value</span>
                  <p className="text-slate-900 font-mono font-bold mt-0.5">{formatTenderValue(selectedTender.tenderValue)}</p>
                </div>
              </div>
              <div>
                <span className="text-[9px] text-slate-500 font-bold uppercase block">Department / Authority</span>
                <p className="text-slate-700 mt-0.5">{selectedTender.department || "N/A"}</p>
              </div>
              <div className="grid grid-cols-2 gap-3 border-t border-b border-slate-100 py-2">
                <div>
                  <span className="text-[9px] text-slate-500 font-bold uppercase block">Ingested Date</span>
                  <p className="text-slate-600 font-mono mt-0.5">{selectedTender.publishDate || "N/A"}</p>
                </div>
                <div>
                  <span className="text-[9px] text-slate-500 font-bold uppercase block">Submission Deadline</span>
                  <p className="text-slate-600 font-mono mt-0.5">{selectedTender.closingDate || "N/A"}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[9px] text-slate-500 font-bold uppercase block">Assigned Evaluator</span>
                  <p className="text-slate-700 mt-0.5">{selectedTender.assignedTo.replace(" (Analyst)", "")}</p>
                </div>
                <div>
                  <span className="text-[9px] text-slate-500 font-bold uppercase block">Workflow Stage</span>
                  <p className="text-slate-700 mt-0.5">{getStageLabel(selectedTender.status)}</p>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <button 
                onClick={() => { setShowDetailModal(false); setSelectedTender(null); }}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-bold cursor-pointer"
              >
                Close Dossier
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

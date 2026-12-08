"use client";

import React, { useState, useEffect } from "react";
import { 
  BarChart3, 
  ShieldCheck, 
  ClipboardCheck, 
  AlertTriangle, 
  Percent, 
  TrendingUp, 
  ChevronDown, 
  ChevronUp, 
  Download, 
  FileText, 
  RefreshCw, 
  Play, 
  CheckCircle2, 
  XCircle,
  Clock,
  Briefcase
} from "lucide-react";
import { getErpTenders, getFilteredTendersForAnalyst, TenderWorkflow } from "@/lib/erpState";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

export default function AnalystReports() {
  const [reportType, setReportType] = useState<"completed" | "risk" | "recommendations">("completed");
  const [mounted, setMounted] = useState(false);
  const [expandedTenderId, setExpandedTenderId] = useState<string | null>(null);
  
  // Custom toast state
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  
  // Risk scanning simulation states
  const [scanningTenderId, setScanningTenderId] = useState<string | null>(null);
  const [scanStep, setScanStep] = useState<number>(0);
  const [scanLogs, setScanLogs] = useState<string[]>([]);
  const [scanComplete, setScanComplete] = useState<boolean>(false);

  const [analystName] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("tendersathi_username") || "Harshit";
    }
    return "Harshit";
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  const triggerToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  // Compute stats from live storage workflow
  const allTenders = getErpTenders();
  const analystTenders = getFilteredTendersForAnalyst(allTenders, analystName);

  const totalAssigned = analystTenders.length;
  
  // Audits completed: locked & submitted evaluations
  const completedAudits = analystTenders.filter(t => t.evaluationSubmitted).length;
  const pendingAudits = analystTenders.filter(t => !t.evaluationSubmitted && (t.status === "Assigned" || t.status === "Under Review")).length;

  const highRiskCount = analystTenders.filter(t => t.priority === "High" && !t.evaluationSubmitted).length;
  const lowMedRiskCount = analystTenders.filter(t => t.priority !== "High" && !t.evaluationSubmitted).length;

  const recommendedCount = analystTenders.filter(t => t.decision === "Recommended").length;
  const notRecommendedCount = analystTenders.filter(t => t.decision === "Not Recommended").length;
  const clarificationCount = analystTenders.filter(t => t.decision === "Needs Clarification").length;

  // Acceptance Rate (Approved / Total Submitted)
  const totalSubmitted = recommendedCount + notRecommendedCount + clarificationCount;
  const acceptanceRate = totalSubmitted > 0 
    ? Math.round((recommendedCount / totalSubmitted) * 100) 
    : 0;

  const formatTenderValue = (val?: number) => {
    if (!val) return "N/A";
    if (val >= 10000000) return `₹ ${(val / 10000000).toFixed(2)} Cr`;
    if (val >= 100000) return `₹ ${(val / 100000).toFixed(2)} L`;
    return `₹ ${val.toLocaleString("en-IN")}`;
  };

  // Helper to extract failed checklist indicators
  const getFailedIndicators = (tender: TenderWorkflow) => {
    if (!tender.checklists) return ["No checklist criteria loaded"];
    const failed: string[] = [];
    const { eligibility, technical, financial, emd } = tender.checklists;
    if (eligibility) {
      if (!eligibility.registrationValid) failed.push("Reg Mismatch");
      if (!eligibility.taxCompliance) failed.push("Tax Compliance Pending");
      if (!eligibility.jvAlignment) failed.push("JV Alignment Issue");
    }
    if (technical) {
      if (!technical.experienceProof) failed.push("Experience Proof Deficient");
      if (!technical.equipmentLedger) failed.push("Equipment Ledger Outdated");
    }
    if (financial) {
      if (!financial.turnoverMet) failed.push("Turnover Under Threshold");
      if (!financial.solvencyCertified) failed.push("Solvency Certificate Absent");
    }
    if (emd) {
      if (!emd.emdConformity) failed.push("EMD Conformity Issue");
      if (!emd.feeWaiverMatch) failed.push("Exemption Excluded");
    }
    return failed.length > 0 ? failed : ["Clean Profile"];
  };

  // Helper to generate dynamic recommendation brief remarks
  const getRecommendationRemark = (tender: TenderWorkflow) => {
    if (tender.decision === "Recommended") {
      return "Highly Recommended. Bidder satisfies all physical capabilities, tax registrations, and holds sufficient solvency certified by a scheduled bank.";
    } else if (tender.decision === "Not Recommended") {
      const failed = getFailedIndicators(tender).filter(f => f !== "Clean Profile");
      return `Not Recommended. Audit found critical checklist non-compliance: ${failed.join(", ") || "General deficiencies"}.`;
    } else {
      return "Needs Clarification. Clarification requested on regional EMD exemption eligibility. Awaiting client registry verification.";
    }
  };

  // Recharts Pie Chart representing decision lock ratios
  const pieData = [
    { name: "Recommended", value: recommendedCount, color: "#10b981" },
    { name: "Not Recommended", value: notRecommendedCount, color: "#ef4444" },
    { name: "Needs Clarification", value: clarificationCount, color: "#f59e0b" },
  ].filter(d => d.value > 0);

  // Simulated PDF Generation
  const handleExportPdf = (tenderId: string) => {
    triggerToast(`PDF Evaluation Report generated and compiled for tender ${tenderId}! File downloading started.`);
  };

  // Simulated compliance scanner sequence
  const startComplianceScan = (tenderId: string) => {
    setScanningTenderId(tenderId);
    setScanStep(0);
    setScanComplete(false);
    setScanLogs(["[INIT] Initializing Automated Risk Scanner...", "[FETCH] Fetching registry credentials and state records..."]);

    const steps = [
      { text: "[CHECK] Running OCR stamp and signature detection...", wait: 800 },
      { text: "[VERIFY] Comparing bidder turnover records with threshold values...", wait: 1600 },
      { text: "[CHECK] Validating JV alignment covenants and PAN directories...", wait: 2400 },
      { text: "[DONE] Analysis complete. Risk factors compiled successfully.", wait: 3200 }
    ];

    steps.forEach((step, index) => {
      setTimeout(() => {
        setScanStep(index + 1);
        setScanLogs(prev => [...prev, step.text]);
        if (index === steps.length - 1) {
          setScanComplete(true);
        }
      }, step.wait);
    });
  };

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] p-6 space-y-6 overflow-y-auto font-sans relative">
      
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs px-4 py-3 rounded-lg shadow-2xl border border-slate-700 flex items-center gap-2 animate-bounce">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="font-bold">{toastMessage}</span>
        </div>
      )}

      {/* Compliance Scan Overlay Modal */}
      {scanningTenderId && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-md p-6 flex flex-col space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <RefreshCw className={`w-4 h-4 text-blue-600 ${!scanComplete ? "animate-spin" : ""}`} />
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Automated Risk Scanner</h3>
              </div>
              <button 
                onClick={() => setScanningTenderId(null)}
                className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-600 px-2.5 py-1 rounded font-bold transition-all cursor-pointer"
              >
                Close Panel
              </button>
            </div>

            <div className="bg-slate-900 rounded-lg p-4 font-mono text-[10px] text-emerald-400 space-y-2 h-48 overflow-y-auto">
              {scanLogs.map((log, index) => (
                <div key={index} className="leading-relaxed">{log}</div>
              ))}
              {!scanComplete && <div className="animate-pulse">_</div>}
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-[10px] text-slate-500 font-semibold">
                Status: {scanComplete ? <span className="text-emerald-600 font-bold">COMPLETED</span> : <span className="text-blue-600 font-bold">SCANNING</span>}
              </span>
              {scanComplete && (
                <button
                  onClick={() => {
                    setScanningTenderId(null);
                    triggerToast(`Scan verified. Compliance alerts updated for ${scanningTenderId}.`);
                  }}
                  className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded text-[10px] font-bold transition-all cursor-pointer"
                >
                  Acknowledge Report
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-4 shrink-0">
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-slate-600" />
            Analyst Evaluation Reports
          </h2>
          <p className="text-[10px] text-slate-500 font-medium">Verify completed review metrics, risk category allocations, and recommendations track lists.</p>
        </div>
        <div className="text-[10px] font-bold text-slate-600 bg-white border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5 shadow-sm">
          <Clock className="w-3.5 h-3.5 text-slate-500" />
          <span>Session: {analystName} (Analyst)</span>
        </div>
      </div>

      {/* Sub-tab bar */}
      <div className="flex border border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-wider bg-white rounded-lg p-1.5 w-fit shrink-0 shadow-sm">
        {[
          { id: "completed", label: "Reviews Completed" },
          { id: "risk", label: "Risk Audits" },
          { id: "recommendations", label: "Recommendations Log" }
        ].map(tab => (
          <button 
            key={tab.id}
            onClick={() => {
              setReportType(tab.id as any);
              setExpandedTenderId(null);
            }}
            className={`px-4 py-2 rounded text-center cursor-pointer transition-all ${
              reportType === tab.id ? "bg-slate-900 text-white shadow-sm" : "hover:text-slate-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Reports Area */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between flex-grow shadow-sm min-h-[450px]">
        
        {/* COMPLETED REVIEWS VIEW */}
        {reportType === "completed" && (
          <div className="space-y-6 flex-grow flex flex-col">
            <div className="space-y-1 border-b border-slate-100 pb-3">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Completed Audits Summary</h3>
              <p className="text-[10px] text-slate-500 font-semibold">Tenders assigned to your profile which have completed formal evaluation.</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 shrink-0">
              <div className="border border-slate-100 hover:border-slate-200 rounded-xl p-4 bg-slate-50/50 flex items-center justify-between transition-all">
                <div className="space-y-1">
                  <span className="text-[9px] text-slate-500 uppercase font-extrabold block">Assigned Queue</span>
                  <p className="text-slate-800 font-black text-xl leading-none">{totalAssigned}</p>
                </div>
                <div className="p-2 bg-blue-500/10 rounded-lg">
                  <Briefcase className="w-5 h-5 text-blue-600" />
                </div>
              </div>
              <div className="border border-slate-100 hover:border-slate-200 rounded-xl p-4 bg-slate-50/50 flex items-center justify-between transition-all">
                <div className="space-y-1">
                  <span className="text-[9px] text-slate-500 uppercase font-extrabold block">Evaluations Locked</span>
                  <p className="text-emerald-600 font-black text-xl leading-none">{completedAudits}</p>
                </div>
                <div className="p-2 bg-emerald-500/10 rounded-lg">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                </div>
              </div>
              <div className="border border-slate-100 hover:border-slate-200 rounded-xl p-4 bg-slate-50/50 flex items-center justify-between transition-all">
                <div className="space-y-1">
                  <span className="text-[9px] text-slate-500 uppercase font-extrabold block">Awaiting Review</span>
                  <p className="text-amber-500 font-black text-xl leading-none">{pendingAudits}</p>
                </div>
                <div className="p-2 bg-amber-500/10 rounded-lg">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                </div>
              </div>
            </div>

            {/* Detailed Completed Audits List */}
            <div className="flex-grow flex flex-col pt-4 min-h-[200px]">
              <h4 className="text-[10px] font-extrabold text-slate-700 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <ClipboardCheck className="w-4 h-4 text-slate-600" />
                Completed Evaluations Log
              </h4>

              {analystTenders.filter(t => t.evaluationSubmitted).length === 0 ? (
                <div className="flex-grow border border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center p-8 text-center space-y-2">
                  <FileText className="w-8 h-8 text-slate-300" />
                  <p className="text-xs text-slate-500 italic">No completed evaluations logged yet in this workspace.</p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[9px] tracking-wider bg-slate-50">
                        <th className="py-3 px-4 w-12 text-center"></th>
                        <th className="py-3 px-3">Tender ID</th>
                        <th className="py-3 px-3">Title Details</th>
                        <th className="py-3 px-3">State</th>
                        <th className="py-3 px-3">Valuation</th>
                        <th className="py-3 px-3">Recommendation</th>
                        <th className="py-3 px-3 text-right">Submitted Date</th>
                        <th className="py-3 px-4 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                      {analystTenders.filter(t => t.evaluationSubmitted).map(tender => {
                        const isExpanded = expandedTenderId === tender.tenderId;
                        return (
                          <React.Fragment key={tender.tenderId}>
                            <tr 
                              className="hover:bg-slate-50/50 transition-colors cursor-pointer"
                              onClick={() => setExpandedTenderId(isExpanded ? null : tender.tenderId)}
                            >
                              <td className="py-3 px-4 text-center">
                                {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
                              </td>
                              <td className="py-3 px-3 font-mono font-bold text-slate-800">{tender.tenderId}</td>
                              <td className="py-3 px-3 font-bold text-slate-800 truncate max-w-[200px]" title={tender.title}>{tender.title}</td>
                              <td className="py-3 px-3 text-[10px] uppercase font-bold text-slate-600">{tender.state || "N/A"}</td>
                              <td className="py-3 px-3 font-mono font-bold text-slate-800">{formatTenderValue(tender.tenderValue)}</td>
                              <td className="py-3 px-3">
                                <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-extrabold border ${
                                  tender.decision === "Recommended" 
                                    ? "bg-emerald-50 border-emerald-200 text-emerald-600" 
                                    : tender.decision === "Not Recommended"
                                    ? "bg-rose-50 border-rose-200 text-rose-600"
                                    : "bg-amber-50 border-amber-200 text-amber-600"
                                }`}>
                                  {tender.decision}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-right text-slate-600 font-mono">{tender.submittedAt || "N/A"}</td>
                              <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                                <button 
                                  onClick={() => handleExportPdf(tender.tenderId)}
                                  className="p-1.5 hover:bg-slate-100 rounded text-slate-600 hover:text-slate-800 transition-colors cursor-pointer"
                                  title="Export PDF Report"
                                >
                                  <Download className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                            
                            {/* Expanded Details Section */}
                            {isExpanded && (
                              <tr className="bg-slate-50/50">
                                <td colSpan={8} className="p-4 border-t border-b border-slate-100">
                                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 bg-white p-4 border border-slate-200 rounded-lg shadow-inner">
                                    
                                    {/* Tender Details */}
                                    <div className="space-y-2 col-span-1 md:col-span-2">
                                      <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider block">Tender Metadata</span>
                                      <div className="text-xs text-slate-700 font-semibold space-y-1">
                                        <p><span className="text-slate-500">Department:</span> {tender.department || "N/A"}</p>
                                        <p><span className="text-slate-500">Publish Date:</span> {tender.publishDate || "N/A"}</p>
                                        <p><span className="text-slate-500">Closing Date:</span> {tender.closingDate || "N/A"}</p>
                                        <p className="pt-2 italic text-slate-600 border-t border-slate-100">
                                          <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider block not-italic mb-0.5">Analyst Recommendation statement</span>
                                          "{getRecommendationRemark(tender)}"
                                        </p>
                                      </div>
                                    </div>

                                    {/* Checklist Status Block */}
                                    <div className="space-y-2 col-span-1 md:col-span-2 border-l border-slate-100 pl-4">
                                      <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider block">Audit Checklist Pass/Fail Matrix</span>
                                      <div className="grid grid-cols-2 gap-2 text-[10px]">
                                        <div>
                                          <p className="font-bold text-slate-500 uppercase text-[8px] mb-1">Eligibility</p>
                                          <div className="space-y-1">
                                            <div className="flex items-center gap-1">
                                              {tender.checklists?.eligibility.registrationValid ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <XCircle className="w-3.5 h-3.5 text-rose-500" />}
                                              <span>Valid Registration</span>
                                            </div>
                                            <div className="flex items-center gap-1">
                                              {tender.checklists?.eligibility.taxCompliance ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <XCircle className="w-3.5 h-3.5 text-rose-500" />}
                                              <span>Tax Compliance</span>
                                            </div>
                                            <div className="flex items-center gap-1">
                                              {tender.checklists?.eligibility.jvAlignment ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <XCircle className="w-3.5 h-3.5 text-rose-500" />}
                                              <span>JV Covenants</span>
                                            </div>
                                          </div>
                                        </div>

                                        <div>
                                          <p className="font-bold text-slate-500 uppercase text-[8px] mb-1">Technical & Financial</p>
                                          <div className="space-y-1">
                                            <div className="flex items-center gap-1">
                                              {tender.checklists?.technical.experienceProof ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <XCircle className="w-3.5 h-3.5 text-rose-500" />}
                                              <span>Experience Verified</span>
                                            </div>
                                            <div className="flex items-center gap-1">
                                              {tender.checklists?.financial.turnoverMet ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <XCircle className="w-3.5 h-3.5 text-rose-500" />}
                                              <span>Turnover Threshold</span>
                                            </div>
                                            <div className="flex items-center gap-1">
                                              {tender.checklists?.emd.emdConformity ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <XCircle className="w-3.5 h-3.5 text-rose-500" />}
                                              <span>EMD Conformity</span>
                                            </div>
                                          </div>
                                        </div>

                                      </div>
                                    </div>

                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* RISK AUDITS VIEW */}
        {reportType === "risk" && (
          <div className="space-y-6 flex-grow flex flex-col">
            <div className="space-y-1 border-b border-slate-100 pb-3">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Risk Index Allocation</h3>
              <p className="text-[10px] text-slate-500 font-semibold">Risk classification of pending reviews requiring extra safety checks.</p>
            </div>

            {/* Risk Exposure Index Gauge */}
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3 shrink-0">
              <div className="flex justify-between items-center text-[10px] font-extrabold text-slate-600">
                <span className="uppercase tracking-wider">Overall Risk Exposure index</span>
                <span className="px-2 py-0.5 bg-rose-100 text-rose-700 rounded-full font-black">
                  {highRiskCount > 0 ? "HIGH EXPOSURE" : "MODERATE EXPOSURE"}
                </span>
              </div>
              
              {/* Progress split bar */}
              <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden flex">
                <div 
                  className="bg-rose-500 h-full transition-all duration-500" 
                  style={{ width: `${(highRiskCount / Math.max(highRiskCount + lowMedRiskCount, 1)) * 100}%` }}
                  title="High Risk"
                />
                <div 
                  className="bg-amber-400 h-full transition-all duration-500" 
                  style={{ width: `${(lowMedRiskCount / Math.max(highRiskCount + lowMedRiskCount, 1)) * 100}%` }}
                  title="Medium Risk"
                />
              </div>

              <div className="flex justify-between text-[9px] text-slate-500 font-bold">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 bg-rose-500 rounded-full block" />
                  High Risk Flags: {highRiskCount}
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 bg-amber-400 rounded-full block" />
                  Medium Risk Flags: {lowMedRiskCount}
                </span>
              </div>
            </div>

            {/* Detailed Risk Allocation List */}
            <div className="flex-grow flex flex-col pt-4 min-h-[200px]">
              <h4 className="text-[10px] font-extrabold text-slate-700 uppercase tracking-wider mb-3 flex items-center gap-1">
                <AlertTriangle className="w-4 h-4 text-slate-600" />
                Pending Audit Risk Queue
              </h4>

              {analystTenders.filter(t => !t.evaluationSubmitted).length === 0 ? (
                <div className="flex-grow border border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center p-8 text-center space-y-2">
                  <ShieldCheck className="w-8 h-8 text-slate-300" />
                  <p className="text-xs text-slate-500 italic">No pending audits in the active queue.</p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[9px] tracking-wider bg-slate-50">
                        <th className="py-3 px-3">Tender ID</th>
                        <th className="py-3 px-3">Title Details</th>
                        <th className="py-3 px-3">Risk Level</th>
                        <th className="py-3 px-3">Valuation</th>
                        <th className="py-3 px-3">Identified Risk Factors</th>
                        <th className="py-3 px-3 text-center">Days Left</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                      {analystTenders.filter(t => !t.evaluationSubmitted).map(tender => (
                        <tr key={tender.tenderId} className="hover:bg-slate-50/50 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-slate-800">{tender.tenderId}</td>
                          <td className="py-3 px-3 font-bold text-slate-800 truncate max-w-[150px]" title={tender.title}>{tender.title}</td>
                          <td className="py-3 px-3">
                            <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-extrabold border ${
                              tender.priority === "High" 
                                ? "bg-rose-50 border-rose-200 text-rose-600 animate-pulse" 
                                : "bg-amber-50 border-amber-200 text-amber-600"
                            }`}>
                              {tender.priority === "High" ? "High Risk" : "Medium Risk"}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono font-bold text-slate-800">{formatTenderValue(tender.tenderValue)}</td>
                          <td className="py-3 px-3 text-[10px] text-slate-600 font-medium">
                            <div className="flex flex-wrap gap-1">
                              {getFailedIndicators(tender).map((indicator, idx) => (
                                <span 
                                  key={idx} 
                                  className={`px-1.5 py-0.5 rounded border text-[9px] ${
                                    indicator === "Clean Profile" 
                                      ? "bg-emerald-50 border-emerald-200 text-emerald-600 font-bold" 
                                      : "bg-slate-100 border-slate-200 text-slate-600 font-bold"
                                  }`}
                                >
                                  {indicator}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className={`py-3 px-3 text-center font-mono font-bold ${
                            tender.daysRemaining <= 3 ? "text-rose-500 animate-pulse" : "text-slate-600"
                          }`}>{tender.daysRemaining} days</td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => startComplianceScan(tender.tenderId)}
                              className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded text-[9px] font-bold transition-all flex items-center gap-1 ml-auto cursor-pointer"
                            >
                              <Play className="w-2.5 h-2.5" />
                              <span>Run Risk Analyzer</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* RECOMMENDATIONS LOG VIEW */}
        {reportType === "recommendations" && (
          <div className="space-y-6 flex-grow flex flex-col">
            <div className="space-y-1 border-b border-slate-100 pb-3">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Recommendations Log</h3>
              <p className="text-[10px] text-slate-500 font-semibold">Historical decisions logged and submitted by you.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 shrink-0">
              <div className="border border-slate-100 rounded-xl p-4 bg-slate-50/50">
                <span className="text-[9px] text-slate-500 uppercase font-extrabold block">Recommended</span>
                <p className="text-emerald-600 font-black text-xl mt-1">{recommendedCount}</p>
              </div>
              <div className="border border-slate-100 rounded-xl p-4 bg-slate-50/50">
                <span className="text-[9px] text-slate-500 uppercase font-extrabold block">Not Recommended</span>
                <p className="text-rose-600 font-black text-xl mt-1">{notRecommendedCount}</p>
              </div>
              <div className="border border-slate-100 rounded-xl p-4 bg-slate-50/50">
                <span className="text-[9px] text-slate-500 uppercase font-extrabold block">Needs Clarification</span>
                <p className="text-amber-600 font-black text-xl mt-1">{clarificationCount}</p>
              </div>
              <div className="border border-blue-100 rounded-xl p-4 bg-blue-50/20 flex items-center justify-between">
                <div>
                  <span className="text-[9px] text-blue-500 uppercase font-extrabold block">Acceptance Rate</span>
                  <p className="text-blue-700 font-black text-xl mt-1">{acceptanceRate}%</p>
                </div>
                <Percent className="w-7 h-7 text-blue-500/20" />
              </div>
            </div>

            {/* Split Piechart and list log */}
            <div className="flex-grow grid grid-cols-1 lg:grid-cols-5 gap-6 pt-4 min-h-[200px]">
              
              {/* Piechart (2/5 size) */}
              <div className="lg:col-span-2 border border-slate-200 rounded-xl p-4 flex flex-col items-center justify-center bg-slate-50/30">
                {!mounted ? (
                  <div className="text-[10px] text-slate-500 font-bold uppercase animate-pulse">Loading charts...</div>
                ) : pieData.length === 0 ? (
                  <div className="text-center py-12 text-xs text-slate-500 italic space-y-2">
                    <TrendingUp className="w-8 h-8 text-slate-300 mx-auto" />
                    <p>No recommendations submitted yet to plot charts.</p>
                  </div>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center space-y-4">
                    <div className="w-40 h-40">
                      <ResponsiveContainer width="100%" height={160}>
                        <PieChart>
                          <Pie
                            data={pieData}
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={70}
                            paddingAngle={3}
                            dataKey="value"
                          >
                            {pieData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip contentStyle={{ fontSize: '10px', borderRadius: '6px' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    
                    <div className="grid grid-cols-3 gap-2 w-full text-center">
                      {pieData.map((item, idx) => (
                        <div key={idx} className="flex flex-col items-center">
                          <span className="text-[9px] font-bold text-slate-500 flex items-center gap-1 uppercase">
                            <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: item.color }} />
                            {item.name}
                          </span>
                          <span className="text-xs font-bold text-slate-800 font-mono mt-0.5">
                            {item.value} ({Math.round((item.value / totalSubmitted) * 100)}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* List log (3/5 size) */}
              <div className="lg:col-span-3 border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
                <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider block mb-3 border-b border-slate-100 pb-2">Recommendation Ledgers</span>
                
                {analystTenders.filter(t => t.evaluationSubmitted).length === 0 ? (
                  <div className="flex-grow flex items-center justify-center text-xs text-slate-500 italic">
                    No submitted files registered.
                  </div>
                ) : (
                  <div className="flex-grow overflow-y-auto space-y-3 max-h-48 pr-1">
                    {analystTenders.filter(t => t.evaluationSubmitted).map(tender => (
                      <div key={tender.tenderId} className="border border-slate-200 rounded-lg p-3 hover:border-slate-300 transition-colors flex flex-col space-y-1 bg-slate-50/20">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono font-bold text-slate-800">{tender.tenderId}</span>
                          <span className={`px-2 py-0.5 rounded text-[8px] font-extrabold uppercase border ${
                            tender.decision === "Recommended" 
                              ? "bg-emerald-50 border-emerald-200 text-emerald-600" 
                              : tender.decision === "Not Recommended"
                              ? "bg-rose-50 border-rose-200 text-rose-600"
                              : "bg-amber-50 border-amber-200 text-amber-600"
                          }`}>
                            {tender.decision}
                          </span>
                        </div>
                        <p className="text-[10px] font-bold text-slate-700 truncate">{tender.title}</p>
                        <p className="text-[9px] italic text-slate-600">"{getRecommendationRemark(tender)}"</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          </div>
        )}
      </div>

    </div>
  );
}

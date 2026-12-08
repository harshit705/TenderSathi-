"use client";

import React, { useState, useEffect } from "react";
import { 
  CheckSquare, 
  AlertTriangle, 
  ShieldCheck, 
  HelpCircle, 
  XCircle, 
  Save, 
  Lock, 
  CheckCircle2,
  FileText
} from "lucide-react";
import { 
  getErpTenders, 
  saveErpTenders, 
  getFilteredTendersForAnalyst, 
  addErpActivity, 
  addNotification,
  TenderChecklist,
  TenderWorkflow,
  STORAGE_KEYS,
  useStorageSync
} from "@/lib/erpState";

const DEFAULT_CHECKLIST: TenderChecklist = {
  eligibility: { registrationValid: false, taxCompliance: false, jvAlignment: false },
  technical: { experienceProof: false, equipmentLedger: false },
  financial: { turnoverMet: false, solvencyCertified: false },
  emd: { emdConformity: false, feeWaiverMatch: false }
};

interface EvaluationSuiteProps {
  initialTenderId?: string | null;
  onClearInitialTenderId?: () => void;
}

export default function EvaluationSuite({ initialTenderId, onClearInitialTenderId }: EvaluationSuiteProps = {}) {
  const [analystName] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("tendersathi_username") || "Harshit";
    }
    return "Harshit";
  });

  const [tenders, setTenders] = useState<TenderWorkflow[]>([]);
  const [selectedTenderId, setSelectedTenderId] = useState<string>("");
  const [activeSubTab, setActiveSubTab] = useState<"overview" | "eligibility" | "technical" | "financial" | "emd" | "risk" | "recommendation">("overview");
  
  // Local working copy of the checklist & recommendation
  const [workingChecklist, setWorkingChecklist] = useState<TenderChecklist>(DEFAULT_CHECKLIST);
  const [recommendation, setRecommendation] = useState<"Recommended" | "Not Recommended" | "Needs Clarification" | null>(null);
  
  const [isDirty, setIsDirty] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Load all assigned tenders on mount
  useEffect(() => {
    const all = getErpTenders();
    const filtered = getFilteredTendersForAnalyst(all, analystName);
    setTenders((prev) => {
      if (JSON.stringify(prev) !== JSON.stringify(filtered)) {
        return filtered;
      }
      return prev;
    });
    if (filtered.length > 0) {
      if (initialTenderId && filtered.some(t => t.tenderId === initialTenderId)) {
        setSelectedTenderId(initialTenderId);
        if (onClearInitialTenderId) onClearInitialTenderId();
      } else {
        setSelectedTenderId(filtered[0].tenderId);
      }
    }
  }, [analystName, initialTenderId, onClearInitialTenderId]);

  // Sync tenders from other tabs
  useStorageSync(STORAGE_KEYS.TENDERS, () => {
    const all = getErpTenders();
    const filtered = getFilteredTendersForAnalyst(all, analystName);
    setTenders((prev) => {
      if (JSON.stringify(prev) !== JSON.stringify(filtered)) {
        return filtered;
      }
      return prev;
    });
  });

  // Load tender checklists when selector changes
  const activeTender = tenders.find(t => t.tenderId === selectedTenderId);

  useEffect(() => {
    if (activeTender) {
      setWorkingChecklist(activeTender.checklists || DEFAULT_CHECKLIST);
      setRecommendation(activeTender.decision || null);
      setIsDirty(false);
    }
  }, [selectedTenderId, tenders, activeTender]);

  // Calculate Progress Metrics
  const progressPercent = React.useMemo(() => {
    const totalChecks = 9;
    let count = 0;
    if (workingChecklist.eligibility.registrationValid) count++;
    if (workingChecklist.eligibility.taxCompliance) count++;
    if (workingChecklist.eligibility.jvAlignment) count++;
    if (workingChecklist.technical.experienceProof) count++;
    if (workingChecklist.technical.equipmentLedger) count++;
    if (workingChecklist.financial.turnoverMet) count++;
    if (workingChecklist.financial.solvencyCertified) count++;
    if (workingChecklist.emd.emdConformity) count++;
    if (workingChecklist.emd.feeWaiverMatch) count++;
    return Math.round((count / totalChecks) * 100);
  }, [workingChecklist]);

  if (tenders.length === 0) {
    return (
      <div className="flex flex-col h-full bg-[#F8FAFC] p-6 space-y-6 justify-center items-center font-sans">
        <div className="text-center space-y-3 p-8 bg-white border border-slate-200 rounded-lg max-w-sm shadow-sm">
          <ShieldCheck className="w-12 h-12 text-slate-500 mx-auto" />
          <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider">Evaluation Queue Empty</h3>
          <p className="text-xs text-slate-500 font-medium leading-relaxed">
            There are no active tenders assigned to your workspace. Please check in with the administrator to request an allocation sweep.
          </p>
        </div>
      </div>
    );
  }

  const handleTenderSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextId = e.target.value;
    if (isDirty) {
      const confirm = window.confirm("You have unsaved evaluation checklist changes. Switch tenders anyway and discard unsaved modifications?");
      if (!confirm) return;
    }
    setSelectedTenderId(nextId);
    setIsDirty(false);
  };

  const toggleCheck = (category: keyof TenderChecklist, checkKey: string) => {
    if (activeTender?.evaluationSubmitted) return; // Locked
    
    setWorkingChecklist(prev => {
      const categoryObj = prev[category] as any;
      const updatedCategory = {
        ...categoryObj,
        [checkKey]: !categoryObj[checkKey]
      };
      return {
        ...prev,
        [category]: updatedCategory
      };
    });
    setIsDirty(true);
  };

  const formatTenderValue = (val?: number) => {
    if (!val) return "N/A";
    if (val >= 10000000) return `₹ ${(val / 10000000).toFixed(2)} Cr`;
    if (val >= 100000) return `₹ ${(val / 100000).toFixed(2)} L`;
    return `₹ ${val.toLocaleString("en-IN")}`;
  };

  const handleSaveProgress = () => {
    if (!activeTender) return;

    const allTenders = getErpTenders();
    const updated = allTenders.map(t => {
      if (t.tenderId === activeTender.tenderId) {
        return {
          ...t,
          checklists: workingChecklist,
          completionPercent: progressPercent,
          lastModified: `${new Date().toLocaleDateString("en-IN")} ${new Date().toLocaleTimeString("en-IN", { hour: '2-digit', minute: '2-digit' })}`
        };
      }
      return t;
    });

    saveErpTenders(updated);
    setTenders(getFilteredTendersForAnalyst(updated, analystName));
    setIsDirty(false);
    
    setSuccessMsg("Checklist progress saved successfully!");
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const handleSubmitRecommendation = () => {
    if (!activeTender || !recommendation) return;

    if (window.confirm(`Submit final recommendation: "${recommendation}"? All checklists will be locked for editing.`)) {
      const now = new Date();
      const formattedDate = now.toLocaleDateString("en-IN") + " " + now.toLocaleTimeString("en-IN", { hour: '2-digit', minute: '2-digit' });
      
      const allTenders = getErpTenders();
      const updated = allTenders.map(t => {
        if (t.tenderId === activeTender.tenderId) {
          return {
            ...t,
            checklists: workingChecklist,
            decision: recommendation,
            status: "Report Ready" as const,
            owner: "Admin" as const, // Hand back control to Admin
            completionPercent: 100,
            evaluationSubmitted: true,
            submittedAt: formattedDate,
            lastModified: formattedDate
          };
        }
        return t;
      });

      saveErpTenders(updated);
      setTenders(getFilteredTendersForAnalyst(updated, analystName));
      setIsDirty(false);

      // Log structured activity
      addErpActivity(analystName, `Submitted recommendation: ${recommendation}`, activeTender.tenderId);

      // Alert admin with notification payload
      addNotification(
        "Admin",
        "Report Ready",
        "Tender Analysis Submitted",
        `Analyst ${analystName} locked decision: "${recommendation}" on Tender ${activeTender.tenderId}.`,
        "border-emerald-100 bg-emerald-50/20 text-emerald-600"
      );

      setSuccessMsg("Tender evaluation locked and submitted!");
      setTimeout(() => setSuccessMsg(null), 3000);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] p-6 space-y-6 overflow-y-auto font-sans relative">
      
      {/* Page Header */}
      <div className="space-y-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-slate-600" />
            Tender Evaluation Suite
          </h2>
          <p className="text-[10px] text-slate-500 font-medium">Verify bidder conformity, checkmark key criteria, and compile recommendations.</p>
        </div>

        {/* Dynamic Tender Selector */}
        <div className="flex items-center gap-2">
          <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Evaluating:</label>
          <select 
            value={selectedTenderId} 
            onChange={handleTenderSelectChange}
            className="border border-slate-200 rounded px-2.5 py-1.5 text-xs text-slate-800 bg-white font-semibold shadow-sm focus:outline-blue-500"
          >
            {tenders.map(t => (
              <option key={t.tenderId} value={t.tenderId}>
                [{t.tenderId}] {t.title.substring(0, 30)}...
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Progress and Lock Indicators */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shrink-0 shadow-sm">
        <div className="space-y-1.5 w-full sm:max-w-xs">
          <div className="flex justify-between text-[10px] font-bold text-slate-600 uppercase tracking-wider">
            <span>Evaluation Progress</span>
            <span className="font-mono">{progressPercent}%</span>
          </div>
          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div className="bg-blue-600 h-full rounded-full transition-all duration-300" style={{ width: `${progressPercent}%` }} />
          </div>
        </div>

        {activeTender?.evaluationSubmitted ? (
          <div className="flex items-center gap-2 px-3.5 py-1.5 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded text-xs font-bold font-sans">
            <Lock className="w-3.5 h-3.5" />
            <span>Locked & Submitted ({activeTender.submittedAt})</span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            {isDirty && (
              <span className="text-[9px] text-amber-500 font-extrabold uppercase animate-pulse">Unsaved Changes</span>
            )}
            <button
              onClick={handleSaveProgress}
              className="px-3.5 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 bg-white rounded font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Progress</span>
            </button>
          </div>
        )}
      </div>

      {/* Sub-tab Switcher Bar */}
      <div className="flex overflow-x-auto whitespace-nowrap scrollbar-none border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider bg-white rounded-lg p-1.5 border shrink-0">
        {[
          { id: "overview", label: "Overview" },
          { id: "eligibility", label: "Eligibility" },
          { id: "technical", label: "Technical" },
          { id: "financial", label: "Financials" },
          { id: "emd", label: "EMD Review" },
          { id: "risk", label: "Risk Audit" },
          { id: "recommendation", label: "Recommendation" }
        ].map(tab => (
          <button 
            key={tab.id}
            onClick={() => setActiveSubTab(tab.id as any)}
            className={`flex-1 min-w-[100px] px-3 py-2 rounded text-center cursor-pointer transition-all duration-150 ${
              activeSubTab === tab.id ? "bg-blue-600 text-white shadow-sm" : "hover:text-slate-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Evaluation Tab Content Panels */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 min-h-[350px] flex flex-col justify-between flex-grow shadow-sm">
        
        {activeSubTab === "overview" && activeTender && (
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2">Procurement Brief</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-semibold">
              <div>
                <span className="text-[9px] text-slate-500 uppercase font-bold block">Authority Department</span>
                <p className="text-slate-800 mt-0.5">{activeTender.department || "N/A"}</p>
              </div>
              <div>
                <span className="text-[9px] text-slate-500 uppercase font-bold block">Bid Value Estimate</span>
                <p className="text-slate-900 mt-0.5 font-mono font-bold">{formatTenderValue(activeTender.tenderValue)}</p>
              </div>
              <div>
                <span className="text-[9px] text-slate-500 uppercase font-bold block">Tender State / Region</span>
                <p className="text-slate-800 mt-0.5">{activeTender.state || "N/A"}</p>
              </div>
              <div>
                <span className="text-[9px] text-slate-500 uppercase font-bold block">Closing Date</span>
                <p className="text-slate-600 mt-0.5 font-mono">{activeTender.closingDate || "N/A"}</p>
              </div>
            </div>
            <div className="space-y-1 mt-4">
              <span className="text-[9px] text-slate-500 uppercase font-bold block">Tender Title Details</span>
              <p className="text-xs text-slate-600 leading-relaxed font-semibold">
                {activeTender.title}
              </p>
            </div>
          </div>
        )}

        {activeSubTab === "eligibility" && (
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2">Eligibility Validation</h3>
            <div className="space-y-3 font-semibold text-xs">
              <div 
                onClick={() => toggleCheck("eligibility", "registrationValid")}
                className={`flex items-center gap-3 border p-2.5 rounded cursor-pointer ${
                  workingChecklist.eligibility.registrationValid ? "bg-blue-50/20 border-blue-200" : "border-slate-100 hover:bg-slate-50/50"
                }`}
              >
                <input 
                  type="checkbox" 
                  checked={workingChecklist.eligibility.registrationValid} 
                  disabled={activeTender?.evaluationSubmitted}
                  onChange={() => {}} // Controlled in click container
                  className="w-4 h-4 border-slate-300 rounded text-blue-600 font-bold focus-visible:ring-2 focus-visible:ring-blue-500" 
                />
                <div className="flex-1">
                  <p className="text-slate-800">Class-A Contractor Registry Verification</p>
                  <p className="text-[9px] text-slate-500 mt-0.5">Verify Class-A builder license issued by WRD or equivalent Central authority.</p>
                </div>
              </div>

              <div 
                onClick={() => toggleCheck("eligibility", "taxCompliance")}
                className={`flex items-center gap-3 border p-2.5 rounded cursor-pointer ${
                  workingChecklist.eligibility.taxCompliance ? "bg-blue-50/20 border-blue-200" : "border-slate-100 hover:bg-slate-50/50"
                }`}
              >
                <input 
                  type="checkbox" 
                  checked={workingChecklist.eligibility.taxCompliance} 
                  disabled={activeTender?.evaluationSubmitted}
                  onChange={() => {}}
                  className="w-4 h-4 border-slate-300 rounded text-blue-600 font-bold focus-visible:ring-2 focus-visible:ring-blue-500" 
                />
                <div className="flex-1">
                  <p className="text-slate-800">PAN & GST Tax Compliance Check</p>
                  <p className="text-[9px] text-slate-500 mt-0.5">Validate active registration status and clear filing record.</p>
                </div>
              </div>

              <div 
                onClick={() => toggleCheck("eligibility", "jvAlignment")}
                className={`flex items-center gap-3 border p-2.5 rounded cursor-pointer ${
                  workingChecklist.eligibility.jvAlignment ? "bg-blue-50/20 border-blue-200" : "border-slate-100 hover:bg-slate-50/50"
                }`}
              >
                <input 
                  type="checkbox" 
                  checked={workingChecklist.eligibility.jvAlignment} 
                  disabled={activeTender?.evaluationSubmitted}
                  onChange={() => {}}
                  className="w-4 h-4 border-slate-300 rounded text-blue-600 font-bold focus-visible:ring-2 focus-visible:ring-blue-500" 
                />
                <div className="flex-1">
                  <p className="text-slate-800">Joint Venture (JV) Alignment</p>
                  <p className="text-[9px] text-slate-500 mt-0.5">Audit JV agreement documents (if applicable) for maximum two entities.</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSubTab === "technical" && (
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2">Technical Capabilities Review</h3>
            <div className="space-y-3 font-semibold text-xs">
              <div 
                onClick={() => toggleCheck("technical", "experienceProof")}
                className={`flex items-center gap-3 border p-2.5 rounded cursor-pointer ${
                  workingChecklist.technical.experienceProof ? "bg-blue-50/20 border-blue-200" : "border-slate-100 hover:bg-slate-50/50"
                }`}
              >
                <input 
                  type="checkbox" 
                  checked={workingChecklist.technical.experienceProof} 
                  disabled={activeTender?.evaluationSubmitted}
                  onChange={() => {}}
                  className="w-4 h-4 border-slate-300 rounded text-blue-600 font-bold focus-visible:ring-2 focus-visible:ring-blue-500" 
                />
                <div className="flex-1">
                  <p className="text-slate-800">Similar Project History Verification</p>
                  <p className="text-[9px] text-slate-500 mt-0.5">Has completed at least one water infrastructure project worth 50% of tender value.</p>
                </div>
              </div>

              <div 
                onClick={() => toggleCheck("technical", "equipmentLedger")}
                className={`flex items-center gap-3 border p-2.5 rounded cursor-pointer ${
                  workingChecklist.technical.equipmentLedger ? "bg-blue-50/20 border-blue-200" : "border-slate-100 hover:bg-slate-50/50"
                }`}
              >
                <input 
                  type="checkbox" 
                  checked={workingChecklist.technical.equipmentLedger} 
                  disabled={activeTender?.evaluationSubmitted}
                  onChange={() => {}}
                  className="w-4 h-4 border-slate-300 rounded text-blue-600 font-bold focus-visible:ring-2 focus-visible:ring-blue-500" 
                />
                <div className="flex-1">
                  <p className="text-slate-800">Machinery & Key Equipment Ledger</p>
                  <p className="text-[9px] text-slate-500 mt-0.5">Ownership proof or leasing options for heavy concrete paving lining machinery.</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSubTab === "financial" && (
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2">Financial Requirements Check</h3>
            <div className="space-y-3 font-semibold text-xs">
              <div 
                onClick={() => toggleCheck("financial", "turnoverMet")}
                className={`flex items-center gap-3 border p-2.5 rounded cursor-pointer ${
                  workingChecklist.financial.turnoverMet ? "bg-blue-50/20 border-blue-200" : "border-slate-100 hover:bg-slate-50/50"
                }`}
              >
                <input 
                  type="checkbox" 
                  checked={workingChecklist.financial.turnoverMet} 
                  disabled={activeTender?.evaluationSubmitted}
                  onChange={() => {}}
                  className="w-4 h-4 border-slate-300 rounded text-blue-600 font-bold focus-visible:ring-2 focus-visible:ring-blue-500" 
                />
                <div className="flex-1">
                  <p className="text-slate-800">Annual Financial Turnover Audit</p>
                  <p className="text-[9px] text-slate-500 mt-0.5">Trailing 3 audited financial years turnover must exceed 100% of estimate value.</p>
                </div>
              </div>

              <div 
                onClick={() => toggleCheck("financial", "solvencyCertified")}
                className={`flex items-center gap-3 border p-2.5 rounded cursor-pointer ${
                  workingChecklist.financial.solvencyCertified ? "bg-blue-50/20 border-blue-200" : "border-slate-100 hover:bg-slate-50/50"
                }`}
              >
                <input 
                  type="checkbox" 
                  checked={workingChecklist.financial.solvencyCertified} 
                  disabled={activeTender?.evaluationSubmitted}
                  onChange={() => {}}
                  className="w-4 h-4 border-slate-300 rounded text-blue-600 font-bold focus-visible:ring-2 focus-visible:ring-blue-500" 
                />
                <div className="flex-1">
                  <p className="text-slate-800">Bank Solvency & Credit Limits Certificate</p>
                  <p className="text-[9px] text-slate-500 mt-0.5">Solvency certificate issued by a scheduled commercial bank for at least 25% of tender value.</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSubTab === "emd" && (
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2">Earnest Money Deposit (EMD) Audit</h3>
            <div className="space-y-3 font-semibold text-xs">
              <div 
                onClick={() => toggleCheck("emd", "emdConformity")}
                className={`flex items-center gap-3 border p-2.5 rounded cursor-pointer ${
                  workingChecklist.emd.emdConformity ? "bg-blue-50/20 border-blue-200" : "border-slate-100 hover:bg-slate-50/50"
                }`}
              >
                <input 
                  type="checkbox" 
                  checked={workingChecklist.emd.emdConformity} 
                  disabled={activeTender?.evaluationSubmitted}
                  onChange={() => {}}
                  className="w-4 h-4 border-slate-300 rounded text-blue-600 font-bold focus-visible:ring-2 focus-visible:ring-blue-500" 
                />
                <div className="flex-1">
                  <p className="text-slate-800">EMD Value Conformity</p>
                  <p className="text-[9px] text-slate-500 mt-0.5">Confirm EMD amount as outlined in guidelines is submitted via DD/BG.</p>
                </div>
              </div>

              <div 
                onClick={() => toggleCheck("emd", "feeWaiverMatch")}
                className={`flex items-center gap-3 border p-2.5 rounded cursor-pointer ${
                  workingChecklist.emd.feeWaiverMatch ? "bg-blue-50/20 border-blue-200" : "border-slate-100 hover:bg-slate-50/50"
                }`}
              >
                <input 
                  type="checkbox" 
                  checked={workingChecklist.emd.feeWaiverMatch} 
                  disabled={activeTender?.evaluationSubmitted}
                  onChange={() => {}}
                  className="w-4 h-4 border-slate-300 rounded text-blue-600 font-bold focus-visible:ring-2 focus-visible:ring-blue-500" 
                />
                <div className="flex-1">
                  <p className="text-slate-800">MSME / NSIC Fee Waiver Verification</p>
                  <p className="text-[9px] text-slate-500 mt-0.5">Cross-reference MSME registration scope to approve or reject EMD fee waiver requests.</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSubTab === "risk" && (
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2">Risk Assessment Audit</h3>
            <div className="space-y-3 font-semibold text-xs">
              <div className="flex items-center gap-3 border border-rose-100 bg-rose-50/20 p-2.5 rounded">
                <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                <div className="flex-1">
                  <p className="text-slate-800">Inflation & Raw Material Price Risk (High)</p>
                  <p className="text-[9px] text-slate-500 mt-0.5">No price escalation clause present in contract rules for initial 12 months.</p>
                </div>
              </div>
              <div className="flex items-center gap-3 border border-amber-100 bg-amber-50/20 p-2.5 rounded">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                <div className="flex-1">
                  <p className="text-slate-800">Monsoon Delay Risk (Medium)</p>
                  <p className="text-[9px] text-slate-500 mt-0.5">Lining activities cannot be executed during trailing monsoon peak months (Jul-Sep).</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSubTab === "recommendation" && (
          <div className="space-y-6">
            <div className="space-y-1">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2">Submit Decision File</h3>
              <p className="text-[10px] text-slate-500 font-medium">Locked decision will log to Client dashboard feed immediately.</p>
            </div>

            <div className="flex gap-4">
              <button 
                type="button"
                disabled={activeTender?.evaluationSubmitted}
                onClick={() => { setRecommendation("Recommended"); setIsDirty(true); }}
                className={`flex-1 py-4 border rounded-lg flex flex-col items-center justify-center gap-2 cursor-pointer transition-all ${
                  recommendation === "Recommended" 
                    ? "bg-emerald-50 border-emerald-500 text-emerald-600 font-bold" 
                    : "hover:bg-slate-50 border-slate-200 text-slate-600"
                } disabled:opacity-60 disabled:cursor-not-allowed`}
              >
                <CheckSquare className="w-6 h-6 text-emerald-500" />
                <span className="text-xs font-bold">Recommended</span>
              </button>

              <button 
                type="button"
                disabled={activeTender?.evaluationSubmitted}
                onClick={() => { setRecommendation("Not Recommended"); setIsDirty(true); }}
                className={`flex-1 py-4 border rounded-lg flex flex-col items-center justify-center gap-2 cursor-pointer transition-all ${
                  recommendation === "Not Recommended" 
                    ? "bg-rose-50 border-rose-500 text-rose-600 font-bold" 
                    : "hover:bg-slate-50 border-slate-200 text-slate-600"
                } disabled:opacity-60 disabled:cursor-not-allowed`}
              >
                <XCircle className="w-6 h-6 text-rose-500" />
                <span className="text-xs font-bold">Not Recommended</span>
              </button>

              <button 
                type="button"
                disabled={activeTender?.evaluationSubmitted}
                onClick={() => { setRecommendation("Needs Clarification"); setIsDirty(true); }}
                className={`flex-1 py-4 border rounded-lg flex flex-col items-center justify-center gap-2 cursor-pointer transition-all ${
                  recommendation === "Needs Clarification" 
                    ? "bg-amber-50 border-amber-500 text-amber-600 font-bold" 
                    : "hover:bg-slate-50 border-slate-200 text-slate-600"
                } disabled:opacity-60 disabled:cursor-not-allowed`}
              >
                <HelpCircle className="w-6 h-6 text-amber-500" />
                <span className="text-xs font-bold">Needs Clarification</span>
              </button>
            </div>

            {recommendation && (
              <div className="border border-slate-100 rounded bg-slate-50/50 p-4 flex justify-between items-center">
                <span className="text-[10px] font-bold text-slate-600">Decision Lock: <strong className="text-slate-800">{recommendation}</strong></span>
                {!activeTender?.evaluationSubmitted && (
                  <button 
                    onClick={handleSubmitRecommendation}
                    className="px-4 py-1.5 bg-slate-800 text-white rounded font-bold text-xs hover:bg-slate-700 cursor-pointer flex items-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Submit & Lock Recommendation</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

      </div>

      {/* Toast Notification */}
      {successMsg && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded shadow bg-slate-900 border border-slate-800 text-white flex items-center gap-2 text-xs font-bold font-sans animate-bounce">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}
    </div>
  );
}

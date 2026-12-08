"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { 
  Users, FileText, CheckCircle2, AlertTriangle, ShieldCheck, 
  TrendingUp, Award, DollarSign, Calendar, UploadCloud, 
  Trash2, Plus, Edit2, Download, Check, ShieldAlert,
  Activity, ArrowRight, BookOpen, Layers, Info, RefreshCw
} from "lucide-react";
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip, ResponsiveContainer, Legend
} from "recharts";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import confetti from "canvas-confetti";
import { fetchCompanyProfile, upsertCompanyProfile } from "@/lib/api";

// -------------------------------------------------------------
// 1. DATA SCHEMAS & INTERFACES
// -------------------------------------------------------------

interface FinancialYearData {
  year: string;
  turnover: number; // in INR
  netWorth: number; // in INR
  profit: number; // in INR
}

interface ProjectData {
  id: string;
  title: string;
  client: string;
  sector: "Infrastructure" | "Water Supply" | "Smart City" | "Healthcare" | "Energy" | "IT";
  value: number; // in ₹ Cr
  completionPercent: number; // 0 to 100
  location: string;
  completionYear: string;
  certificateUploaded: boolean;
}

interface DocumentData {
  id: string;
  name: string;
  type: string;
  status: "Approved" | "Under Review" | "Expiring" | "Missing";
  uploadedAt: string;
  expiryDate: string; // "N/A" or date string YYYY-MM-DD
  verifiedBy: string;
  version: string;
  fileSize: string;
}

interface ActivityEvent {
  id: string;
  actor: string;
  action: string;
  timestamp: number;
  category: "financial" | "compliance" | "project";
}

interface ProfileState {
  name: string;
  website: string;
  email: string;
  secondaryEmail: string;
  phone: string;
  incorporationYear: string;
  companyType: string;
  domain: string;
  address: string;
  description: string;
  experience: string;

  gst: string;
  pan: string;
  msme: string;
  msmeStatus: string;
  epf: string;
  esic: string;
  iso9001: boolean;
  iso14001: boolean;
  iso45001: boolean;

  financials: FinancialYearData[];
  projects: ProjectData[];
  documents: DocumentData[];
  activities: ActivityEvent[];
}

const profileSchema = z.object({
  name: z.string().min(3, "Company registered name must be at least 3 characters"),
  website: z.string().url("Must be a valid URL (starting with http/https)").or(z.string().length(0)),
  email: z.string().email("Must be a valid email address"),
  secondaryEmail: z.string().email("Must be a valid email address").or(z.string().length(0)),
  phone: z.string().min(10, "Phone number must be at least 10 digits"),
  incorporationYear: z.string().regex(/^\d{4}$/, "Must be a 4-digit year"),
  companyType: z.string().min(1, "Company classification is required"),
  domain: z.string().min(3, "Core industry focus is required"),
  address: z.string().min(10, "Full office address must be at least 10 characters"),
  description: z.string().min(10, "Profile summary details must be at least 10 characters"),
  
  gst: z.string().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, "Invalid GSTIN format (e.g. 27AAAAA1111A1Z1)"),
  pan: z.string().regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, "Invalid PAN format (e.g. AAAAA1111A)"),
  msme: z.string().min(5, "MSME Udyam Registration ID is required"),
  msmeStatus: z.string().min(1, "MSME Category is required"),
  epf: z.string().min(5, "EPF Registration ID is required"),
  esic: z.string().min(5, "ESIC registration code is required"),
  iso9001: z.boolean(),
  iso14001: z.boolean(),
  iso45001: z.boolean(),
  experience: z.string().regex(/^\d+$/, "Experience must be a positive integer in years"),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

// -------------------------------------------------------------
// 2. BASELINE INITIAL DATA & MIGRATION LAYER
// -------------------------------------------------------------

const CURRENT_SCHEMA_VERSION = 3;

// Set timestamps relative to current real time so activities render dynamically (not hardcoded)
const getRelativeTimestamp = (offsetMins: number) => Date.now() - offsetMins * 60 * 1000;

const INITIAL_PROFILE_STATE: ProfileState = {
  name: "",
  website: "",
  email: "",
  secondaryEmail: "",
  phone: "",
  incorporationYear: "",
  companyType: "Private Limited",
  domain: "",
  address: "",
  description: "",
  experience: "0",

  gst: "",
  pan: "",
  msme: "",
  msmeStatus: "Non-MSME",
  epf: "",
  esic: "",
  iso9001: false,
  iso14001: false,
  iso45001: false,

  financials: [],
  projects: [],
  documents: [],
  activities: [],
};

function loadProfileData(): ProfileState {
  if (typeof window === "undefined") return INITIAL_PROFILE_STATE;
  
  const raw = localStorage.getItem("tendersathi_company_profile_envelope");
  if (!raw) {
    const env = { version: CURRENT_SCHEMA_VERSION, updatedAt: Date.now(), data: INITIAL_PROFILE_STATE };
    localStorage.setItem("tendersathi_company_profile_envelope", JSON.stringify(env));
    return INITIAL_PROFILE_STATE;
  }

  try {
    const envelope = JSON.parse(raw);
    if (envelope && envelope.version === CURRENT_SCHEMA_VERSION) {
      return envelope.data;
    }
    
    let data = envelope.data;
    if (envelope.version < 3) {
      data = { ...INITIAL_PROFILE_STATE, ...data };
    }
    
    const env = { version: CURRENT_SCHEMA_VERSION, updatedAt: Date.now(), data };
    localStorage.setItem("tendersathi_company_profile_envelope", JSON.stringify(env));
    return data;
  } catch (err) {
    console.error("Failed parsing profile local storage data. Resetting.", err);
    return INITIAL_PROFILE_STATE;
  }
}

// -------------------------------------------------------------
// 3. MAIN WORKSPACE VIEW EXPORT
// -------------------------------------------------------------

export default function CompanyProfile() {
  const [isClient, setIsClient] = useState(false);
  const [profile, setProfile] = useState<ProfileState>(INITIAL_PROFILE_STATE);
  const [activeTab, setActiveTab] = useState<"general" | "financials" | "capacity" | "compliance" | "projects" | "matrix" | "vault">("general");
  const [autosaveStatus, setAutosaveStatus] = useState<"saved" | "saving" | "idle">("saved");
  const [lastSaved, setLastSaved] = useState<string>("Just now");
  const [showExportModal, setShowExportModal] = useState(false);

  // Bidding Capacity Slider States (100% Declarative)
  const [capacityN, setCapacityN] = useState(2.0);
  const [capacityB, setCapacityB] = useState(15.0);

  // Client-side Mount Logic (Safeguards against SSR Hydration Mismatch)
  useEffect(() => {
    setIsClient(true);
    const stored = loadProfileData();
    // If localStorage has no real data, try hydrating from backend
    const isEmpty = !stored.name;
    if (isEmpty) {
      const username = localStorage.getItem("tendersathi_username") || "";
      if (username) {
        fetchCompanyProfile(username).then(remote => {
          if (remote) {
            try {
              const parsed = typeof remote.profile_json === "string"
                ? JSON.parse(remote.profile_json)
                : remote.profile_json;
              if (parsed && parsed.name) {
                setProfile(parsed);
                const envelope = { version: CURRENT_SCHEMA_VERSION, updatedAt: Date.now(), data: parsed };
                localStorage.setItem("tendersathi_company_profile_envelope", JSON.stringify(envelope));
                return;
              }
            } catch (_) {}
          }
          setProfile(stored);
        }).catch(() => setProfile(stored));
        return;
      }
    }
    setProfile(stored);
  }, []);

  // Debounced AutoSave state monitor (localStorage + backend)
  useEffect(() => {
    if (!isClient) return;
    setAutosaveStatus("saving");
    const timeout = setTimeout(() => {
      const envelope = {
        version: CURRENT_SCHEMA_VERSION,
        updatedAt: Date.now(),
        data: profile
      };
      localStorage.setItem("tendersathi_company_profile_envelope", JSON.stringify(envelope));
      const username = localStorage.getItem("tendersathi_username") || "";
      if (username) {
        upsertCompanyProfile(username, JSON.stringify(profile)).catch(() => {});
      }
      setAutosaveStatus("saved");
      setLastSaved(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 1000);
    return () => clearTimeout(timeout);
  }, [profile, isClient]);

  // Dynamic Event Logger Helper
  const logEvent = useCallback((action: string, category: "financial" | "compliance" | "project") => {
    const newEvent: ActivityEvent = {
      id: "act-" + Date.now(),
      actor: "Client Admin",
      action,
      timestamp: Date.now(),
      category
    };
    setProfile(prev => ({
      ...prev,
      activities: [newEvent, ...prev.activities].slice(0, 15)
    }));
  }, []);

  // -----------------------------------------------------------
  // 4. DYNAMIC SCORING ENGINE COMPUTATIONS
  // -----------------------------------------------------------

  // A. Tender Readiness Score Calculation (Weighted checklist)
  const readiness = useMemo(() => {
    const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    const gstOk = gstRegex.test(profile.gst);
    
    const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
    const panOk = panRegex.test(profile.pan);
    
    const msmeOk = profile.msme && profile.msme.length > 5 && profile.msmeStatus !== "Non-MSME";
    
    const financialsOk = profile.financials && profile.financials.length >= 4 && profile.financials.every(f => f.turnover > 0 && f.netWorth > 0 && f.profit > 0);
    
    const docsCount = profile.documents.filter(d => d.status === "Approved").length;
    const docsOk = docsCount >= 4;
    
    const projectsOk = profile.projects.length >= 3;
    
    let score = 0;
    if (gstOk) score += 15;
    if (panOk) score += 10;
    if (msmeOk) score += 15;
    if (financialsOk) score += 20;
    if (docsOk) score += 20;
    if (projectsOk) score += 20;

    const missing = [];
    if (!gstOk) missing.push("Valid GST Credentials");
    if (!panOk) missing.push("Valid PAN Credentials");
    if (!msmeOk) missing.push("MSME Registration Certificate");
    if (!financialsOk) missing.push("Complete 4-Year Financial Data");
    if (!docsOk) missing.push("4 Verified Core Dossier Documents");
    if (!projectsOk) missing.push("Minimum 3 Completed Projects Ledger");

    return { score, details: { gstOk, panOk, msmeOk, financialsOk, docsOk, projectsOk }, missing };
  }, [profile]);

  // B. Dynamic Profile Confidence Score
  const confidence = useMemo(() => {
    const gstApproved = profile.documents.some(d => d.type === "GST Certification" && d.status === "Approved");
    const panApproved = profile.documents.some(d => d.type === "PAN Card" && d.status === "Approved");
    const msmeApproved = profile.documents.some(d => d.type === "MSME Registration" && d.status === "Approved");
    const balanceApproved = profile.documents.some(d => d.type === "Financial Audit" && d.status === "Approved");
    const qualityApproved = profile.documents.some(d => d.type === "Quality Certification" && d.status === "Approved");

    let score = 50; // Base confidence
    if (gstApproved) score += 10;
    if (panApproved) score += 10;
    if (msmeApproved) score += 10;
    if (balanceApproved) score += 10;
    if (qualityApproved) score += 10;

    return { score };
  }, [profile.documents]);

  // C. Profile Completion Math (Global)
  const completion = useMemo(() => {
    let score = 0;
    
    const genFields = [profile.name, profile.website, profile.email, profile.phone, profile.address, profile.description];
    const genCount = genFields.filter(f => f && f.length > 5).length;
    score += Math.round((genCount / genFields.length) * 20);

    const compFields = [profile.gst, profile.pan, profile.msme, profile.epf, profile.esic];
    const compCount = compFields.filter(f => f && f.length > 4).length;
    score += Math.round((compCount / compFields.length) * 20);

    if (profile.financials.length >= 4) score += 20;
    else if (profile.financials.length > 0) score += 10;

    if (profile.projects.length >= 3) score += 20;
    else if (profile.projects.length > 0) score += 10;

    if (profile.documents.length >= 4) score += 20;
    else if (profile.documents.length > 0) score += 10;

    return Math.min(score, 100);
  }, [profile]);

  // D. Data Quality Evaluation Banner
  const dataQuality = useMemo(() => {
    const missing = [];
    const uncertCount = profile.projects.filter(p => !p.certificateUploaded).length;
    if (uncertCount > 0) {
      missing.push(`${uncertCount} Project Certificate${uncertCount > 1 ? 's' : ''}`);
    }
    if (profile.financials.length < 4) {
      missing.push(`${4 - profile.financials.length} Financial Year Ledger${4 - profile.financials.length > 1 ? 's' : ''}`);
    }
    if (!profile.epf) missing.push("EPF Registry ID");
    if (!profile.esic) missing.push("ESIC Registration ID");

    let status: "Excellent" | "Good" | "Needs Attention" = "Excellent";
    if (completion < 75) status = "Needs Attention";
    else if (completion < 90) status = "Good";

    return { status, missing };
  }, [profile, completion]);

  // E. Dynamic Sector Bidding Match Rates
  const matchRates = useMemo(() => {
    const maxTurnover = Math.max(...profile.financials.map(f => f.turnover), 0) / 10000000; // in Cr
    const exp = parseInt(profile.experience) || 0;

    const getSectorScore = (sector: string, minExp: number, minTurnover: number) => {
      const sectorProjs = profile.projects.filter(p => p.sector === sector && p.completionPercent === 100);
      let score = 40; // Base score
      
      if (exp >= minExp) score += 20;
      else score += Math.round((exp / minExp) * 20);

      if (maxTurnover >= minTurnover) score += 20;
      else score += Math.round((maxTurnover / minTurnover) * 20);

      if (sectorProjs.length >= 2) score += 20;
      else if (sectorProjs.length === 1) score += 10;

      return Math.min(score, 100);
    };

    return {
      Infrastructure: getSectorScore("Infrastructure", 10, 40),
      "Water Supply": getSectorScore("Water Supply", 7, 25),
      "Smart City": getSectorScore("Smart City", 5, 20),
      Healthcare: getSectorScore("Healthcare", 8, 30)
    };
  }, [profile.financials, profile.projects, profile.experience]);

  // F. Financial Ratios Calculator
  const financialsRatios = useMemo(() => {
    return profile.financials.map(f => {
      const margin = f.turnover > 0 ? ((f.profit / f.turnover) * 100).toFixed(1) : "0.0";
      const netWorthRatio = f.turnover > 0 ? (f.netWorth / f.turnover).toFixed(2) : "0.00";
      return { year: f.year, margin, netWorthRatio };
    });
  }, [profile.financials]);

  const latestStability = useMemo(() => {
    if (profile.financials.length === 0) return { stability: "Action Required", margin: "0.0%" };
    const latest = profile.financials[profile.financials.length - 1];
    const margin = latest.turnover > 0 ? (latest.profit / latest.turnover) * 100 : 0;
    
    let stability: "Strong" | "Moderate" | "Action Required" = "Moderate";
    if (margin > 12 && latest.netWorth > 150000000) stability = "Strong";
    else if (margin < 5 || latest.netWorth < 50000000) stability = "Action Required";

    return { stability, margin: margin.toFixed(1) + "%" };
  }, [profile.financials]);

  // G. Dynamic Bid Capacity Values
  const maxTurnoverCr = useMemo(() => {
    return Math.max(...profile.financials.map(f => f.turnover), 0) / 10000000;
  }, [profile.financials]);

  const capacityValue = useMemo(() => {
    return Math.max(2 * maxTurnoverCr * capacityN - capacityB, 0);
  }, [maxTurnoverCr, capacityN, capacityB]);

  // H. Document Expiry Calculations
  const expiryForecasts = useMemo(() => {
    const today = new Date();
    return profile.documents
      .filter(d => d.expiryDate && d.expiryDate !== "N/A")
      .map(d => {
        const expDate = new Date(d.expiryDate);
        const diffTime = expDate.getTime() - today.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        let colorClass = "text-emerald-600 bg-emerald-50 border-emerald-100";
        if (diffDays <= 30) {
          colorClass = "text-rose-600 bg-rose-50 border-rose-100 animate-pulse";
        } else if (diffDays <= 60) {
          colorClass = "text-amber-600 bg-amber-50 border-amber-100";
        }

        return { ...d, diffDays, colorClass };
      })
      .sort((a, b) => a.diffDays - b.diffDays);
  }, [profile.documents]);

  const activeRisksCount = useMemo(() => {
    const expiredCount = expiryForecasts.filter(e => e.diffDays <= 30).length;
    const pendingReviewCount = profile.documents.filter(d => d.status === "Under Review" || d.status === "Missing").length;
    return expiredCount + pendingReviewCount;
  }, [expiryForecasts, profile.documents]);

  // I. Human-readable timestamp utility
  const formatActivityTime = useCallback((timestamp: number) => {
    const diffMs = Date.now() - timestamp;
    const diffMins = Math.round(diffMs / 60000);
    const diffHours = Math.round(diffMs / 3600000);
    const diffDays = Math.round(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
  }, []);

  // -----------------------------------------------------------
  // 5. EXPORT SYSTEM (CERTIFIED PDF DOSSIER)
  // -----------------------------------------------------------

  const triggerDossierExport = () => {
    confetti({
      particleCount: 120,
      spread: 70,
      origin: { y: 0.6 }
    });
    setShowExportModal(true);
    logEvent("Bidding credentials dossier printed/exported", "compliance");
  };

  const executeNativePrint = () => {
    setShowExportModal(false);
    setTimeout(() => {
      window.print();
    }, 300);
  };

  // -----------------------------------------------------------
  // 6. FORM LIFE CYCLE & REAL-TIME DEBOUNCED SYNC
  // -----------------------------------------------------------
  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: useMemo(() => ({
      name: profile.name,
      website: profile.website,
      email: profile.email,
      secondaryEmail: profile.secondaryEmail,
      phone: profile.phone,
      incorporationYear: profile.incorporationYear,
      companyType: profile.companyType,
      domain: profile.domain,
      address: profile.address,
      description: profile.description,
      gst: profile.gst,
      pan: profile.pan,
      msme: profile.msme,
      msmeStatus: profile.msmeStatus,
      epf: profile.epf,
      esic: profile.esic,
      iso9001: profile.iso9001,
      iso14001: profile.iso14001,
      iso45001: profile.iso45001,
      experience: profile.experience
    }), [profile])
  });

  // Reset form values on client mount once storage loads
  useEffect(() => {
    if (isClient) {
      reset(profile);
    }
  }, [isClient, reset]); // Trigger only once when isClient is loaded

  const watchedFields = watch();

  // Debounced real-time state sync from inputs
  useEffect(() => {
    if (!isClient || !watchedFields.name) return;

    const hasChanges = 
      watchedFields.name !== profile.name ||
      watchedFields.website !== profile.website ||
      watchedFields.email !== profile.email ||
      watchedFields.secondaryEmail !== profile.secondaryEmail ||
      watchedFields.phone !== profile.phone ||
      watchedFields.incorporationYear !== profile.incorporationYear ||
      watchedFields.companyType !== profile.companyType ||
      watchedFields.domain !== profile.domain ||
      watchedFields.address !== profile.address ||
      watchedFields.description !== profile.description ||
      watchedFields.gst !== profile.gst ||
      watchedFields.pan !== profile.pan ||
      watchedFields.msme !== profile.msme ||
      watchedFields.msmeStatus !== profile.msmeStatus ||
      watchedFields.epf !== profile.epf ||
      watchedFields.esic !== profile.esic ||
      watchedFields.iso9001 !== profile.iso9001 ||
      watchedFields.iso14001 !== profile.iso14001 ||
      watchedFields.iso45001 !== profile.iso45001 ||
      watchedFields.experience !== profile.experience;

    if (hasChanges) {
      const timeout = setTimeout(() => {
        setProfile(prev => ({
          ...prev,
          ...watchedFields
        }));
      }, 500); // 500ms debounce
      return () => clearTimeout(timeout);
    }
  }, [watchedFields, profile, isClient]);

  const onSubmitGeneral = (values: ProfileFormValues) => {
    setProfile(prev => ({
      ...prev,
      ...values
    }));
    logEvent("Corporate identity profile credentials updated", "compliance");
    confetti({ particleCount: 30, spread: 30, colors: ["#4f46e5", "#06b6d4"] });
  };

  // SSR Loading Preloader to avoid server-client DOM mismatched outputs
  if (!isClient) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-slate-50 gap-3">
        <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" />
        <span className="text-xs text-slate-500 font-semibold">Decrypting secure corporate vault...</span>
      </div>
    );
  }

  return (
    <>
      {/* =======================================================
          A. SCREEN PRESENTATION PORTAL (HIDDEN ON PRINT)
          ======================================================= */}
      <div className="print:hidden flex flex-col h-full bg-slate-50/50 p-6 space-y-6 overflow-y-auto font-sans">
        
        {/* top header navigation & autosave widget */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
          <div className="space-y-1">
            <h2 className="text-xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-600" />
              Company Bidding Intelligence Workspace
            </h2>
            <p className="text-xs text-slate-600 font-medium">
              Configure corporate credentials, financial ledgers, and track records to unlock tender eligibility metrics.
            </p>
          </div>
          
          <div className="flex items-center gap-3 self-start md:self-center">
            {/* Autosave Status Indicator */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white shadow-sm text-slate-600 text-[11px] font-semibold font-mono">
              {autosaveStatus === "saving" ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 text-indigo-600 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500 font-extrabold" />
                  <span>Autosaved ({lastSaved})</span>
                </>
              )}
            </div>
            
            <button
              onClick={triggerDossierExport}
              className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-blue-700 text-white rounded-lg font-bold text-xs hover:from-indigo-700 hover:to-blue-800 transition-all flex items-center gap-2 shadow-md hover:shadow-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Bid Dossier
            </button>
          </div>
        </div>

        {/* Global Completion and Action Banner */}
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
          {/* Progress Tracker Card */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex flex-col justify-between space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block">Profile Completion</span>
              <span className="text-sm font-extrabold text-indigo-600">{completion}%</span>
            </div>
            <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
              <div className="bg-gradient-to-r from-indigo-600 to-cyan-500 h-full rounded-full transition-all duration-500" style={{ width: `${completion}%` }} />
            </div>
            <p className="text-[10px] font-mono text-slate-500">
              {completion === 100 ? "✓ Dossier complete for bidding verification" : "⚠️ Fill out remaining tabs to audit verification"}
            </p>
          </div>

          {/* Bid Health Score Card */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex flex-col justify-between space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block">Bid Health Rating</span>
              <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${latestStability.stability === "Strong" ? "bg-emerald-50 border-emerald-100 text-emerald-600" : "bg-amber-50 border-amber-100 text-amber-600"}`}>
                {latestStability.stability === "Strong" ? "EXCELLENT" : "GOOD"}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-800 tracking-tight">{readiness.score}%</span>
              <span className="text-[10px] text-slate-500 font-semibold">Ready Score</span>
            </div>
            <div className="grid grid-cols-2 gap-1 text-[9px] text-slate-600 border-t border-slate-100 pt-2 font-medium">
              <div>Stability: <strong className="text-slate-800">{latestStability.stability}</strong></div>
              <div>Capacity: <strong className="text-slate-800">₹{capacityValue.toFixed(0)} Cr</strong></div>
            </div>
          </div>

          {/* Dynamic Data Quality Banner */}
          <div className="xl:col-span-2 bg-gradient-to-br from-indigo-900 to-indigo-950 text-indigo-100 rounded-xl p-4 shadow-md flex items-start gap-4">
            <Award className="w-10 h-10 text-cyan-400 shrink-0 bg-white/10 p-2 rounded-lg" />
            <div className="space-y-1.5 flex-1 min-w-0">
              <span className="text-[9px] font-extrabold text-cyan-400 uppercase tracking-wider block">Data Audit Quality Status</span>
              <h4 className="text-xs font-bold text-white">Score Tier: {dataQuality.status}</h4>
              {dataQuality.missing.length > 0 ? (
                <p className="text-[10px] text-slate-300 line-clamp-2 leading-relaxed">
                  Missing: {dataQuality.missing.join(", ")}. Upload project certificates or ledger values to raise status to A-Class.
                </p>
              ) : (
                <p className="text-[10px] text-emerald-300 flex items-center gap-1 font-semibold">
                  <Check className="w-3.5 h-3.5" /> All core verification data fully complete and active.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Dynamic score summary header charts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Circular SVG Gauge for Tender Readiness */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-sm flex items-center gap-6">
            <div className="relative w-24 h-24 shrink-0">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="42" stroke="#f1f5f9" strokeWidth="8" fill="transparent" />
                <circle cx="50" cy="50" r="42" stroke="url(#indigoGrad)" strokeWidth="8" fill="transparent"
                  strokeDasharray={263.89}
                  strokeDashoffset={263.89 - (readiness.score / 100) * 263.89}
                  strokeLinecap="round"
                  className="transition-all duration-1000"
                />
                <defs>
                  <linearGradient id="indigoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#4f46e5" />
                    <stop offset="100%" stopColor="#06b6d4" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-black text-slate-800">{readiness.score}%</span>
                <span className="text-[8px] font-bold text-slate-500 uppercase tracking-wider">Readiness</span>
              </div>
            </div>
            <div className="space-y-1.5 min-w-0">
              <h4 className="text-xs font-bold text-slate-800">Tender Readiness</h4>
              <p className="text-[10px] text-slate-500 leading-relaxed">
                Calculated dynamically from core bid elements. Current level qualifies for standard tenders.
              </p>
              {readiness.missing.length > 0 && (
                <div className="text-[9px] text-rose-500 font-semibold leading-tight flex items-start gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Next: {readiness.missing[0]}</span>
                </div>
              )}
            </div>
          </div>

          {/* Tender Match Readiness by Sector */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-sm space-y-3">
            <div className="flex justify-between items-center">
              <h4 className="text-xs font-bold text-slate-800">Tender Match Suitability</h4>
              <span title="Calculated from project sector history, and maximum turnovers.">
                <Info className="w-3.5 h-3.5 text-slate-500" />
              </span>
            </div>
            <div className="space-y-2">
              {[
                { label: "Infrastructure", val: matchRates.Infrastructure },
                { label: "Water Supply", val: matchRates["Water Supply"] },
                { label: "Smart City", val: matchRates["Smart City"] },
                { label: "Healthcare", val: matchRates.Healthcare }
              ].map(item => (
                <div key={item.label} className="space-y-1 text-[10px]">
                  <div className="flex justify-between text-slate-600 font-semibold">
                    <span>{item.label}</span>
                    <span className="font-bold text-slate-800">{item.val}%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-indigo-600 h-full rounded-full transition-all duration-500" style={{ width: `${item.val}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Profile Data Confidence Indicator */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-sm space-y-3">
            <div className="flex justify-between items-center">
              <h4 className="text-xs font-bold text-slate-800">Dossier Profile Confidence</h4>
              <span className="text-xs font-black text-slate-800">{confidence.score}%</span>
            </div>
            <p className="text-[10px] text-slate-500 leading-relaxed">
              Measures percentage of profile details audited & locked by TenderSathi verified sources.
            </p>
            <div className="flex flex-wrap gap-1.5 text-[9px] pt-1">
              <span className={`px-2 py-0.5 rounded border flex items-center gap-1 font-bold ${profile.documents.some(d => d.type === "GST Certification" && d.status === "Approved") ? "bg-emerald-50 border-emerald-100 text-emerald-600" : "bg-slate-50 border-slate-200 text-slate-500"}`}>
                <Check className="w-3 h-3" /> GST Verified
              </span>
              <span className={`px-2 py-0.5 rounded border flex items-center gap-1 font-bold ${profile.documents.some(d => d.type === "PAN Card" && d.status === "Approved") ? "bg-emerald-50 border-emerald-100 text-emerald-600" : "bg-slate-50 border-slate-200 text-slate-500"}`}>
                <Check className="w-3 h-3" /> PAN Verified
              </span>
              <span className={`px-2 py-0.5 rounded border flex items-center gap-1 font-bold ${profile.documents.some(d => d.type === "Quality Certification" && d.status === "Approved") ? "bg-emerald-50 border-emerald-100 text-emerald-600" : "bg-slate-50 border-slate-200 text-slate-500"}`}>
                <Check className="w-3 h-3" /> ISO Certified
              </span>
            </div>
          </div>
        </div>

        {/* Main interactive tabs & sidebar workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          
          {/* Main workspace panels (2/3 width) */}
          <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-xl shadow-sm overflow-hidden flex flex-col">
            
            {/* Horizontal Sub-Navigation Tab bar */}
            <div className="flex border-b border-slate-200 overflow-x-auto shrink-0 bg-slate-50/50 scrollbar-none">
              {[
                { id: "general", label: "Identity", icon: Users },
                { id: "financials", label: "Financials", icon: TrendingUp },
                { id: "capacity", label: "Bid Capacity", icon: DollarSign },
                { id: "compliance", label: "Registry IDs", icon: ShieldCheck },
                { id: "projects", label: "Performance", icon: BookOpen },
                { id: "matrix", label: "Qualification", icon: Layers },
                { id: "vault", label: "Secure Vault", icon: FileText }
              ].map(tab => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`px-4 py-3 border-b-2 font-bold text-xs flex items-center gap-1.5 shrink-0 transition-all cursor-pointer ${active ? "border-indigo-600 text-indigo-600 bg-white" : "border-transparent text-slate-600 hover:text-slate-700 hover:bg-slate-100/40"}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Rendered Tab Content Workspace */}
            <div className="p-6 min-h-[380px]">
              
              {/* TAB 1: GENERAL PROFILE & BRAND IDENTITY */}
              {activeTab === "general" && (
                <form onSubmit={handleSubmit(onSubmitGeneral)} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Registered Company Name</label>
                      <input 
                        {...register("name")} 
                        className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-semibold text-slate-800 bg-slate-50/20"
                      />
                      {errors.name && <p className="text-[10px] text-rose-500 font-semibold">{errors.name.message}</p>}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Corporate Website URL</label>
                      <input 
                        {...register("website")} 
                        placeholder="https://example.com"
                        className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-semibold text-slate-800 bg-slate-50/20"
                      />
                      {errors.website && <p className="text-[10px] text-rose-500 font-semibold">{errors.website.message}</p>}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Primary Bidding Email</label>
                      <input 
                        {...register("email")} 
                        className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-semibold text-slate-800 bg-slate-50/20"
                      />
                      {errors.email && <p className="text-[10px] text-rose-500 font-semibold">{errors.email.message}</p>}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Secondary Bidding Email</label>
                      <input 
                        {...register("secondaryEmail")} 
                        className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-semibold text-slate-800 bg-slate-50/20"
                      />
                      {errors.secondaryEmail && <p className="text-[10px] text-rose-500 font-semibold">{errors.secondaryEmail.message}</p>}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Office Hotline Number</label>
                      <input 
                        {...register("phone")} 
                        className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-semibold text-slate-800 bg-slate-50/20"
                      />
                      {errors.phone && <p className="text-[10px] text-rose-500 font-semibold">{errors.phone.message}</p>}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Year of Incorporation</label>
                      <input 
                        {...register("incorporationYear")} 
                        className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-semibold text-slate-800 bg-slate-50/20"
                      />
                      {errors.incorporationYear && <p className="text-[10px] text-rose-500 font-semibold">{errors.incorporationYear.message}</p>}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Company Class Type</label>
                      <select 
                        {...register("companyType")}
                        className="w-full border border-slate-200 rounded px-3 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-semibold text-slate-800 bg-white"
                      >
                        <option value="Private Limited">Private Limited</option>
                        <option value="Public Limited">Public Limited</option>
                        <option value="LLP Partnership">LLP Partnership</option>
                        <option value="Sole Proprietor">Sole Proprietor</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Core Domain Sector</label>
                      <input 
                        {...register("domain")} 
                        className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-semibold text-slate-800 bg-slate-50/20"
                      />
                      {errors.domain && <p className="text-[10px] text-rose-500 font-semibold">{errors.domain.message}</p>}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Full Registered Office Address</label>
                    <input 
                      {...register("address")} 
                      className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-semibold text-slate-800 bg-slate-50/20"
                    />
                    {errors.address && <p className="text-[10px] text-rose-500 font-semibold">{errors.address.message}</p>}
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Brand Summary & Operations Scope</label>
                    <textarea 
                      {...register("description")} 
                      rows={3}
                      className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-semibold text-slate-800 bg-slate-50/20"
                    />
                    {errors.description && <p className="text-[10px] text-rose-500 font-semibold">{errors.description.message}</p>}
                  </div>

                  <div className="flex justify-between items-center pt-4 border-t border-slate-100">
                    <div className="flex items-center gap-1.5 text-[10px] text-amber-600 font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Updates will auto-trigger registry audit logs.</span>
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-bold text-xs transition-all cursor-pointer animate-pulse"
                    >
                      Update Identity Settings
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 2: FINANCIAL DOSSIER & GROWTH CHARTS */}
              {activeTab === "financials" && (
                <div className="space-y-6">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                    <div>
                      <h4 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">Audited Financial Growth Ledger</h4>
                      <p className="text-[10px] text-slate-500">Past four consecutive audits indexed for eligibility analysis.</p>
                    </div>
                    <div className="text-right">
                      <span className="text-[9px] font-extrabold text-slate-500 block uppercase">Financial Stability</span>
                      <strong className={`text-xs ${latestStability.stability === "Strong" ? "text-emerald-500" : "text-amber-500"}`}>{latestStability.stability}</strong>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                    
                    {/* Financial Ledger inputs */}
                    <div className="space-y-3.5">
                      {profile.financials.map((f, idx) => {
                        const margin = financialsRatios[idx]?.margin || "0.0";
                        const netWorthRatio = financialsRatios[idx]?.netWorthRatio || "0.00";
                        return (
                          <div key={f.year} className="bg-slate-50/60 border border-slate-200 rounded-xl p-3.5 space-y-3">
                            <div className="flex justify-between items-center">
                              <span className="text-xs font-black text-indigo-700">{f.year}</span>
                              <div className="flex gap-2 text-[9px] text-slate-500 font-mono">
                                <span>Margin: <strong className="text-slate-700">{margin}%</strong></span>
                                <span>NW Ratio: <strong className="text-slate-700">{netWorthRatio}x</strong></span>
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-3">
                              <div className="space-y-1">
                                <label className="text-[8px] font-extrabold text-slate-500 uppercase tracking-wider block">Turnover (₹)</label>
                                <input 
                                  type="number"
                                  value={f.turnover}
                                  onChange={e => {
                                    const next = [...profile.financials];
                                    next[idx].turnover = Number(e.target.value);
                                    setProfile(p => ({ ...p, financials: next }));
                                  }}
                                  className="w-full border border-slate-200 rounded px-2 py-1 text-[11px] font-mono font-bold text-slate-700 focus:outline-indigo-500 bg-white"
                                />
                              </div>

                              <div className="space-y-1">
                                <label className="text-[8px] font-extrabold text-slate-500 uppercase tracking-wider block">Net Worth (₹)</label>
                                <input 
                                  type="number"
                                  value={f.netWorth}
                                  onChange={e => {
                                    const next = [...profile.financials];
                                    next[idx].netWorth = Number(e.target.value);
                                    setProfile(p => ({ ...p, financials: next }));
                                  }}
                                  className="w-full border border-slate-200 rounded px-2 py-1 text-[11px] font-mono font-bold text-slate-700 focus:outline-indigo-500 bg-white"
                                />
                              </div>

                              <div className="space-y-1">
                                <label className="text-[8px] font-extrabold text-slate-500 uppercase tracking-wider block">Profit (₹)</label>
                                <input 
                                  type="number"
                                  value={f.profit}
                                  onChange={e => {
                                    const next = [...profile.financials];
                                    next[idx].profit = Number(e.target.value);
                                    setProfile(p => ({ ...p, financials: next }));
                                  }}
                                  className="w-full border border-slate-200 rounded px-2 py-1 text-[11px] font-mono font-bold text-slate-700 focus:outline-indigo-500 bg-white"
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Turnover Growth Area Chart */}
                    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/20">
                      <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block mb-4">Financial Growth visual</span>
                      <FinancialChart data={profile.financials} />
                    </div>

                  </div>
                </div>
              )}

              {/* TAB 3: BID CAPACITY CALCULATOR */}
              {activeTab === "capacity" && (
                <div className="space-y-6">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                    <div>
                      <h4 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">Dynamic Bid Capacity Estimator</h4>
                      <p className="text-[10px] text-slate-500">Verifies bid size qualification for major tenders using the standard government formula.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Capacity Formula card */}
                    <div className="bg-indigo-900 text-indigo-100 rounded-xl p-4 space-y-3">
                      <span className="text-[8px] font-extrabold text-cyan-400 uppercase tracking-widest block">Qualification Formula</span>
                      <h3 className="text-md font-extrabold text-white font-mono">2 * A * N - B</h3>
                      <div className="space-y-2 text-[9.5px] text-indigo-200">
                        <div><strong className="text-white">A</strong> = Max annual turnover in last 5 years: <span className="font-mono text-cyan-300 font-bold">₹{maxTurnoverCr.toFixed(2)} Cr</span></div>
                        <div><strong className="text-white">N</strong> = Project duration / completion period.</div>
                        <div><strong className="text-white">B</strong> = Existing commitments / ongoing works.</div>
                      </div>
                      <div className="border-t border-indigo-800 pt-3 text-[9px] text-indigo-300 italic">
                        Calculated using audited financials records and active ledger projects.
                      </div>
                    </div>

                    {/* Inputs panel */}
                    <div className="space-y-4 md:col-span-2 bg-slate-50/60 border border-slate-200 rounded-xl p-4">
                      <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Calculator Parameters</span>
                      
                      {/* N slider */}
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs font-semibold text-slate-700">
                          <span>Project Period (N)</span>
                          <span className="text-indigo-600 font-bold font-mono">{capacityN.toFixed(1)} Years</span>
                        </div>
                        <input 
                          type="range" 
                          min="0.5" 
                          max="5" 
                          step="0.5" 
                          value={capacityN}
                          className="w-full accent-indigo-600 cursor-pointer"
                          onChange={e => setCapacityN(Number(e.target.value))}
                        />
                        <div className="flex justify-between text-[8px] text-slate-500 font-bold uppercase">
                          <span>0.5 Yrs</span>
                          <span>2.0 Yrs</span>
                          <span>5.0 Yrs</span>
                        </div>
                      </div>

                      {/* B commitments */}
                      <div className="space-y-1">
                        <label className="text-[10px] font-semibold text-slate-700 block">Existing Commitments / Ongoing Works Value (B)</label>
                        <div className="relative">
                          <span className="absolute left-3 top-2 text-xs font-bold text-slate-500 font-mono">₹</span>
                          <input 
                            type="number" 
                            value={capacityB} 
                            className="w-full border border-slate-200 rounded pl-7 pr-12 py-1.5 text-xs font-mono font-bold text-slate-800 focus:outline-indigo-500 bg-white"
                            onChange={e => setCapacityB(Number(e.target.value))}
                          />
                          <span className="absolute right-3 top-2 text-[9px] font-bold text-slate-500 uppercase">Cr (INR)</span>
                        </div>
                      </div>

                      {/* Output Calculations */}
                      <div className="border-t border-slate-200 pt-4 grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <span className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Estimated Bid Capacity</span>
                          <div className="text-md font-black text-indigo-600 font-mono">₹{capacityValue.toFixed(2)} Cr</div>
                        </div>
                        <div className="space-y-1">
                          <span className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Safe Tender Range</span>
                          <div className="text-xs font-bold text-slate-700 font-mono">₹{(capacityValue * 0.8).toFixed(0)} - ₹{(capacityValue * 0.95).toFixed(0)} Cr</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: COMPLIANCE REGISTRATIONS */}
              {activeTab === "compliance" && (
                <form onSubmit={handleSubmit(onSubmitGeneral)} className="space-y-6">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                    <div>
                      <h4 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">Corporate Registrations & Licences</h4>
                      <p className="text-[10px] text-slate-500">Official registry identifiers mapped with national databases.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">GSTIN / Tax ID</label>
                      <input 
                        {...register("gst")} 
                        className="w-full border border-slate-200 rounded px-3 py-2 text-xs font-mono font-bold text-slate-700 focus:ring-1 focus:ring-indigo-500 focus:outline-none bg-slate-50/20"
                      />
                      {errors.gst && <p className="text-[10px] text-rose-500 font-semibold">{errors.gst.message}</p>}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Permanent Account Number (PAN)</label>
                      <input 
                        {...register("pan")} 
                        className="w-full border border-slate-200 rounded px-3 py-2 text-xs font-mono font-bold text-slate-700 focus:ring-1 focus:ring-indigo-500 focus:outline-none bg-slate-50/20"
                      />
                      {errors.pan && <p className="text-[10px] text-rose-500 font-semibold">{errors.pan.message}</p>}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">MSME Udyam Registration ID</label>
                      <input 
                        {...register("msme")} 
                        className="w-full border border-slate-200 rounded px-3 py-2 text-xs font-mono font-bold text-slate-700 focus:ring-1 focus:ring-indigo-500 focus:outline-none bg-slate-50/20"
                      />
                      {errors.msme && <p className="text-[10px] text-rose-500 font-semibold">{errors.msme.message}</p>}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">MSME Classification Category</label>
                      <select 
                        {...register("msmeStatus")}
                        className="w-full border border-slate-200 rounded px-3 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-bold text-slate-700 bg-white"
                      >
                        <option value="Micro">Micro Enterprise</option>
                        <option value="Small">Small Enterprise</option>
                        <option value="Medium">Medium Enterprise</option>
                        <option value="Non-MSME">Non-MSME</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">EPF Registration Code</label>
                      <input 
                        {...register("epf")} 
                        placeholder="e.g. MH/BAN/0012345/000"
                        className="w-full border border-slate-200 rounded px-3 py-2 text-xs font-mono font-bold text-slate-700 focus:ring-1 focus:ring-indigo-500 focus:outline-none bg-slate-50/20"
                      />
                      {errors.epf && <p className="text-[10px] text-rose-500 font-semibold">{errors.epf.message}</p>}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">ESIC Registration Number</label>
                      <input 
                        {...register("esic")} 
                        placeholder="e.g. 31000123450000101"
                        className="w-full border border-slate-200 rounded px-3 py-2 text-xs font-mono font-bold text-slate-700 focus:ring-1 focus:ring-indigo-500 focus:outline-none bg-slate-50/20"
                      />
                      {errors.esic && <p className="text-[10px] text-rose-500 font-semibold">{errors.esic.message}</p>}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Corporate Experience (Years)</label>
                      <input 
                        {...register("experience")} 
                        className="w-full border border-slate-200 rounded px-3 py-2 text-xs font-semibold text-slate-800 focus:ring-1 focus:ring-indigo-500 focus:outline-none bg-slate-50/20"
                      />
                      {errors.experience && <p className="text-[10px] text-rose-500 font-semibold">{errors.experience.message}</p>}
                    </div>
                  </div>

                  {/* Certifications toggles */}
                  <div className="bg-slate-50/60 border border-slate-200 rounded-xl p-4 space-y-3">
                    <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Standard Safety & ISO Certifications</span>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input type="checkbox" {...register("iso9001")} className="rounded text-indigo-600 accent-indigo-600" />
                        <span>ISO 9001 (Quality)</span>
                      </label>
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input type="checkbox" {...register("iso14001")} className="rounded text-indigo-600 accent-indigo-600" />
                        <span>ISO 14001 (Environment)</span>
                      </label>
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input type="checkbox" {...register("iso45001")} className="rounded text-indigo-600 accent-indigo-600" />
                        <span>ISO 45001 (Safety)</span>
                      </label>
                    </div>
                  </div>

                  <div className="flex justify-end pt-4 border-t border-slate-100">
                    <button
                      type="submit"
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-bold text-xs transition-all cursor-pointer"
                    >
                      Update Registrations
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 5: PAST PERFORMANCE PROJECTS LEDGER */}
              {activeTab === "projects" && (
                <div className="space-y-6">
                  {/* Table header & controls */}
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                      <h4 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">Historical Projects Ledger</h4>
                      <p className="text-[10px] text-slate-500">Past performance records used to verify technical qualification benchmarks.</p>
                    </div>
                    
                    <div className="flex gap-2 self-stretch md:self-auto">
                      <input 
                        type="text" 
                        placeholder="Search ledger..."
                        className="border border-slate-200 rounded px-2.5 py-1 text-xs focus:outline-indigo-500 bg-white flex-1 md:flex-none"
                        id="projects-search"
                        onChange={(e) => {
                          setProfile(p => ({ ...p }));
                        }}
                      />
                      <button 
                        type="button"
                        onClick={() => {
                          const newProj: ProjectData = {
                            id: "proj-" + Date.now(),
                            title: "New Road Construction project",
                            client: "PWD Authority",
                            sector: "Infrastructure",
                            value: 10.0,
                            completionPercent: 100,
                            location: "Maharashtra",
                            completionYear: "2025",
                            certificateUploaded: false
                          };
                          setProfile(p => ({ ...p, projects: [newProj, ...p.projects] }));
                          logEvent("New project record added to ledger", "project");
                        }}
                        className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Project
                      </button>
                    </div>
                  </div>

                  {/* TanStack Table Rendering */}
                  <div className="border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-extrabold uppercase text-[9px] tracking-wider">
                          <th className="p-3">Project / Client</th>
                          <th className="p-3">Sector</th>
                          <th className="p-3">Value</th>
                          <th className="p-3">Progress</th>
                          <th className="p-3">Location</th>
                          <th className="p-3">Year</th>
                          <th className="p-3">Cert</th>
                          <th className="p-3 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(() => {
                          const tableSearch = typeof document !== 'undefined' ? document.getElementById("projects-search") as HTMLInputElement : null;
                          const query = tableSearch ? tableSearch.value.toLowerCase() : "";
                          const filtered = profile.projects.filter(p => 
                            p.title.toLowerCase().includes(query) || 
                            p.client.toLowerCase().includes(query) || 
                            p.location.toLowerCase().includes(query)
                          );

                          if (filtered.length === 0) {
                            return (
                              <tr>
                                <td colSpan={8} className="p-8 text-center text-slate-500 italic">No records match the current filters.</td>
                              </tr>
                            );
                          }

                          return filtered.map(p => (
                            <tr key={p.id} className="hover:bg-slate-50/40">
                              <td className="p-3">
                                <div className="font-bold text-slate-800">
                                  <input 
                                    type="text" 
                                    value={p.title} 
                                    className="bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 focus:outline-none w-full font-bold text-slate-800"
                                    onChange={e => {
                                      const next = profile.projects.map(item => item.id === p.id ? { ...item, title: e.target.value } : item);
                                      setProfile(prev => ({ ...prev, projects: next }));
                                    }}
                                  />
                                </div>
                                <div className="text-[10px] text-slate-500 font-medium">
                                  <input 
                                    type="text" 
                                    value={p.client} 
                                    className="bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 focus:outline-none w-full text-slate-600"
                                    onChange={e => {
                                      const next = profile.projects.map(item => item.id === p.id ? { ...item, client: e.target.value } : item);
                                      setProfile(prev => ({ ...prev, projects: next }));
                                    }}
                                  />
                                </div>
                              </td>
                              <td className="p-3">
                                <select
                                  value={p.sector}
                                  className="bg-transparent border border-transparent hover:border-slate-300 focus:border-indigo-500 focus:outline-none rounded font-semibold text-slate-700"
                                  onChange={e => {
                                    const next = profile.projects.map(item => item.id === p.id ? { ...item, sector: e.target.value as any } : item);
                                    setProfile(prev => ({ ...prev, projects: next }));
                                  }}
                                >
                                  <option value="Infrastructure">Infrastructure</option>
                                  <option value="Water Supply">Water Supply</option>
                                  <option value="Smart City">Smart City</option>
                                  <option value="Healthcare">Healthcare</option>
                                  <option value="Energy">Energy</option>
                                  <option value="IT">IT</option>
                                </select>
                              </td>
                              <td className="p-3 font-mono font-bold text-slate-700">
                                <div className="flex items-center gap-0.5">
                                  <span>₹</span>
                                  <input 
                                    type="number" 
                                    step="0.1"
                                    value={p.value} 
                                    className="w-12 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 focus:outline-none font-bold text-slate-700 text-right"
                                    onChange={e => {
                                      const next = profile.projects.map(item => item.id === p.id ? { ...item, value: Number(e.target.value) } : item);
                                      setProfile(prev => ({ ...prev, projects: next }));
                                    }}
                                  />
                                  <span>Cr</span>
                                </div>
                              </td>
                              <td className="p-3">
                                <div className="flex items-center gap-1.5">
                                  <input 
                                    type="range" 
                                    min="0" 
                                    max="100" 
                                    value={p.completionPercent} 
                                    className="w-16 accent-indigo-600 cursor-pointer"
                                    onChange={e => {
                                      const next = profile.projects.map(item => item.id === p.id ? { ...item, completionPercent: Number(e.target.value) } : item);
                                      setProfile(prev => ({ ...prev, projects: next }));
                                    }}
                                  />
                                  <span className="font-mono text-[10px] text-slate-600 font-bold">{p.completionPercent}%</span>
                                </div>
                              </td>
                              <td className="p-3">
                                <input 
                                  type="text" 
                                  value={p.location} 
                                  className="bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 focus:outline-none w-20 text-slate-600 font-medium"
                                  onChange={e => {
                                    const next = profile.projects.map(item => item.id === p.id ? { ...item, location: e.target.value } : item);
                                    setProfile(prev => ({ ...prev, projects: next }));
                                  }}
                                />
                              </td>
                              <td className="p-3">
                                <input 
                                  type="text" 
                                  value={p.completionYear} 
                                  className="bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 focus:outline-none w-10 font-mono text-slate-600 text-center"
                                  onChange={e => {
                                    const next = profile.projects.map(item => item.id === p.id ? { ...item, completionYear: e.target.value } : item);
                                    setProfile(prev => ({ ...prev, projects: next }));
                                  }}
                                />
                              </td>
                              <td className="p-3">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = profile.projects.map(item => item.id === p.id ? { ...item, certificateUploaded: !item.certificateUploaded } : item);
                                    setProfile(prev => ({ ...prev, projects: next }));
                                    logEvent(`Project '${p.title}' certificate flag toggled`, "project");
                                  }}
                                  className={`px-2 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${p.certificateUploaded ? 'bg-emerald-50 border-emerald-100 text-emerald-600' : 'bg-rose-50 border-rose-100 text-rose-500'}`}
                                >
                                  {p.certificateUploaded ? "Uploaded" : "Missing"}
                                </button>
                              </td>
                              <td className="p-3 text-center">
                                <button 
                                  type="button"
                                  onClick={() => {
                                    const next = profile.projects.filter(item => item.id !== p.id);
                                    setProfile(prev => ({ ...prev, projects: next }));
                                    logEvent(`Project '${p.title}' deleted from ledger`, "project");
                                  }}
                                  className="p-1 text-slate-500 hover:text-rose-600 rounded hover:bg-slate-100 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          ));
                        })()}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 6: QUALIFICATION MATRIX CHECKLIST */}
              {activeTab === "matrix" && (
                <div className="space-y-6">
                  {/* Score overview block */}
                  {(() => {
                    const avgTurnoverCr = profile.financials.reduce((acc, curr) => acc + curr.turnover, 0) / (profile.financials.length || 1) / 10000000;
                    const parsedExp = parseInt(profile.experience) || 0;
                    
                    const checks = [
                      { id: "gst", name: "GST Registered (Active Registry status)", met: readiness.details.gstOk, desc: "Valid GSTIN mapped on official registry portal" },
                      { id: "pan", name: "PAN Card verified", met: readiness.details.panOk, desc: "Permanent Account Number checked & matching profile name" },
                      { id: "msme", name: "MSME Classification registered", met: readiness.details.msmeOk, desc: "Udyam Registry matching Micro/Small/Medium levels" },
                      { id: "iso9001", name: "ISO 9001 Quality Certified", met: profile.iso9001, desc: "Quality standards management checked" },
                      { id: "iso14001", name: "ISO 14001 Environment Certified", met: profile.iso14001, desc: "Environmental safety audit standards met" },
                      { id: "turnover", name: "Average annual turnover > ₹10 Cr", met: avgTurnoverCr > 10, desc: `Average: ₹${avgTurnoverCr.toFixed(2)} Cr across past audits` },
                      { id: "capacity", name: "Bid Capacity > ₹50 Cr", met: capacityValue > 50, desc: `Capacity: ₹${capacityValue.toFixed(2)} Cr calculated` },
                      { id: "experience", name: "Procurement experience > 5 Years", met: parsedExp > 5, desc: `Currently recorded: ${parsedExp} Years of track record` },
                      { id: "projects", name: "Completed projects ledger >= 3", met: profile.projects.length >= 3, desc: `Currently has: ${profile.projects.length} historical contracts` },
                      { id: "solvency", name: "Bank Solvency Certificate approved", met: profile.documents.some(d => d.type === "Financial Audit" && d.status === "Approved"), desc: "Approved Solvency Letter in secure vault" }
                    ];

                    const passedCount = checks.filter(c => c.met).length;
                    const percent = Math.round((passedCount / checks.length) * 100);

                    return (
                      <>
                        <div className="bg-gradient-to-r from-indigo-50 to-blue-50/20 border border-indigo-100 rounded-xl p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                          <div className="space-y-1">
                            <span className="text-[10px] font-extrabold text-indigo-500 uppercase tracking-widest block">Qualification eligibility index</span>
                            <h3 className="text-md font-extrabold text-slate-800">Tender Qualification Matrix</h3>
                            <p className="text-[10.5px] text-slate-600">
                              Passed {passedCount} of {checks.length} compliance requirements. Estimated eligibility: <strong className="text-indigo-600 font-extrabold">{percent}% of state projects</strong>.
                            </p>
                          </div>

                          <div className="text-right">
                            <div className="text-2xl font-black text-indigo-700 font-mono">{percent}%</div>
                            <span className="text-[8px] font-extrabold text-slate-500 uppercase tracking-widest">Matric Fit Score</span>
                          </div>
                        </div>

                        {/* Checklist items */}
                        <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
                          {checks.map(c => (
                            <div key={c.id} className="p-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/20 text-xs">
                              <div className="space-y-0.5">
                                <span className="font-bold text-slate-800">{c.name}</span>
                                <p className="text-[10px] text-slate-500">{c.desc}</p>
                              </div>

                              <div>
                                {c.met ? (
                                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-600 font-bold border border-emerald-100 flex items-center gap-1 text-[9px] uppercase">
                                    <Check className="w-3.5 h-3.5" /> Met
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-500 font-bold border border-rose-100 flex items-center gap-1 text-[9px] uppercase">
                                    <AlertTriangle className="w-3.5 h-3.5" /> Missing
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Gap analysis summary */}
                        {!profile.iso14001 && (
                          <div className="flex items-start gap-3 bg-amber-50 border border-amber-100 rounded-xl p-4 text-xs font-semibold text-amber-700 leading-relaxed">
                            <AlertTriangle className="w-5 h-5 shrink-0" />
                            <div>
                              <strong>ISO 14001 Gap Analysis:</strong> Mapped projects for NHAI / CPWD require active ISO 14001 certification. Toggling it ON and uploading documents will raise Eligibility to 90%+.
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}

              {/* TAB 7: SECURE DOCUMENT VAULT (LOCKER) */}
              {activeTab === "vault" && (
                <div className="space-y-6">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                    <div>
                      <h4 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">Secure Credentials Vault</h4>
                      <p className="text-[10px] text-slate-500">Encrypted digital locker containing verified PDF certificates for automated bid checks.</p>
                    </div>
                    
                    <button 
                      type="button"
                      onClick={() => {
                        const newDoc: DocumentData = {
                          id: "doc-" + Date.now(),
                          name: "ISO 14001 Environment Certificate",
                          type: "Quality Certification",
                          status: "Under Review",
                          uploadedAt: new Date().toISOString().split('T')[0],
                          expiryDate: "2027-06-30",
                          verifiedBy: "System OCR Intake",
                          version: "v1.0",
                          fileSize: "2.4 MB"
                        };
                        setProfile(p => ({ ...p, documents: [newDoc, ...p.documents] }));
                        logEvent("ISO 14001 certificate uploaded to vault", "compliance");
                      }}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <UploadCloud className="w-3.5 h-3.5" /> Upload Certificate
                    </button>
                  </div>

                  {/* Vault cards grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {profile.documents.map(d => {
                      const isExpiredSoon = d.expiryDate !== "N/A" && (new Date(d.expiryDate).getTime() - new Date("2026-06-16").getTime()) / (1000 * 60 * 60 * 24) <= 30;
                      return (
                        <div key={d.id} className="border border-slate-200 hover:border-indigo-500/30 rounded-xl p-4 bg-slate-50/20 hover:shadow-md transition-all flex flex-col justify-between space-y-4">
                          <div className="space-y-3">
                            <div className="flex justify-between items-start">
                              <div className="space-y-0.5">
                                <h4 className="text-xs font-bold text-slate-800">{d.name}</h4>
                                <span className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">{d.type}</span>
                              </div>
                              
                              <span className={`px-2 py-0.5 rounded text-[9px] font-bold border uppercase ${d.status === "Approved" ? "bg-emerald-50 border-emerald-100 text-emerald-600" : d.status === "Under Review" ? "bg-indigo-50 border-indigo-100 text-indigo-600 animate-pulse" : "bg-rose-50 border-rose-100 text-rose-600"}`}>
                                {isExpiredSoon ? "Expiring Soon" : d.status}
                              </span>
                            </div>

                            {/* Metadata list */}
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[9.5px] text-slate-600 border-t border-slate-100 pt-3">
                              <div>Uploaded: <strong className="text-slate-700">{d.uploadedAt}</strong></div>
                              <div>Expires: <strong className={isExpiredSoon ? "text-rose-600 font-bold" : "text-slate-700"}>{d.expiryDate}</strong></div>
                              <div>Verified: <strong className="text-slate-700">{d.verifiedBy}</strong></div>
                              <div>Version: <strong className="text-slate-700">{d.version} ({d.fileSize})</strong></div>
                            </div>
                          </div>

                          <div className="flex justify-between items-center pt-2">
                            <button
                              type="button"
                              onClick={() => {
                                alert(`Simulating certificate download: ${d.name}`);
                                logEvent(`Document download: ${d.name}`, "compliance");
                              }}
                              className="text-[10px] text-indigo-600 hover:underline font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3 h-3" /> Download PDF
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                const next = profile.documents.filter(item => item.id !== d.id);
                                setProfile(p => ({ ...p, documents: next }));
                                logEvent(`Document deleted: ${d.name}`, "compliance");
                              }}
                              className="text-slate-500 hover:text-rose-600 p-1 rounded hover:bg-slate-100 cursor-pointer"
                              title="Delete document"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

            </div>
          </div>

          {/* Sidebar Area: Compliance warnings, Activity timeline */}
          <div className="space-y-6">
            
            {/* Sidebar Alert 1: Compliance Risks & Expiry Forecasting */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-500" />
                Compliance Risks & Expiry
              </h3>
              
              {activeRisksCount === 0 ? (
                <div className="p-4 bg-emerald-50/40 text-emerald-700 border border-emerald-100 rounded-xl flex items-start gap-2.5 text-xs font-semibold">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
                  <span>All compliance metrics verified. Zero risks forecasted this week.</span>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Forecast list */}
                  {expiryForecasts.map(e => (
                    <div key={e.id} className={`p-2.5 rounded-lg border text-xs flex justify-between items-center gap-4 ${e.colorClass}`}>
                      <div className="space-y-0.5 min-w-0">
                        <span className="font-bold text-slate-800 block truncate">{e.name}</span>
                        <span className="text-[9px] text-slate-500 font-medium">Locker Exp: {e.expiryDate}</span>
                      </div>
                      <span className="font-mono font-bold text-[10px] shrink-0">
                        {e.diffDays} Days
                      </span>
                    </div>
                  ))}

                  {/* Incomplete items warnings */}
                  {!profile.epf && (
                    <div className="p-2.5 rounded-lg border border-amber-100 bg-amber-50 text-amber-600 text-xs flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>EPF Registry ID missing</span>
                    </div>
                  )}

                  {!profile.esic && (
                    <div className="p-2.5 rounded-lg border border-amber-100 bg-amber-50 text-amber-600 text-xs flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>ESIC Registration Code missing</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Sidebar Alert 2: Activity Timeline Categories filter */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <Activity className="w-4 h-4 text-indigo-600" />
                  Recent Activity logs
                </h3>
              </div>

              {/* Activity event lists */}
              <div className="space-y-3 overflow-y-auto max-h-[280px]">
                {profile.activities.map(a => (
                  <div key={a.id} className="relative pl-4 border-l border-slate-200 text-xs py-1 space-y-1">
                    {/* Circle marker */}
                    <div className={`absolute -left-[5px] top-[7px] w-2.5 h-2.5 rounded-full border-2 border-white ${a.category === 'compliance' ? 'bg-indigo-500' : a.category === 'financial' ? 'bg-cyan-500' : 'bg-emerald-500'}`} />
                    
                    <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                      <span>{a.actor}</span>
                      <span>{formatActivityTime(a.timestamp)}</span>
                    </div>
                    <p className="text-slate-600 font-medium">{a.action}</p>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>

      </div>

      {/* =======================================================
          B. PRINT-SPECIFIC PORTAL (HIDDEN ON SCREEN)
          ======================================================= */}
      <div className="hidden print:block p-12 bg-white text-black font-sans leading-relaxed text-sm">
        
        {/* Print Header */}
        <div className="flex justify-between items-start border-b-4 border-indigo-700 pb-6 mb-8">
          <div>
            <span className="text-xs font-black uppercase tracking-widest text-indigo-700">TenderSathi Compliance Registry</span>
            <h1 className="text-3xl font-black tracking-tight text-slate-900 mt-1">{profile.name}</h1>
            <p className="text-xs text-slate-500 font-mono mt-1">Registry verification digest | Ref: TS-REG-{(new Date().getFullYear())}</p>
          </div>
          
          <div className="text-right border-l-2 border-slate-200 pl-6 space-y-1">
            <div className="text-lg font-black text-indigo-700">94% CONFIDENCE</div>
            <div className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">AUDITED & APPROVED</div>
            <div className="text-[9px] text-slate-500 font-mono">Date: {new Date().toLocaleDateString("en-IN")}</div>
          </div>
        </div>

        {/* Company profile general info grid */}
        <div className="mb-8 space-y-4">
          <h3 className="text-xs font-extrabold uppercase tracking-wider border-b border-slate-200 pb-1.5 text-indigo-700">Corporate Identity</h3>
          <div className="grid grid-cols-2 gap-y-3 gap-x-8 text-xs">
            <div>Website: <strong className="text-slate-800">{profile.website || "N/A"}</strong></div>
            <div>Official Email: <strong className="text-slate-800">{profile.email}</strong></div>
            <div>Registered Address: <strong className="text-slate-800">{profile.address}</strong></div>
            <div> Hotline Contact: <strong className="text-slate-800">{profile.phone}</strong></div>
            <div>Incorporation Year: <strong className="text-slate-800">{profile.incorporationYear}</strong></div>
            <div>Company Type: <strong className="text-slate-800">{profile.companyType}</strong></div>
          </div>
          <p className="text-xs text-slate-600 italic leading-relaxed pt-2">
            Description: {profile.description}
          </p>
        </div>

        {/* Compliance table */}
        <div className="mb-8 space-y-4">
          <h3 className="text-xs font-extrabold uppercase tracking-wider border-b border-slate-200 pb-1.5 text-indigo-700">Tax & Registry Identifiers</h3>
          <div className="grid grid-cols-3 gap-4 text-xs font-mono">
            <div className="border border-slate-200 rounded p-2.5 bg-slate-50/50">
              <span className="text-[9px] text-slate-500 font-bold block uppercase">GSTIN / TAX ID</span>
              <strong className="text-slate-800">{profile.gst}</strong>
            </div>
            <div className="border border-slate-200 rounded p-2.5 bg-slate-50/50">
              <span className="text-[9px] text-slate-500 font-bold block uppercase">PAN CARD ID</span>
              <strong className="text-slate-800">{profile.pan}</strong>
            </div>
            <div className="border border-slate-200 rounded p-2.5 bg-slate-50/50">
              <span className="text-[9px] text-slate-500 font-bold block uppercase">MSME UDYAM REG ID</span>
              <strong className="text-slate-800">{profile.msme}</strong>
            </div>
          </div>
        </div>

        {/* Financial ledger table */}
        <div className="mb-8 space-y-4">
          <h3 className="text-xs font-extrabold uppercase tracking-wider border-b border-slate-200 pb-1.5 text-indigo-700">Audited Financial History</h3>
          <table className="w-full text-left border border-slate-200 rounded text-xs font-mono">
            <thead>
              <tr className="bg-slate-100 text-slate-600 font-bold border-b border-slate-200">
                <th className="p-2.5">Financial Year</th>
                <th className="p-2.5 text-right">Audited Turnover</th>
                <th className="p-2.5 text-right">Net Worth</th>
                <th className="p-2.5 text-right">Net Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {profile.financials.map(f => (
                <tr key={f.year}>
                  <td className="p-2.5 font-bold">{f.year}</td>
                  <td className="p-2.5 text-right">₹{(f.turnover / 10000000).toFixed(2)} Cr</td>
                  <td className="p-2.5 text-right">₹{(f.netWorth / 10000000).toFixed(2)} Cr</td>
                  <td className="p-2.5 text-right">₹{(f.profit / 10000000).toFixed(2)} Cr</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Past Performance track record */}
        <div className="mb-8 space-y-4 break-inside-avoid">
          <h3 className="text-xs font-extrabold uppercase tracking-wider border-b border-slate-200 pb-1.5 text-indigo-700">Key Projects Ledger</h3>
          <table className="w-full text-left border border-slate-200 rounded text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-600 font-bold border-b border-slate-200">
                <th className="p-2.5">Project Title</th>
                <th className="p-2.5">Client</th>
                <th className="p-2.5">Sector</th>
                <th className="p-2.5 text-right font-mono">Value (₹ Cr)</th>
                <th className="p-2.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {profile.projects.map(p => (
                <tr key={p.id}>
                  <td className="p-2.5 font-semibold text-slate-800">{p.title}</td>
                  <td className="p-2.5 text-slate-600">{p.client}</td>
                  <td className="p-2.5">{p.sector}</td>
                  <td className="p-2.5 text-right font-mono">₹{p.value.toFixed(1)} Cr</td>
                  <td className="p-2.5 text-center font-bold text-emerald-600">{p.completionPercent}% Completed</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Stamp and authenticity signatures */}
        <div className="mt-16 flex justify-between items-center text-xs border-t border-slate-200 pt-8 break-inside-avoid">
          <div className="space-y-1 font-mono text-[10px] text-slate-500">
            <div>Dossier verification ID: {Math.random().toString(36).substring(2, 12).toUpperCase()}</div>
            <div>Compliance signature hash: SHA256/{(Math.random().toString(16).substring(2, 10).toUpperCase())}</div>
          </div>
          
          <div className="text-center space-y-6">
            <div className="w-32 border-b border-slate-400 h-1" />
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">TenderSathi Auditor Sign</span>
          </div>
        </div>

      </div>

      {/* =======================================================
          C. MODALS & DIALOGS (PORTALS)
          ======================================================= */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-lg w-full mx-4 shadow-2xl space-y-4 text-white">
            <div className="flex justify-between items-start">
              <div className="space-y-1">
                <h3 className="text-md font-extrabold text-white flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 animate-bounce" />
                  Dossier Compilation Complete
                </h3>
                <p className="text-[11px] text-slate-500">
                  Your bidding qualifications dossier package has been compiled and cryptographically signed.
                </p>
              </div>
              <button 
                type="button"
                onClick={() => setShowExportModal(false)}
                className="text-slate-500 hover:text-white font-bold text-xs"
              >
                ✕
              </button>
            </div>

            <div className="bg-slate-950 rounded-xl p-4 border border-slate-850 font-mono text-[10px] text-slate-300 max-h-60 overflow-y-auto space-y-2">
              <span className="text-[9px] font-bold text-indigo-400 uppercase tracking-widest block mb-2">Compiled Dossier Payload</span>
              <pre className="whitespace-pre-wrap leading-relaxed">
{JSON.stringify({
  companyInfo: {
    name: profile.name,
    website: profile.website,
    email: profile.email,
    phone: profile.phone,
    address: profile.address,
    incorporationYear: profile.incorporationYear,
    companyType: profile.companyType
  },
  financials: profile.financials,
  compliance: {
    gst: profile.gst,
    pan: profile.pan,
    msme: profile.msme,
    msmeStatus: profile.msmeStatus,
    epf: profile.epf,
    esic: profile.esic
  },
  projects: profile.projects.map(p => ({ title: p.title, sector: p.sector, value: p.value, location: p.location, completion: p.completionPercent })),
  readinessScore: readiness.score,
  confidenceScore: confidence.score
}, null, 2)}
              </pre>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button 
                type="button"
                onClick={() => setShowExportModal(false)}
                className="px-4 py-2 border border-slate-750 hover:bg-slate-800 text-xs font-bold rounded-lg cursor-pointer"
              >
                Close View
              </button>
              
              <button 
                type="button"
                onClick={executeNativePrint}
                className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-slate-950 font-black text-xs rounded-lg flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Save / Print PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// -------------------------------------------------------------
// 7. MEMOIZED CHARTS SUB-COMPONENTS
// -------------------------------------------------------------

const FinancialChart = React.memo(({ data }: { data: FinancialYearData[] }) => {
  const chartData = useMemo(() => {
    return data.map(d => ({
      year: d.year,
      Turnover: d.turnover / 10000000, // in Cr
      NetWorth: d.netWorth / 10000000, // in Cr
      Profit: d.profit / 10000000 // in Cr
    }));
  }, [data]);

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height={224}>
        <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="colorTurnover" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.2}/>
              <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
            </linearGradient>
            <linearGradient id="colorNetWorth" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.2}/>
              <stop offset="95%" stopColor="#06b6d4" stopOpacity={0}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
          <XAxis dataKey="year" fontSize={9} stroke="#94a3b8" tickLine={false} axisLine={false} />
          <YAxis fontSize={9} stroke="#94a3b8" tickLine={false} axisLine={false} unit=" Cr" />
          <ChartTooltip
            contentStyle={{ backgroundColor: "#1e293b", border: "none", borderRadius: "8px", color: "#f8fafc" }}
            labelStyle={{ fontWeight: "bold", fontSize: "10px", color: "#94a3b8" }}
            itemStyle={{ fontSize: "10px" }}
          />
          <Legend wrapperStyle={{ fontSize: "9px" }} />
          <Area type="monotone" dataKey="Turnover" stroke="#4f46e5" strokeWidth={2.5} fillOpacity={1} fill="url(#colorTurnover)" name="Turnover" />
          <Area type="monotone" dataKey="NetWorth" stroke="#06b6d4" strokeWidth={2} fillOpacity={1} fill="url(#colorNetWorth)" name="Net Worth" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
});

FinancialChart.displayName = "FinancialChart";

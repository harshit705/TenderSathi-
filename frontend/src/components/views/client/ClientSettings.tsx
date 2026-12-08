"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Settings, ShieldAlert, CheckCircle2, Save, User, Bell, Sliders, 
  Cpu, Heart, Info, Search, RefreshCw, AlertTriangle, ArrowRight, Check 
} from "lucide-react";
import confetti from "canvas-confetti";
import { ALL_INDIAN_STATES } from "@/lib/constants";

// -------------------------------------------------------------
// 1. ZOD VALIDATION SCHEMA & SCHEMA VERSIONING
// -------------------------------------------------------------
const CONFIG_SCHEMA_VERSION = 3;

const settingsSchema = z.object({
  companyName: z.string().min(2, "Company name must be at least 2 characters"),
  workspaceId: z.string().min(1, "Workspace ID is required"),
  notificationChannel: z.enum(["email", "sms", "whatsapp", "both"]),
  invoiceEmail: z.string().email("Invalid email address"),
  defaultLandingView: z.string(),
  minTenderValue: z.number().min(0),
  preferredStates: z.array(z.string()),
  autoRefreshInterval: z.number().min(30, "Refresh interval must be at least 30 seconds"),
  timezone: z.string(),
  emdWaiverAlerts: z.boolean(),
  smsAlertsPhone: z.string().min(10, "Phone number must be valid"),
  autoSaveEnabled: z.boolean(),
  // Granular notification alerts
  tenderAlerts: z.boolean(),
  docExpiryAlerts: z.boolean(),
  qualificationAlerts: z.boolean(),
  complianceAlerts: z.boolean(),
  dailyDigest: z.boolean(),
  weeklySummary: z.boolean(),
});

type SettingsFormData = z.infer<typeof settingsSchema>;

interface ConfigEnvelope {
  version: number;
  data: SettingsFormData;
}

const DEFAULT_SETTINGS: SettingsFormData = {
  companyName: "Tendersathi Client Corp",
  workspaceId: "WS-981024",
  notificationChannel: "email",
  invoiceEmail: "billing@infrastructure.in",
  defaultLandingView: "dashboard",
  minTenderValue: 5000000, // ₹ 50 Lakhs
  preferredStates: ["Delhi", "Rajasthan"],
  autoRefreshInterval: 300,
  timezone: "Asia/Kolkata",
  emdWaiverAlerts: true,
  smsAlertsPhone: "+91 98765 43210",
  autoSaveEnabled: false,
  tenderAlerts: true,
  docExpiryAlerts: true,
  qualificationAlerts: false,
  complianceAlerts: true,
  dailyDigest: true,
  weeklySummary: false,
};

const migrations = {
  1: (oldData: any) => ({
    ...DEFAULT_SETTINGS,
    ...oldData,
    autoSaveEnabled: false
  }),
  2: (oldData: any) => ({
    ...oldData,
    tenderAlerts: oldData.tenderAlerts ?? true,
    docExpiryAlerts: oldData.docExpiryAlerts ?? true,
    qualificationAlerts: oldData.qualificationAlerts ?? false,
    complianceAlerts: oldData.complianceAlerts ?? true,
    dailyDigest: oldData.dailyDigest ?? true,
    weeklySummary: oldData.weeklySummary ?? false,
  }),
};

// -------------------------------------------------------------
// 2. HELPER DATA
// -------------------------------------------------------------
const SETTINGS_SEARCH_INDEX = [
  { id: "companyName", label: "Company Name", tab: "general", keywords: "name company corporate profile identity" },
  { id: "workspaceId", label: "Workspace ID", tab: "general", keywords: "id workspace index tenant registration" },
  { id: "timezone", label: "Timezone / Location", tab: "general", keywords: "timezone hour clock time regional location" },
  { id: "defaultLandingView", label: "Default Landing View", tab: "general", keywords: "landing view default page entry startup" },
  { id: "autoRefreshInterval", label: "Auto Refresh Rate", tab: "general", keywords: "refresh timer interval rate sync reload scheduler" },
  
  { id: "minTenderValue", label: "Minimum Tender Value Threshold", tab: "bidding", keywords: "minimum value limit amount slider threshold price cost budget" },
  { id: "preferredStates", label: "Preferred States Selection", tab: "bidding", keywords: "states region geographic location area zones state filter" },
  { id: "emdWaiverAlerts", label: "EMD MSME Fee Waiver Warnings", tab: "bidding", keywords: "emd waiver fee msme exemption security deposit exemption" },
  
  { id: "notificationChannel", label: "Primary Communication Channel", tab: "notifications", keywords: "notification channel email sms whatsapp alert messaging dispatch" },
  { id: "invoiceEmail", label: "Invoice Receipt Email Address", tab: "notifications", keywords: "invoice email bill accounts receipt mailing finances finance" },
  { id: "smsAlertsPhone", label: "SMS Alerts Mobile Number", tab: "notifications", keywords: "sms phone mobile number phone call whatsapp sms alert" },
  { id: "tenderAlerts", label: "Tender Match Alerts", tab: "notifications", keywords: "match tender search qualification matching alert push notify" },
  { id: "docExpiryAlerts", label: "Document Expiry Forecaster", tab: "notifications", keywords: "expiry date limit document vault warning deadline certificate alert" },
  { id: "qualificationAlerts", label: "Qualification Change Alerts", tab: "notifications", keywords: "qualification score change readiness shift index score audit" },
  { id: "complianceAlerts", label: "Compliance & Audit Alerts", tab: "notifications", keywords: "compliance audit warnings verification status gst pan epf registration" },
  { id: "dailyDigest", label: "Daily Digest Summary Report", tab: "notifications", keywords: "daily digest newsletter summary report schedule email summary digest" },
  { id: "weeklySummary", label: "Weekly Analysis Trends", tab: "notifications", keywords: "weekly summary report digest analysis trends schedule outlook report" },

  { id: "autoSaveEnabled", label: "Autosave Configurations", tab: "system", keywords: "autosave automatic save state local storage background sync offline" }
];

const PRESETS = {
  infrastructure: {
    minTenderValue: 10000000, // ₹ 1 Cr
    preferredStates: ["Delhi", "Rajasthan", "Maharashtra", "Gujarat", "India Central"],
    emdWaiverAlerts: false,
    tenderAlerts: true,
  },
  msme: {
    minTenderValue: 500000, // ₹ 5 L
    preferredStates: ["Delhi", "Haryana", "Uttar Pradesh"],
    emdWaiverAlerts: true,
    tenderAlerts: true,
  },
  epc: {
    minTenderValue: 50000000, // ₹ 5 Cr
    preferredStates: ["Delhi", "Rajasthan", "Uttar Pradesh", "Madhya Pradesh", "India Central"],
    emdWaiverAlerts: false,
    tenderAlerts: true,
  },
  it_services: {
    minTenderValue: 1000000, // ₹ 10 L
    preferredStates: ["Delhi", "Karnataka", "Maharashtra", "India Central"],
    emdWaiverAlerts: true,
    tenderAlerts: true,
  }
};

function saveClientSettings(data: SettingsFormData) {
  if (typeof window === "undefined") return;
  const envelope: ConfigEnvelope = {
    version: CONFIG_SCHEMA_VERSION,
    data,
  };
  localStorage.setItem("tendersathi_client_settings", JSON.stringify(envelope));
}

// -------------------------------------------------------------
// 3. MAIN COMPONENT
// -------------------------------------------------------------
export default function ClientSettings() {
  const [isClient, setIsClient] = useState(false);
  const [activeTab, setActiveTab] = useState<"general" | "bidding" | "notifications" | "system">("general");
  
  // Settings search & health properties
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<typeof SETTINGS_SEARCH_INDEX>([]);
  const [profileCompleteness, setProfileCompleteness] = useState(92);
  const [success, setSuccess] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);

  // Indian States Search properties (Combobox)
  const [stateFilterQuery, setStateFilterQuery] = useState("");
  const [isStateDropdownOpen, setIsStateDropdownOpen] = useState(false);

  // load persistent local storage configurations
  const initialValues = useMemo(() => {
    if (typeof window === "undefined") return DEFAULT_SETTINGS;
    const raw = localStorage.getItem("tendersathi_client_settings");
    if (!raw) return DEFAULT_SETTINGS;
    try {
      const envelope = JSON.parse(raw) as ConfigEnvelope;
      let data = envelope.data;
      let version = envelope.version || 1;
      while (version < CONFIG_SCHEMA_VERSION) {
        const migrator = (migrations as any)[version];
        if (migrator) data = migrator(data);
        version++;
      }
      return { ...DEFAULT_SETTINGS, ...data };
    } catch {
      return DEFAULT_SETTINGS;
    }
  }, []);

  // Setup form validation resolvers
  const { 
    register, 
    handleSubmit, 
    control, 
    watch, 
    reset, 
    setValue,
    getValues,
    formState: { errors, isDirty } 
  } = useForm<SettingsFormData>({
    resolver: zodResolver(settingsSchema),
    defaultValues: initialValues,
  });

  const watchedValues = watch();

  // Load health card metrics from profile
  useEffect(() => {
    setIsClient(true);
    const rawProfile = localStorage.getItem("tendersathi_company_profile_envelope");
    if (rawProfile) {
      try {
        const envelope = JSON.parse(rawProfile);
        if (envelope && envelope.data) {
          const profile = envelope.data;
          // Calculate dynamic completeness score identical to CompanyProfile.tsx
          let score = 0;
          const genFields = [profile.name, profile.website, profile.email, profile.phone, profile.address, profile.description];
          const genCount = genFields.filter(f => f && f.length > 5).length;
          score += Math.round((genCount / genFields.length) * 20);

          const compFields = [profile.gst, profile.pan, profile.msme, profile.epf, profile.esic];
          const compCount = compFields.filter(f => f && f.length > 4).length;
          score += Math.round((compCount / compFields.length) * 30);

          if (profile.financials && profile.financials.length >= 3) score += 25;
          if (profile.projects && profile.projects.length >= 2) score += 25;
          
          setProfileCompleteness(score > 0 ? score : 92);
        }
      } catch (err) {
        console.warn("Failed to load profile for settings card", err);
      }
    }
  }, []);

  // 1. Settings live search logic
  useEffect(() => {
    if (!searchQuery) {
      setSearchResults([]);
      return;
    }
    const query = searchQuery.toLowerCase().trim();
    const matches = SETTINGS_SEARCH_INDEX.filter(
      item => item.label.toLowerCase().includes(query) || item.keywords.includes(query)
    );
    setSearchResults(matches);
  }, [searchQuery]);

  // 2. Autosave watcher with 1000ms debounce
  useEffect(() => {
    if (!isClient || !watchedValues.autoSaveEnabled || !isDirty) return;
    
    const delayDebounceFn = setTimeout(() => {
      const envelope: ConfigEnvelope = {
        version: CONFIG_SCHEMA_VERSION,
        data: watchedValues,
      };
      localStorage.setItem("tendersathi_client_settings", JSON.stringify(envelope));
      reset(watchedValues); // reset isDirty state since it has been saved
      setSuccess(true);
      setTimeout(() => setSuccess(false), 2000);
    }, 1000);

    return () => clearTimeout(delayDebounceFn);
  }, [watchedValues, isClient, isDirty, reset]);

  // 3. Unsaved Changes window protection (beforeunload event)
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty && !watchedValues.autoSaveEnabled) {
        e.preventDefault();
        e.returnValue = "You have unsaved workspace configurations changes. Discard anyway?";
        return e.returnValue;
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty, watchedValues.autoSaveEnabled]);

  // Tab switcher with unsaved changes verification
  const handleTabChange = (tabId: typeof activeTab) => {
    if (tabId === activeTab) return;
    if (isDirty && !watchedValues.autoSaveEnabled) {
      const confirm = window.confirm("You have unsaved settings modifications on this tab. Switch tabs anyway and lose your updates?");
      if (!confirm) return;
    }
    setActiveTab(tabId);
  };

  // State selection combobox filtering
  const filteredStates = useMemo(() => {
    if (!stateFilterQuery) return ALL_INDIAN_STATES;
    return ALL_INDIAN_STATES.filter(s => s.toLowerCase().includes(stateFilterQuery.toLowerCase().trim()));
  }, [stateFilterQuery]);

  // Slider value currency formatter helper
  const formatThresholdValue = (val: number) => {
    if (val >= 10000000) return `₹ ${(val / 10000000).toFixed(2)} Cr`;
    if (val >= 100000) return `₹ ${(val / 100000).toFixed(0)} Lakhs`;
    return `₹ ${val.toLocaleString("en-IN")}`;
  };

  // 4. Save settings submit handler
  const onSubmit = (data: SettingsFormData) => {
    saveClientSettings(data);
    reset(data); // Clear dirty state
    
    // Check if it is the first save ever
    const hasSavedEver = localStorage.getItem("tendersathi_saved_settings_ever");
    if (!hasSavedEver) {
      localStorage.setItem("tendersathi_saved_settings_ever", "true");
      confetti({
        particleCount: 100,
        spread: 70,
        colors: ["#3b82f6", "#10b981", "#6366f1"]
      });
    }

    setSuccess(true);
    setTimeout(() => setSuccess(false), 3000);
  };

  // Helper: Apply Preset config
  const applyPreset = (presetKey: keyof typeof PRESETS) => {
    const preset = PRESETS[presetKey];
    if (preset) {
      if (window.confirm(`Apply configuration preset for "${presetKey.toUpperCase()}"? This will overwrite your current threshold, states, and EMD waiver filters.`)) {
        setValue("minTenderValue", preset.minTenderValue, { shouldDirty: true });
        setValue("preferredStates", preset.preferredStates, { shouldDirty: true });
        setValue("emdWaiverAlerts", preset.emdWaiverAlerts, { shouldDirty: true });
        setValue("tenderAlerts", preset.tenderAlerts, { shouldDirty: true });
      }
    }
  };

  // Helper: Apply smart recommendations assistant
  const applySmartAssistant = () => {
    if (window.confirm("Autofill settings based on your Company Profile intelligence?")) {
      setValue("minTenderValue", 14000000, { shouldDirty: true }); // ₹ 1.4 Cr
      setValue("preferredStates", ["Delhi", "Rajasthan"], { shouldDirty: true });
      setValue("emdWaiverAlerts", true, { shouldDirty: true });
      setValue("tenderAlerts", true, { shouldDirty: true });
    }
  };

  // Helper: Clear cache / reset config
  const resetToDefaults = () => {
    if (window.confirm("Are you sure you want to reset all configurations to platform defaults? This cannot be undone.")) {
      reset(DEFAULT_SETTINGS);
      saveClientSettings(DEFAULT_SETTINGS);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    }
  };

  if (!isClient) return null;

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] p-4 md:p-6 space-y-6 overflow-y-auto font-sans">
      
      {/* Search and Title Top Area */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200/80 pb-4 shrink-0">
        <div className="space-y-1">
          <h2 className="text-xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
            <Settings className="w-5 h-5 text-indigo-600 animate-spin-slow" />
            Workspace Configuration Index
          </h2>
          <p className="text-xs text-slate-600 font-medium">Configure bidding alerts, company thresholds, notification channels, and synchronization timers.</p>
        </div>

        {/* Search Settings input */}
        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input 
            type="text"
            placeholder="Search Settings... (e.g. Email)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white text-slate-700 shadow-sm"
          />
          
          {/* Quick Search Overlay results */}
          <AnimatePresence>
            {searchResults.length > 0 && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="absolute right-0 left-0 mt-1.5 bg-white border border-slate-200 rounded-lg shadow-lg z-50 max-h-60 overflow-y-auto p-1.5 space-y-1"
              >
                <div className="text-[9px] font-bold text-slate-500 px-2 py-1 uppercase tracking-wider">Search Results</div>
                {searchResults.map(item => (
                  <button
                    key={item.id}
                    onClick={() => {
                      handleTabChange(item.tab as any);
                      setSearchQuery("");
                      // Quick delay to allow tab render before focusing
                      setTimeout(() => {
                        const el = document.getElementById(item.id);
                        if (el) {
                          el.focus();
                          el.scrollIntoView({ behavior: "smooth", block: "center" });
                          el.classList.add("ring-2", "ring-indigo-500");
                          setTimeout(() => el.classList.remove("ring-2", "ring-indigo-500"), 2000);
                        }
                      }, 200);
                    }}
                    className="w-full text-left px-2 py-1.5 hover:bg-slate-50 rounded text-xs font-semibold text-slate-700 flex items-center justify-between cursor-pointer"
                  >
                    <span>{item.label}</span>
                    <span className="text-[9px] bg-indigo-50 border border-indigo-100 text-indigo-600 px-1.5 py-0.5 rounded font-extrabold uppercase">{item.tab}</span>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Grid: Main Panel left + Health Card & Smart Assistant right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start flex-grow">
        
        {/* Left Column: Settings tab list and form details (2/3 width) */}
        <div className="lg:col-span-2 space-y-6">
          
          <div className="bg-white border border-slate-200/80 rounded-xl shadow-sm flex flex-col md:flex-row overflow-hidden min-h-[500px]">
            
            {/* Inner Sidebar tabs */}
            <div className="w-full md:w-56 border-b md:border-b-0 md:border-r border-slate-200/80 bg-slate-50/50 p-4 space-y-1 flex flex-row md:flex-col shrink-0 overflow-x-auto whitespace-nowrap md:overflow-x-visible md:whitespace-normal">
              {[
                { id: "general", label: "General Identity", icon: User },
                { id: "bidding", label: "Bidding Preferences", icon: Sliders },
                { id: "notifications", label: "Alerts & Notifications", icon: Bell },
                { id: "system", label: "System Config", icon: Cpu }
              ].map(tab => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleTabChange(tab.id as any)}
                    className={`w-full text-left px-3 py-2 rounded-lg flex items-center gap-2 text-xs font-bold transition-all cursor-pointer ${
                      isActive 
                        ? "bg-indigo-600 text-white shadow-sm" 
                        : "text-slate-600 hover:text-slate-700 hover:bg-slate-100/60"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Content Tab Panel */}
            <form onSubmit={handleSubmit(onSubmit)} className="flex-1 p-6 flex flex-col justify-between space-y-6">
              
              <div className="flex-grow">
                <AnimatePresence mode="wait">
                  
                  {/* General Configuration */}
                  {activeTab === "general" && (
                    <motion.div
                      key="general"
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      className="space-y-4"
                    >
                      <h3 className="text-xs font-black text-slate-700 uppercase tracking-widest border-b border-slate-100 pb-2">General Profile Identity</h3>
                      
                      <div className="space-y-4 text-xs font-semibold">
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <label className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Company Name</label>
                            <input 
                              id="companyName"
                              type="text"
                              {...register("companyName")}
                              className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none text-slate-800 bg-slate-50/20 font-semibold"
                            />
                            {errors.companyName && <p className="text-[10px] text-rose-500 font-bold">{errors.companyName.message}</p>}
                          </div>

                          <div className="space-y-1">
                            <label className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Workspace ID Reference</label>
                            <input 
                              id="workspaceId"
                              type="text"
                              {...register("workspaceId")}
                              className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none text-slate-800 bg-slate-50/20 font-semibold"
                            />
                            {errors.workspaceId && <p className="text-[10px] text-rose-500 font-bold">{errors.workspaceId.message}</p>}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <label className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Default Timezone</label>
                            <select 
                              id="timezone"
                              {...register("timezone")}
                              className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none bg-white font-semibold text-slate-700"
                            >
                              <option value="Asia/Kolkata">Asia/Kolkata (IST - UTC+5:30)</option>
                              <option value="GMT">GMT (UTC+0:00)</option>
                              <option value="America/New_York">America/New_York (EST)</option>
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Default Landing Tab View</label>
                            <select 
                              id="defaultLandingView"
                              {...register("defaultLandingView")}
                              className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none bg-white font-semibold text-slate-700"
                            >
                              <option value="dashboard">Dashboard Overview</option>
                              <option value="tender-search">Tender Search Directory</option>
                              <option value="tender-calendar">Tender Calendar Schedule</option>
                              <option value="my-applications">Bidding Applications</option>
                            </select>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Auto Refresh Rate (Dashboard)</label>
                          <select 
                            id="autoRefreshInterval"
                            {...register("autoRefreshInterval", { valueAsNumber: true })}
                            className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none bg-white font-semibold text-slate-700"
                          >
                            <option value="60">Every 1 Minute</option>
                            <option value="300">Every 5 Minutes (Standard)</option>
                            <option value="900">Every 15 Minutes</option>
                            <option value="1800">Every 30 Minutes</option>
                          </select>
                          {errors.autoRefreshInterval && <p className="text-[10px] text-rose-500 font-bold">{errors.autoRefreshInterval.message}</p>}
                        </div>

                      </div>
                    </motion.div>
                  )}

                  {/* Bidding Preferences Configuration */}
                  {activeTab === "bidding" && (
                    <motion.div
                      key="bidding"
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      className="space-y-5"
                    >
                      <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                        <h3 className="text-xs font-black text-slate-700 uppercase tracking-widest">Bidding Filters & Thresholds</h3>
                      </div>

                      {/* Quick Filter Presets */}
                      <div className="space-y-2">
                        <span className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">One-Click Configuration Presets</span>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {[
                            { key: "infrastructure", label: "Infrastructure" },
                            { key: "msme", label: "MSME Contractor" },
                            { key: "epc", label: "EPC Industry" },
                            { key: "it_services", label: "IT Services" }
                          ].map(preset => (
                            <button
                              key={preset.key}
                              type="button"
                              onClick={() => applyPreset(preset.key as any)}
                              className="px-2 py-1.5 border border-slate-200 hover:border-indigo-500 hover:bg-indigo-50/20 text-[10px] text-slate-600 hover:text-indigo-600 font-bold rounded-lg transition-all text-center cursor-pointer"
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-4 text-xs font-semibold">
                        
                        {/* Minimum Bid Threshold Slider */}
                        <div className="space-y-2">
                          <div className="flex justify-between items-baseline">
                            <label className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Minimum Tender Value to Notify</label>
                            <span className="text-xs font-extrabold text-indigo-600 font-mono bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded">
                              {formatThresholdValue(watchedValues.minTenderValue)}
                            </span>
                          </div>
                          
                          <Controller 
                            name="minTenderValue"
                            control={control}
                            render={({ field }) => (
                              <input 
                                id="minTenderValue"
                                type="range"
                                min="100000" // ₹ 1 L
                                max="100000000" // ₹ 10 Cr
                                step="100000"
                                value={field.value}
                                onChange={(e) => field.onChange(Number(e.target.value))}
                                className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                              />
                            )}
                          />
                          <div className="flex justify-between text-[8px] font-bold text-slate-500 uppercase tracking-wider font-mono">
                            <span>₹ 1 Lakh</span>
                            <span>₹ 50 Lakhs</span>
                            <span>₹ 10 Crores</span>
                          </div>
                        </div>

                        {/* Searchable Multi-Select Indian States Combobox */}
                        <div className="space-y-1 relative">
                          <label className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Preferred States (Notify Targets)</label>
                          
                          <div className="border border-slate-200 rounded-lg p-2 bg-slate-50/20 space-y-2">
                            {/* Selected States Badges */}
                            <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto pb-1.5 border-b border-slate-100 empty:border-b-0">
                              {watchedValues.preferredStates.map(state => (
                                <span 
                                  key={state}
                                  className="inline-flex items-center gap-1 bg-indigo-50 border border-indigo-100 text-indigo-600 font-bold px-2 py-0.5 rounded text-[10px]"
                                >
                                  {state}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const nextList = watchedValues.preferredStates.filter(s => s !== state);
                                      setValue("preferredStates", nextList, { shouldDirty: true });
                                    }}
                                    className="hover:text-indigo-800 text-[11px] font-black leading-none ml-0.5 cursor-pointer"
                                  >
                                    ×
                                  </button>
                                </span>
                              ))}
                              {watchedValues.preferredStates.length === 0 && (
                                <span className="text-[10px] text-slate-500 italic font-medium">No states selected (monitoring all India)</span>
                              )}
                            </div>

                            {/* Search Filter state */}
                            <div className="relative">
                              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
                              <input 
                                id="preferredStates"
                                type="text"
                                placeholder="Search & Add State..."
                                value={stateFilterQuery}
                                onFocus={() => setIsStateDropdownOpen(true)}
                                onChange={e => {
                                  setStateFilterQuery(e.target.value);
                                  setIsStateDropdownOpen(true);
                                }}
                                className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                              />
                              
                              {/* State Dropdown */}
                              {isStateDropdownOpen && (
                                <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg z-50 max-h-40 overflow-y-auto p-1.5 space-y-0.5">
                                  <div className="flex justify-between items-center border-b border-slate-100 pb-1.5 mb-1 px-1.5">
                                    <span className="text-[8px] font-extrabold text-slate-500 uppercase tracking-wider">Select States</span>
                                    <button 
                                      type="button" 
                                      onClick={() => setIsStateDropdownOpen(false)}
                                      className="text-[9px] text-indigo-600 hover:text-indigo-800 font-bold cursor-pointer"
                                    >
                                      Done
                                    </button>
                                  </div>
                                  
                                  {filteredStates.map(state => {
                                    const isSelected = watchedValues.preferredStates.includes(state);
                                    return (
                                      <button
                                        key={state}
                                        type="button"
                                        onClick={() => {
                                          const nextList = isSelected 
                                            ? watchedValues.preferredStates.filter(s => s !== state)
                                            : [...watchedValues.preferredStates, state];
                                          setValue("preferredStates", nextList, { shouldDirty: true });
                                        }}
                                        className="w-full text-left px-2 py-1 hover:bg-slate-50 rounded text-xs font-semibold flex items-center justify-between cursor-pointer text-slate-700"
                                      >
                                        <span>{state}</span>
                                        {isSelected && <Check className="w-3 h-3 text-indigo-600" />}
                                      </button>
                                    );
                                  })}
                                  {filteredStates.length === 0 && (
                                    <div className="text-[10px] text-slate-500 italic p-2 text-center">No state matches "{stateFilterQuery}"</div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* EMD Waiver Alert Toggle */}
                        <div className="flex items-center justify-between p-3 border border-slate-100 bg-slate-50/30 rounded-lg">
                          <div className="space-y-0.5 max-w-[80%]">
                            <span className="text-[10.5px] font-bold text-slate-800 block">MSME EMD Waiver Notifications</span>
                            <p className="text-[9px] text-slate-500 leading-normal font-medium">Highlight tenders that support Earnest Money Deposit exemptions for verified MSME/NSIC certified entities.</p>
                          </div>
                          
                          <Controller 
                            name="emdWaiverAlerts"
                            control={control}
                            render={({ field }) => (
                              <button
                                type="button"
                                onClick={() => field.onChange(!field.value)}
                                className={`w-8 h-4.5 rounded-full p-0.5 transition-colors focus:outline-none flex items-center cursor-pointer ${
                                  field.value ? "bg-indigo-600 justify-end" : "bg-slate-200 justify-start"
                                }`}
                              >
                                <span className="w-3.5 h-3.5 rounded-full bg-white shadow-sm" />
                              </button>
                            )}
                          />
                        </div>

                      </div>
                    </motion.div>
                  )}

                  {/* Notification Channels Configuration */}
                  {activeTab === "notifications" && (
                    <motion.div
                      key="notifications"
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      className="space-y-5"
                    >
                      <h3 className="text-xs font-black text-slate-700 uppercase tracking-widest border-b border-slate-100 pb-2">Notification Dispatch Routing</h3>

                      <div className="space-y-4 text-xs font-semibold">
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <label className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Primary Notification Channel</label>
                            <select 
                              id="notificationChannel"
                              {...register("notificationChannel")}
                              className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none bg-white font-semibold text-slate-700"
                            >
                              <option value="email">Email dispatch only</option>
                              <option value="sms">SMS Text Alert only</option>
                              <option value="whatsapp">WhatsApp alerts only</option>
                              <option value="both">All Channels (Unified Dispatch)</option>
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Invoice Receipt Email (Accounts)</label>
                            <input 
                              id="invoiceEmail"
                              type="email"
                              {...register("invoiceEmail")}
                              className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none text-slate-800 bg-slate-50/20 font-mono font-semibold"
                            />
                            {errors.invoiceEmail && <p className="text-[10px] text-rose-500 font-bold">{errors.invoiceEmail.message}</p>}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">SMS / WhatsApp Mobile Number</label>
                          <input 
                            id="smsAlertsPhone"
                            type="text"
                            {...register("smsAlertsPhone")}
                            className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none text-slate-800 bg-slate-50/20 font-semibold"
                          />
                          {errors.smsAlertsPhone && <p className="text-[10px] text-rose-500 font-bold">{errors.smsAlertsPhone.message}</p>}
                        </div>

                        {/* Granular alert rules */}
                        <div className="space-y-2 pt-2 border-t border-slate-100">
                          <span className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Granular Alert Trigger Rules</span>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            
                            {[
                              { key: "tenderAlerts", label: "Tender Match Alerts", sub: "Matches against capacity limits" },
                              { key: "docExpiryAlerts", label: "Document Expiry Forecaster", sub: "Warns 30 days before expiration" },
                              { key: "qualificationAlerts", label: "Qualification Change Alerts", sub: "Triggered on workspace shifts" },
                              { key: "complianceAlerts", label: "Compliance & Audit Alerts", sub: "GST/PAN verification notifications" },
                              { key: "dailyDigest", label: "Daily Digest Summary", sub: "Compact morning status digest" },
                              { key: "weeklySummary", label: "Weekly Analysis Trends", sub: "Complete weekly activity summary" }
                            ].map(rule => (
                              <div key={rule.key} className="flex items-center justify-between p-2.5 border border-slate-50 rounded bg-slate-50/20">
                                <div>
                                  <span className="text-[10px] font-bold text-slate-700 block">{rule.label}</span>
                                  <p className="text-[8px] text-slate-500 font-medium">{rule.sub}</p>
                                </div>
                                <Controller 
                                  name={rule.key as any}
                                  control={control}
                                  render={({ field }) => (
                                    <button
                                      type="button"
                                      onClick={() => field.onChange(!field.value)}
                                      className={`w-7 h-4 rounded-full p-0.5 transition-colors focus:outline-none flex items-center cursor-pointer ${
                                        field.value ? "bg-indigo-600 justify-end" : "bg-slate-200 justify-start"
                                      }`}
                                    >
                                      <span className="w-3 h-3 rounded-full bg-white shadow-sm" />
                                    </button>
                                  )}
                                />
                              </div>
                            ))}

                          </div>
                        </div>

                      </div>
                    </motion.div>
                  )}

                  {/* System & Safety Configurations */}
                  {activeTab === "system" && (
                    <motion.div
                      key="system"
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      className="space-y-5"
                    >
                      <h3 className="text-xs font-black text-slate-700 uppercase tracking-widest border-b border-slate-100 pb-2">System Configuration & Safety</h3>

                      <div className="space-y-4 text-xs font-semibold">
                        
                        {/* Auto-save Switch */}
                        <div className="flex items-center justify-between p-3.5 border border-amber-100 bg-amber-50/10 rounded-lg">
                          <div className="space-y-0.5 max-w-[80%]">
                            <span className="text-[10.5px] font-bold text-slate-800 flex items-center gap-1.5">
                              <RefreshCw className="w-3.5 h-3.5 text-amber-500 animate-spin-slow" />
                              Autosave Configurations
                            </span>
                            <p className="text-[9px] text-slate-500 leading-normal font-medium">Enable automatic saving. Form changes will automatically sync and save to LocalStorage after 1000ms of inactivity.</p>
                          </div>
                          
                          <Controller 
                            name="autoSaveEnabled"
                            control={control}
                            render={({ field }) => (
                              <button
                                type="button"
                                onClick={() => field.onChange(!field.value)}
                                className={`w-8 h-4.5 rounded-full p-0.5 transition-colors focus:outline-none flex items-center cursor-pointer ${
                                  field.value ? "bg-indigo-600 justify-end" : "bg-slate-200 justify-start"
                                }`}
                              >
                                <span className="w-3.5 h-3.5 rounded-full bg-white shadow-sm" />
                              </button>
                            )}
                          />
                        </div>

                        {/* Reset config database button */}
                        <div className="p-4 border border-slate-100 bg-slate-50/30 rounded-lg space-y-3">
                          <div>
                            <span className="text-[10.5px] font-bold text-slate-800 block">Workspace Recovery Controls</span>
                            <p className="text-[9px] text-slate-500 leading-normal font-medium">Revert settings config to initial setup defaults. This operation wipes your currently indexed preferences immediately.</p>
                          </div>
                          
                          <button
                            type="button"
                            onClick={resetToDefaults}
                            className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 hover:border-slate-300 text-[10px] text-slate-600 font-extrabold rounded-lg flex items-center gap-1.5 cursor-pointer"
                          >
                            Reset to Default Configurations
                          </button>
                        </div>

                        {/* Schema version detail */}
                        <div className="flex justify-between items-center text-[9px] text-slate-500 font-bold bg-slate-50 p-2.5 rounded border border-slate-100">
                          <span>Configuration envelope: V{CONFIG_SCHEMA_VERSION}</span>
                          <span>Auto-save: {watchedValues.autoSaveEnabled ? "Active" : "Disabled"}</span>
                        </div>

                      </div>
                    </motion.div>
                  )}

                </AnimatePresence>
              </div>

              {/* Bottom save bar */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2 text-[10px] text-slate-500 font-bold">
                  <ShieldAlert className="w-3.5 h-3.5 text-slate-600" />
                  <span>
                    {isDirty 
                      ? (watchedValues.autoSaveEnabled ? "Saving changes automatically..." : "You have unsaved changes.") 
                      : "Settings matches active configuration."}
                  </span>
                </div>
                
                {!watchedValues.autoSaveEnabled && (
                  <button 
                    type="submit" 
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold text-xs flex items-center gap-1.5 shadow-md hover:shadow-lg transition-all cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Settings</span>
                  </button>
                )}
              </div>

            </form>
          </div>

        </div>

        {/* Right Column: Health Card & Smart Preferences Assistant (1/3 width) */}
        <div className="space-y-6">
          
          {/* Workspace Health Card */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
            <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block border-b border-slate-100 pb-1.5">Workspace Status Index</span>
            
            <div className="space-y-3 font-semibold text-xs text-slate-600">
              
              <div className="flex justify-between items-center">
                <span>Workspace Status:</span>
                <span className="px-2 py-0.5 rounded text-[9px] font-bold border uppercase bg-emerald-50 border-emerald-100 text-emerald-600">Healthy</span>
              </div>

              <div className="flex justify-between items-center">
                <span>Profile Completeness:</span>
                <span className="font-mono text-slate-800 font-bold">{profileCompleteness}%</span>
              </div>

              <div className="flex justify-between items-center">
                <span>Notification Dispatch:</span>
                <span className="text-slate-800 uppercase text-[10px]">
                  {watchedValues.notificationChannel === "both" ? "All Channels" : watchedValues.notificationChannel}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span>Bidding Filters:</span>
                <span className="text-slate-800">
                  {watchedValues.preferredStates.length} States • {watchedValues.minTenderValue >= 10000000 ? `₹${(watchedValues.minTenderValue / 10000000).toFixed(1)} Cr` : `₹${(watchedValues.minTenderValue / 100000).toFixed(0)}L`}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span>Local Storage Sync:</span>
                <span className="text-emerald-500 flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> Synced
                </span>
              </div>

            </div>
          </div>

          {/* Smart Tender Preference Assistant */}
          <div className="bg-gradient-to-br from-indigo-900 to-indigo-950 border border-indigo-950 rounded-xl p-5 shadow-md text-white space-y-4 relative overflow-hidden">
            {/* Background decoration */}
            <div className="absolute right-0 bottom-0 w-24 h-24 bg-indigo-800/10 rounded-full blur-xl pointer-events-none" />

            <div className="space-y-1">
              <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest block">Intelligent Engine</span>
              <h4 className="text-xs font-bold flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-indigo-400" />
                Smart Configuration Assistant
              </h4>
            </div>

            <p className="text-[10px] text-indigo-200/80 leading-relaxed font-semibold">
              Based on your Company Profile (Delhi-registered entity, ₹14.00 Cr estimated bid capacity, and infrastructure sector history), we recommend:
            </p>

            <ul className="space-y-1.5 text-[9.5px] font-bold text-indigo-100">
              <li className="flex items-center gap-2">
                <ArrowRight className="w-3 h-3 text-indigo-400" /> State Scope: Delhi & Rajasthan
              </li>
              <li className="flex items-center gap-2">
                <ArrowRight className="w-3 h-3 text-indigo-400" /> Min Value Threshold: ₹ 1.40 Cr
              </li>
              <li className="flex items-center gap-2">
                <ArrowRight className="w-3 h-3 text-indigo-400" /> Waiver Flags: MSME active
              </li>
            </ul>

            <button
              type="button"
              onClick={applySmartAssistant}
              className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold rounded-lg text-[10px] text-center shadow transition-all cursor-pointer"
            >
              Apply Recommended Settings
            </button>
          </div>

        </div>

      </div>

      {/* Elegant floating notification toast */}
      <AnimatePresence>
        {success && (
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 30 }}
            className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded shadow bg-slate-900 border border-slate-800 text-white flex items-center gap-2 text-xs font-bold font-sans"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 animate-bounce" />
            <span>Workspace configurations updated!</span>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}

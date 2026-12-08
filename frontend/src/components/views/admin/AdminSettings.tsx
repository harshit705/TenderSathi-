"use client";

import React, { useState, useEffect } from "react";
import { Settings, ShieldAlert, CheckCircle2, Save, RotateCcw, Clock, AlertTriangle } from "lucide-react";
import { 
  getErpAdminSettings, 
  saveErpAdminSettings, 
  addErpActivity, 
  DEFAULT_ADMIN_SETTINGS, 
  AdminSettingsConfig,
  STORAGE_KEYS,
  useStorageSync
} from "@/lib/erpState";
import { fetchErpAdminSettings, updateErpAdminSettings } from "@/lib/api";

export default function AdminSettings() {
  const [settings, setSettings] = useState<AdminSettingsConfig>(() => getErpAdminSettings());

  useStorageSync(STORAGE_KEYS.ADMIN_SETTINGS, () => {
    const fresh = getErpAdminSettings();
    setSettings((prev) => {
      if (JSON.stringify(prev) !== JSON.stringify(fresh)) {
        return fresh;
      }
      return prev;
    });
  });
  
  // UI States for input handling (threshold formatted with commas, others as strings)
  const [thresholdInput, setThresholdInput] = useState("");
  const [frequency, setFrequency] = useState<"hourly" | "daily" | "weekly">("daily");
  const [retention, setRetention] = useState("");
  
  const [success, setSuccess] = useState(false);
  const [errors, setErrors] = useState<{ threshold?: string; retention?: string }>({});

  // Sync inputs on load
  useEffect(() => {
    setThresholdInput(settings.threshold.toLocaleString("en-IN"));
    setFrequency(settings.frequency);
    setRetention(settings.retention.toString());
  }, [settings]);

  // Load from backend on mount
  useEffect(() => {
    let active = true;
    async function loadSettings() {
      const backendSettings = await fetchErpAdminSettings();
      if (active && backendSettings) {
        const mapped: AdminSettingsConfig = {
          threshold: backendSettings.threshold,
          frequency: backendSettings.frequency,
          retention: backendSettings.retention,
          updatedAt: backendSettings.updated_at || ""
        };
        saveErpAdminSettings(mapped);
        setSettings(mapped);
      }
    }
    loadSettings();
    return () => {
      active = false;
    };
  }, []);

  // Format input dynamically to Indian locale as they type
  const handleThresholdChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value.replace(/[^0-9]/g, "");
    if (!rawVal) {
      setThresholdInput("");
      return;
    }
    const numeric = parseInt(rawVal, 10);
    if (!isNaN(numeric)) {
      setThresholdInput(numeric.toLocaleString("en-IN"));
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const numericThreshold = parseInt(thresholdInput.replace(/,/g, ""), 10);
    const numericRetention = parseInt(retention, 10);

    const validationErrors: { threshold?: string; retention?: string } = {};

    // Validation
    if (isNaN(numericThreshold) || numericThreshold < 1000) {
      validationErrors.threshold = "Threshold must be at least ₹1,000 INR.";
    } else if (numericThreshold > 10000000000) {
      validationErrors.threshold = "Threshold cannot exceed ₹10,00,00,00,000 (1000 Crore) INR.";
    }

    if (isNaN(numericRetention) || numericRetention < 30) {
      validationErrors.retention = "Retention period must be at least 30 days.";
    } else if (numericRetention > 3650) {
      validationErrors.retention = "Retention period cannot exceed 3650 days (10 years).";
    }

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    // Capture changes for activity log
    const changes: string[] = [];
    if (numericThreshold !== settings.threshold) {
      changes.push(`threshold to ₹ ${numericThreshold.toLocaleString("en-IN")}`);
    }
    if (frequency !== settings.frequency) {
      changes.push(`frequency to ${frequency}`);
    }
    if (numericRetention !== settings.retention) {
      changes.push(`retention from ${settings.retention} → ${numericRetention} days`);
    }

    // Update timestamp
    const now = new Date();
    const formattedDate = now.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric"
    }) + " " + now.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    });

    const newConfig: AdminSettingsConfig = {
      threshold: numericThreshold,
      frequency,
      retention: numericRetention,
      updatedAt: formattedDate
    };

    saveErpAdminSettings(newConfig);
    setSettings(newConfig);

    // Asynchronously update settings in backend database
    updateErpAdminSettings(numericThreshold, frequency, numericRetention).catch(err => {
      console.error("Failed to update backend settings:", err);
    });

    // Register activity log entry if changes made
    if (changes.length > 0) {
      addErpActivity("Admin", `Updated system configuration: ${changes.join(", ")}`, "Settings");
    }

    setSuccess(true);
    setTimeout(() => setSuccess(false), 3000);
  };

  const handleReset = () => {
    if (window.confirm("Are you sure you want to restore default system parameters?")) {
      const now = new Date();
      const formattedDate = now.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
      }) + " " + now.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
      });

      const defaultConfig = {
        ...DEFAULT_ADMIN_SETTINGS,
        updatedAt: formattedDate
      };

      saveErpAdminSettings(defaultConfig);
      setSettings(defaultConfig);
      
      // Asynchronously update settings in backend database
      updateErpAdminSettings(defaultConfig.threshold, defaultConfig.frequency, defaultConfig.retention).catch(err => {
        console.error("Failed to reset backend settings:", err);
      });

      addErpActivity("Admin", "Reset system settings to defaults", "Settings");

      setSuccess(true);
      setErrors({});
      setTimeout(() => setSuccess(false), 3000);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] p-6 space-y-6 overflow-y-auto font-sans">
      <div className="space-y-1 flex justify-between items-start">
        <div>
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
            <Settings className="w-4 h-4 text-slate-600" />
            Admin Platform Settings
          </h2>
          <p className="text-[10px] text-slate-500 font-medium">Verify workspace setups, scraper rules, and user permission limits.</p>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-semibold bg-white border border-slate-200 px-3 py-1.5 rounded shadow-sm">
          <Clock className="w-3.5 h-3.5 text-slate-500" />
          <span>Last Updated: <strong className="text-slate-700">{settings.updatedAt || "N/A"}</strong></span>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-6 min-h-[400px]">
        <form onSubmit={handleSave} className="space-y-6 max-w-xl">
          <h3 className="text-xs font-bold text-slate-700 border-b border-slate-100 pb-2.5 uppercase tracking-wider">System Controls</h3>
          
          <div className="space-y-4 text-xs font-semibold">
            {/* Ingestion threshold */}
            <div className="space-y-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Default Ingestion Value Threshold (INR)</label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-slate-500 font-mono">₹</span>
                <input 
                  type="text" 
                  value={thresholdInput} 
                  onChange={handleThresholdChange}
                  className={`border ${errors.threshold ? "border-rose-400 focus:outline-rose-500" : "border-slate-200 focus:outline-blue-500"} rounded pl-7 pr-3 py-1.5 w-full text-slate-800 font-mono`} 
                  placeholder="e.g. 5,00,000"
                />
              </div>
              {errors.threshold && (
                <p className="text-[10px] text-rose-500 font-medium flex items-center gap-1 mt-0.5">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  {errors.threshold}
                </p>
              )}
            </div>

            {/* Global Scraper Frequency */}
            <div className="space-y-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Global Scraper Frequency</label>
              <select 
                value={frequency} 
                onChange={(e) => setFrequency(e.target.value as any)}
                className="border border-slate-200 rounded px-3 py-1.5 w-full text-slate-700 focus:outline-blue-500"
              >
                <option value="hourly">Every Hour (Crawl Intensive)</option>
                <option value="daily">Every 24 Hours (Standard)</option>
                <option value="weekly">Every Week (Minimal Sync)</option>
              </select>
            </div>

            {/* Audit Log Retention Period */}
            <div className="space-y-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Audit Log Retention Period (Days)</label>
              <input 
                type="number" 
                value={retention} 
                onChange={(e) => setRetention(e.target.value)}
                className={`border ${errors.retention ? "border-rose-400 focus:outline-rose-500" : "border-slate-200 focus:outline-blue-500"} rounded px-3 py-1.5 w-full text-slate-800 font-mono`} 
                placeholder="e.g. 90"
              />
              {errors.retention && (
                <p className="text-[10px] text-rose-500 font-medium flex items-center gap-1 mt-0.5">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  {errors.retention}
                </p>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-[10px] text-slate-500 font-semibold">
              <ShieldAlert className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              <span>Platform settings modification is logged to administrative audit trail.</span>
            </div>
            <div className="flex items-center gap-2">
              <button 
                type="button"
                onClick={handleReset}
                className="px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded font-bold text-xs flex items-center gap-1.5 cursor-pointer bg-white"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Default</span>
              </button>
              <button 
                type="submit" 
                className="px-4 py-2 bg-blue-600 text-white rounded font-bold text-xs hover:bg-blue-700 flex items-center gap-1.5 cursor-pointer shadow-sm shadow-blue-500/10"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save System Config</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {success && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded shadow bg-slate-900 border border-slate-800 text-white flex items-center gap-2 text-xs font-bold font-sans animate-bounce">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>System configuration updated successfully!</span>
        </div>
      )}
    </div>
  );
}

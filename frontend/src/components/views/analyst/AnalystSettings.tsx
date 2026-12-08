"use client";

import React, { useState } from "react";
import { Settings, ShieldAlert, CheckCircle2, Save } from "lucide-react";

export default function AnalystSettings() {
  const [success, setSuccess] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSuccess(true);
    setTimeout(() => setSuccess(false), 3000);
  };

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] p-6 space-y-6 overflow-y-auto font-sans">
      <div className="space-y-1">
        <h2 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
          <Settings className="w-4 h-4 text-slate-600" />
          Analyst Personal Profile Settings
        </h2>
        <p className="text-[10px] text-slate-500 font-medium">Configure contact details, change password credentials, and customize verification triggers.</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-6 min-h-[400px]">
        <form onSubmit={handleSave} className="space-y-6 max-w-xl">
          <h3 className="text-xs font-bold text-slate-700 border-b border-slate-100 pb-2.5 uppercase tracking-wider">Credentials & Profile Details</h3>
          
          <div className="space-y-4 text-xs font-semibold">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">First Name</label>
                <input type="text" defaultValue="Siddharth" className="border border-slate-200 rounded px-3 py-1.5 w-full text-slate-800" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Last Name</label>
                <input type="text" defaultValue="Jain" className="border border-slate-200 rounded px-3 py-1.5 w-full text-slate-800" />
              </div>
            </div>
            
            <div className="space-y-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Assigned Focus State Region</label>
              <select defaultValue="Rajasthan" className="border border-slate-200 rounded px-3 py-1.5 w-full text-slate-700">
                <option value="All">All India</option>
                <option value="Rajasthan">Rajasthan PWD/WRD</option>
                <option value="Delhi">Delhi CPWD</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Change Access Key (Password)</label>
              <input type="password" placeholder="••••••••" className="border border-slate-200 rounded px-3 py-1.5 w-full text-slate-800 font-mono" />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2 text-[10px] text-slate-500 font-semibold">
              <ShieldAlert className="w-3.5 h-3.5 text-slate-600" />
              <span>Analyst credentials modifications are logged to system logs.</span>
            </div>
            <button 
              type="submit" 
              className="px-4 py-2 bg-blue-600 text-white rounded font-bold text-xs hover:bg-blue-700 flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Update Credentials</span>
            </button>
          </div>
        </form>
      </div>

      {success && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded shadow bg-slate-900 border border-slate-800 text-white flex items-center gap-2 text-xs font-bold font-sans animate-bounce">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Analyst credentials updated successfully!</span>
        </div>
      )}
    </div>
  );
}

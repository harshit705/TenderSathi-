"use client";

import React, { useState, useEffect } from "react";
import { BarChart3, TrendingUp, ShieldCheck } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { fetchCompetitors } from "@/lib/api";

export default function CompetitorAnalysis() {
  const [mounted, setMounted] = useState(false);
  const [competitors, setCompetitors] = useState<any[]>([]);

  useEffect(() => {
    setMounted(true);
    fetchCompetitors().then(data => setCompetitors(data));
  }, []);

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] p-6 space-y-6 overflow-y-auto font-sans">
      <div className="space-y-1">
        <h2 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-slate-600" />
          Competitor Tracking & Bid Intelligence
        </h2>
        <p className="text-[10px] text-slate-500 font-medium">Verify bidder concentrations, historical competitor win metrics, and pricing margins.</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        
        {/* Left Side: Ledger List (2/3 width) */}
        <div className="xl:col-span-2 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between shadow-sm min-h-[350px]">
          <div className="space-y-1 mb-4 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-blue-500" />
              Competitor Profile Ledger
            </h3>
            <span className="text-[9px] px-2 py-0.5 rounded font-extrabold border border-blue-200 bg-blue-50 text-blue-600 uppercase">
              {competitors.length} Tracked Bidders
            </span>
          </div>

          <div className="flex-grow overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[9px] tracking-wider bg-slate-50/50">
                  <th className="py-2.5 px-3">Competitor Entity</th>
                  <th className="py-2.5 px-3">Contracts Awarded</th>
                  <th className="py-2.5 px-3">Success Rate</th>
                  <th className="py-2.5 px-3">Avg Bid Value</th>
                  <th className="py-2.5 px-3">Avg Profit Margin</th>
                  <th className="py-2.5 px-3">Wins (30 Days)</th>
                  <th className="py-2.5 px-3">Registry Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {competitors.map((comp, index) => (
                  <tr key={index} className="hover:bg-slate-50">
                    <td className="py-3 px-3 text-slate-800 font-bold">{comp.name}</td>
                    <td className="py-3 px-3 text-slate-900 font-mono font-bold">{comp.contracts_won} Projects</td>
                    <td className="py-3 px-3 text-slate-600 font-mono">{comp.bid_success_rate}%</td>
                    <td className="py-3 px-3 text-slate-700 font-mono">—</td>
                    <td className="py-3 px-3 text-slate-600 font-mono">{comp.average_margin}%</td>
                    <td className="py-3 px-3 text-slate-600 font-mono text-center">{comp.recent_wins}</td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${
                        (comp.status || "").includes("High Priority")
                          ? "bg-rose-50 border-rose-200 text-rose-600"
                          : "bg-blue-50 border-blue-200 text-blue-600"
                      }`}>
                        {comp.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Side: Recharts Bar Chart (1/3 width) */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between shadow-sm">
          <div className="space-y-1 mb-4">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Historical Success Comparison</h3>
            <p className="text-[9px] text-slate-500 font-semibold">Success rate (%) vs. average margins (%) side-by-side.</p>
          </div>

          <div className="h-60 w-full">
            {!mounted ? (
              <div className="h-full bg-slate-50 animate-pulse rounded border border-slate-100 flex items-center justify-center text-[10px] text-slate-500 font-bold uppercase">
                Loading charts...
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={competitors} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 7, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 8, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ fontSize: '10px' }} />
                  <Legend wrapperStyle={{ fontSize: '9px', paddingTop: '10px' }} />
                  <Bar name="Success Rate (%)" dataKey="bid_success_rate" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar name="Profit Margin (%)" dataKey="average_margin" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

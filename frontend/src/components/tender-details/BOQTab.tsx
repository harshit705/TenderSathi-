import React, { useState, useEffect } from "react";
import {
  X, MapPin, Building2, Calendar, IndianRupee, Download,
  ExternalLink, Clock, FileText, Sparkles, Bookmark,
  AlertTriangle, CheckCircle2, FileCode, Shield, TrendingUp,
  Info, Hash, Briefcase, Globe, ArrowRight, ChevronRight,
  Target, Zap, Award, AlertCircle, Eye, BarChart2,
  FileSearch, ScrollText, CheckSquare, XCircle, Activity,
  ArrowLeft, Share2, Bell, RefreshCw, Play
} from "lucide-react";
import { Tender } from "@/lib/api";
import { getErpTenders, saveErpTenders, getErpBids, saveErpBids, addNotification, isValidDate } from "@/lib/erpState";
import { safeParseDate, daysRemaining, fmt, safeDateStr, catClass, parsePdfs, docLabel } from "./helpers";

export function BOQTab({ tender }: { tender: Tender }) {
  const boqPdfs = parsePdfs(tender.pdf_link).filter(u => u.toLowerCase().includes("boq") || u.toLowerCase().includes("quantity"));
  return (
    <div className="space-y-6">
      <div className="p-5 rounded-2xl border border-[var(--surface-border)] bg-[var(--surface)] space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
            <ScrollText className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-800 dark:text-white">Bill of Quantities</h3>
            <p className="text-[10px] text-slate-500 mt-0.5">Itemized cost breakdown for this tender</p>
          </div>
        </div>

        {/* Summary row */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Estimated Value", value: tender.value_formatted || "N/A" },
            { label: "EMD Amount", value: tender.emd && tender.emd !== "N/A" ? `₹ ${tender.emd}` : "Exempt" },
            { label: "Contract Type", value: tender.contract_type || tender.tender_category },
          ].map(({ label, value }) => (
            <div key={label} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/30 border border-[var(--surface-border)]">
              <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{label}</p>
              <p className="text-xs font-extrabold text-slate-800 dark:text-white mt-1 font-mono">{value}</p>
            </div>
          ))}
        </div>
      </div>

      {boqPdfs.length > 0 ? (
        <div>
          <h3 className="detail-section-title mb-4">BOQ Documents</h3>
          {boqPdfs.map((url, i) => (
            <div key={i} className="flex items-center justify-between p-4 rounded-xl border border-emerald-100 dark:border-emerald-900/30 bg-emerald-50/40 dark:bg-emerald-900/10">
              <div className="flex items-center gap-3">
                <ScrollText className="w-5 h-5 text-emerald-600" />
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">BOQ Document {i + 1}</span>
              </div>
              <a href={url} target="_blank" rel="noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold transition-colors cursor-pointer">
                <Download className="w-3 h-3" /> Download
              </a>
            </div>
          ))}
        </div>
      ) : (
        <div className="py-14 text-center border border-dashed border-[var(--surface-border)] rounded-xl space-y-2">
          <ScrollText className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-xs font-bold text-slate-600">No BOQ document linked</p>
          <p className="text-[10px] text-slate-500">Check the Documents tab or visit the source portal</p>
          {tender.details_link && tender.details_link !== "N/A" && (
            <a href={tender.details_link} target="_blank" rel="noreferrer"
              className="text-xs text-blue-600 hover:underline font-semibold inline-flex items-center gap-1 mt-2">
              Open Portal <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}
    </div>
  );
}


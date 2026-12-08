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

export function CorrigendumTab({ tender }: { tender: Tender }) {
  const corrPdfs = parsePdfs(tender.pdf_link).filter(u => u.toLowerCase().includes("corrig") || u.toLowerCase().includes("addend"));
  return (
    <div className="space-y-6">
      <div className="p-5 rounded-2xl border border-amber-100 dark:border-amber-900/30 bg-amber-50/30 dark:bg-amber-900/10 space-y-3">
        <div className="flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-500 animate-pulse" />
          <div>
            <h3 className="text-sm font-black text-slate-800 dark:text-white">Corrigendum / Amendments</h3>
            <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5">Always verify corrigendum dates and modified parameters</p>
          </div>
        </div>
      </div>

      {corrPdfs.length > 0 ? (
        corrPdfs.map((url, i) => (
          <div key={i} className="flex items-center justify-between p-4 rounded-xl border border-amber-100 dark:border-amber-900/30 bg-amber-50/40 dark:bg-amber-900/10">
            <div className="flex items-center gap-3">
              <Activity className="w-5 h-5 text-amber-500" />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Amendment / Corrigendum {i + 1}</span>
            </div>
            <a href={url} target="_blank" rel="noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-[10px] font-bold transition-colors cursor-pointer">
              <Download className="w-3 h-3" /> Download
            </a>
          </div>
        ))
      ) : (
        <div className="py-14 text-center border border-dashed border-[var(--surface-border)] rounded-xl space-y-2">
          <Activity className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-xs font-bold text-slate-600">No corrigendum issued yet</p>
          <p className="text-[10px] text-slate-500">Check back closer to the closing date</p>
        </div>
      )}
    </div>
  );
}


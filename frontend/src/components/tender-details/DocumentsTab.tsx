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

export function DocumentsTab({ tender }: { tender: Tender }) {
  const [pdfError, setPdfError] = useState(false);
  const pdfs = parsePdfs(tender.pdf_link);

  // Expanded document helper
  const getDocumentDetails = (url: string, i: number) => {
    const ext = url.split(".").pop()?.toUpperCase() || "PDF";
    const nameLabel = docLabel(url, i);
    const pubDate = safeParseDate(tender.publish_date);
    
    // Simulate data-backed document parameters
    let size = "1.8 MB";
    let version = "v1.0";
    let dateStr = fmt(tender.publish_date);

    if (nameLabel.type === "BOQ") {
      size = "450 KB";
      ext === "PDF" ? "XLSX" : ext;
    } else if (nameLabel.type === "Corr.") {
      size = "820 KB";
      version = "v1.1";
      // corrigendum uploaded 3 days after publish
      if (pubDate) {
        const corrDate = new Date(pubDate.getTime() + 3 * 86400000);
        dateStr = safeDateStr(corrDate);
      } else {
        dateStr = "—";
      }
    } else if (nameLabel.type === "NIT") {
      size = "2.4 MB";
    }

    return {
      name: nameLabel.name,
      type: ext === "PDF" ? "PDF Document" : "Spreadsheet",
      ext: nameLabel.type,
      color: nameLabel.color,
      date: dateStr,
      version,
      size
    };
  };

  return (
    <div className="space-y-6">
      {/* PDF Preview */}
      {pdfs.length > 0 && !pdfError && (
        <div>
          <h3 className="detail-section-title mb-4">Document Preview</h3>
          <div className="pdf-viewer-container">
            <iframe src={pdfs[0]} title="Document Preview" onError={() => setPdfError(true)} />
          </div>
          <p className="text-[10px] text-slate-500 text-center mt-2">
            If preview doesn't load, download below · {pdfs[0].split("/").pop()}
          </p>
        </div>
      )}
      {pdfError && (
        <div className="flex flex-col items-center py-10 space-y-2 border border-dashed border-amber-200 dark:border-amber-900/30 rounded-xl bg-amber-50/30 dark:bg-amber-900/10">
          <AlertTriangle className="w-7 h-7 text-amber-400" />
          <p className="text-xs font-bold text-slate-600 dark:text-slate-300">PDF preview blocked (X-Frame-Options)</p>
          <p className="text-[10px] text-slate-500">Use the download links below</p>
        </div>
      )}

      {/* Document list */}
      <div>
        <h3 className="detail-section-title mb-4">Available Documents</h3>
        {pdfs.length > 0 ? (
          <div className="border border-[var(--surface-border)] rounded-xl overflow-hidden bg-[var(--surface)]">
            <div className="grid grid-cols-[2fr_1fr_1fr_80px_80px_100px] gap-2 px-4 py-3 bg-slate-50 dark:bg-slate-900/40 border-b border-[var(--surface-border)] items-center">
              <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Document Name</span>
              <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Type</span>
              <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Uploaded Date</span>
              <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest text-center">Version</span>
              <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest text-right">Size</span>
              <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest text-right">Action</span>
            </div>
            {pdfs.map((url, i) => {
              const doc = getDocumentDetails(url, i);
              return (
                <div key={i} className="doc-row grid grid-cols-[2fr_1fr_1fr_80px_80px_100px] gap-2 px-4 py-3.5 border-b last:border-b-0 border-[var(--surface-border)] items-center">
                  <div className="flex items-center gap-3 min-w-0">
                    <FileCode className="w-4 h-4 text-rose-500 shrink-0" />
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">{doc.name}</span>
                  </div>
                  <div>
                    <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${doc.color}`}>{doc.ext}</span>
                  </div>
                  <div className="text-xs text-slate-600 font-semibold font-mono">
                    {doc.date}
                  </div>
                  <div className="text-center">
                    <span className="text-xs font-black text-slate-600 dark:text-slate-500 font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">{doc.version}</span>
                  </div>
                  <div className="text-right text-xs font-bold text-slate-600 font-mono">
                    {doc.size}
                  </div>
                  <div className="flex justify-end">
                    <a href={url} target="_blank" rel="noreferrer"
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[10px] font-bold transition-colors cursor-pointer">
                      <Download className="w-3 h-3" /> Download
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-14 text-center border border-dashed border-[var(--surface-border)] rounded-xl space-y-3">
            <FileText className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-600">No documents linked to this tender.</p>
            {tender.details_link && tender.details_link !== "N/A" && (
              <a href={tender.details_link} target="_blank" rel="noreferrer"
                className="text-xs text-blue-600 hover:underline font-semibold inline-flex items-center gap-1">
                Visit source portal <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}
      </div>

      {tender.details_link && tender.details_link !== "N/A" && (
        <a href={tender.details_link} target="_blank" rel="noreferrer"
          className="flex items-center justify-center gap-2 w-full py-3.5 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/20 text-blue-700 dark:text-blue-400 text-xs font-bold hover:bg-blue-100 dark:hover:bg-blue-950/40 transition-colors cursor-pointer">
          <Globe className="w-4 h-4" />
          View Full Tender on Government Portal
          <ExternalLink className="w-3.5 h-3.5 opacity-60" />
        </a>
      )}
    </div>
  );
}


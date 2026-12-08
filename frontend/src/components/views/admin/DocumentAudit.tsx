"use client";

import React, { useState, useEffect } from "react";
import { FolderLock, ShieldAlert, History, AlertTriangle } from "lucide-react";
import { getErpAuditLogs, AuditLog, getErpAdminSettings, STORAGE_KEYS, useStorageSync } from "@/lib/erpState";

export default function DocumentAudit() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [settings, setSettings] = useState(() => getErpAdminSettings());

  useEffect(() => {
    setLogs((prev) => {
      const fresh = getErpAuditLogs();
      if (JSON.stringify(prev) !== JSON.stringify(fresh)) {
        return fresh;
      }
      return prev;
    });
  }, []);

  useStorageSync(STORAGE_KEYS.AUDIT_LOGS, () => {
    const fresh = getErpAuditLogs();
    setLogs((prev) => {
      if (JSON.stringify(prev) !== JSON.stringify(fresh)) {
        return fresh;
      }
      return prev;
    });
  });

  useStorageSync(STORAGE_KEYS.ADMIN_SETTINGS, () => {
    const fresh = getErpAdminSettings();
    setSettings((prev) => {
      if (JSON.stringify(prev) !== JSON.stringify(fresh)) {
        return fresh;
      }
      return prev;
    });
  });

  useEffect(() => {
    if (selectedLog) {
      const match = logs.find(l => l.id === selectedLog.id);
      if (match && JSON.stringify(match) !== JSON.stringify(selectedLog)) {
        setSelectedLog(match);
      }
    }
  }, [logs, selectedLog]);

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] p-6 space-y-6 overflow-y-auto font-sans">
      <div className="space-y-1">
        <h2 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
          <FolderLock className="w-4 h-4 text-slate-600" />
          Global Document Audit History
        </h2>
        <p className="text-xs text-slate-500 font-medium">Read-only platform verification trails. Track analyst approval records, notes, and verify timestamps.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Document Logs Ledger (2/3 width) */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div className="space-y-1 mb-4">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
              <History className="w-4 h-4 text-slate-600" />
              Historical Verification Logs
            </h3>
          </div>

          <div className="flex-grow overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[11px] tracking-wider bg-slate-50/50">
                  <th className="py-2.5 px-3">Client Entity</th>
                  <th className="py-2.5 px-3">Document Type</th>
                  <th className="py-2.5 px-3">Verified By</th>
                  <th className="py-2.5 px-3">Audit Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-xs">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-3 px-3 text-slate-800 font-bold text-xs">{log.client}</td>
                    <td className="py-3 px-3 text-slate-600 font-semibold text-xs">{log.docType}</td>
                    <td className="py-3 px-3 text-slate-600 text-xs">{log.assignedAnalyst}</td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                        log.status === "Approved" 
                          ? "bg-emerald-50 border-emerald-200 text-emerald-600" 
                          : log.status === "Rejected"
                          ? "bg-rose-50 border-rose-200 text-rose-600"
                          : log.status === "Expired"
                          ? "bg-slate-50 border-slate-200 text-slate-600"
                          : "bg-purple-50 border-purple-200 text-purple-600 animate-pulse"
                      }`}>
                        {log.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button 
                        onClick={() => setSelectedLog(log)}
                        className="text-xs text-blue-600 hover:underline font-bold cursor-pointer"
                      >
                        Audit Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Audit Inspector Panel (1/3 width) */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-bold text-slate-700 border-b border-slate-100 pb-2.5 uppercase tracking-wider mb-4">
            Auditing Log Details
          </h3>

          {selectedLog ? (
            <div className="space-y-4 text-xs font-semibold">
              <div className="space-y-3">
                <div>
                  <span className="text-[10px] text-slate-500 font-bold uppercase block">Company Registry Name</span>
                  <p className="text-slate-800 mt-0.5">{selectedLog.client}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 font-bold uppercase block">Verification Item Type</span>
                  <p className="text-slate-800 mt-0.5">{selectedLog.docType}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 font-bold uppercase block">File Attachment ID</span>
                  <p className="text-slate-600 font-mono mt-0.5">{selectedLog.file}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 font-bold uppercase block">Assigned Analyst</span>
                  <p className="text-slate-700 mt-0.5">{selectedLog.assignedAnalyst}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 font-bold uppercase block">Verification Date</span>
                  <p className="text-slate-700 font-mono mt-0.5">{selectedLog.verifiedDate}</p>
                </div>
                <div className="border border-slate-100 p-2.5 rounded bg-slate-50">
                  <span className="text-[10px] text-slate-500 font-bold uppercase block">Auditing Remarks</span>
                  <p className="text-slate-600 font-medium mt-1 italic">{selectedLog.remarks}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-slate-500 italic text-xs space-y-2">
              <FolderLock className="w-8 h-8 text-slate-300 mx-auto" />
              <p>Select a verification log from the ledger queue to load the audit details panel.</p>
            </div>
          )}

          <div className="mt-8 border-t border-slate-100 pt-4 space-y-3">
            <div className="flex items-start gap-2 text-xs text-slate-500 font-semibold leading-normal">
              <ShieldAlert className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
              <span>Auditing records are locked for security compliance. Modifying logs is strictly prohibited.</span>
            </div>
            <div className="flex items-start gap-2 text-xs text-slate-600 font-semibold leading-normal bg-amber-50 border border-amber-200 p-2.5 rounded">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>⚠ Warning:</strong> Audit records older than <strong className="text-amber-700">{settings.retention} days</strong> may be removed automatically. Current retention policy: {settings.retention} days.
              </span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

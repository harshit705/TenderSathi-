"use client";

import React, { useState, useEffect } from "react";
import { FolderOpen, FileText, CheckCircle2, ShieldAlert, Upload, AlertCircle, Clock } from "lucide-react";
import { 
  getErpDocuments, 
  saveErpDocuments, 
  addNotification, 
  AuditDoc, 
  useStorageSync, 
  STORAGE_KEYS 
} from "@/lib/erpState";
import { fetchErpDocs, createErpDoc } from "@/lib/api";

export default function MyDocuments() {
  const [username] = useState(() =>
    typeof window !== "undefined" ? localStorage.getItem("tendersathi_username") || "demo_client" : "demo_client"
  );
  
  const [docs, setDocs] = useState<AuditDoc[]>([]);
  const [uploading, setUploading] = useState(false);
  const [selectedDocType, setSelectedDocType] = useState("GST Registration Certificate");
  const [customFilename, setCustomFilename] = useState("");
  const [success, setSuccess] = useState(false);

  const loadDocuments = async () => {
    try {
      const data = await fetchErpDocs();
      if (data && data.length > 0) {
        const mapped: AuditDoc[] = data.map((d: any) => ({
          id: String(d.id),
          client: d.client,
          docType: d.doc_type,
          file: d.file,
          status: d.status as AuditDoc["status"],
          date: d.date,
          notes: d.notes ?? undefined,
          assignedAnalyst: d.assigned_analyst ?? undefined,
          verifiedDate: d.verified_date ?? undefined,
        }));
        setDocs(mapped);
        saveErpDocuments(mapped);
      } else {
        setDocs(getErpDocuments());
      }
    } catch (err) {
      console.error("Error loading documents:", err);
      setDocs(getErpDocuments());
    }
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  useStorageSync(STORAGE_KEYS.DOCS, () => {
    setDocs(getErpDocuments());
  });

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customFilename) return;

    setUploading(true);
    const docName = customFilename.toLowerCase().endsWith(".pdf") ? customFilename : `${customFilename}.pdf`;

    const newDoc: AuditDoc = {
      id: "doc-" + Math.floor(100000 + Math.random() * 900000),
      client: username,
      docType: selectedDocType,
      file: docName,
      status: "Under Review",
      date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    };

    const updated = [newDoc, ...docs];
    setDocs(updated);
    saveErpDocuments(updated);

    try {
      await createErpDoc({
        id: newDoc.id,
        client: newDoc.client,
        doc_type: newDoc.docType,
        file: newDoc.file,
        status: newDoc.status,
        date: newDoc.date
      });
    } catch (err) {
      console.error("Failed to create document on backend:", err);
    }

    addNotification(
      "Analyst",
      "Document Audit",
      "Compliance File Uploaded",
      `${username} uploaded a new ${selectedDocType} (${docName}) for audit.`,
      "border-blue-100 bg-blue-50/20 text-blue-600"
    );

    setCustomFilename("");
    setUploading(false);
    setSuccess(true);
    setTimeout(() => setSuccess(false), 3000);
  };

  // Helper to determine checklist item status
  const getChecklistItemStatus = (docType: string) => {
    const clientDocs = docs.filter(d => d.client.toLowerCase() === username.toLowerCase());
    const matched = clientDocs.find(d => d.docType === docType);
    if (!matched) return "missing";
    if (matched.status === "Approved") return "approved";
    if (matched.status === "Rejected") return "rejected";
    return "pending";
  };

  const myClientDocs = docs.filter(d => d.client.toLowerCase() === username.toLowerCase() || username === "demo_client");

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] p-4 md:p-6 space-y-6 overflow-y-auto font-sans">
      <div className="space-y-1 flex flex-col md:flex-row md:justify-between md:items-start gap-4">
        <div>
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-slate-600" />
            Bidder Document Locker
          </h2>
          <p className="text-[10px] text-slate-500 font-medium">Manage and upload corporate registry files used during automatic bid compliance checks.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Document List (2/3 width) */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between shadow-sm">
          <div className="space-y-1 mb-4 border-b border-slate-100 pb-2">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Indexed Compliance Files</h3>
          </div>

          <div className="flex-grow overflow-x-auto min-h-[200px]">
            {myClientDocs.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-slate-500 italic text-xs">
                No compliance documents uploaded yet.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[9px] tracking-wider bg-slate-50/50">
                    <th className="py-2.5 px-3">Document Type</th>
                    <th className="py-2.5 px-3">Indexed Filename</th>
                    <th className="py-2.5 px-3">Upload Date</th>
                    <th className="py-2.5 px-3">Audit Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {myClientDocs.map((doc) => (
                    <tr key={doc.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-3 text-slate-800 font-bold">{doc.docType}</td>
                      <td className="py-3.5 px-3 text-slate-600 font-mono">{doc.file}</td>
                      <td className="py-3.5 px-3 text-slate-500 font-mono">{doc.date}</td>
                      <td className="py-3.5 px-3">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${
                          doc.status === "Approved"
                            ? "bg-emerald-50 border-emerald-200 text-emerald-600" 
                            : doc.status === "Rejected"
                            ? "bg-rose-50 border-rose-200 text-rose-600"
                            : "bg-amber-50 border-amber-200 text-amber-600 animate-pulse"
                        }`}>
                          {doc.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Requirements & Upload Form (1/3 width) */}
        <div className="space-y-6">
          {/* Compliance Checklist */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm">
            <div className="space-y-1 mb-4 border-b border-slate-100 pb-2">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-slate-600" />
                Compliance Checklist
              </h3>
            </div>

            <div className="space-y-3.5 text-xs font-semibold">
              {[
                "GST Registration Certificate",
                "PAN Card Copy",
                "MSME Udyam Certificate",
                "ISO 9001 Certificate"
              ].map((type, idx) => {
                const status = getChecklistItemStatus(type);
                return (
                  <div key={idx} className="flex items-center justify-between">
                    <span className="text-slate-600">{type}</span>
                    {status === "approved" ? (
                      <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                      </span>
                    ) : status === "pending" ? (
                      <span className="flex items-center gap-1 text-[10px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                        <Clock className="w-3.5 h-3.5 animate-pulse" /> Pending
                      </span>
                    ) : status === "rejected" ? (
                      <span className="flex items-center gap-1 text-[10px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                        <AlertCircle className="w-3.5 h-3.5" /> Rejected
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                        Missing
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Upload Form */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm">
            <div className="space-y-1 mb-4 border-b border-slate-100 pb-2 flex items-center gap-2">
              <Upload className="w-4 h-4 text-indigo-600" />
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Upload New Document</h3>
            </div>

            <form onSubmit={handleUpload} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Document Type</label>
                <select 
                  value={selectedDocType} 
                  onChange={e => setSelectedDocType(e.target.value)}
                  className="w-full border border-slate-200 rounded px-3 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-semibold text-slate-700 bg-white"
                >
                  <option value="GST Registration Certificate">GST Registration Certificate</option>
                  <option value="PAN Card Copy">PAN Card Copy</option>
                  <option value="MSME Udyam Certificate">MSME Udyam Certificate</option>
                  <option value="ISO 9001 Certificate">ISO 9001 Certificate</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Filename / Identifier</label>
                <input 
                  type="text" 
                  value={customFilename} 
                  onChange={e => setCustomFilename(e.target.value)}
                  placeholder="e.g. gst_compliance_2026.pdf"
                  required
                  className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none text-slate-800 bg-slate-50/20 font-semibold"
                />
              </div>

              <button 
                type="submit" 
                disabled={uploading}
                className="w-full py-2 bg-gradient-to-r from-blue-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 text-white font-bold rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <span>{uploading ? "Transmitting file..." : "Transmit to Locker"}</span>
              </button>
            </form>
          </div>
        </div>

      </div>
    </div>
  );
}

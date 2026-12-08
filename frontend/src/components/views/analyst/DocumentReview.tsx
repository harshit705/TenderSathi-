"use client";

import React, { useState, useEffect } from "react";
import { 
  FolderLock, 
  ShieldAlert, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  MessageSquare, 
  Clock, 
  User, 
  FileText, 
  Layers, 
  Search,
  ArrowRight
} from "lucide-react";
import { 
  getErpDocuments, 
  saveErpDocuments, 
  addAuditLogEntry, 
  addNotification, 
  AuditDoc, 
  getErpAuditLogs, 
  AuditLog,
  STORAGE_KEYS,
  useStorageSync
} from "@/lib/erpState";

export default function DocumentReview() {
  const [analystName] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("tendersathi_username") || "Harshit";
    }
    return "Harshit";
  });

  const [docs, setDocs] = useState<AuditDoc[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<AuditDoc | null>(null);
  const [noteText, setNoteText] = useState("");
  const [showNoteForm, setShowNoteForm] = useState(false);

  useEffect(() => {
    setDocs((prev) => {
      const fresh = getErpDocuments();
      if (JSON.stringify(prev) !== JSON.stringify(fresh)) {
        return fresh;
      }
      return prev;
    });
    setAuditLogs((prev) => {
      const fresh = getErpAuditLogs();
      if (JSON.stringify(prev) !== JSON.stringify(fresh)) {
        return fresh;
      }
      return prev;
    });
  }, []);

  useStorageSync(STORAGE_KEYS.DOCS, () => {
    const fresh = getErpDocuments();
    setDocs((prev) => {
      if (JSON.stringify(prev) !== JSON.stringify(fresh)) {
        return fresh;
      }
      return prev;
    });
  });

  useStorageSync(STORAGE_KEYS.AUDIT_LOGS, () => {
    const fresh = getErpAuditLogs();
    setAuditLogs((prev) => {
      if (JSON.stringify(prev) !== JSON.stringify(fresh)) {
        return fresh;
      }
      return prev;
    });
  });

  useEffect(() => {
    if (selectedDoc) {
      const match = docs.find(d => d.id === selectedDoc.id);
      if (match && JSON.stringify(match) !== JSON.stringify(selectedDoc)) {
        setSelectedDoc(match);
      }
    }
  }, [docs, selectedDoc]);

  const handleStatusChange = (id: string, newStatus: AuditDoc["status"], overrideNote?: string) => {
    let targetDoc: AuditDoc | undefined;
    
    // Perform state transition
    const updated = docs.map(d => {
      if (d.id === id) {
        targetDoc = { ...d, status: newStatus };
        if (overrideNote !== undefined) {
          targetDoc.notes = overrideNote;
        }
        return targetDoc;
      }
      return d;
    });

    setDocs(updated);
    saveErpDocuments(updated);

    if (targetDoc) {
      // Synchronously set selectedDoc to avoid state rendering lag
      setSelectedDoc(targetDoc);

      // If transition is finalized (Approved, Rejected, Expired)
      if (newStatus === "Approved" || newStatus === "Rejected" || newStatus === "Expired") {
        const nameWithRole = `${analystName} (Analyst)`;
        const finalRemarks = overrideNote !== undefined ? overrideNote : (targetDoc.notes || `${targetDoc.docType} audit verification finalization.`);

        // Log to Admin Audit History
        addAuditLogEntry(
          targetDoc.client,
          targetDoc.docType,
          targetDoc.file,
          newStatus === "Expired" ? "Expired" : newStatus,
          nameWithRole,
          finalRemarks
        );

        // Refresh log state
        setAuditLogs(getErpAuditLogs());

        // Notify client
        const typeStr = newStatus === "Approved" ? "Dossier Approved" : newStatus === "Rejected" ? "Dossier Rejected" : "Reupload Request";
        const bodyStr = newStatus === "Approved" 
          ? `Your ${targetDoc.docType} was verified and approved by ${nameWithRole}.` 
          : newStatus === "Rejected" 
          ? `Your ${targetDoc.docType} was rejected. Please review compliance feedback.` 
          : `Audit requested a fresh reupload for ${targetDoc.docType}.`;

        const colorStr = newStatus === "Approved" 
          ? "border-emerald-100 bg-emerald-50/20 text-emerald-600" 
          : "border-rose-100 bg-rose-50/20 text-rose-500";

        addNotification("Client", typeStr, `Corporate Document Audited: ${targetDoc.docType}`, bodyStr, colorStr);
      }
    }
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoc || !noteText) return;

    handleStatusChange(selectedDoc.id, selectedDoc.status, noteText);
    setNoteText("");
    setShowNoteForm(false);
  };

  // Simulated PDF Viewer styled using standard CSS
  const renderSimulatedPDF = (doc: AuditDoc) => {
    const isApproved = doc.status === "Approved";
    const isRejected = doc.status === "Rejected";
    const isExpired = doc.status === "Expired";
    const isUnderReview = doc.status === "Under Review";

    let stampStyle = "";
    let stampText = "";
    if (isApproved) {
      stampStyle = "border-emerald-500 text-emerald-500";
      stampText = "VERIFIED APPROVED";
    } else if (isRejected) {
      stampStyle = "border-rose-500 text-rose-500";
      stampText = "REJECTED COMPLIANCE FAILURE";
    } else if (isExpired) {
      stampStyle = "border-slate-400 text-slate-500";
      stampText = "EXPIRED REGISTER";
    } else if (isUnderReview) {
      stampStyle = "border-purple-500 text-purple-500";
      stampText = "PENDING INSPECTION";
    }

    if (doc.docType === "GST Certification") {
      return (
        <div className="w-full border border-stone-300 rounded-lg p-5 bg-stone-50 font-serif text-[10px] text-stone-800 shadow-inner relative flex flex-col justify-between min-h-[300px]">
          {/* Header */}
          <div className="text-center border-b border-stone-300 pb-2.5">
            <p className="font-extrabold tracking-wide uppercase text-stone-900">GOVERNMENT OF INDIA</p>
            <p className="font-bold text-[8px] text-stone-500">FORM GST REG-06</p>
            <p className="font-extrabold uppercase text-[9px] text-stone-700 mt-1">Registration Certificate</p>
          </div>

          {/* Certificate Body */}
          <div className="space-y-2 my-3 font-semibold text-stone-700">
            <div className="flex justify-between border-b border-stone-200/50 pb-1">
              <span className="text-stone-400 font-bold uppercase text-[7px]">Registration Number</span>
              <span className="font-mono text-stone-900 font-bold">27AAAAA1111A1Z5</span>
            </div>
            <div className="flex justify-between border-b border-stone-200/50 pb-1">
              <span className="text-stone-400 font-bold uppercase text-[7px]">Legal Name</span>
              <span className="text-stone-900 font-bold">{doc.client}</span>
            </div>
            <div className="flex justify-between border-b border-stone-200/50 pb-1">
              <span className="text-stone-400 font-bold uppercase text-[7px]">Constitution of Business</span>
              <span className="text-stone-900 font-bold">Private Limited Company</span>
            </div>
            <div className="flex justify-between border-b border-stone-200/50 pb-1">
              <span className="text-stone-400 font-bold uppercase text-[7px]">Jurisdictional Office</span>
              <span className="text-stone-900 font-bold">BKC Ward-2, Mumbai GST Division</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-400 font-bold uppercase text-[7px]">Date of Issue</span>
              <span className="font-mono text-stone-900 font-bold">{doc.date}</span>
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-between items-end border-t border-stone-300 pt-2 shrink-0">
            <div className="text-[7px] text-stone-400 leading-normal">
              <p>Digitally signed by GST Portal registry</p>
              <p>Verification Code: 9942A829CD</p>
            </div>
            <div className="text-center font-bold text-stone-600 border border-dashed border-stone-300 px-2 py-0.5 bg-stone-100/30">
              <span className="text-[7px] uppercase tracking-widest font-black">GST REGISTERED</span>
            </div>
          </div>

          {/* Rotated Audit Stamp */}
          {stampText && (
            <div className={`border-2 ${stampStyle} font-black uppercase text-[10px] px-3 py-1 rounded inline-block transform -rotate-12 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-90 shadow-md bg-white/95 tracking-wider text-center`}>
              {stampText}
            </div>
          )}
        </div>
      );
    } else if (doc.docType === "MSME Udyam Cert") {
      return (
        <div className="w-full border border-stone-300 rounded-lg p-5 bg-stone-50 font-serif text-[10px] text-stone-800 shadow-inner relative flex flex-col justify-between min-h-[300px]">
          {/* Header */}
          <div className="text-center border-b border-stone-300 pb-2.5">
            <p className="font-extrabold tracking-wide uppercase text-stone-900">UDYAM REGISTRATION CERTIFICATE</p>
            <p className="font-bold text-[8px] text-stone-500">MINISTRY OF MICRO, SMALL & MEDIUM ENTERPRISES</p>
          </div>

          {/* Certificate Body */}
          <div className="space-y-2 my-3 font-semibold text-stone-700">
            <div className="flex justify-between border-b border-stone-200/50 pb-1">
              <span className="text-stone-400 font-bold uppercase text-[7px]">UDYAM REGISTRATION NUMBER</span>
              <span className="font-mono text-stone-900 font-bold">UDYAM-MH-23-0001234</span>
            </div>
            <div className="flex justify-between border-b border-stone-200/50 pb-1">
              <span className="text-stone-400 font-bold uppercase text-[7px]">NAME OF ENTERPRISE</span>
              <span className="text-stone-900 font-bold">{doc.client}</span>
            </div>
            <div className="flex justify-between border-b border-stone-200/50 pb-1">
              <span className="text-stone-400 font-bold uppercase text-[7px]">ENTERPRISE TYPE</span>
              <span className="text-stone-900 font-bold text-emerald-600">MEDIUM ENTERPRISE</span>
            </div>
            <div className="flex justify-between border-b border-stone-200/50 pb-1">
              <span className="text-stone-400 font-bold uppercase text-[7px]">MAJOR ACTIVITY</span>
              <span className="text-stone-900 font-bold">SERVICES (CIVIL CONTRACTING)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-400 font-bold uppercase text-[7px]">DATE OF REGISTRATION</span>
              <span className="font-mono text-stone-900 font-bold">{doc.date}</span>
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-between items-end border-t border-stone-300 pt-2 shrink-0">
            <div className="text-[7px] text-stone-400">
              {doc.notes ? <p>{doc.notes}</p> : null}
              <p>Category eligibility checked</p>
            </div>
            <div className="text-center font-bold text-stone-600 border border-dashed border-stone-300 px-2 py-0.5 bg-stone-100/30">
              <span className="text-[7px] uppercase tracking-widest font-black text-emerald-600">UDYAM VALID</span>
            </div>
          </div>

          {/* Rotated Audit Stamp */}
          {stampText && (
            <div className={`border-2 ${stampStyle} font-black uppercase text-[10px] px-3 py-1 rounded inline-block transform -rotate-12 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-90 shadow-md bg-white/95 tracking-wider text-center`}>
              {stampText}
            </div>
          )}
        </div>
      );
    } else if (doc.docType === "Bank Solvency Certificate") {
      return (
        <div className="w-full border border-stone-300 rounded-lg p-5 bg-stone-50 font-serif text-[10px] text-stone-800 shadow-inner relative flex flex-col justify-between min-h-[300px]">
          {/* Header */}
          <div className="text-center border-b border-stone-300 pb-2.5">
            <p className="font-extrabold tracking-wide uppercase text-stone-900 text-blue-800">STATE BANK OF INDIA</p>
            <p className="font-bold text-[8px] text-stone-500">BKC Branch, Mumbai Metro Area</p>
          </div>

          {/* Certificate Body */}
          <div className="my-3 font-semibold text-stone-700 space-y-2 text-justify leading-relaxed">
            <p className="text-[7px] font-bold text-slate-500 uppercase">SOLVENCY CERTIFICATE</p>
            <p>
              This is to certify that to the best of our knowledge and information, <strong className="text-stone-900">{doc.client}</strong>, 
              having registered offices in Mumbai, is solvent up to a limit of <strong className="text-stone-900 font-mono">₹ 10.00 Crores (Rupees Ten Crores Only)</strong> as on date.
            </p>
            <p>This solvency certificate is issued without any risk or responsibility on the part of the bank or its officers.</p>
          </div>

          {/* Footer */}
          <div className="flex justify-between items-end border-t border-stone-300 pt-2 shrink-0">
            <div className="text-[7px] text-stone-400">
              <p>Reference: SBI-BKC-SOL-2026</p>
              <p>Signed: Branch Chief Manager</p>
            </div>
            <div className="text-center font-bold text-stone-600 border border-dashed border-stone-300 px-2 py-0.5 bg-stone-100/30">
              <span className="text-[7px] uppercase tracking-widest font-black text-blue-700">SBI SOLVENT</span>
            </div>
          </div>

          {/* Rotated Audit Stamp */}
          {stampText && (
            <div className={`border-2 ${stampStyle} font-black uppercase text-[10px] px-3 py-1 rounded inline-block transform -rotate-12 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-90 shadow-md bg-white/95 tracking-wider text-center`}>
              {stampText}
            </div>
          )}
        </div>
      );
    } else {
      return (
        <div className="w-full border border-stone-300 rounded-lg p-5 bg-stone-50 font-serif text-[10px] text-stone-800 shadow-inner relative flex flex-col justify-between min-h-[300px]">
          {/* Header */}
          <div className="text-center border-b border-stone-300 pb-2.5">
            <p className="font-extrabold tracking-wide uppercase text-stone-900 text-rose-800">ISO 9001:2015 CERTIFICATION</p>
            <p className="font-bold text-[8px] text-stone-500">APEX QUALITY MANAGEMENT REGISTRARS</p>
          </div>

          {/* Certificate Body */}
          <div className="space-y-2 my-3 font-semibold text-stone-700">
            <div className="flex justify-between border-b border-stone-200/50 pb-1">
              <span className="text-stone-400 font-bold uppercase text-[7px]">CERTIFICATE NUMBER</span>
              <span className="font-mono text-stone-900 font-bold">ISO-9001-APEX-2991</span>
            </div>
            <div className="flex justify-between border-b border-stone-200/50 pb-1">
              <span className="text-stone-400 font-bold uppercase text-[7px]">CERTIFIED ORGANIZATION</span>
              <span className="text-stone-900 font-bold">{doc.client}</span>
            </div>
            <div className="flex justify-between border-b border-stone-200/50 pb-1">
              <span className="text-stone-400 font-bold uppercase text-[7px]">SCOPE OF ASSESSMENT</span>
              <span className="text-stone-900 font-bold">Civil Projects, Highway Bridges, & Canal Overlays</span>
            </div>
            <div className="flex justify-between border-b border-stone-200/50 pb-1">
              <span className="text-stone-400 font-bold uppercase text-[7px]">EXPIRATION DATE</span>
              <span className="font-mono text-rose-600 font-black">DECEMBER 15, 2025</span>
            </div>
            <div className="flex justify-between text-rose-600">
              <span className="text-stone-400 font-bold uppercase text-[7px]">VALIDITY STATUS</span>
              <span className="font-bold uppercase text-[7px] text-rose-600">EXPIRED</span>
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-between items-end border-t border-stone-300 pt-2 shrink-0">
            <div className="text-[7px] text-stone-400">
              <p>Accreditation Code: UKAS-042</p>
              <p>Audit standard check failed (2026)</p>
            </div>
            <div className="text-center font-bold text-stone-600 border border-dashed border-stone-300 px-2 py-0.5 bg-stone-100/30">
              <span className="text-[7px] uppercase tracking-widest font-black text-rose-600">EXPIRED CERT</span>
            </div>
          </div>

          {/* Rotated Audit Stamp */}
          {stampText && (
            <div className={`border-2 ${stampStyle} font-black uppercase text-[10px] px-3 py-1 rounded inline-block transform -rotate-12 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-90 shadow-md bg-white/95 tracking-wider text-center`}>
              {stampText}
            </div>
          )}
        </div>
      );
    }
  };

  // Render OCR checks checklist panel based on selected doc type
  const renderOCRChecks = (doc: AuditDoc) => {
    if (doc.docType === "GST Certification") {
      return (
        <div className="space-y-1.5 border border-slate-100 rounded-lg p-3 bg-slate-50/50 text-[10px] font-semibold text-slate-700">
          <span className="text-[8px] text-slate-500 uppercase font-black tracking-wider block mb-1">OCR Integrity Checks</span>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>Format Validation: Valid GSTIN format (98% confidence)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>Registry Match: Matching Entity name in Central Portal</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>Security Signature: Digital Cryptographic seal verified</span>
          </div>
        </div>
      );
    } else if (doc.docType === "MSME Udyam Cert") {
      return (
        <div className="space-y-1.5 border border-slate-100 rounded-lg p-3 bg-slate-50/50 text-[10px] font-semibold text-slate-700">
          <span className="text-[8px] text-slate-500 uppercase font-black tracking-wider block mb-1">OCR Integrity Checks</span>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>NIC Codes Match: Civil/works contracting code matches scope</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>EMD Exemption Check: Exemption category 'Medium' qualified</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>Portal Registry: Matches MSME Ministry Database</span>
          </div>
        </div>
      );
    } else if (doc.docType === "Bank Solvency Certificate") {
      return (
        <div className="space-y-1.5 border border-slate-100 rounded-lg p-3 bg-slate-50/50 text-[10px] font-semibold text-slate-700">
          <span className="text-[8px] text-slate-500 uppercase font-black tracking-wider block mb-1">OCR Integrity Checks</span>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>Valuation Ceiling: Checked solvency amount ₹ 10.00 Crores</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>Official Stamp Check: Authorized signatory match detected</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>Solvency Period: Certificate dated within current cycle</span>
          </div>
        </div>
      );
    } else {
      return (
        <div className="space-y-1.5 border border-slate-100 rounded-lg p-3 bg-slate-50/50 text-[10px] font-semibold text-slate-700">
          <span className="text-[8px] text-slate-500 uppercase font-black tracking-wider block mb-1">OCR Integrity Checks</span>
          <div className="flex items-center gap-1.5">
            <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            <span className="text-rose-600 font-bold">Expiry Date Check: Expiration date Dec 2025 has passed</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>Scope Analysis: Matches Civil contracting limits</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>Issuer Registry: Verified active Apex Registrar seal</span>
          </div>
        </div>
      );
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] p-6 space-y-6 overflow-y-auto font-sans">
      
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-4 shrink-0">
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
            <FolderLock className="w-4 h-4 text-slate-600" />
            Analyst Document Verification Workspace
          </h2>
          <p className="text-[10px] text-slate-500 font-medium">Verify bidder GST, PAN, MSME classification, ISO certs, and bank solvency documentation.</p>
        </div>
        <div className="text-[10px] font-bold text-slate-600 bg-white border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5 shadow-sm">
          <Clock className="w-3.5 h-3.5 text-slate-500" />
          <span>Session: {analystName} (Analyst)</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 shrink-0">
        
        {/* Document Ledger (2/3 width) */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between shadow-sm min-h-[350px]">
          <div className="space-y-1 mb-4">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-slate-600" />
              Verification Ledger
            </h3>
          </div>

          <div className="flex-grow overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[9px] tracking-wider bg-slate-50">
                  <th className="py-2.5 px-3">Client Entity</th>
                  <th className="py-2.5 px-3">Document Type</th>
                  <th className="py-2.5 px-3">Filename</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {docs.map((doc) => (
                  <tr key={doc.id} className={`hover:bg-slate-50/50 transition-colors ${selectedDoc?.id === doc.id ? "bg-slate-50" : ""}`}>
                    <td className="py-3 px-3 text-slate-800 font-bold">{doc.client}</td>
                    <td className="py-3 px-3 text-slate-600 font-semibold">{doc.docType}</td>
                    <td className="py-3 px-3 text-slate-600 font-mono text-[10px]">{doc.file}</td>
                    <td className="py-3 px-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-extrabold border ${
                        doc.status === "Approved" 
                          ? "bg-emerald-50 border-emerald-300 text-emerald-600" 
                          : doc.status === "Rejected"
                          ? "bg-rose-50 border-rose-200 text-rose-600"
                          : doc.status === "Expired"
                          ? "bg-slate-50 border-slate-200 text-slate-600"
                          : doc.status === "Under Review"
                          ? "bg-purple-50 border-purple-300 text-purple-600 animate-pulse"
                          : "bg-amber-50 border-amber-300 text-amber-600"
                      }`}>
                        {doc.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button 
                        onClick={() => {
                          if (doc.status === "Pending") {
                            handleStatusChange(doc.id, "Under Review");
                          } else {
                            setSelectedDoc(doc);
                          }
                        }}
                        className="text-[10px] text-blue-600 hover:text-blue-800 hover:underline font-extrabold cursor-pointer flex items-center gap-1 ml-auto"
                      >
                        <span>Inspect Dossier</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Audit Inspector Panel (1/3 width) */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-bold text-slate-700 border-b border-slate-100 pb-2.5 uppercase tracking-wider mb-4">
              Audit Inspector Panel
            </h3>

            {selectedDoc ? (
              <div className="space-y-4">
                
                {/* Dossier Twin simulated Preview */}
                {renderSimulatedPDF(selectedDoc)}

                {/* OCR check details */}
                {renderOCRChecks(selectedDoc)}

                <div className="space-y-2 text-xs font-semibold">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[8px] text-slate-500 font-bold uppercase block">Company Name</span>
                      <p className="text-slate-800 mt-0.5 text-[10px]">{selectedDoc.client}</p>
                    </div>
                    <div>
                      <span className="text-[8px] text-slate-500 font-bold uppercase block">Doc Type</span>
                      <p className="text-slate-800 mt-0.5 text-[10px]">{selectedDoc.docType}</p>
                    </div>
                  </div>
                  {selectedDoc.notes && (
                    <div className="border border-slate-100 p-2.5 rounded bg-slate-50">
                      <span className="text-[8px] text-slate-500 font-bold uppercase block">Verification Remarks</span>
                      <p className="text-slate-600 font-semibold mt-1 italic">"{selectedDoc.notes}"</p>
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="space-y-2 pt-3 border-t border-slate-100 shrink-0">
                  <div className="flex gap-2">
                    <button 
                      onClick={() => handleStatusChange(selectedDoc.id, "Approved")}
                      className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors shadow-sm"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                    <button 
                      onClick={() => handleStatusChange(selectedDoc.id, "Rejected")}
                      className="flex-1 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors shadow-sm"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <button 
                      onClick={() => handleStatusChange(selectedDoc.id, "Expired")}
                      className="flex-1 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    >
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>Reupload Req</span>
                    </button>
                    <button 
                      onClick={() => setShowNoteForm(!showNoteForm)}
                      className="flex-1 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Add Remark</span>
                    </button>
                  </div>
                </div>

                {/* Notes Form Dialog popup */}
                {showNoteForm && (
                  <form onSubmit={handleAddNote} className="space-y-2 pt-2 border-t border-slate-100">
                    <label className="text-[8px] font-bold text-slate-500 uppercase tracking-wider block">Add Auditor Remark</label>
                    <textarea 
                      value={noteText}
                      onChange={e => setNoteText(e.target.value)}
                      placeholder="Enter compliance check comments or rejection reasons..."
                      className="w-full border border-slate-200 rounded p-2 text-xs text-slate-800"
                      rows={2}
                    />
                    <div className="flex justify-end gap-2">
                      <button 
                        type="submit" 
                        className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded text-[9px] font-bold cursor-pointer"
                      >
                        Save Remark
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              <div className="text-center py-20 text-slate-500 italic text-xs space-y-2">
                <FolderLock className="w-8 h-8 text-slate-300 mx-auto" />
                <p>Select a verification item from the ledger queue to load the inspector panel.</p>
              </div>
            )}
          </div>

          <div className="mt-6 border-t border-slate-100 pt-4 flex items-start gap-2 text-[9px] text-slate-500 font-semibold leading-normal">
            <ShieldAlert className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
            <span>Auditing flags are saved permanently to the client's corporate index. Verify registry codes before locking status.</span>
          </div>
        </div>

      </div>

      {/* Historical Verification Logs */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col shadow-sm">
        <div className="space-y-1 mb-4 flex items-center justify-between border-b border-slate-100 pb-2">
          <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
            <User className="w-4 h-4 text-slate-600" />
            Verification History Ledger
          </h3>
          <span className="text-[9px] text-slate-500 font-bold uppercase">Archived records</span>
        </div>

        <div className="overflow-x-auto max-h-60">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[9px] tracking-wider bg-slate-50">
                <th className="py-2.5 px-3">Client Entity</th>
                <th className="py-2.5 px-3">Document Type</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Auditor</th>
                <th className="py-2.5 px-3">Verified Date</th>
                <th className="py-2.5 px-3 text-right">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 italic text-[11px]">No audit log entries archived in the registry.</td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3 px-3 text-slate-800 font-bold">{log.client}</td>
                    <td className="py-3 px-3 text-slate-600 font-semibold">{log.docType}</td>
                    <td className="py-3 px-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-[8px] font-extrabold border ${
                        log.status === "Approved" 
                          ? "bg-emerald-50 border-emerald-300 text-emerald-600" 
                          : log.status === "Rejected"
                          ? "bg-rose-50 border-rose-200 text-rose-600"
                          : log.status === "Expired"
                          ? "bg-slate-50 border-slate-200 text-slate-600"
                          : "bg-purple-50 border-purple-300 text-purple-600"
                      }`}>
                        {log.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-600 font-semibold">{log.assignedAnalyst}</td>
                    <td className="py-3 px-3 text-slate-600 font-mono text-[9px]">{log.verifiedDate}</td>
                    <td className="py-3 px-3 text-slate-600 text-right italic font-semibold max-w-[250px] truncate" title={log.remarks}>{log.remarks}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}

"use client";

import React, { useState, useEffect } from "react";
import { 
  LifeBuoy, Mail, Phone, MessageSquare, ChevronDown, ChevronUp, 
  Send, FileText, CheckCircle2, Clock, AlertTriangle, Search, HelpCircle, Paperclip
} from "lucide-react";
import confetti from "canvas-confetti";
import { fetchSupportTickets, createSupportTicket } from "@/lib/api";

interface Ticket {
  id: string;
  subject: string;
  category: "Billing" | "Technical" | "Compliance" | "General";
  status: "Resolved" | "Under Review" | "Open";
  date: string;
  description: string;
  reply?: string;
}

export default function ClientSupport() {
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [category, setCategory] = useState<Ticket["category"]>("General");
  const [searchQuery, setSearchQuery] = useState("");
  const [success, setSuccess] = useState(false);
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const [username] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("tendersathi_username") || "demo_client";
    }
    return "demo_client";
  });

  const [tickets, setTickets] = useState<Ticket[]>([]);

  const loadTickets = async () => {
    try {
      const data = await fetchSupportTickets(username);
      setTickets((data || []).map((t: any) => ({
        id: t.ticket_id,
        subject: t.subject,
        category: t.category,
        status: t.status,
        date: t.created_date,
        description: t.description,
        reply: t.reply
      })));
    } catch (err) {
      console.warn("Backend support API is offline", err);
    }
  };

  useEffect(() => {
    loadTickets();
  }, [username]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject || !message) return;

    try {
      const savedTicket = await createSupportTicket({
        client_username: username,
        subject,
        category,
        description: message
      });
      if (savedTicket) {
        await loadTickets();
      } else {
        throw new Error("API returned null response");
      }
    } catch (err) {
      console.warn("Backend support API is offline, storing ticket locally", err);
      const newTicket: Ticket = {
        id: "TS-" + Math.floor(1000 + Math.random() * 9000),
        subject,
        category,
        status: "Open",
        date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
        description: message
      };
      setTickets([newTicket, ...tickets]);
    }

    setSubject("");
    setMessage("");
    setSuccess(true);
    confetti({
      particleCount: 80,
      spread: 60,
      colors: ["#4f46e5", "#10b981"]
    });
    setTimeout(() => setSuccess(false), 3000);
  };

  const faqs = [
    {
      q: "How is my Tender Readiness Score calculated?",
      a: "Tender Readiness is computed dynamically from your profile completeness weights: GST validity (15%), PAN verification (10%), MSME status (15%), complete 4-year financial data (20%), at least 4 vault documents (20%), and past projects track records (20%)."
    },
    {
      q: "How long does document validation take?",
      a: "Our compliance analysts verify and audit submitted documents within 24-48 business hours. You will receive an immediate inbox alert once the document status updates to 'Approved'."
    },
    {
      q: "Can I add multiple bid coordinators?",
      a: "Yes. Navigate to the Team Configuration tab on the sidebar. You can invite team members as Editor, Bid Manager, Manager, or Viewer, granting different clearance permissions."
    },
    {
      q: "How does the Bid Capacity calculator work?",
      a: "It implements the official government bidding formula: 2 * A * N - B, where A is your maximum turnover in the last 5 years, N is the project period in years, and B is the value of your active ongoing commitments."
    }
  ];

  const filteredFaqs = faqs.filter(
    f => f.q.toLowerCase().includes(searchQuery.toLowerCase()) || 
         f.a.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full bg-slate-50/50 p-4 md:p-6 space-y-6 overflow-y-auto font-sans">
      
      {/* Title Header */}
      <div className="space-y-1 border-b border-slate-200/80 pb-4">
        <h2 className="text-xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
          <LifeBuoy className="w-5 h-5 text-indigo-600" />
          Support & Assistance Center
        </h2>
        <p className="text-xs text-slate-600 font-medium">
          Open help tickets, read workspace documentation, or contact TenderSathi administration.
        </p>
      </div>

      {/* Grid workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* Left Side: Ticket creation form & FAQs (2/3 width) */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Form */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
            <div className="border-b border-slate-100 pb-2">
              <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider">Submit Support Ticket</h3>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Ticket Subject</label>
                  <input 
                    type="text" 
                    value={subject} 
                    onChange={e => setSubject(e.target.value)}
                    placeholder="e.g. MSME Verification update request"
                    required
                    className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none text-slate-900 bg-slate-50/20 font-semibold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Category</label>
                  <select 
                    value={category} 
                    onChange={e => setCategory(e.target.value as any)}
                    className="w-full border border-slate-200 rounded px-3 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-semibold text-slate-750 bg-white"
                  >
                    <option value="General">General Inquiries</option>
                    <option value="Compliance">Compliance & Audits</option>
                    <option value="Technical">Technical Support</option>
                    <option value="Billing">Billing & Renewal</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Detailed Message Description</label>
                <textarea 
                  value={message} 
                  onChange={e => setMessage(e.target.value)}
                  rows={4}
                  placeholder="Describe your issue or query in detail..."
                  required
                  className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none text-slate-900 bg-slate-50/20 font-semibold"
                />
              </div>

              <div className="flex justify-between items-center pt-2">
                <button
                  type="button"
                  onClick={() => alert("Simulating file attachment upload...")}
                  className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-[10px] text-slate-600 font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  <Paperclip className="w-3.5 h-3.5" /> Attach Files
                </button>

                <button 
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-blue-700 hover:from-indigo-700 hover:to-blue-800 text-white font-bold rounded-lg text-xs flex items-center gap-1.5 shadow-md hover:shadow-lg cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Submit Ticket
                </button>
              </div>
            </form>
          </div>

          {/* FAQ Accordions */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-100 pb-2">
              <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4 text-indigo-600" />
                Frequently Asked Questions
              </h3>
              
              {/* FAQ Search */}
              <div className="relative w-full sm:w-48">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2 top-2" />
                <input 
                  type="text" 
                  placeholder="Search FAQ..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg pl-7 pr-3 py-1 text-[11px] focus:outline-indigo-500 bg-slate-50/50"
                />
              </div>
            </div>

            <div className="space-y-2">
              {filteredFaqs.map((faq, idx) => {
                const isOpen = activeFaq === idx;
                return (
                  <div key={idx} className="border border-slate-100 rounded-lg overflow-hidden">
                    <button
                      onClick={() => setActiveFaq(isOpen ? null : idx)}
                      className="w-full p-3 bg-slate-50/40 hover:bg-slate-50 flex justify-between items-center text-xs font-bold text-slate-700 text-left cursor-pointer"
                    >
                      <span>{faq.q}</span>
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    {isOpen && (
                      <div className="p-3 bg-white border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {/* Right Side: Quick contacts & History (1/3 width) */}
        <div className="space-y-6">
          
          {/* Quick Channels */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
            <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block">Direct Contact Channels</span>
            
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-100 bg-slate-50/20">
                <Phone className="w-4 h-4 text-indigo-600" />
                <div>
                  <span className="text-[8px] font-bold text-slate-500 uppercase tracking-wider block">Audits Helpline</span>
                  <strong className="text-xs text-slate-700">+91 22 4987 6543</strong>
                </div>
              </div>

              <div className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-100 bg-slate-50/20">
                <Mail className="w-4 h-4 text-cyan-500" />
                <div>
                  <span className="text-[8px] font-bold text-slate-500 uppercase tracking-wider block">Support Inbox</span>
                  <strong className="text-xs text-slate-700">support@tendersathi.in</strong>
                </div>
              </div>

              <div className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-100 bg-slate-50/20">
                <MessageSquare className="w-4 h-4 text-emerald-500" />
                <div>
                  <span className="text-[8px] font-bold text-slate-500 uppercase tracking-wider block">Operational Hours</span>
                  <strong className="text-xs text-slate-700">Mon - Sat, 9am - 7pm IST</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Active Cases Ticket History */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
            <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block">Support Cases Log</span>
            
            <div className="space-y-4 max-h-[300px] overflow-y-auto">
              {tickets.map(t => (
                <div key={t.id} className="border border-slate-100 hover:border-indigo-500/20 rounded-lg p-3 space-y-2.5 bg-slate-50/20 hover:shadow-sm transition-all text-xs">
                  <div className="flex justify-between items-start">
                    <span className="font-mono font-bold text-[10px] text-slate-500">{t.id}</span>
                    <span className={`px-2 py-0.5 rounded text-[8px] font-bold border uppercase ${
                      t.status === "Resolved" 
                        ? "bg-emerald-50 border-emerald-100 text-emerald-600" 
                        : t.status === "Under Review" 
                        ? "bg-indigo-50 border-indigo-100 text-indigo-600 animate-pulse" 
                        : "bg-slate-50 border-slate-200 text-slate-600"
                    }`}>
                      {t.status}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <h4 className="font-bold text-slate-800 leading-snug">{t.subject}</h4>
                    <span className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">{t.category} | {t.date}</span>
                  </div>

                  <p className="text-[10.5px] text-slate-600 leading-relaxed bg-white border border-slate-100 p-2 rounded">
                    {t.description}
                  </p>

                  {t.reply && (
                    <div className="bg-indigo-50/40 border-l-2 border-indigo-500 p-2 rounded text-[10px] text-slate-600 leading-normal">
                      <strong>TenderSathi:</strong> {t.reply}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>

      {success && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded shadow bg-slate-900 border border-slate-800 text-white flex items-center gap-2 text-xs font-bold font-sans animate-bounce">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Support ticket logged successfully!</span>
        </div>
      )}

    </div>
  );
}

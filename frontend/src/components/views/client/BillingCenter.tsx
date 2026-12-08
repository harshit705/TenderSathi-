"use client";

import React, { useState, useEffect } from "react";
import { CreditCard, ShieldCheck, CheckCircle2, ChevronRight, Play, X, Printer } from "lucide-react";
import { getErpMembers, getErpTenders, useStorageSync, STORAGE_KEYS } from "@/lib/erpState";
import { fetchBillingPlans, fetchInvoices, fetchCurrentPlan, updateCurrentPlan, createInvoice } from "@/lib/api";

export default function BillingCenter() {
  const [username] = useState(() =>
    typeof window !== "undefined" ? localStorage.getItem("tendersathi_username") || "demo_client" : "demo_client"
  );
  const [membersCount, setMembersCount] = useState(0);
  const [activeReviews, setActiveReviews] = useState(0);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [currentPlan, setCurrentPlan] = useState<any>(null);
  const [invoiceList, setInvoiceList] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([
      fetchBillingPlans(),
      fetchInvoices(username),
      fetchCurrentPlan(username),
    ]).then(([fetchedPlans, fetchedInvoices, planName]) => {
      setPlans(fetchedPlans);
      setInvoiceList(fetchedInvoices.map((inv: any) => ({
        invoiceId: inv.invoice_id,
        date: inv.date,
        amount: inv.amount,
        status: inv.status,
      })));
      const matched = fetchedPlans.find((p: any) => p.name === planName);
      if (matched) setCurrentPlan({ name: matched.name, rate: matched.rate, maxPortals: matched.max_portals, maxStorage: matched.max_storage, maxReviews: matched.max_reviews, maxMembers: matched.max_members });
    });

    try {
      const members = getErpMembers();
      setMembersCount(members.length);
    } catch {}

    try {
      const tenders = getErpTenders();
      setActiveReviews(tenders.filter(t => t.status === "Assigned" || t.status === "Under Review").length);
    } catch {}
  }, [username]);

  useStorageSync(STORAGE_KEYS.MEMBERS, () => {
    try { setMembersCount(getErpMembers().length); } catch {}
  });

  useStorageSync(STORAGE_KEYS.TENDERS, () => {
    try { setActiveReviews(getErpTenders().filter(t => t.status === "Assigned" || t.status === "Under Review").length); } catch {}
  });

  const PLANS = plans.map((p: any) => ({
    name: p.name,
    rate: p.rate,
    maxPortals: p.max_portals,
    maxStorage: p.max_storage,
    maxReviews: p.max_reviews,
    maxMembers: p.max_members,
  }));

  const handleUpgrade = async (plan: typeof PLANS[0]) => {
    setCurrentPlan(plan);
    const newInvoice = {
      // eslint-disable-next-line react-hooks/purity
      invoiceId: `INV-${Date.now()}`,
      date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      amount: plan.rate,
      status: "Paid",
    };
    setInvoiceList(prev => [newInvoice, ...prev]);
    await updateCurrentPlan(username, plan.name);
    await createInvoice({ invoice_id: newInvoice.invoiceId, client_username: username, date: newInvoice.date, amount: plan.rate });
    setShowUpgradeModal(false);
  };

  const openReceipt = (inv: any) => {
    setSelectedInvoice(inv);
    setShowReceiptModal(true);
  };

  const formatCurrency = (val: number) => {
    return `₹ ${val.toLocaleString("en-IN")}`;
  };

  const usageStats = [
    { label: "Tracked Portals", current: 10, max: currentPlan?.maxPortals ?? 0, unit: "portals" },
    { label: "Document Storage", current: 1.2, max: currentPlan?.maxStorage ?? 0, unit: "GB" },
    { label: "Bid Reviews", current: activeReviews, max: currentPlan?.maxReviews ?? 0, unit: "reviews/mo" },
    { label: "Team Accounts", current: membersCount, max: currentPlan?.maxMembers ?? 0, unit: "members" },
  ];

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] p-6 space-y-6 overflow-y-auto font-sans">
      
      {/* Page Header */}
      <div className="space-y-1">
        <h2 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-slate-600" />
          Subscription & Billing Center
        </h2>
        <p className="text-xs text-slate-500 font-medium">Verify active plan details, invoice histories, and current allocation quotas.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Invoice & Current Plan details (2/3 width) */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Plan Summary Card */}
          <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
            <div className="space-y-1">
              <span className="text-xs font-bold text-blue-600 uppercase tracking-wider block">Active Workspace Plan</span>
              <h3 className="text-base font-black text-slate-800">{currentPlan?.name ?? "Loading…"}</h3>
              <p className="text-xs text-slate-600 font-medium">Next renewal on <span className="font-bold">June 28, 2026</span> via Auto-pay.</p>
              <button 
                onClick={() => setShowUpgradeModal(true)}
                className="mt-2 text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline flex items-center gap-0.5 cursor-pointer"
              >
                Change or Upgrade Plan &rarr;
              </button>
            </div>
            
            <div className="bg-[#F8FAFC] border border-slate-200 p-4 rounded-lg flex items-center gap-3 shrink-0 shadow-sm">
              <div>
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Billing Rate</span>
                <p className="text-lg font-black text-slate-800 font-mono">{currentPlan ? formatCurrency(currentPlan.rate) : "—"} <span className="text-xs font-semibold text-slate-500 font-sans">/mo</span></p>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded font-extrabold bg-emerald-50 border border-emerald-200 text-emerald-600 uppercase">
                Active
              </span>
            </div>
          </div>

          {/* Invoice Table */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between shadow-sm">
            <div className="space-y-1 mb-4">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Invoice History</h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[11px] tracking-wider bg-slate-50/50">
                    <th className="py-2.5 px-3">Invoice ID</th>
                    <th className="py-2.5 px-3">Billing Date</th>
                    <th className="py-2.5 px-3">Amount</th>
                    <th className="py-2.5 px-3">Clearance Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {invoiceList.map((inv) => (
                    <tr key={inv.invoiceId} className="hover:bg-slate-50">
                      <td className="py-3 px-3 font-mono text-slate-600 font-bold">{inv.invoiceId}</td>
                      <td className="py-3 px-3 text-slate-600">{inv.date}</td>
                      <td className="py-3 px-3 text-slate-800 font-bold font-mono">{formatCurrency(inv.amount)}</td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold border bg-emerald-50 border-emerald-200 text-emerald-600 uppercase">
                          {inv.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button 
                          onClick={() => openReceipt(inv)}
                          className="text-xs font-bold text-blue-600 hover:underline flex items-center justify-end gap-0.5 ml-auto cursor-pointer"
                        >
                          <span>Receipt PDF</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>

        {/* Quotas & Limits (1/3 width) */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between shadow-sm">
          <div>
            <div className="space-y-1 mb-5">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-100 pb-2.5">
                <ShieldCheck className="w-4 h-4 text-slate-600" />
                Usage Allocations
              </h3>
            </div>

            <div className="space-y-5">
              {usageStats.map((stat, idx) => {
                const percent = Math.floor((stat.current / stat.max) * 100);
                return (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-bold text-slate-600">{stat.label}</span>
                      <span className="text-slate-600 font-semibold font-mono text-[11px]">
                        {stat.current} / {stat.max} {stat.unit}
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all duration-300 ${
                          percent >= 100 
                            ? "bg-rose-500" 
                            : percent >= 75 
                            ? "bg-amber-500 animate-pulse" 
                            : "bg-blue-600"
                        }`}
                        style={{ width: `${Math.min(percent, 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-8 border-t border-slate-100 pt-4 text-xs text-slate-500 font-semibold leading-normal">
            To lift active platform limits or upgrade active reviews, contact your TenderSathi platform Administrator.
          </div>
        </div>

      </div>

      {/* Upgrade Plan Modal */}
      {showUpgradeModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                Select Subscription Plan
              </h4>
              <button 
                onClick={() => setShowUpgradeModal(false)}
                className="text-slate-500 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <div className="space-y-3">
              {PLANS.map((plan) => {
                const isCurrent = plan.name === currentPlan?.name;
                return (
                  <div 
                    key={plan.name} 
                    className={`p-4 border rounded-lg flex flex-col justify-between gap-3 transition-all ${
                      isCurrent 
                        ? "border-blue-600 bg-blue-50/20" 
                        : "border-slate-200 hover:border-slate-300 bg-slate-50/30"
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <h5 className="font-extrabold text-xs text-slate-800">{plan.name}</h5>
                        <p className="text-[10px] text-slate-500 font-semibold mt-1">
                          {plan.maxPortals} Portals • {plan.maxStorage} GB • {plan.maxReviews} Reviews/mo • {plan.maxMembers} Members
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono font-black text-sm text-slate-800">{formatCurrency(plan.rate)}</span>
                        <span className="text-[9px] text-slate-500 block font-semibold">/ month</span>
                      </div>
                    </div>
                    
                    {!isCurrent && (
                      <button 
                        onClick={() => handleUpgrade(plan)}
                        className="w-full py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-bold text-xs cursor-pointer text-center"
                      >
                        Activate Plan
                      </button>
                    )}
                    {isCurrent && (
                      <span className="text-[10px] text-blue-600 font-bold border border-blue-200 bg-white rounded py-1 px-3 text-center uppercase tracking-wider">
                        Active Plan
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Invoice Receipt Details Modal */}
      {showReceiptModal && selectedInvoice && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-sm w-full space-y-4 shadow-2xl font-sans">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-widest flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Clearance Receipt
              </h4>
              <button 
                onClick={() => { setShowReceiptModal(false); setSelectedInvoice(null); }}
                className="text-slate-500 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs font-semibold text-slate-700">
              <div className="flex justify-between items-center font-mono">
                <span className="text-[10px] text-slate-500 font-bold uppercase">Invoice ID</span>
                <span className="text-slate-800 font-bold">{selectedInvoice.invoiceId}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[10px] text-slate-500 font-bold uppercase">Clearance Date</span>
                <span className="text-slate-600">{selectedInvoice.date}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[10px] text-slate-500 font-bold uppercase">Payment Method</span>
                <span className="text-slate-600">Auto-Pay Card (...8890)</span>
              </div>
              
              <div className="border-t border-b border-slate-100 py-3 space-y-2 font-mono">
                <div className="flex justify-between items-center text-[10px] text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatCurrency(selectedInvoice.amount)}</span>
                </div>
                <div className="flex justify-between items-center text-[10px] text-slate-600">
                  <span>Taxes (0% CGST/SGST)</span>
                  <span>₹ 0</span>
                </div>
                <div className="flex justify-between items-center text-xs text-slate-800 font-bold pt-1 border-t border-slate-100/50">
                  <span>Total Amount Paid</span>
                  <span>{formatCurrency(selectedInvoice.amount)}</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-[9px] text-slate-500 font-bold uppercase block">Billing Entity Address</span>
                <p className="text-[10px] text-slate-600 font-medium leading-normal">
                  {username}, TenderSathi Procurement Corp,<br />
                  Level 4, Diamond District Tower, Old Airport Rd,<br />
                  Bangalore, KA 560008, India.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button 
                onClick={() => alert("Printing receipt...")}
                className="px-3 py-1.5 border border-slate-200 hover:border-slate-400 rounded text-xs font-bold text-slate-600 flex items-center gap-1 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
              <button 
                onClick={() => { setShowReceiptModal(false); setSelectedInvoice(null); }}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-bold cursor-pointer"
              >
                Dismiss Receipt
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

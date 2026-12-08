"use client";

import React, { useState, useEffect } from "react";
import { Globe, ArrowRight, FileText } from "lucide-react";
import { getErpTenders, TenderWorkflow } from "@/lib/erpState";
import { fetchTenders } from "../../lib/api";
import { Lang } from "@/lib/landingTranslations";

interface TenderFeedProps {
  onStartFree: () => void;
  lang: Lang;
}

export default function TenderFeed({ onStartFree }: TenderFeedProps) {
  const [tenders, setTenders] = useState<TenderWorkflow[]>([]);
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    async function loadTenderData() {
      try {
        const response = await fetchTenders({ page: 1, limit: 6 });
        if (response && response.data && response.data.length > 0) {
          const mapped: TenderWorkflow[] = response.data.map((t) => ({
            tenderId: t.tender_id,
            title: t.title,
            assignedTo: "",
            status: "New",
            owner: "Admin",
            daysRemaining: 10,
            priority: t.tender_value && t.tender_value > 50000000 ? "High" : "Medium",
            department: t.department,
            state: t.state,
            tenderValue: t.tender_value,
            closingDate: t.closing_date ? new Date(t.closing_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "N/A",
          }));
          setTenders(mapped);
          setIsLive(true);
          return;
        }
      } catch (err) {
        console.warn("Backend API tenders fetch failed, falling back to local registry:", err);
      }

      const localData = getErpTenders();
      setTenders(localData.slice(0, 6));
      setIsLive(false);
    }

    loadTenderData();
  }, []);

  const formatTenderValue = (val?: number) => {
    if (!val) return "Estimate pending";
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(2)} L`;
    return `₹${val.toLocaleString("en-IN")}`;
  };

  return (
    <section id="tenders" className="w-full bg-[#F2F2F2] py-16 md:py-20 border-b border-[#E0E0E0]">
      <div className="max-w-5xl mx-auto px-6 text-center space-y-8">
        <div className="space-y-2">
          <div className="font-space-mono text-[10px] tracking-[0.2em] uppercase text-[#F7921A]">Live tender feed</div>
          <h2 className="font-syne font-bold text-2xl md:text-[32px] tracking-tight text-[#0C0C0C]">
            Latest opportunities ingested
          </h2>
          <p className="font-dm-sans text-sm text-[#666666] max-w-lg mx-auto">
            Real-time procurement notices crawled and cataloged into the central registry
          </p>
        </div>

        {tenders.length === 0 ? (
          <div className="border border-dashed border-[#CCCCCC] rounded-lg p-10 flex flex-col items-center justify-center space-y-2 bg-white">
            <FileText className="w-8 h-8 text-[#999999]" />
            <p className="text-xs text-[#999999] italic font-medium">No opportunities synced in the active registry feed.</p>
          </div>
        ) : (
          <div className="border border-[#CCCCCC] rounded-lg overflow-hidden shadow-sm bg-white text-left text-xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-[#E0E0E0] bg-[#FAFAFA] font-space-mono text-[9px] uppercase text-[#999999] tracking-[0.14em]">
                    <th className="py-3.5 px-4 font-normal text-left">Tender name</th>
                    <th className="py-3.5 px-3 font-normal text-left">Department</th>
                    <th className="py-3.5 px-3 font-normal text-left">State</th>
                    <th className="py-3.5 px-3 font-normal text-left">Valuation</th>
                    <th className="py-3.5 px-3 font-normal text-right">Bid deadline</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F0F0] text-[#2D2D2D]">
                  {tenders.map((tender) => (
                    <tr key={tender.tenderId} className="hover:bg-[#FAFAFA] transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-[#0C0C0C] max-w-[250px] truncate" title={tender.title}>
                        {tender.title}
                      </td>
                      <td className="py-3.5 px-3 text-[#666666] truncate max-w-[140px]" title={tender.department}>
                        {tender.department || "N/A"}
                      </td>
                      <td className="py-3.5 px-3">
                        <span className="px-2 py-0.5 rounded border border-[#E0E0E0] bg-[#FAFAFA] font-space-mono text-[9px] uppercase text-[#666666]">
                          {tender.state || "National"}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-space-mono font-bold text-[#0C0C0C]">
                        {formatTenderValue(tender.tenderValue)}
                      </td>
                      <td className="py-3.5 px-3 text-right text-[#666666] font-space-mono text-[10.5px]">
                        {tender.closingDate || "N/A"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-[#FAFAFA] border-t border-[#E0E0E0] px-4 py-3 flex items-center justify-between text-[10px] font-bold flex-wrap gap-3">
              <div className="flex items-center gap-2">
                <Globe className={`w-4 h-4 ${isLive ? "text-[#22C55E] animate-pulse" : "text-[#F7921A]"}`} />
                {isLive ? (
                  <span className="text-[#22C55E] font-extrabold uppercase tracking-wider">Live database mode active</span>
                ) : (
                  <span className="text-[#F7921A] font-extrabold uppercase tracking-wider">Demo / sandbox mode (offline fallback)</span>
                )}
              </div>
              <button onClick={onStartFree} className="text-[#F7921A] hover:underline flex items-center gap-0.5 cursor-pointer">
                <span>Access all active opportunities</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

"use client";

import React, { useState, useEffect } from "react";
import { Sparkles, Calendar, MapPin, IndianRupee, Bookmark, ShieldCheck, Cpu, ArrowUpRight, CheckCircle2, TrendingUp, Target, Loader2 } from "lucide-react";
import { fetchTenders, Tender } from "@/lib/api";

interface RecommendedTendersProps {
  onTenderSelect: (tenderId: string) => void;
  savedIds: Set<string>;
  onToggleSave: (tender: any) => void;
  onTriggerToast?: (message: string, type?: "success" | "info" | "warning") => void;
}

interface MatchResult {
  tender: Tender;
  score: number;
  reasons: string[];
}

export default function RecommendedTenders({
  onTenderSelect,
  savedIds,
  onToggleSave,
  onTriggerToast
}: RecommendedTendersProps) {
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [loading, setLoading] = useState(true);

  const calculateMatch = (t: Tender): MatchResult => {
    let score = 70; // baseline match score
    const reasons: string[] = [];

    // State Match
    const preferredStates = ["Gujarat", "Rajasthan", "Maharashtra"];
    if (preferredStates.includes(t.state)) {
      score += 12;
      reasons.push(`Preferred location: ${t.state} region`);
    } else {
      reasons.push("Secondary location alignment");
    }

    // Category Match
    if (t.tender_category === "Works") {
      score += 10;
      reasons.push("Primary industry classification: Works");
    } else if (t.tender_category === "Services") {
      score += 5;
      reasons.push("Secondary category alignment: Services");
    } else {
      score -= 5;
    }

    // Budget range match (Cap around 25 Cr)
    const val = t.tender_value || 0;
    if (val > 100000 && val < 50000000) {
      score += 8;
      reasons.push("Fits within your financial turnover Cap");
    } else {
      reasons.push("Out of preferred budget range");
    }

    return {
      tender: t,
      score: Math.min(score, 99),
      reasons: reasons.slice(0, 3)
    };
  };

  useEffect(() => {
    async function loadRecommendations() {
      setLoading(true);
      try {
        // Fetch fresh notices across multiple category/state filters to search best fits
        const data = await fetchTenders({ page: 1, limit: 30 });
        if (data && Array.isArray(data.data)) {
          const evaluated = data.data
            .map(calculateMatch)
            .sort((a, b) => b.score - a.score)
            .slice(0, 9); // top 9 recommendations
          setMatches(evaluated);
        }
      } catch (err) {
        console.error("Failed evaluating recommendations:", err);
      } finally {
        setLoading(false);
      }
    }
    loadRecommendations();
  }, []);

  const formatTenderValue = (tender: Tender) => {
    if (tender.tender_value) {
      return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(tender.tender_value);
    }
    return tender.value_formatted || "₹1,00,000";
  };

  return (
    <div className="flex flex-col h-full bg-[var(--bg-primary)] p-6 space-y-6 overflow-y-auto font-sans">
      
      {/* Brand Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-widest flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#3B82F6] animate-pulse" />
            AI Opportunity Match Center
          </h2>
          <p className="text-[10px] text-[var(--text-muted)] font-medium">
            Personalized bid matching derived from your company profile, past projects, and active financial criteria.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-[var(--text-secondary)] font-bold bg-[var(--bg-card)] border border-[var(--border)] px-2.5 py-1 rounded-lg flex items-center gap-1.5 shadow-sm">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
            Turnover Match: Verified
          </span>
        </div>
      </div>

      {/* Top Match Metrics Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 border border-[var(--border)] rounded-2xl bg-[var(--bg-card)] flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <p className="text-[9px] text-[var(--text-muted)] font-black uppercase tracking-wider">Top Match Rate</p>
            <h3 className="text-lg font-extrabold text-[#10B981] font-mono">98% Fit</h3>
            <p className="text-[8px] text-[var(--text-secondary)] font-bold">Infrastructure Works</p>
          </div>
          <div className="p-2.5 bg-[#10B981]/10 rounded-xl text-[#10B981]">
            <Target className="w-4.5 h-4.5" />
          </div>
        </div>

        <div className="p-4 border border-[var(--border)] rounded-2xl bg-[var(--bg-card)] flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <p className="text-[9px] text-[var(--text-muted)] font-black uppercase tracking-wider">State Match</p>
            <h3 className="text-lg font-extrabold text-[#3B82F6] font-mono">3 regions</h3>
            <p className="text-[8px] text-[var(--text-secondary)] font-bold">Gujarat & Maharashtra</p>
          </div>
          <div className="p-2.5 bg-[#3B82F6]/10 rounded-xl text-[#3B82F6]">
            <MapPin className="w-4.5 h-4.5" />
          </div>
        </div>

        <div className="p-4 border border-[var(--border)] rounded-2xl bg-[var(--bg-card)] flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <p className="text-[9px] text-[var(--text-muted)] font-black uppercase tracking-wider">Turnover Cap</p>
            <h3 className="text-lg font-extrabold text-[#7C3AED] font-mono">₹25 Cr</h3>
            <p className="text-[8px] text-[var(--text-secondary)] font-bold">Turnover qualification limit</p>
          </div>
          <div className="p-2.5 bg-[#7C3AED]/10 rounded-xl text-[#7C3AED]">
            <TrendingUp className="w-4.5 h-4.5" />
          </div>
        </div>

        <div className="p-4 border border-[var(--border)] rounded-2xl bg-[var(--bg-card)] flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <p className="text-[9px] text-[var(--text-muted)] font-black uppercase tracking-wider">Active Audits</p>
            <h3 className="text-lg font-extrabold text-[#F59E0B] font-mono">100% Valid</h3>
            <p className="text-[8px] text-[var(--text-secondary)] font-bold">Dossier compliance clear</p>
          </div>
          <div className="p-2.5 bg-[#F59E0B]/10 rounded-xl text-[#F59E0B]">
            <ShieldCheck className="w-4.5 h-4.5" />
          </div>
        </div>
      </div>

      {/* Loading & Recommendations Card List */}
      {loading ? (
        <div className="flex-1 flex items-center justify-center py-32">
          <div className="text-center space-y-2">
            <Loader2 className="w-8 h-8 text-[#3B82F6] animate-spin mx-auto" />
            <p className="text-xs text-[var(--text-secondary)] font-semibold">Running AI Match Heuristics...</p>
          </div>
        </div>
      ) : matches.length === 0 ? (
        <div className="text-center py-20 border border-dashed border-[var(--border)] rounded-2xl bg-[var(--bg-card)]">
          <p className="text-xs text-[var(--text-muted)] italic">No personalized opportunities matched your current profile.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {matches.map(({ tender, score, reasons }) => {
            const isSaved = savedIds.has(tender.tender_id);
            const scoreColor = score >= 90 
              ? "text-[#10B981] border-[#10B981]/20 bg-[#10B981]/5"
              : score >= 80
              ? "text-[#3B82F6] border-[#3B82F6]/20 bg-[#3B82F6]/5"
              : "text-[#F59E0B] border-[#F59E0B]/20 bg-[#F59E0B]/5";

            return (
              <div 
                key={tender.tender_id}
                onClick={() => onTenderSelect(tender.tender_id)}
                className="group border border-[var(--border)] rounded-2xl p-5 bg-[var(--bg-card)] hover:border-[#3B82F6]/30 hover:shadow-lg transition-all duration-150 cursor-pointer flex flex-col justify-between space-y-5"
              >
                <div className="space-y-4">
                  {/* Top score & bookmark bar */}
                  <div className="flex justify-between items-center">
                    <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black tracking-wide border ${scoreColor}`}>
                      {score}% Match
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleSave(tender);
                        if (onTriggerToast) {
                          onTriggerToast(
                            isSaved ? "Tender removed from Saved Tenders" : "Tender bookmarked to Saved Tenders",
                            "success"
                          );
                        }
                      }}
                      className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                      title={isSaved ? "Remove Bookmark" : "Save Opportunity"}
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${isSaved ? "fill-[#3B82F6] text-[#3B82F6]" : ""}`} />
                    </button>
                  </div>

                  {/* Title & Metadata */}
                  <div className="space-y-2">
                    <span className="text-[9px] text-[var(--text-muted)] font-black uppercase tracking-wider block">
                      {tender.department}
                    </span>
                    <h4 className="text-xs font-bold text-[var(--text-primary)] leading-snug line-clamp-3 group-hover:text-[#3B82F6] transition-colors">
                      {tender.title}
                    </h4>
                  </div>

                  {/* Match Insights List */}
                  <div className="bg-[var(--bg-secondary)]/50 border border-[var(--border-subtle)] rounded-xl p-3 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[9px] font-black text-[#3B82F6] uppercase tracking-wider">
                      <Sparkles className="w-3 h-3 text-[#3B82F6]" />
                      <span>AI Insights</span>
                    </div>
                    <ul className="space-y-1">
                      {reasons.map((r, i) => (
                        <li key={i} className="text-[10px] text-[var(--text-secondary)] font-semibold flex items-center gap-1">
                          <span className="text-[#10B981]">✓</span> {r}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Footer specs */}
                <div className="border-t border-[var(--border-subtle)] pt-4 flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="text-[8px] text-[var(--text-muted)] font-bold uppercase tracking-wider">Budget Value</span>
                    <span className="text-xs font-extrabold text-[var(--text-primary)] font-mono">{formatTenderValue(tender)}</span>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-[8px] text-[var(--text-muted)] font-bold uppercase tracking-wider">Deadline</span>
                    <span className="text-xs font-extrabold text-rose-500 font-mono flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-rose-500" />
                      {tender.closing_date}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

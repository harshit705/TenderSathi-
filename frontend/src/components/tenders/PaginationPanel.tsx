import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationPanelProps {
  tendersCount: number;
  totalRecords: number;
  page: number;
  totalPages: number;
  setPage: (p: number | ((prev: number) => number)) => void;
}

export function PaginationPanel({
  tendersCount,
  totalRecords,
  page,
  totalPages,
  setPage
}: PaginationPanelProps) {
  return (
        <div className="px-6 py-4 border-t border-[var(--surface-border)] flex items-center justify-between shrink-0 bg-slate-50/30 dark:bg-slate-900/30">
          <div className="text-xs text-slate-600 dark:text-slate-500 font-semibold">
            Showing <strong className="text-slate-800 dark:text-white">{tendersCount}</strong> of {totalRecords} records
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="p-1.5 rounded-lg border border-[var(--surface-border)] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 hover:text-slate-800 disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            
            <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Page {page} of {totalPages}
            </div>

            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="p-1.5 rounded-lg border border-[var(--surface-border)] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 hover:text-slate-800 disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
  );
}

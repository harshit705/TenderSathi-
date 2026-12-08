import React from "react";
import { Filter, Sparkles, X } from "lucide-react";

interface FilterSidebarProps {
  showFiltersSidebar: boolean;
  onClose?: () => void;
  stateFilter: string;
  setStateFilter: (s: string) => void;
  activeCategory: string;
  setActiveCategory: (c: string) => void;
  valueRange: number;
  setValueRange: (v: number) => void;
  closingSoonOnly: boolean;
  setClosingSoonOnly: (v: boolean) => void;
  resetAllFilters: () => void;
  allStates: string[];
}

export function FilterSidebar({
  showFiltersSidebar,
  onClose,
  stateFilter,
  setStateFilter,
  activeCategory,
  setActiveCategory,
  valueRange,
  setValueRange,
  closingSoonOnly,
  setClosingSoonOnly,
  resetAllFilters,
  allStates
}: FilterSidebarProps) {
  if (!showFiltersSidebar) return null;

  const content = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-xs text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-blue-500" />
          Tender Filters
        </h3>
        <div className="flex items-center gap-2">
          {(activeCategory || valueRange > 0 || closingSoonOnly || stateFilter) && (
            <button 
              onClick={resetAllFilters}
              className="text-[10px] text-blue-600 font-bold hover:underline"
            >
              Clear All
            </button>
          )}
          {onClose && (
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-slate-500 hover:text-slate-650 lg:hidden cursor-pointer"
              aria-label="Close filters"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* State Selection Dropdown */}
      <div className="space-y-2">
        <span className="text-[10px] text-[var(--text-muted)] font-black uppercase tracking-wider">State / Portal</span>
        <select
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          className="w-full px-3 py-2.5 rounded-lg text-xs font-semibold border border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--text-primary)] focus:ring-1 focus:ring-[#3B82F6]/30 focus:border-[#3B82F6] transition-all cursor-pointer outline-none"
        >
          <option value="" className="bg-[var(--bg-card)]">All States</option>
          {allStates.map(state => (
            <option key={state} value={state} className="bg-[var(--bg-card)]">{state}</option>
          ))}
        </select>
      </div>

      {/* Category Chips */}
      <div className="space-y-2">
        <span className="text-[10px] text-[var(--text-muted)] font-black uppercase tracking-wider">Procurement Type</span>
        <div className="space-y-1.5">
          {["Goods", "Services", "Works"].map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(activeCategory === cat ? "" : cat)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-xs font-semibold border transition-all active:scale-[0.98] ${
                activeCategory === cat
                  ? "bg-[#3B82F6]/10 border-[#3B82F6]/30 text-[#3B82F6]"
                  : "bg-transparent border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* EMD / Budget Range Selector Slider */}
      <div className="space-y-2 pt-4 border-t border-[var(--border)]">
        <div className="flex justify-between items-center">
          <span className="text-[10px] text-[var(--text-muted)] font-black uppercase tracking-wider">Min Value (INR)</span>
          <span className="text-xs font-bold text-[#3B82F6]">
            {valueRange === 0 ? "Any Value" : `> Rs.${(valueRange / 100000).toFixed(0)} L`}
          </span>
        </div>
        <input 
          type="range" 
          min="0" 
          max="5000000" 
          step="500000"
          value={valueRange}
          onChange={(e) => setValueRange(Number(e.target.value))}
          className="w-full accent-[#3B82F6] cursor-pointer bg-[var(--bg-secondary)] h-1 rounded-lg"
        />
        <div className="flex justify-between text-[9px] text-[var(--text-muted)] font-medium">
          <span>0</span>
          <span>25 L</span>
          <span>50 Lakh+</span>
        </div>
      </div>

      {/* Date Submitted / Closing Soon Alerts */}
      <div className="space-y-2 pt-4 border-t border-[var(--border)]">
        <span className="text-[10px] text-[var(--text-muted)] font-black uppercase tracking-wider">Submissions Status</span>
        <label className="flex items-center gap-2.5 p-2.5 rounded-lg hover:bg-[var(--bg-secondary)] cursor-pointer transition-colors text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
          <input
            type="checkbox"
            checked={closingSoonOnly}
            onChange={(e) => setClosingSoonOnly(e.target.checked)}
            className="w-4 h-4 rounded border-[var(--border)] text-[#3B82F6] bg-[var(--bg-secondary)] focus:ring-1 focus:ring-[#3B82F6]/30 cursor-pointer"
          />
          <span className="text-xs font-semibold">Closing within 7 Days</span>
        </label>
      </div>

      {/* Quick AI tips */}
      <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] space-y-1.5 mt-6 shadow-sm">
        <div className="flex items-center gap-1.5 text-[#3B82F6]">
          <Sparkles className="w-3.5 h-3.5" />
          <span className="text-[9px] font-black uppercase tracking-widest">Smart Search Tips</span>
        </div>
        <p className="text-[10px] text-[var(--text-secondary)] leading-normal font-semibold">
          Type <strong className="text-[#3B82F6]">"ventilator"</strong> or <strong className="text-[#3B82F6]">"garbage"</strong> in global search to find specific contracts.
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Panel Layout */}
      <aside className="w-64 border-r border-[var(--surface-border)] bg-[var(--surface)] p-6 space-y-6 shrink-0 h-full overflow-y-auto hidden lg:block animate-in slide-in-from-left duration-200">
        {content}
      </aside>

      {/* Mobile sliding Drawer Sheet overlay layout */}
      <div className="lg:hidden">
        <div 
          onClick={onClose} 
          className="fixed inset-0 bg-black/60 z-45 backdrop-blur-sm animate-in fade-in duration-200"
        />
        <aside className="fixed inset-y-0 left-0 w-72 bg-[var(--surface)] border-r border-[var(--surface-border)] p-6 z-50 overflow-y-auto animate-in slide-in-from-left duration-300">
          {content}
        </aside>
      </div>
    </>
  );
}

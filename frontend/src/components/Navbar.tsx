"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Bell,
  Search,
  Shield,
  ChevronDown,
  LogOut,
  Settings,
  Moon,
  History,
  Sun,
  Sparkles,
  X,
  ArrowRight,
  Loader2,
  Mic,
  MessageSquare,
  HelpCircle
} from "lucide-react";
import { Input } from "./ui/Input";
import { Badge } from "./ui/Badge";
import { NotificationButton } from "./ui/NotificationButton";
import { STORAGE_KEYS, getErpNotifications, saveAllNotifications, useStorageSync, NotificationItem, getStoredItem, isValidNotificationItem } from "@/lib/erpState";
import { logoutUser } from "@/lib/api";

interface NavbarProps {
  role: string;
  onSearch: (term: string) => void;
  onNavigate?: (tab: string) => void;
}

export default function Navbar({ role, onSearch, onNavigate }: NavbarProps) {
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [username, setUsername] = useState("Harshit");
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Global AI Search Overlay State
  const [isAiSearchOpen, setIsAiSearchOpen] = useState(false);
  const [aiQuery, setAiQuery] = useState("");
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [aiThoughtStep, setAiThoughtStep] = useState(0);
  const [aiResponse, setAiResponse] = useState<string | null>(null);

  const loadNotifications = () => {
    setNotifications(getErpNotifications(role));
  };

  useEffect(() => {
    loadNotifications();
  }, [role]);

  useStorageSync(STORAGE_KEYS.NOTIFICATIONS, () => {
    loadNotifications();
  });

  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const aiSearchInputRef = useRef<HTMLInputElement>(null);

  const aiSuggestions = [
    "Find all railway tenders above ₹10 crore",
    "Show tenders closing this week",
    "Compare similar electrical tenders in Gujarat",
    "Generate compliance checklist for Delhi Metro bid"
  ];

  const toggleTheme = () => {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    document.documentElement.setAttribute("data-theme", nextTheme);
    document.documentElement.classList.toggle("dark", nextTheme === "dark");
    localStorage.setItem("theme", nextTheme);
  };

  const toggleNotificationsDropdown = () => {
    const nextOpen = !showNotifications;
    setShowNotifications(nextOpen);
    setShowProfileDropdown(false);

    if (nextOpen) {
      const all = getStoredItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, isValidNotificationItem, []);
      const updated = all.map(n => {
        if ((role === "Admin" && (n.id.startsWith("admin-") || n.id.startsWith("global-"))) ||
            (role === "Analyst" && (n.id.startsWith("analyst-") || n.id.startsWith("global-"))) ||
            (role === "Client" && (n.id.startsWith("client-") || n.id.startsWith("global-")))) {
          return { ...n, isRead: true };
        }
        return n;
      });
      saveAllNotifications(updated);
      loadNotifications();
    }
  };

  const handleClearAllNotifications = () => {
    const visibleIds = new Set(notifications.map(a => a.id));
    const all = getStoredItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, isValidNotificationItem, []);
    const remaining = all.filter(n => !visibleIds.has(n.id));
    saveAllNotifications(remaining);

    let dismissedIds: string[] = [];
    try {
      const saved = localStorage.getItem("tendersathi_dismissed_notifications");
      if (saved) dismissedIds = JSON.parse(saved);
    } catch {}
    notifications.forEach(n => dismissedIds.push(n.id));
    localStorage.setItem("tendersathi_dismissed_notifications", JSON.stringify(dismissedIds));

    setNotifications([]);
  };

  useEffect(() => {
    // Light is the app's default surface; dark mode is opt-in via the toggle,
    // not inferred from system preference.
    const savedTheme = localStorage.getItem("theme") as "light" | "dark" | null;
    const initialTheme = savedTheme || "light";

    setTheme(initialTheme);
    document.documentElement.setAttribute("data-theme", initialTheme);
    document.documentElement.classList.toggle("dark", initialTheme === "dark");

    const savedUsername = localStorage.getItem("tendersathi_username");
    if (savedUsername) {
      setUsername(savedUsername);
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.key === "Meta") && e.key === "k") {
        e.preventDefault();
        setIsAiSearchOpen(true);
        setTimeout(() => aiSearchInputRef.current?.focus(), 100);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfileDropdown(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
    };
    window.document.addEventListener("mousedown", handleClickOutside);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const triggerAiQuery = (queryText: string) => {
    setAiQuery(queryText);
    setIsAiThinking(true);
    setAiThoughtStep(1);
    setAiResponse(null);

    // Dynamic step-by-step thinking simulation
    setTimeout(() => setAiThoughtStep(2), 800);
    setTimeout(() => setAiThoughtStep(3), 1600);
    setTimeout(() => {
      setIsAiThinking(false);
      setAiThoughtStep(0);
      if (queryText.toLowerCase().includes("railway")) {
        setAiResponse("Found **3 active railway tenders** above ₹10 Crore closing this week:\n\n1. **ER-RLY-2026-042** — Howrah Station platform electrification contract (Value: **₹14.8 Cr**)\n2. **CR-RLY-2026-118** — Pune junction sweeps & main line track laying (Value: **₹88.5 Cr**)\n3. **WR-RLY-2026-091** — Vadodara solar grid substation integration (Value: **₹24.0 Cr**)\n\nAll three match your experience criteria. Solvency checks pass.");
      } else if (queryText.toLowerCase().includes("closing") || queryText.toLowerCase().includes("week")) {
        setAiResponse("Indexed **2 critical tenders** closing before Friday:\n\n1. **PHED-RAJ-891** — Jaipur water pipeSweeping works (Closes in **3 days** | Value: **₹45.2 Cr**)\n2. **DMRC-DL-021** — Delhi Metro airfield line extension (Closes in **5 days** | Value: **₹128.5 Cr**)\n\nAI assessment recommends prioritizing **PHED-RAJ-891** due to a **94% Bid Fit Score**.");
      } else {
        setAiResponse(`Audit complete for **"${queryText}"**.\n\nSearched 34 state domains and central CPPP registries. Found **14 matches** matching your tags. Average estimated budget: **₹12.4 Cr**.\n\nAI Bid Assistant suggests checking **Gujarat GETCO electrical tenders** first for optimal margin viability.`);
      }
    }, 2400);
  };

  return (
    <header className="navbar-root h-16 border-b border-[var(--border)] px-6 flex items-center justify-end sticky top-0 z-20 font-dm-sans backdrop-blur-md bg-[var(--glass-bg)] shadow-soft-sm">

      {/* Right Navbar Controls */}
      <div className="flex items-center gap-3">

        {/* 2. Access Level Role Badge */}
        <Badge variant="outline" className="gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-secondary)]">
          <Shield className="w-3.5 h-3.5 text-[#F7921A]" />
          <span className="text-xs font-bold text-[var(--text-primary)]">
            {role}
          </span>
        </Badge>

        {/* 3. Theme Toggle */}
        <button
          onClick={toggleTheme}
          className="p-2 rounded-lg transition-colors cursor-pointer border border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus-accessible"
          title="Toggle Theme"
        >
          {theme === "light" ? (
            <Moon className="w-4 h-4 text-[#F7921A]" />
          ) : (
            <Sun className="w-4 h-4 text-amber-500" />
          )}
        </button>

        {/* 4. Notification alerts dropdown */}
        <NotificationButton
          isOpen={showNotifications}
          onToggle={toggleNotificationsDropdown}
          containerRef={notifRef}
          notifications={notifications.map(n => ({
            id: n.id,
            title: n.title,
            message: n.body,
            time: n.date,
            isRead: n.isRead || false
          }))}
          onClearAll={handleClearAllNotifications}
        />

        {/* 5. Profile Menu */}
        <div className="relative" ref={profileRef}>
          <button
            onClick={() => { setShowProfileDropdown(v => !v); setShowNotifications(false); }}
            className="flex items-center gap-2.5 p-1 rounded-lg transition-colors cursor-pointer border border-[var(--border)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-card-hover)] pr-2 focus-accessible"
          >
            <div className="w-7 h-7 rounded bg-[#F7921A] text-white font-extrabold flex items-center justify-center text-xs shadow-md">
              {username.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase()}
            </div>
            <div className="text-left hidden lg:block pr-1 font-inter">
              <h4 className="font-extrabold text-xs leading-none text-[var(--text-primary)]">{username.split(" ")[0]}</h4>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
          </button>

          {showProfileDropdown && (
            <div className="absolute right-0 mt-2 w-48 rounded-xl shadow-soft-xl py-1.5 z-50 bg-[var(--bg-card)] border border-[var(--border)] animate-fade-in-up">
              <div className="px-4 py-2 border-b border-[var(--border)]">
                <span className="block text-xs font-bold text-[var(--text-primary)]">{username}</span>
                <span className="block text-[10.5px] mt-0.5 text-[var(--text-muted)]">{username.toLowerCase().replace(/\s+/g, "")}@tendersathi.in</span>
              </div>
              <button
                onClick={() => {
                  const settingsTab = role === "Analyst" ? "profile" : "settings";
                  onNavigate?.(settingsTab);
                  setShowProfileDropdown(false);
                }}
                className="w-full text-left px-4 py-2 text-xs flex items-center gap-2 font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors"
              >
                <Settings className="w-4 h-4 text-[#64748B]" />
                <span>Account Settings</span>
              </button>
              <button
                onClick={async () => {
                  try {
                    const token = localStorage.getItem(STORAGE_KEYS.LOGGED_IN + "_TOKEN") ?? "";
                    await logoutUser(token);
                    localStorage.removeItem(STORAGE_KEYS.LOGGED_IN + "_TOKEN");
                    localStorage.removeItem(STORAGE_KEYS.LOGGED_IN);
                    localStorage.removeItem(STORAGE_KEYS.USERNAME);
                    localStorage.removeItem(STORAGE_KEYS.ROLE);
                    localStorage.removeItem(STORAGE_KEYS.ACTIVE_TAB);
                  } catch (err) {
                    console.error("Failed clearing session keys:", err);
                  }
                  window.location.reload();
                }}
                className="w-full text-left px-4 py-2.5 text-xs text-rose-500 flex items-center gap-2 font-bold hover:bg-rose-500/10 border-t border-[var(--border)] transition-colors mt-1"
              >
                <LogOut className="w-4 h-4" />
                <span>Log Out</span>
              </button>
            </div>
          )}
        </div>

      </div>

      {/* ========================================================
          GLOBAL AI SEARCH MODAL OVERLAY
          ======================================================== */}
      {isAiSearchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-24 px-4 bg-black/40 backdrop-blur-sm">
          <div 
            className="w-full max-w-2xl bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl shadow-soft-2xl overflow-hidden flex flex-col font-dm-sans"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Input Header */}
            <div className="p-4 border-b border-[var(--border)] flex items-center gap-3 bg-[var(--bg-secondary)]">
              <Sparkles className="w-5 h-5 text-[#F7921A]" />
              <input
                ref={aiSearchInputRef}
                type="text"
                placeholder="Ask TenderSathi AI about tenders, criteria, or documents..."
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") triggerAiQuery(aiQuery);
                }}
                className="text-sm text-[var(--text-primary)] bg-transparent outline-none w-full placeholder-[#94A3B8]"
              />
              <button 
                onClick={() => setIsAiSearchOpen(false)}
                className="p-1 rounded-lg hover:bg-[var(--bg-card-hover)] text-[#64748B] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Suggestions & Response Area */}
            <div className="p-5 space-y-4 max-h-[360px] overflow-y-auto">
              
              {!aiQuery && !isAiThinking && !aiResponse && (
                <div className="space-y-3">
                  <span className="font-space-mono text-[10px] font-bold text-[#94A3B8] uppercase tracking-wider block">AI Query Suggestions</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {aiSuggestions.map((sug, idx) => (
                      <button
                        key={idx}
                        onClick={() => triggerAiQuery(sug)}
                        className="px-3.5 py-2.5 bg-[var(--bg-secondary)] hover:bg-[#F7921A]/5 border border-[var(--border)] hover:border-[#F7921A]/30 text-left text-xs font-semibold text-[var(--text-secondary)] hover:text-[#F7921A] rounded-xl transition-all cursor-pointer flex justify-between items-center group"
                      >
                        <span className="truncate pr-4">{sug}</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* AI Thinking Logs */}
              {isAiThinking && (
                <div className="py-6 space-y-4 flex flex-col items-center justify-center text-center">
                  <Loader2 className="w-6 h-6 animate-spin text-[#F7921A]" />
                  <div className="space-y-1.5">
                    <p className="text-xs text-[var(--text-primary)] font-bold">TenderSathi AI is auditing directories...</p>
                    <div className="text-[10px] text-[#64748B] font-mono space-y-1">
                      {aiThoughtStep >= 1 && <p>&rarr; Mapping central CPPP indices</p>}
                      {aiThoughtStep >= 2 && <p>&rarr; Verifying financial bid compliance limits</p>}
                      {aiThoughtStep >= 3 && <p>&rarr; Extracting corrigenda dates</p>}
                    </div>
                  </div>
                </div>
              )}

              {/* AI Response Display */}
              {aiResponse && !isAiThinking && (
                <div className="space-y-4">
                  <div className="bg-[#F7921A]/5 border border-[#F7921A]/10 p-4 rounded-xl space-y-3 text-xs text-[var(--text-secondary)] leading-relaxed">
                    <div className="flex items-center gap-1.5 font-bold text-[#F7921A] mb-1">
                      <Sparkles className="w-4 h-4" />
                      <span>AI Response Summary</span>
                    </div>
                    {/* Render basic markdown/line breaks */}
                    {aiResponse.split("\n").map((line, i) => {
                      if (line.startsWith("1.") || line.startsWith("2.") || line.startsWith("3.")) {
                        return <p key={i} className="pl-2 font-medium text-[var(--text-primary)] mt-1.5">{line}</p>;
                      }
                      return <p key={i}>{line}</p>;
                    })}
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        onSearch(aiQuery);
                        setIsAiSearchOpen(false);
                      }}
                      className="px-4 py-2 bg-[#F7921A] text-white text-xs font-bold rounded-lg cursor-pointer shadow-soft-sm"
                    >
                      Apply Search Filters
                    </button>
                    <button
                      onClick={() => {
                        setAiQuery("");
                        setAiResponse(null);
                      }}
                      className="px-4 py-2 border border-[var(--border)] text-[#64748B] text-xs font-bold rounded-lg cursor-pointer hover:bg-[var(--bg-secondary)]"
                    >
                      Clear Query
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer help instructions */}
            <div className="font-space-mono p-3 bg-[var(--bg-secondary)] border-t border-[var(--border)] text-[10px] text-[#94A3B8] font-bold uppercase tracking-wider flex justify-between px-5">
              <span>Press ESC to exit</span>
              <span className="flex items-center gap-1">
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Powered by TenderSathi LLM-3.5</span>
              </span>
            </div>

          </div>
        </div>
      )}

    </header>
  );
}

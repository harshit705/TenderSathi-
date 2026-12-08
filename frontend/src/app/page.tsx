"use client";

import React, { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Menu, Info, ShieldAlert, Home as HomeIcon, Search, Sparkles, Bookmark, User, Bell, ArrowUpRight, Loader2, X } from "lucide-react";

import Sidebar from "@/components/Sidebar";
import Navbar from "@/components/Navbar";
import TenderTable from "@/components/TenderTable";
import ApiOfflineScreen from "@/components/ApiOfflineScreen";
import MonitoringView from "@/components/MonitoringView";
import LoginView from "@/components/LoginView";
import SignupView from "@/components/SignupView";
import OTPVerificationView from "@/components/OTPVerificationView";
import ForgotPasswordView from "@/components/ForgotPasswordView";
import BidManagementView from "@/components/BidManagementView";
import TenderDetailsPage from "@/components/TenderDetailsPage";
import LandingPage from "@/components/LandingPage";
import { Tender, fetchTenders, verifyUserToken, recordLoginEvent, NetworkError, fetchAiChat } from "@/lib/api";
import { useStorageSync, STORAGE_KEYS, getStoredItem, saveStoredItem, initErpStateFromBackend } from "@/lib/erpState";

// 1. Admin Views Imports
import AdminDashboard from "@/components/views/admin/AdminDashboard";
import DocumentAudit from "@/components/views/admin/DocumentAudit";
import DirectoryControls from "@/components/views/admin/DirectoryControls";
import ScrapersControl from "@/components/views/admin/ScrapersControl";
import SystemReports from "@/components/views/admin/SystemReports";
import WorkflowCenter from "@/components/views/admin/WorkflowCenter";
import AdminSettings from "@/components/views/admin/AdminSettings";

// 2. Analyst Views Imports
import AnalystDashboard from "@/components/views/analyst/AnalystDashboard";
import EvaluationSuite from "@/components/views/analyst/EvaluationSuite";
import CompetitorAnalysis from "@/components/views/analyst/CompetitorAnalysis";
import PreBidQueries from "@/components/views/analyst/PreBidQueries";
import DocumentReview from "@/components/views/analyst/DocumentReview";
import AnalystReports from "@/components/views/analyst/AnalystReports";
import AnalystSettings from "@/components/views/analyst/AnalystSettings";
import AssignedTenders from "@/components/views/analyst/AssignedTenders";
import ClientRequests from "@/components/views/analyst/ClientRequests";

// 3. Client Views Imports
import ClientDashboard from "@/components/views/client/ClientDashboard";
import CompanyProfile from "@/components/views/client/CompanyProfile";
import TeamMembers from "@/components/views/client/TeamMembers";
import BillingCenter from "@/components/views/client/BillingCenter";
import TenderCalendar from "@/components/views/client/TenderCalendar";
import DeadlineTracker from "@/components/views/client/DeadlineTracker";
import MyDocuments from "@/components/views/client/MyDocuments";
import ClientReports from "@/components/views/client/ClientReports";
import ClientSettings from "@/components/views/client/ClientSettings";
import ClientSupport from "@/components/views/client/ClientSupport";
import RecommendedTenders from "@/components/views/client/RecommendedTenders";

// 4. Shared Views Imports
import SharedNotifications from "@/components/views/SharedNotifications";

// Retries fn() with a fixed delay, e.g. for calls that may hit a backend
// still booting (local dev startup race) rather than a real rejection.
async function retryWithBackoff(
  fn: () => Promise<void>,
  shouldRetry: (err: any) => boolean,
  { attempts = 5, delayMs = 1000 } = {}
): Promise<void> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      await fn();
      return;
    } catch (err) {
      if (attempt < attempts - 1 && shouldRetry(err)) {
        await new Promise(resolve => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }
}

export default function Home() {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [username, setUsername] = useState<string>("");
  const [role, setRole] = useState<string>("Client"); // Locked at login
  const [showLogin, setShowLogin] = useState<boolean>(false);
  const [showSignup, setShowSignup] = useState<boolean>(false);
  const [showOtpVerification, setShowOtpVerification] = useState<boolean>(false);
  const [otpPendingEmail, setOtpPendingEmail] = useState<string>("");
  const [showForgotPassword, setShowForgotPassword] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [selectedState, setSelectedState] = useState<string>("");
  const [globalSearch, setGlobalSearch] = useState<string>("");
  const [selectedTenderId, setSelectedTenderId] = useState<string | null>(null);
  const [evaluationTenderId, setEvaluationTenderId] = useState<string | null>(null);
  
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState<boolean>(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);

  const [isMobileAiOpen, setIsMobileAiOpen] = useState<boolean>(false);
  const [mobileAiHistory, setMobileAiHistory] = useState<Array<{ sender: "user" | "ai"; text: string }>>([
    { sender: "ai", text: "Hello! I am your TenderSathi AI Assistant. Ask me anything about turnover eligibility, bid checklists, or active tenders." }
  ]);
  const [mobileAiMessage, setMobileAiMessage] = useState<string>("");
  const [isMobileAiAnswering, setIsMobileAiAnswering] = useState<boolean>(false);

  const handleMobileAiSuggestion = (suggestion: string) => {
    setMobileAiMessage(suggestion);
    triggerMobileAiAnswering(suggestion);
  };

  const triggerMobileAiAnswering = async (msg: string) => {
    if (!msg.trim()) return;
    const userMsg = { sender: "user" as const, text: msg };
    const nextHistory = [...mobileAiHistory, userMsg];
    setMobileAiHistory(nextHistory);
    setMobileAiMessage("");
    setIsMobileAiAnswering(true);

    try {
      const apiMessages = nextHistory.map(h => ({
        sender: h.sender,
        text: h.text
      }));
      const reply = await fetchAiChat(apiMessages);
      setMobileAiHistory(prev => [...prev, { sender: "ai" as const, text: reply }]);
    } catch (err: any) {
      console.error("AI Error:", err);
      const errorReply = `Error: ${err.message || "Could not reach the AI Copilot. Please check your network or try again."}`;
      setMobileAiHistory(prev => [...prev, { sender: "ai" as const, text: errorReply }]);
    } finally {
      setIsMobileAiAnswering(false);
    }
  };

  const [savedTenders, setSavedTenders] = useState<Tender[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<"success" | "info" | "warning">("success");

  const triggerToast = (message: string, type: "success" | "info" | "warning" = "success") => {
    setToastMessage(message);
    setToastType(type);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  const checkBackendConnection = async () => {
    setRetrying(true);
    try {
      await fetchTenders({ page: 1, limit: 1 });
      setConnectionError(null);
    } catch (err: any) {
      console.warn("FastAPI Server connection failed:", err);
      setConnectionError(err.message || "TypeError: Failed to fetch");
    } finally {
      setRetrying(false);
    }
  };

  // On first mount (as opposed to the user pressing "Retry"), a connection
  // failure often just means the backend is still booting — e.g. the local
  // dev servers starting concurrently. Retry a few times quietly before
  // surfacing the "backend unreachable" screen.
  const checkBackendConnectionOnMount = async () => {
    try {
      await retryWithBackoff(async () => {
        await fetchTenders({ page: 1, limit: 1 });
        setConnectionError(null);
      }, () => true);
    } catch (err: any) {
      console.warn("FastAPI Server connection failed:", err);
      setConnectionError(err.message || "TypeError: Failed to fetch");
    }
  };

  useEffect(() => {
    checkBackendConnectionOnMount();
    initErpStateFromBackend().catch(() => {});
  }, []);

  function isValidTender(t: any): t is Tender {
    return t && typeof t.tender_id === "string" && typeof t.title === "string";
  }

  const ALLOWED_TABS_BY_ROLE: Record<string, string[]> = {
    Admin: ["dashboard", "tenders", "users", "scrapers", "document-audit", "reports", "audit-logs", "notifications", "subscription-plans", "settings"],
    Analyst: ["dashboard", "assigned-tenders", "tender-analysis", "competitor-analysis", "pre-bid-queries", "client-requests", "document-review", "reports", "notifications", "profile"],
    Client: ["dashboard", "tender-search", "recommended-tenders", "saved-tenders", "my-applications", "tender-calendar", "deadline-tracker", "my-documents", "reports", "company-profile", "team-members", "subscription", "support", "settings", "notifications"],
  };

  const getValidTab = (rawTab: string | null, targetRole: string): string => {
    if (!rawTab) return "dashboard";
    const allowed = ALLOWED_TABS_BY_ROLE[targetRole] || ALLOWED_TABS_BY_ROLE["Client"];
    return allowed.includes(rawTab) ? rawTab : "dashboard";
  };

  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);

  useEffect(() => {
    if (typeof window === "undefined") {
      setIsAuthLoading(false);
      return;
    }
    const token = localStorage.getItem(STORAGE_KEYS.LOGGED_IN + "_TOKEN");
    if (!token) {
      setIsAuthLoading(false);
      return;
    }

    const storedUser = localStorage.getItem(STORAGE_KEYS.USERNAME);
    const storedRole = localStorage.getItem(STORAGE_KEYS.ROLE);
    const storedTab = localStorage.getItem(STORAGE_KEYS.ACTIVE_TAB);

    const clearSession = () => {
      localStorage.removeItem(STORAGE_KEYS.LOGGED_IN + "_TOKEN");
      localStorage.removeItem(STORAGE_KEYS.LOGGED_IN);
      localStorage.removeItem(STORAGE_KEYS.USERNAME);
      localStorage.removeItem(STORAGE_KEYS.ROLE);
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_TAB);
      setUsername("");
      setRole("Client");
      setActiveTab("dashboard");
      setIsLoggedIn(false);
      setIsAuthLoading(false);
    };

    if (storedUser && storedRole) {
      setUsername(storedUser);
      setRole(storedRole);
      setActiveTab(getValidTab(storedTab, storedRole));
      setIsLoggedIn(true);
    }

    let cancelled = false;

    retryWithBackoff(async () => {
      const res = await verifyUserToken(token);
      if (cancelled) return;
      const freshUser = res.user.full_name || storedUser;
      const freshRole = res.user.role || storedRole;
      setUsername(freshUser);
      setRole(freshRole);
      setActiveTab(prev => getValidTab(prev, freshRole));
      setIsLoggedIn(true);
      setIsAuthLoading(false);
    }, (err) => err instanceof NetworkError).catch(err => {
      if (cancelled) return;
      console.warn("Token verification failed (session expired or invalid):", err.message);
      clearSession();
    });

    return () => { cancelled = true; };
  }, []);

  useStorageSync(STORAGE_KEYS.SAVED_TENDERS, (newValue) => {
    try {
      const parsedEnvelope = newValue ? JSON.parse(newValue) : null;
      let parsedData: Tender[] = [];
      if (parsedEnvelope && typeof parsedEnvelope.version === "number" && parsedEnvelope.version === 2) {
        parsedData = Array.isArray(parsedEnvelope.data) ? parsedEnvelope.data : [];
      } else {
        const isLegacy = parsedEnvelope && typeof parsedEnvelope.version !== "number";
        parsedData = isLegacy && Array.isArray(parsedEnvelope) ? parsedEnvelope : [];
      }
      
      const validBookmarks = parsedData.filter(isValidTender);
      
      setSavedTenders((prev) => {
        if (JSON.stringify(prev) !== JSON.stringify(validBookmarks)) {
          return validBookmarks;
        }
        return prev;
      });
      setSavedIds((prev) => {
        const nextIds = new Set(validBookmarks.map(t => t.tender_id));
        const sizesEqual = prev.size === nextIds.size;
        const allInPrev = Array.from(nextIds).every(id => prev.has(id));
        if (sizesEqual && allInPrev) return prev;
        return nextIds;
      });
    } catch (err) {
      console.error("Failed syncing bookmarks from storage event:", err);
    }
  });

  useStorageSync(STORAGE_KEYS.LOGGED_IN, (newValue) => {
    if (newValue === "false") {
      setIsLoggedIn(false);
    } else if (newValue === "true") {
      if (typeof window === "undefined") return;
      const storedUser = localStorage.getItem(STORAGE_KEYS.USERNAME) || "";
      const storedRole = localStorage.getItem(STORAGE_KEYS.ROLE) || "Client";
      const storedTab = localStorage.getItem(STORAGE_KEYS.ACTIVE_TAB) || "dashboard";
      
      setIsLoggedIn(true);
      setUsername(storedUser);
      setRole(storedRole);
      setActiveTab(storedTab);
    }
  });

  useEffect(() => {
    if (isLoggedIn && typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_TAB, activeTab);
    }
  }, [activeTab, isLoggedIn]);

  useEffect(() => {
    const list = getStoredItem<Tender[]>(STORAGE_KEYS.SAVED_TENDERS, isValidTender, []);
    setSavedTenders(list);
    setSavedIds(new Set(list.map(t => t.tender_id)));
  }, []);

  const handleToggleSaveTender = (tender: Tender) => {
    const newSavedIds = new Set(savedIds);
    let newSavedTenders = [...savedTenders];

    if (newSavedIds.has(tender.tender_id)) {
      newSavedIds.delete(tender.tender_id);
      newSavedTenders = newSavedTenders.filter(t => t.tender_id !== tender.tender_id);
      triggerToast("Notice removed from Bookmarks", "info");
    } else {
      newSavedIds.add(tender.tender_id);
      newSavedTenders.push(tender);
      triggerToast("Tender successfully Bookmarked!", "success");
    }

    setSavedIds(newSavedIds);
    setSavedTenders(newSavedTenders);
    saveStoredItem<Tender[]>(STORAGE_KEYS.SAVED_TENDERS, newSavedTenders);
  };

  const handleGlobalSearch = (term: string) => {
    setGlobalSearch(term);
    if (role === "Client") {
      setActiveTab("tender-search");
    } else if (role === "Admin") {
      setActiveTab("tenders");
    } else {
      setActiveTab("assigned-tenders");
    }
    triggerToast(`Searching for "${term}"`, "info");
  };

  const handleLoginSuccess = (token: string, user: string, userRole: string) => {
    setUsername(user);
    setRole(userRole);
    setActiveTab("dashboard"); // Reset tab on new login session
    setIsLoggedIn(true);

    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEYS.LOGGED_IN + "_TOKEN", token);
        localStorage.setItem(STORAGE_KEYS.LOGGED_IN, "true");
        localStorage.setItem(STORAGE_KEYS.USERNAME, user);
        localStorage.setItem(STORAGE_KEYS.ROLE, userRole);
        localStorage.setItem(STORAGE_KEYS.ACTIVE_TAB, "dashboard");
      } catch (err) {
        console.error("Failed storing login session:", err);
      }
    }

    triggerToast(`Welcome back, ${user} 👋`, "success");
    recordLoginEvent(user, 0).catch(() => {});
  };

  const handleOtpRequired = (email: string) => {
    setOtpPendingEmail(email);
    setShowOtpVerification(true);
    setShowLogin(false);
    setShowSignup(false);
  };

  // Main Dynamic Page Switcher Gated by Role
  const renderActiveView = () => {
    // ----------------------------------------------------
    // ROLE A: ADMIN VIEW PORTAL
    // ----------------------------------------------------
    if (role === "Admin") {
      switch (activeTab) {
        case "dashboard":
          return <AdminDashboard onTenderSelect={setSelectedTenderId} setActiveTab={setActiveTab} />;
        case "tenders":
          return <WorkflowCenter />; // In Admin, Tender Management is the Workflow Center
        case "users":
          return <DirectoryControls />;
        case "scrapers":
          return <ScrapersControl />;
        case "document-audit":
          return <DocumentAudit />;
        case "reports":
          return <SystemReports />;
        case "audit-logs":
          return <MonitoringView />;
        case "notifications":
          return <SharedNotifications role={role} />;
        case "subscription-plans":
          return <BillingCenter />; 
        case "settings":
          return <AdminSettings />;
        default:
          return <AdminDashboard onTenderSelect={setSelectedTenderId} setActiveTab={setActiveTab} />;
      }
    }

    // ----------------------------------------------------
    // ROLE B: ANALYST WORKSPACE
    // ----------------------------------------------------
    if (role === "Analyst") {
      switch (activeTab) {
        case "dashboard":
          return <AnalystDashboard onTenderSelect={setSelectedTenderId} setActiveTab={setActiveTab} />;
        case "assigned-tenders":
          return <AssignedTenders onTenderEvaluate={setEvaluationTenderId} setActiveTab={setActiveTab} />;
        case "tender-analysis":
          return (
            <EvaluationSuite 
              initialTenderId={evaluationTenderId} 
              onClearInitialTenderId={() => setEvaluationTenderId(null)} 
            />
          );
        case "competitor-analysis":
          return <CompetitorAnalysis />;
        case "pre-bid-queries":
          return <PreBidQueries />;
        case "client-requests":
          return <ClientRequests />;
        case "document-review":
          return <DocumentReview />;
        case "reports":
          return <AnalystReports />;
        case "notifications":
          return <SharedNotifications role={role} />;
        case "profile":
          return <AnalystSettings />;
        default:
          return <AnalystDashboard onTenderSelect={setSelectedTenderId} setActiveTab={setActiveTab} />;
      }
    }

    // ----------------------------------------------------
    // ROLE C: CLIENT OPPORTUNITY SUITE
    // ----------------------------------------------------
    switch (activeTab) {
      case "dashboard":
        return (
          <ClientDashboard 
            onTenderSelect={setSelectedTenderId} 
            setActiveTab={setActiveTab} 
            savedIds={savedIds}
            onToggleSave={handleToggleSaveTender}
            onTriggerToast={triggerToast}
            onOpenMobileAi={() => setIsMobileAiOpen(true)}
          />
        );
      case "tender-search":
        return (
          <TenderTable 
            onTenderSelect={setSelectedTenderId} 
            selectedState={selectedState} 
            globalSearch={globalSearch}
            onToggleSave={handleToggleSaveTender}
            savedIds={savedIds}
            onTriggerToast={triggerToast}
          />
        );
      case "recommended-tenders":
        return (
          <RecommendedTenders 
            onTenderSelect={setSelectedTenderId} 
            savedIds={savedIds}
            onToggleSave={handleToggleSaveTender}
            onTriggerToast={triggerToast}
          />
        );
      case "saved-tenders":
        return (
          <div className="flex-1 p-8 space-y-6 overflow-y-auto font-sans h-full" style={{ backgroundColor: 'var(--bg-primary)' }}>
            <div>
              <h2 className="text-xl font-extrabold text-slate-800 tracking-tight">Saved Tender Notices</h2>
              <p className="text-xs text-slate-500 font-medium">Bookmarked notices for active bidding preparation.</p>
            </div>
            {savedTenders.length === 0 ? (
              <div className="text-center py-20 border border-dashed border-slate-200 rounded-xl space-y-3">
                <p className="text-xs text-slate-500 italic">No bookmarked tenders. Click the bookmark icon in Tender Search to add them.</p>
                <button 
                  onClick={() => setActiveTab("tender-search")}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all shadow-lg cursor-pointer"
                >
                  Browse Tenders
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {savedTenders.map(t => (
                  <div 
                    key={t.tender_id}
                    onClick={() => setSelectedTenderId(t.tender_id)}
                    className="border border-slate-200 rounded-xl p-5 bg-white hover:border-blue-500/30 hover:shadow-xl transition-all cursor-pointer flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="px-2 py-0.5 rounded text-[9px] font-bold border bg-slate-50 text-slate-600 uppercase">
                          {t.tender_category}
                        </span>
                        <span className="text-[10px] text-slate-500 font-bold uppercase">{t.state}</span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-800 line-clamp-2 leading-snug hover:text-blue-600">
                        {t.title}
                      </h4>
                    </div>
                    <div className="border-t border-slate-100 pt-4 flex items-center justify-between">
                      <div>
                        <span className="text-[9px] text-slate-500 font-semibold uppercase block">Budget (INR)</span>
                        <p className="text-xs font-extrabold text-blue-600 font-mono">{t.value_formatted}</p>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleToggleSaveTender(t); }}
                        className="text-xs text-rose-500 hover:underline font-bold"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      case "my-applications":
        return <BidManagementView />;
      case "tender-calendar":
        return <TenderCalendar />;
      case "deadline-tracker":
        return <DeadlineTracker />;
      case "my-documents":
        return <MyDocuments />;
      case "reports":
        return <ClientReports />;
      case "company-profile":
        return <CompanyProfile />;
      case "team-members":
        return <TeamMembers />;
      case "subscription":
        return <BillingCenter />;
      case "support":
        return <ClientSupport />;
      case "settings":
        return <ClientSettings />;
      default:
        return (
          <ClientDashboard 
            onTenderSelect={setSelectedTenderId} 
            setActiveTab={setActiveTab} 
            savedIds={savedIds}
            onToggleSave={handleToggleSaveTender}
            onTriggerToast={triggerToast}
          />
        );
    }
  };

  if (!isLoggedIn) {
    if (showOtpVerification) {
      return (
        <OTPVerificationView
          email={otpPendingEmail}
          onVerified={(token, user, userRole) => {
            setShowOtpVerification(false);
            handleLoginSuccess(token, user, userRole);
          }}
          onBack={() => { setShowOtpVerification(false); setShowLogin(true); }}
        />
      );
    }
    if (showForgotPassword) {
      return (
        <ForgotPasswordView
          onBack={() => { setShowForgotPassword(false); setShowLogin(true); }}
        />
      );
    }
    if (showLogin) {
      return (
        <LoginView
          onLogin={(token, user, userRole) => {
            setShowLogin(false);
            handleLoginSuccess(token, user, userRole);
          }}
          onBackToLanding={() => setShowLogin(false)}
          onSwitchToSignup={() => { setShowLogin(false); setShowSignup(true); }}
          onOtpRequired={handleOtpRequired}
          onForgotPassword={() => { setShowLogin(false); setShowForgotPassword(true); }}
        />
      );
    }
    if (showSignup) {
      return (
        <SignupView
          onLogin={(token, user, userRole) => {
            setShowSignup(false);
            handleLoginSuccess(token, user, userRole);
          }}
          onBackToLanding={() => setShowSignup(false)}
          onSwitchToLogin={() => { setShowSignup(false); setShowLogin(true); }}
          onOtpRequired={handleOtpRequired}
        />
      );
    }
    return <LandingPage onLogin={() => setShowLogin(true)} onSignup={() => setShowSignup(true)} />;
  }

  if (connectionError) {
    return (
      <ApiOfflineScreen 
        error={connectionError} 
        onRetry={checkBackendConnection} 
        retrying={retrying} 
      />
    );
  }

  return (
    <div className="flex min-h-screen bg-[var(--background)] overflow-hidden font-sans">
      
      {/* 1. LEFT SIDEBAR PANEL */}
      <div className="hidden lg:block">
        <Sidebar 
          activeTab={activeTab} 
          setActiveTab={setActiveTab} 
          selectedState={selectedState} 
          setSelectedState={setSelectedState}
          savedCount={savedTenders.length}
          role={role}
          isCollapsed={isSidebarCollapsed}
          setIsCollapsed={setIsSidebarCollapsed}
        />
      </div>

      {/* Mobile Drawer Navigation Sidebar */}
      <AnimatePresence>
        {mobileSidebarOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileSidebarOpen(false)}
              className="fixed inset-0 bg-black/60 z-30 lg:hidden backdrop-blur-sm"
            />
            <motion.div 
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="fixed inset-y-0 left-0 z-40 lg:hidden w-64"
            >
              <Sidebar 
                activeTab={activeTab} 
                setActiveTab={(tab) => { setActiveTab(tab); setMobileSidebarOpen(false); }} 
                selectedState={selectedState} 
                setSelectedState={(st) => { setSelectedState(st); setMobileSidebarOpen(false); }}
                savedCount={savedTenders.length}
                role={role}
                onCloseMobile={() => setMobileSidebarOpen(false)}
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* 2. MAIN LAYOUT WORKSPACE */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
        
        {/* Header Bar containing Hamburger button for mobile screens */}
        <div className="flex items-center bg-[#070B14] border-b border-[rgba(255,255,255,0.06)] md:hidden px-4 justify-between shrink-0 h-14 select-none">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setMobileSidebarOpen(true)}
              className="p-2 rounded-xl text-[#94A3B8] hover:bg-[#0F172A] transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5 text-white" />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-6.5 h-6.5 rounded bg-[#F7921A] flex items-center justify-center text-white font-black text-xs relative shadow-md">
                TS
                <span className="absolute top-0 right-0.5 text-[5px] text-white leading-none">✦</span>
              </div>
              <span className="text-sm font-black font-syne text-white tracking-tight">TenderSathi</span>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <button 
              onClick={() => setActiveTab("notifications")}
              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white transition-colors relative cursor-pointer"
            >
              <Bell className="w-5 h-5 text-white" />
              <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
            </button>
            <button 
              onClick={() => setActiveTab(role === "Analyst" ? "profile" : "settings")}
              className="w-7 h-7 rounded-full bg-[#F7921A] text-white font-extrabold flex items-center justify-center text-[10px] shadow-md border border-[rgba(255,255,255,0.15)] cursor-pointer"
            >
              {username.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase()}
            </button>
          </div>
        </div>

        <div className="hidden md:block">
          <Navbar
            role={role}
            onSearch={handleGlobalSearch}
            onNavigate={setActiveTab}
          />
        </div>
        
        {/* Animated Active Page Wrapper */}
        <main className="flex-1 overflow-hidden relative" style={{ backgroundColor: 'var(--bg-primary)' }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab + selectedState}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.15 }}
              className="w-full h-full"
            >
              {renderActiveView()}
            </motion.div>
          </AnimatePresence>
        </main>
        {/* Bottom Navigation for Mobile */}
        <div className="md:hidden h-[72px] border-t border-[rgba(255,255,255,0.06)] bg-[#070B14] flex items-center justify-around px-2 pb-[env(safe-area-inset-bottom)] select-none shrink-0 z-30">
          {(role === "Admin" ? [
            { id: "dashboard", label: "Home", icon: HomeIcon },
            { id: "tenders", label: "Tenders", icon: Search },
            { id: "ai", label: "AI", icon: Sparkles },
            { id: "reports", label: "Reports", icon: Bookmark },
            { id: "settings", label: "Settings", icon: User },
          ] : role === "Analyst" ? [
            { id: "dashboard", label: "Home", icon: HomeIcon },
            { id: "assigned-tenders", label: "Tenders", icon: Search },
            { id: "ai", label: "AI", icon: Sparkles },
            { id: "reports", label: "Reports", icon: Bookmark },
            { id: "profile", label: "Profile", icon: User },
          ] : [
            { id: "dashboard", label: "Home", icon: HomeIcon },
            { id: "tender-search", label: "Search", icon: Search },
            { id: "ai", label: "AI", icon: Sparkles },
            { id: "saved-tenders", label: "Saved", icon: Bookmark },
            { id: "settings", label: "Profile", icon: User },
          ]).map((item) => {
            const Icon = item.icon;
            const isAi = item.id === "ai";
            const isSelected = isAi 
              ? isMobileAiOpen 
              : activeTab === item.id;
            
            return (
              <button
                key={item.id}
                onClick={() => {
                  if (isAi) {
                    setIsMobileAiOpen(true);
                  } else {
                    setActiveTab(item.id);
                    setIsMobileAiOpen(false);
                  }
                }}
                className={`flex flex-col items-center justify-center gap-1 py-1 px-3 rounded-xl transition-all cursor-pointer ${
                  isSelected ? "text-[#F7921A]" : "text-[#94A3B8] hover:text-white"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-bold tracking-wide">{item.label}</span>
              </button>
            );
          })}
        </div>


      </div>

      {/* 5. MOBILE FULL-SCREEN AI CHAT DRAWER */}
      <AnimatePresence>
        {isMobileAiOpen && (
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 250, damping: 28 }}
            className="fixed inset-0 z-50 bg-white flex flex-col font-sans"
          >
            {/* Header */}
            <div className="p-4 border-b border-[#E5E7EB] flex items-center justify-between shrink-0 bg-[#F8FAFC]">
              <div className="flex items-center gap-1.5 text-[#0F172A] font-bold text-sm">
                <Sparkles className="w-4 h-4 text-[#F7921A]" />
                <span>AI Bid Assistant</span>
              </div>
              <button 
                onClick={() => setIsMobileAiOpen(false)}
                className="p-1 rounded-lg hover:bg-[#F1F5F9] text-[#64748B] cursor-pointer"
              >
                <X className="w-5 h-5 text-slate-800" />
              </button>
            </div>

            {/* Chat History */}
            <div className="flex-1 p-4 overflow-y-auto space-y-4">
              {mobileAiHistory.map((item, idx) => (
                <div 
                  key={idx} 
                  className={`flex flex-col space-y-1.5 max-w-[85%] ${
                    item.sender === "user" ? "ml-auto items-end" : "mr-auto items-start"
                  }`}
                >
                  <span className="text-[9px] font-bold text-[#94A3B8]">
                    {item.sender === "user" ? "You" : "TenderSathi AI"}
                  </span>
                  <div className={`p-3 rounded-2xl shadow-soft-sm leading-relaxed text-xs ${
                    item.sender === "user" 
                      ? "bg-[#F7921A] text-white" 
                      : "bg-[#F8FAFC] border border-[#E5E7EB] text-[#0F172A]"
                  }`}>
                    {/* Basic Markdown Parser */}
                    {(() => {
                      const lines = item.text.split("\n");
                      return lines.map((line, i) => {
                        const isBullet = line.trim().startsWith("* ") || line.trim().startsWith("- ");
                        let content = isBullet ? line.trim().substring(2) : line;
                        const parts = content.split(/\*\*([^*]+)\*\*/g);
                        const elements = parts.map((part, index) => {
                          if (index % 2 === 1) {
                            return <strong key={index} className="font-bold text-[#0F172A]">{part}</strong>;
                          }
                          return part;
                        });
                        if (isBullet) {
                          return <li key={i} className="ml-4 list-disc mt-1 text-[#334155]">{elements}</li>;
                        }
                        return <p key={i} className="mt-1 text-[#334155] first:mt-0">{elements}</p>;
                      });
                    })()}
                  </div>
                </div>
              ))}

              {isMobileAiAnswering && (
                <div className="flex items-center gap-1.5 text-[#94A3B8] pl-2 text-xs">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F7921A]" />
                  <span>AI is auditing...</span>
                </div>
              )}
            </div>

            {/* Suggestions */}
            <div className="p-3 border-t border-[#E5E7EB] space-y-2 bg-[#F8FAFC]">
              <span className="text-[9px] font-black text-[#94A3B8] uppercase tracking-wider block">Auditor Prompts</span>
              <div className="flex flex-col gap-1.5">
                {[
                  "Find tenders above ₹10 crore",
                  "Compare Rajasthan and Delhi metro bids",
                  "Explain turnover eligibility margins",
                  "Summarize required bid checklist covenants"
                ].map((sug) => (
                  <button
                    key={sug}
                    onClick={() => handleMobileAiSuggestion(sug)}
                    className="px-2.5 py-1.5 bg-white border border-[#E5E7EB] hover:border-[#F7921A] hover:text-[#F7921A] text-left rounded-lg transition-all text-[10px] font-semibold text-[#64748B] truncate cursor-pointer"
                  >
                    {sug}
                  </button>
                ))}
              </div>
            </div>

            {/* Input area */}
            <div className="p-3 border-t border-[#E5E7EB] bg-white shrink-0 pb-[calc(12px+env(safe-area-inset-bottom))]">
              <form 
                onSubmit={(e) => {
                  e.preventDefault();
                  triggerMobileAiAnswering(mobileAiMessage);
                }} 
                className="flex items-center p-1 border border-[#E5E7EB] focus-within:border-[#F7921A] rounded-xl bg-[#F8FAFC]"
              >
                <input
                  type="text"
                  placeholder="Ask anything..."
                  value={mobileAiMessage}
                  onChange={(e) => setMobileAiMessage(e.target.value)}
                  className="text-xs text-[#0F172A] bg-transparent outline-none w-full px-2 h-8"
                />
                <button
                  type="submit"
                  className="p-2 bg-[#F7921A] text-white rounded-lg cursor-pointer hover:bg-[#D4780E] transition-colors"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. FULL-SCREEN TENDER WORKSPACE PAGE */}
      <AnimatePresence>
        {selectedTenderId && (
          <TenderDetailsPage
            tenderId={selectedTenderId}
            onClose={() => setSelectedTenderId(null)}
            onToggleSave={handleToggleSaveTender}
            isSaved={savedIds.has(selectedTenderId)}
            onTenderSelect={setSelectedTenderId}
            role={role}
            onTriggerToast={triggerToast}
          />
        )}
      </AnimatePresence>

      {/* 4. GLOBAL FLOATING TOAST NOTIFICATION WIDGET */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div 
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-2xl bg-[#111827] border border-[rgba(255,255,255,0.06)] text-[#F8FAFC] flex items-center gap-2.5 text-xs font-semibold font-sans animate-fade-in-up"
          >
            {toastType === "success" && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
            {toastType === "info" && <Info className="w-4 h-4 text-blue-400" />}
            {toastType === "warning" && <ShieldAlert className="w-4 h-4 text-amber-400" />}
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}

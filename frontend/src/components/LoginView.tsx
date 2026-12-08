"use client";

import React, { useState, useEffect } from "react";
import {
  Shield,
  Mail,
  Lock,
  ArrowRight,
  Check,
  LockKeyhole,
  CheckCircle2,
  FileCheck,
  AlertCircle,
  Bell,
  FolderLock,
  Zap,
  ArrowLeft,
  Loader2,
  Users2
} from "lucide-react";
import DashboardPreview from "./landing/DashboardPreview";
import { loginUser, fetchTenders, Tender, OTPRequiredError } from "@/lib/api";
import { Input } from "./ui/Input";
import { Button } from "./ui/Button";

interface LoginViewProps {
  onLogin: (token: string, username: string, role: string) => void;
  onBackToLanding?: () => void;
  onSwitchToSignup?: () => void;
  onOtpRequired?: (email: string) => void;
  onForgotPassword?: () => void;
}

const ROLE_TABS = [
  { id: "Admin",   label: "Admin",   note: "Platform Owner", icon: true },
  { id: "Analyst", label: "Analyst", note: "Data Access",    icon: false },
  { id: "Client",  label: "Client",  note: "Standard Access", icon: false },
] as const;

const ROLE_SUBTITLE: Record<string, string> = {
  Admin:   "Sign in to the Admin control panel",
  Analyst: "Sign in to your Analyst workspace",
  Client:  "Sign in to access your TenderSathi workspace",
};

export default function LoginView({ onLogin, onBackToLanding, onSwitchToSignup, onOtpRequired, onForgotPassword }: LoginViewProps) {
  const [selectedRole, setSelectedRole] = useState<"Admin" | "Analyst" | "Client">("Client");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);

  // Loading sequence states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadingStep, setLoadingStep] = useState<string | number>(0);
  const [recentTenders, setRecentTenders] = useState<Tender[]>([]);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    fetchTenders({ limit: 3 })
      .then(res => setRecentTenders(res.data))
      .catch(err => console.error("Failed to load recent tenders", err));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    setLoadingStep("Authenticating...");
    setErrorMsg("");

    try {
      const res = await loginUser(email.trim(), password);
      if (res.user.role !== selectedRole) {
        setErrorMsg(`This account is registered as '${res.user.role}', but you selected '${selectedRole}'. Please select '${res.user.role}' above.`);
        setIsSubmitting(false);
        return;
      }
      setLoadingStep("Redirecting...");
      setTimeout(() => {
        onLogin(res.access_token, res.user.full_name, res.user.role);
      }, 500);
    } catch (err: any) {
      if (err instanceof OTPRequiredError) {
        onOtpRequired?.(err.email);
        return;
      }
      setErrorMsg(err.message || "Failed to log in.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-white text-slate-800 font-sans flex flex-col justify-between selection:bg-[#F7921A]/20 selection:text-[#111827]">

      {/* Main split viewport layout */}
      <div className="flex-1 flex flex-col md:flex-row h-full">

        {/* LEFT PANEL (40% width): Login Form */}
        <div className="w-full md:w-[40%] bg-white p-5 md:p-12 flex flex-col justify-between border-r border-slate-200 shrink-0 overflow-y-auto">

          {/* Header branding */}
          <div className="flex items-center justify-between">
            <div
              onClick={onBackToLanding}
              className="flex items-center cursor-pointer"
            >
              <img src="/logo.png" alt="TenderSathi Logo" className="h-9 w-auto object-contain" />
            </div>

            {onBackToLanding && (
              <button
                onClick={onBackToLanding}
                className="font-space-mono text-[11px] font-bold text-slate-500 hover:text-slate-700 flex items-center gap-1 uppercase tracking-wider transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Back</span>
              </button>
            )}
          </div>

          {/* Form wrapper */}
          <div className="my-auto py-8 space-y-6 max-w-sm mx-auto w-full text-left">

            <div className="space-y-1.5">
              <h2 className="font-syne text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Welcome back</h2>
              <p className="font-dm-sans text-sm text-slate-600 font-medium">{ROLE_SUBTITLE[selectedRole]}</p>
            </div>

            {/* Role Toggle */}
            <div className="space-y-1.5">
              <label className="font-space-mono text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Sign in as</label>
              <div className="grid grid-cols-3 gap-1.5 bg-slate-50 border border-slate-200 rounded-lg p-1">
                {ROLE_TABS.map((tab) => {
                  const isSelected = selectedRole === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => { setSelectedRole(tab.id); setErrorMsg(""); }}
                      className={`py-2 rounded-md text-center cursor-pointer transition-all ${isSelected
                        ? "bg-white text-slate-900 border border-slate-200 shadow-sm"
                        : "text-slate-500 hover:text-slate-600"
                      }`}
                    >
                      <span className="font-dm-sans text-[13px] font-bold block leading-none flex items-center justify-center gap-1">
                        {tab.icon && <Shield className="w-3 h-3 inline-block" />}
                        {tab.label}
                      </span>
                      <span className="font-space-mono text-[9px] text-slate-500 uppercase font-bold tracking-widest block mt-1">{tab.note}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="font-dm-sans space-y-4 text-sm font-medium text-slate-700">

              {/* Email Input */}
              <Input
                type="email"
                label="Email Address"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                placeholder="you@company.com"
                leftIcon={<Mail className="w-4 h-4" />}
              />

              {/* Password Input */}
              <Input
                type="password"
                label="Password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                placeholder="Enter your password"
                leftIcon={<Lock className="w-4 h-4" />}
              />

              {errorMsg && (
                <div className="bg-red-50 text-red-600 border border-red-200 rounded-lg p-3 text-xs font-semibold space-y-1.5">
                  <p>{errorMsg}</p>
                  {errorMsg.toLowerCase().includes("incorrect") && onForgotPassword && (
                    <button
                      type="button"
                      onClick={onForgotPassword}
                      className="text-[#F7921A] hover:underline font-bold block cursor-pointer"
                    >
                      Forgot password? Click here to reset it →
                    </button>
                  )}
                </div>
              )}

              {/* Remember me & Forgot Password */}
              <div className="flex items-center justify-between text-[13px] py-1">
                <label className="flex items-center gap-1.5 text-slate-600 font-medium select-none cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={e => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 text-[#F7921A] focus:ring-[#F7921A] w-3.5 h-3.5"
                  />
                  <span>Remember me</span>
                </label>
                <button
                  type="button"
                  onClick={() => onForgotPassword?.()}
                  className="text-[#F7921A] hover:underline font-semibold bg-transparent border-none p-0 cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                isLoading={isSubmitting}
                className="w-full"
                rightIcon={!isSubmitting && <ArrowRight className="w-3.5 h-3.5" />}
              >
                {isSubmitting ? "Authenticating..." : "Sign In"}
              </Button>

              {/* Secondary Sign Up Link */}
              {onSwitchToSignup && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onSwitchToSignup}
                  className="w-full"
                >
                  Create New Account
                </Button>
              )}

            </form>

          </div>

          {/* Footer Support link */}
          <div className="font-space-mono text-[11px] text-slate-500 font-bold uppercase tracking-wider text-left border-t border-slate-100 pt-4 flex items-center justify-between shrink-0">
            <span>Need access?</span>
            <a href="mailto:support@tendersathi.com" className="text-[#F7921A] hover:underline">
              Contact Support
            </a>
          </div>

        </div>

        {/* RIGHT PANEL (60% width): Live Application showcase */}
        <div className="hidden md:flex md:w-[60%] bg-[#F8FAFC] p-8 md:p-12 flex-col justify-between overflow-y-auto">

          {/* Dashboard Preview replica */}
          <div className="w-full max-w-xl mx-auto shadow-md rounded-xl overflow-hidden bg-white">
            <DashboardPreview role={selectedRole.toLowerCase() as "admin" | "analyst" | "client"} compact={true} />
          </div>

          {/* Lower layout widgets */}
          <div className="w-full max-w-xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6 pt-8 text-left">

            {/* Recent Opportunities */}
            <div className="border border-slate-200 bg-white rounded-xl p-4 space-y-3 shadow-sm">
              <span className="font-space-mono text-[10px] text-slate-500 uppercase font-bold tracking-widest block border-b border-slate-100 pb-1.5">
                Recent Ingested Opportunities
              </span>
              <div className="font-dm-sans space-y-2.5 text-[11.5px] font-medium">
                {recentTenders.length > 0 ? recentTenders.map(tender => (
                  <div key={tender.tender_id} className="flex justify-between items-center">
                    <div className="truncate pr-3 flex-1">
                      <p className="text-slate-800 font-semibold truncate">{tender.title}</p>
                      <span className="font-space-mono text-[9px] text-slate-500 uppercase font-bold tracking-wider">{tender.state}</span>
                    </div>
                    <span className="text-[#F7921A] font-bold font-mono">
                      {tender.value_formatted
                        ? (tender.value_formatted.startsWith("₹") ? tender.value_formatted : `₹${tender.value_formatted}`)
                        : (tender.tender_value ? `₹${(tender.tender_value / 10000000).toFixed(1)} Cr` : "N/A")}
                    </span>
                  </div>
                )) : (
                  <div className="text-slate-500 text-xs py-2 italic">Loading recent opportunities...</div>
                )}
              </div>
            </div>

            {/* Why thousands trust badges */}
            <div className="space-y-3 flex flex-col justify-between">
              <span className="font-space-mono text-[10px] text-slate-500 uppercase font-bold tracking-widest block">
                Why thousands trust TenderSathi
              </span>

              <div className="font-dm-sans grid grid-cols-2 gap-3 text-[11.5px] font-semibold text-slate-600">
                <div className="flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-[#F7921A] shrink-0" />
                  <span>Real-time Alerts</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <FolderLock className="w-3.5 h-3.5 text-[#F7921A] shrink-0" />
                  <span>Secure Docs</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-[#F7921A] shrink-0" />
                  <span>Match Engine</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Users2 className="w-3.5 h-3.5 text-[#F7921A] shrink-0" />
                  <span>Analyst Vetting</span>
                </div>
              </div>

              {/* Data security policy footer */}
              <div className="font-dm-sans flex items-center gap-2 border-t border-slate-100 pt-3 text-[10.5px] text-slate-500 leading-normal">
                <LockKeyhole className="w-4 h-4 text-slate-500 shrink-0" />
                <span>Your data is safe with us. We use industry-standard security practices.</span>
              </div>
            </div>

          </div>

          {/* Bottom Security trust badges */}
          <div className="font-space-mono w-full max-w-xl mx-auto flex items-center justify-between border-t border-slate-200/80 pt-6 mt-8 text-[10px] text-slate-500 font-bold uppercase tracking-wider shrink-0">
            <div className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span>SOC 2 Compliant</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span>ISO 27001 Certified</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span>Enterprise Security</span>
            </div>
          </div>

        </div>

      </div>

      {/* Global Bottom Footer */}
      <footer className="font-space-mono w-full border-t border-slate-200 py-3.5 px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-[10px] text-slate-500 font-bold uppercase tracking-wider shrink-0 bg-white">
        <p>© 2026 TenderSathi. All rights reserved.</p>
        <div className="flex items-center gap-4">
          <a href="#" className="hover:text-slate-600">Privacy Policy</a>
          <a href="#" className="hover:text-slate-600">Terms of Service</a>
        </div>
      </footer>

    </div>
  );
}

"use client";

import React, { useState, useEffect, useRef } from "react";
import { ArrowLeft, Loader2, Mail, RefreshCw } from "lucide-react";
import { verifyOTP, resendOTP } from "@/lib/api";
import { Button } from "./ui/Button";

interface Props {
  email: string;
  onVerified: (token: string, user: string, role: string) => void;
  onBack: () => void;
}

const RESEND_COOLDOWN = 60;

export default function OTPVerificationView({ email, onVerified, onBack }: Props) {
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resendCooldown, setResendCooldown] = useState(RESEND_COOLDOWN);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMsg, setResendMsg] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown(c => {
        if (c <= 1) { clearInterval(timer); return 0; }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length !== 6 || loading) return;
    setLoading(true);
    setError("");
    try {
      const res = await verifyOTP(email, otp);
      onVerified(res.access_token, res.user.full_name, res.user.role);
    } catch (err: any) {
      setError(err.message || "Invalid verification code.");
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || resendLoading) return;
    setResendLoading(true);
    setResendMsg("");
    setError("");
    try {
      await resendOTP(email);
      setResendMsg("A new code has been sent to your email.");
      setResendCooldown(RESEND_COOLDOWN);
    } catch (err: any) {
      setError(err.message || "Failed to resend code.");
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-white text-slate-800 font-sans flex flex-col justify-between selection:bg-blue-500/20 selection:text-blue-900">
      <div className="flex-1 flex flex-col md:flex-row h-full">

        {/* LEFT PANEL */}
        <div className="w-full md:w-[40%] bg-white p-8 md:p-12 flex flex-col justify-between border-r border-slate-200 shrink-0">

          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded bg-[#2563EB] flex items-center justify-center text-white font-extrabold text-sm shadow-sm">
                S
              </div>
              <span className="font-extrabold text-slate-900 tracking-wide text-xs">TenderSathi</span>
            </div>
            <button
              onClick={onBack}
              className="text-[9px] font-bold text-slate-500 hover:text-slate-700 flex items-center gap-1 uppercase tracking-wider transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Back</span>
            </button>
          </div>

          {/* Form */}
          <div className="my-auto py-8 space-y-6 max-w-sm mx-auto w-full text-left">

            <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 mx-auto">
              <Mail className="w-6 h-6 text-[#2563EB]" />
            </div>

            <div className="space-y-1 text-center">
              <h2 className="text-xl font-black text-slate-900 tracking-tight uppercase">Verify Your Email</h2>
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                We sent a 6-digit code to
              </p>
              <p className="text-xs font-bold text-[#2563EB] break-all">{email}</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                  Verification Code
                </label>
                <input
                  ref={inputRef}
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  value={otp}
                  onChange={e => {
                    const val = e.target.value.replace(/\D/g, "").slice(0, 6);
                    setOtp(val);
                    setError("");
                  }}
                  placeholder="000000"
                  className={`w-full text-center text-2xl font-mono font-bold tracking-[0.4em] border-2 rounded-lg px-4 py-3 outline-none transition-colors ${
                    error
                      ? "border-red-400 bg-red-50 text-red-700"
                      : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#2563EB] focus:bg-white"
                  }`}
                  autoComplete="one-time-code"
                />
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700">
                  {error}
                </div>
              )}

              {resendMsg && !error && (
                <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-2 text-xs font-semibold text-green-700">
                  {resendMsg}
                </div>
              )}

              <Button
                type="submit"
                disabled={otp.length !== 6 || loading}
                className="w-full"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Verifying...
                  </span>
                ) : (
                  "Verify & Continue"
                )}
              </Button>

              <p className="text-[10px] text-slate-500 text-center font-medium">
                Code expires in 15 minutes
              </p>

              {/* Resend */}
              <div className="flex items-center justify-center gap-2 text-xs">
                <span className="text-slate-500 font-medium">Didn't receive it?</span>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resendCooldown > 0 || resendLoading}
                  className="flex items-center gap-1 font-bold text-[#2563EB] disabled:text-slate-300 disabled:cursor-not-allowed hover:underline transition-colors"
                >
                  {resendLoading ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3 h-3" />
                  )}
                  {resendCooldown > 0
                    ? `Resend in ${resendCooldown}s`
                    : "Resend OTP"}
                </button>
              </div>

            </form>
          </div>

          {/* Footer */}
          <p className="text-[9px] text-slate-300 font-medium text-center">
            © {new Date().getFullYear()} TenderSathi. All rights reserved.
          </p>
        </div>

        {/* RIGHT PANEL */}
        <div className="hidden md:flex flex-1 bg-[#081225] text-white flex-col items-center justify-center p-12 gap-8">
          <div className="max-w-md space-y-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center mx-auto">
              <Mail className="w-8 h-8 text-blue-400" />
            </div>
            <h3 className="text-2xl font-black tracking-tight">One Last Step</h3>
            <p className="text-slate-500 text-sm leading-relaxed">
              We verify every account to keep TenderSathi secure. Enter the code
              we emailed you to complete your sign-in.
            </p>
            <div className="grid grid-cols-1 gap-3 text-left">
              {[
                "6-digit code valid for 15 minutes",
                "Check your spam folder if not found",
                "Request a new code after 60 seconds",
              ].map((tip) => (
                <div key={tip} className="flex items-center gap-3 text-xs text-slate-500">
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                  {tip}
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

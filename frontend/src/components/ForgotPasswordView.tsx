"use client";

import React, { useState, useEffect, useRef } from "react";
import { ArrowLeft, Mail, Lock, Eye, EyeOff, RefreshCw, Loader2, CheckCircle2 } from "lucide-react";
import { forgotPassword, resetPassword } from "@/lib/api";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";

interface Props {
  onBack: () => void;
}

const RESEND_COOLDOWN = 60;

export default function ForgotPasswordView({ onBack }: Props) {
  const [step, setStep] = useState<"email" | "reset" | "done">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendLoading, setResendLoading] = useState(false);
  const otpRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (step === "reset") otpRef.current?.focus();
  }, [step]);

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

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      await forgotPassword(email);
      setResendCooldown(RESEND_COOLDOWN);
      setStep("reset");
    } catch (err: any) {
      setError(err.message || "Failed to send reset code.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || resendLoading) return;
    setResendLoading(true);
    setError("");
    try {
      await forgotPassword(email);
      setResendCooldown(RESEND_COOLDOWN);
    } catch (err: any) {
      setError(err.message || "Failed to resend code.");
    } finally {
      setResendLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await resetPassword(email, otp, newPassword);
      setStep("done");
    } catch (err: any) {
      setError(err.message || "Failed to reset password.");
    } finally {
      setLoading(false);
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
              <span>Back to Login</span>
            </button>
          </div>

          {/* Content */}
          <div className="my-auto py-8 space-y-6 max-w-sm mx-auto w-full text-left">

            {step === "done" ? (
              <div className="space-y-6 text-center">
                <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 mx-auto">
                  <CheckCircle2 className="w-7 h-7 text-emerald-600" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-xl font-black text-slate-900 tracking-tight uppercase">Password Reset</h2>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                    Your password has been updated successfully
                  </p>
                </div>
                <p className="text-xs text-slate-600">
                  You can now sign in with your new password.
                </p>
                <Button onClick={onBack} className="w-full">
                  Back to Login
                </Button>
              </div>
            ) : step === "email" ? (
              <>
                <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 mx-auto">
                  <Mail className="w-6 h-6 text-[#2563EB]" />
                </div>
                <div className="space-y-1 text-center">
                  <h2 className="text-xl font-black text-slate-900 tracking-tight uppercase">Forgot Password?</h2>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                    Enter your email to receive a reset code
                  </p>
                </div>
                <form onSubmit={handleEmailSubmit} className="space-y-4 text-xs font-semibold text-slate-700">
                  <Input
                    type="email"
                    label="Email Address"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    required
                    placeholder="Enter your email address"
                    leftIcon={<Mail className="w-4 h-4" />}
                  />
                  {error && (
                    <div className="bg-red-50 text-red-600 border border-red-200 rounded-lg p-2 text-[10px] font-bold">
                      {error}
                    </div>
                  )}
                  <Button type="submit" isLoading={loading} className="w-full">
                    {loading ? "Sending..." : "Send Reset Code"}
                  </Button>
                </form>
              </>
            ) : (
              <>
                <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 mx-auto">
                  <Lock className="w-6 h-6 text-[#2563EB]" />
                </div>
                <div className="space-y-1 text-center">
                  <h2 className="text-xl font-black text-slate-900 tracking-tight uppercase">Reset Password</h2>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                    Enter the code sent to
                  </p>
                  <p className="text-xs font-bold text-[#2563EB] break-all">{email}</p>
                </div>
                <form onSubmit={handleResetSubmit} className="space-y-4 text-xs font-semibold text-slate-700">

                  {/* OTP Input */}
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                      Reset Code
                    </label>
                    <input
                      ref={otpRef}
                      type="text"
                      inputMode="numeric"
                      pattern="\d{6}"
                      maxLength={6}
                      value={otp}
                      onChange={e => {
                        setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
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

                  {/* New Password */}
                  <div className="space-y-1 relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      label="New Password"
                      value={newPassword}
                      onChange={e => { setNewPassword(e.target.value); setError(""); }}
                      required
                      placeholder="Min 8 chars, 1 uppercase, 1 number"
                      leftIcon={<Lock className="w-4 h-4" />}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(v => !v)}
                      className="absolute right-3 top-7 text-slate-500 hover:text-slate-600"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Confirm Password */}
                  <Input
                    type={showPassword ? "text" : "password"}
                    label="Confirm New Password"
                    value={confirmPassword}
                    onChange={e => { setConfirmPassword(e.target.value); setError(""); }}
                    required
                    placeholder="Repeat your new password"
                    leftIcon={<Lock className="w-4 h-4" />}
                  />

                  {error && (
                    <div className="bg-red-50 text-red-600 border border-red-200 rounded-lg p-2 text-[10px] font-bold">
                      {error}
                    </div>
                  )}

                  <Button
                    type="submit"
                    isLoading={loading}
                    disabled={otp.length !== 6 || !newPassword || !confirmPassword}
                    className="w-full"
                  >
                    {loading ? "Resetting..." : "Reset Password"}
                  </Button>

                  <p className="text-[10px] text-slate-500 text-center font-medium">
                    Code expires in 15 minutes
                  </p>

                  <div className="flex items-center justify-center gap-2 text-xs">
                    <span className="text-slate-500 font-medium">Didn't receive it?</span>
                    <button
                      type="button"
                      onClick={handleResend}
                      disabled={resendCooldown > 0 || resendLoading}
                      className="flex items-center gap-1 font-bold text-[#2563EB] disabled:text-slate-300 disabled:cursor-not-allowed hover:underline transition-colors"
                    >
                      {resendLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                      {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend Code"}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>

          <p className="text-[9px] text-slate-300 font-medium text-center">
            © {new Date().getFullYear()} TenderSathi. All rights reserved.
          </p>
        </div>

        {/* RIGHT PANEL */}
        <div className="hidden md:flex flex-1 bg-[#081225] text-white flex-col items-center justify-center p-12 gap-8">
          <div className="max-w-md space-y-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center mx-auto">
              <Lock className="w-8 h-8 text-blue-400" />
            </div>
            <h3 className="text-2xl font-black tracking-tight">Secure Password Reset</h3>
            <p className="text-slate-500 text-sm leading-relaxed">
              We will send a one-time code to your registered email address. Use it to set a new password within 15 minutes.
            </p>
            <div className="grid grid-cols-1 gap-3 text-left">
              {[
                "6-digit code valid for 15 minutes",
                "Check your spam folder if not found",
                "Password must be 8+ chars with uppercase and a number",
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

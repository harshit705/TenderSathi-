import React, { forwardRef } from "react";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  error?: string;
};

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className = "", label, leftIcon, rightIcon, error, ...props }, ref) => {
    return (
      <div className="space-y-1 w-full">
        {label && (
          <label className="font-space-mono text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-[0.12em] block mb-1.5">
            {label}
          </label>
        )}
        <div className={`relative flex items-center bg-[var(--bg-input)] border ${error ? 'border-[#EF4444]' : 'border-[var(--border)]'} rounded-lg focus-within:border-[#F7921A] focus-within:ring-1 focus-within:ring-[#F7921A]/30 transition-all ${className}`}>
          {leftIcon && (
            <div className="pl-3 flex items-center justify-center text-[var(--text-muted)] shrink-0">
              {leftIcon}
            </div>
          )}
          <input
            ref={ref}
            className={`font-dm-sans flex-1 bg-transparent border-none focus:outline-none text-[var(--text-primary)] font-medium w-full ${leftIcon ? 'pl-2' : 'pl-3'} ${rightIcon ? 'pr-2' : 'pr-3'} py-2.5 text-sm placeholder:text-[var(--text-muted)]`}
            {...props}
          />
          {rightIcon && (
            <div className="pr-3 flex items-center justify-center shrink-0">
              {rightIcon}
            </div>
          )}
        </div>
        {error && (
          <p className="font-dm-sans text-xs font-semibold text-[#EF4444] mt-1">{error}</p>
        )}
      </div>
    );
  }
);
Input.displayName = "Input";

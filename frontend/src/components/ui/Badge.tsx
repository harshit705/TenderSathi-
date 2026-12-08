import React from "react";

export type BadgeProps = React.HTMLAttributes<HTMLDivElement> & {
  variant?: "default" | "success" | "warning" | "danger" | "info" | "outline";
  children: React.ReactNode;
};

export function Badge({ variant = "default", className = "", children, ...props }: BadgeProps) {
  const baseStyles = "inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-[9px] font-black tracking-wider uppercase border";
  
  const variants = {
    default: "bg-[#0F172A] text-[#94A3B8] border-[rgba(255,255,255,0.06)]",
    success: "bg-emerald-500/10 text-[#10B981] border-emerald-500/20",
    warning: "bg-amber-500/10 text-[#F59E0B] border-amber-500/20",
    danger: "bg-rose-500/10 text-[#EF4444] border-rose-500/20",
    info: "bg-[#3B82F6]/10 text-[#3B82F6] border-[#3B82F6]/20",
    outline: "border-[rgba(255,255,255,0.06)] text-[#94A3B8] bg-transparent"
  };

  return (
    <div className={`${baseStyles} ${variants[variant]} ${className}`} {...props}>
      <span className="w-1.5 h-1.5 rounded-full mr-1.5 shrink-0" style={{
        backgroundColor: variant === "success" ? "#10B981" 
                        : variant === "warning" ? "#F59E0B" 
                        : variant === "danger" ? "#EF4444" 
                        : variant === "info" ? "#3B82F6" 
                        : "#94A3B8"
      }} />
      {children}
    </div>
  );
}

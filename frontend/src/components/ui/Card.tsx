import React from "react";

export type CardProps = React.HTMLAttributes<HTMLDivElement>;

export function Card({ className = "", children, ...props }: CardProps) {
  return (
    <div
      className={`bg-[#111827] rounded-2xl border border-[rgba(255,255,255,0.06)] shadow-md overflow-hidden transition-all duration-150 hover:translate-y-[-2px] hover:border-[#3B82F6]/30 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className = "", children, ...props }: CardProps) {
  return (
    <div className={`p-5 border-b border-[rgba(255,255,255,0.06)] flex flex-col gap-1.5 ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardTitle({ className = "", children, ...props }: CardProps) {
  return (
    <h3 className={`text-xs font-bold text-[#F8FAFC] tracking-widest uppercase ${className}`} {...props}>
      {children}
    </h3>
  );
}

export function CardDescription({ className = "", children, ...props }: CardProps) {
  return (
    <p className={`text-xs font-semibold text-[#94A3B8] leading-normal ${className}`} {...props}>
      {children}
    </p>
  );
}

export function CardContent({ className = "", children, ...props }: CardProps) {
  return (
    <div className={`p-5 ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ className = "", children, ...props }: CardProps) {
  return (
    <div className={`p-4 px-5 bg-[#0F172A]/40 border-t border-[rgba(255,255,255,0.06)] flex items-center ${className}`} {...props}>
      {children}
    </div>
  );
}

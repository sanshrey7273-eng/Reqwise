import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "confirmed"
  | "unclear"
  | "missing"
  | "primary"
  | "champagne"
  | "neutral"
  | "mono"
  | "light-neutral";

const BADGE_VARIANTS: Record<BadgeVariant, string> = {
  confirmed:
    "bg-[#0A291C] text-[#C9FFE6] border border-[#36E6A0]/35",
  unclear:
    "bg-[#2B1F06] text-[#FFE2A3] border border-[#F5B942]/35",
  missing:
    "bg-[#311010] text-[#FFDAD6] border border-[#EF6464]/35",
  primary:
    "bg-[#0A291C] text-[#36E6A0] border border-[#36E6A0]/40",
  champagne:
    "bg-[#D5C6A1]/10 text-[#D5C6A1] border border-[#D5C6A1]/30",
  neutral:
    "bg-[#131816] text-[#9AA69F] border border-white/[0.10]",
  mono:
    "bg-[#1A201D] text-[#F1F5F2] border border-[#202622] font-mono",
  "light-neutral":
    "bg-[#ECEFED] text-[#090B0A] border border-[#D4D8D5]",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({
  variant = "neutral",
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 font-sans text-[11px] font-semibold leading-4 tracking-[0.02em]",
        BADGE_VARIANTS[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}

export interface StatusDotBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  dotColor?: "confirmed" | "unclear" | "missing" | "champagne" | "neutral";
  pulse?: boolean;
  label: string;
}

const DOT_COLORS = {
  confirmed: "bg-[#36E6A0]",
  unclear: "bg-[#F5B942]",
  missing: "bg-[#EF6464]",
  champagne: "bg-[#D5C6A1]",
  neutral: "bg-[#6E7B74]",
} as const;

export function StatusDotBadge({
  dotColor = "confirmed",
  pulse = false,
  label,
  className,
  ...props
}: StatusDotBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-white/[0.10] bg-[#131816]/90 px-2.5 py-0.5 font-sans text-[11px] font-semibold text-[#9AA69F]",
        className
      )}
      {...props}
    >
      <span className="relative inline-flex h-2 w-2 items-center justify-center">
        {pulse && (
          <span
            aria-hidden="true"
            className={cn(
              "absolute inline-flex h-full w-full animate-ping rounded-full opacity-60",
              DOT_COLORS[dotColor]
            )}
          />
        )}
        <span
          aria-hidden="true"
          className={cn("relative inline-block h-2 w-2 rounded-full", DOT_COLORS[dotColor])}
        />
      </span>
      <span>{label}</span>
    </span>
  );
}

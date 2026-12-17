import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "confirmed"
  | "unclear"
  | "missing"
  | "primary"
  | "sage"
  | "slate"
  | "champagne"
  | "neutral"
  | "mono"
  | "light-neutral";

const BADGE_VARIANTS: Record<BadgeVariant, string> = {
  confirmed:
    "bg-[#162829] text-[#E3ECE4] border border-[#778D7A]/50",
  unclear:
    "bg-[#282520] text-[#F4ECD8] border border-[#D4C4A8]/45",
  missing:
    "bg-[#2A1C24] text-[#F6DDDD] border border-[#C97B7B]/50",
  primary:
    "bg-[#23324D] text-[#D4C4A8] border border-[#D4C4A8]/42",
  sage:
    "bg-[#162829] text-[#B8CCB9] border border-[#778D7A]/45",
  slate:
    "bg-[#1B2D44] text-[#DCE6F2] border border-[#415A77]/55",
  champagne:
    "bg-[#D4C4A8]/12 text-[#D4C4A8] border border-[#D4C4A8]/35",
  neutral:
    "bg-[#1B263B] text-[#C4CAD4] border border-[#415A77]/42",
  mono:
    "bg-[#1B263B] text-[#F4F1DE] border border-[#415A77]/45 font-mono",
  "light-neutral":
    "bg-[#F4F1DE] text-[#0D1B2A] border border-[#D4C4A8]",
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
  dotColor?: "confirmed" | "unclear" | "missing" | "champagne" | "sage" | "neutral";
  pulse?: boolean;
  label: string;
}

const DOT_COLORS = {
  confirmed: "bg-[#778D7A]",
  sage: "bg-[#778D7A]",
  unclear: "bg-[#D4B483]",
  missing: "bg-[#C97B7B]",
  champagne: "bg-[#D4C4A8]",
  neutral: "bg-[#8FA2B6]",
} as const;

export function StatusDotBadge({
  dotColor = "champagne",
  pulse = false,
  label,
  className,
  ...props
}: StatusDotBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-[#415A77]/40 bg-[#1B263B]/90 px-2.5 py-0.5 font-sans text-[11px] font-semibold text-[#C4CAD4]",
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

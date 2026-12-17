import type { HTMLAttributes } from "react";
import SpotlightCard, { type SpotlightCardProps } from "@/components/SpotlightCard";
import { cn } from "@/lib/utils";

export type CardVariant =
  | "default"
  | "surface"
  | "elevated"
  | "interactive"
  | "champagne"
  | "light";

const CARD_VARIANTS: Record<CardVariant, string> = {
  default:
    "bg-[#0E1311]/88 border border-white/[0.09] text-[#F1F5F2] shadow-[0_1px_0_rgba(241,245,242,0.035)_inset,0_16px_40px_-28px_rgba(0,0,0,0.75)] backdrop-blur-md",
  surface:
    "bg-[#0B0F0D]/86 border border-white/[0.085] text-[#F1F5F2] shadow-[0_1px_0_rgba(241,245,242,0.03)_inset] backdrop-blur-md",
  elevated:
    "bg-[#141A17]/92 border border-white/[0.11] text-[#F1F5F2] shadow-[0_1px_0_rgba(241,245,242,0.05)_inset,0_20px_44px_-24px_rgba(0,0,0,0.8)] backdrop-blur-md",
  interactive:
    "bg-[#0E1311]/88 border border-white/[0.09] text-[#F1F5F2] shadow-[0_1px_0_rgba(241,245,242,0.035)_inset,0_16px_40px_-28px_rgba(0,0,0,0.75)] backdrop-blur-md transition-all duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-[#36E6A0]/40 hover:bg-[#141C18]/94 hover:shadow-[0_22px_44px_-22px_rgba(0,0,0,0.85)]",
  champagne:
    "bg-[#0E1311]/90 border border-[#D5C6A1]/25 text-[#F1F5F2] shadow-[0_1px_0_rgba(213,198,161,0.06)_inset] backdrop-blur-md",
  light: "bg-[#F1F5F2] border border-[#D5C6A1]/40 text-[#090B0A]",
};

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
}

export function Card({
  variant = "default",
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn("rounded-[14px] p-6", CARD_VARIANTS[variant], className)}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * Interactive emerald-spotlight card powered by React Bits SpotlightCard,
 * aligned with Reqwise's 8px spacing scale, border tokens, and typography hierarchy.
 */
export function InteractiveSpotlightCard({
  className,
  spotlightColor = "#36E6A0",
  intensity = 0.18,
  borderGlow = 0.72,
  spotlightSize = 280,
  children,
  ...props
}: SpotlightCardProps) {
  return (
    <SpotlightCard
      spotlightColor={spotlightColor}
      intensity={intensity}
      borderGlow={borderGlow}
      spotlightSize={spotlightSize}
      className={cn(
        "transition-transform duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5",
        className
      )}
      {...props}
    >
      {children}
    </SpotlightCard>
  );
}

export function CardHeader({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4",
        className
      )}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn(
        "font-editorial text-lg font-bold leading-snug tracking-[-0.01em] text-[#F1F5F2]",
        className
      )}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn("text-sm leading-relaxed text-[#9AA69F]", className)}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("pt-4", className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "mt-4 flex items-center justify-between gap-3 border-t border-white/[0.08] pt-3",
        className
      )}
      {...props}
    />
  );
}

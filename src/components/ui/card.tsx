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
    "bg-[#1B263B]/84 border border-[#415A77]/36 text-[#F4F1DE] shadow-[0_1px_0_rgba(244,241,222,0.04)_inset,0_16px_40px_-28px_rgba(5,11,20,0.75)] backdrop-blur-md",
  surface:
    "bg-[#142234]/88 border border-[#415A77]/32 text-[#F4F1DE] shadow-[0_1px_0_rgba(244,241,222,0.03)_inset] backdrop-blur-md",
  elevated:
    "bg-[#23324D]/90 border border-[#415A77]/48 text-[#F4F1DE] shadow-[0_1px_0_rgba(244,241,222,0.05)_inset,0_20px_44px_-24px_rgba(5,11,20,0.82)] backdrop-blur-md",
  interactive:
    "bg-[#1B263B]/84 border border-[#415A77]/36 text-[#F4F1DE] shadow-[0_1px_0_rgba(244,241,222,0.04)_inset,0_16px_40px_-28px_rgba(5,11,20,0.75)] backdrop-blur-md transition-all duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-[#D4C4A8]/45 hover:bg-[#23324D]/92 hover:shadow-[0_22px_44px_-22px_rgba(5,11,20,0.88)]",
  champagne:
    "bg-[#1B263B]/90 border border-[#D4C4A8]/30 text-[#F4F1DE] shadow-[0_1px_0_rgba(212,196,168,0.07)_inset] backdrop-blur-md",
  light: "bg-[#F4F1DE] border border-[#D4C4A8]/55 text-[#0D1B2A]",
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
 * Interactive warm-beige spotlight card powered by React Bits SpotlightCard,
 * aligned with Reqwise's 8px spacing scale, Slate borders, and Ivory typography.
 */
export function InteractiveSpotlightCard({
  className,
  spotlightColor = "#D4C4A8",
  intensity = 0.14,
  borderGlow = 0.68,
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
        "flex items-start justify-between gap-4 border-b border-[#415A77]/30 pb-4",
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
        "font-editorial text-lg font-bold leading-snug tracking-[-0.01em] text-[#F4F1DE]",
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
      className={cn("text-sm leading-relaxed text-[#C4CAD4]", className)}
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
        "mt-4 flex items-center justify-between gap-3 border-t border-[#415A77]/30 pt-3",
        className
      )}
      {...props}
    />
  );
}

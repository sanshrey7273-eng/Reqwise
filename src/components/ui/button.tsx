import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "primary-light"
  | "secondary"
  | "secondary-light"
  | "outline"
  | "outline-emerald"
  | "champagne"
  | "ghost"
  | "destructive";

export type ButtonSize = "compact" | "sm" | "md" | "lg" | "icon";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[#36E6A0] text-[#062115] border border-[#36E6A0]/70 font-semibold shadow-[0_1px_0_rgba(255,255,255,0.22)_inset,0_10px_26px_-14px_rgba(54,230,160,0.55)] hover:bg-[#4EEBA9] hover:shadow-[0_1px_0_rgba(255,255,255,0.28)_inset,0_14px_30px_-12px_rgba(54,230,160,0.65)] active:scale-[0.985]",
  "primary-light":
    "bg-[#10221A] text-[#F1F5F2] border border-[#202622] hover:bg-[#36E6A0] hover:text-[#062115] active:scale-[0.985]",
  secondary:
    "bg-[#1A201D]/92 text-[#F1F5F2] border border-white/[0.11] shadow-[0_1px_0_rgba(241,245,242,0.05)_inset] hover:border-[#D5C6A1]/45 hover:bg-[#202622] active:scale-[0.985]",
  "secondary-light":
    "bg-[#F1F5F2] text-[#090B0A] border border-[#D5C6A1]/40 hover:border-[#090B0A]",
  outline:
    "bg-[#0D1110]/75 text-[#F1F5F2] border border-white/[0.14] hover:border-[#36E6A0]/55 hover:bg-[#10221A]/70 active:scale-[0.985]",
  "outline-emerald":
    "bg-[#0A291C]/55 text-[#F1F5F2] border border-[#36E6A0]/40 hover:border-[#36E6A0]/80 hover:bg-[#10221A]/90 active:scale-[0.985]",
  champagne:
    "bg-[#D5C6A1]/10 text-[#D5C6A1] border border-[#D5C6A1]/30 hover:bg-[#D5C6A1]/18 hover:border-[#D5C6A1]/55 active:scale-[0.985]",
  ghost:
    "bg-transparent text-[#9AA69F] border border-transparent hover:bg-[#1A201D]/85 hover:text-[#F1F5F2] active:scale-[0.985]",
  destructive:
    "bg-[#311010]/90 text-[#FFDAD6] border border-[#EF6464]/50 hover:bg-[#EF6464] hover:text-[#1F0000] hover:border-[#EF6464] active:scale-[0.985]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  compact: "min-h-[30px] px-2.5 py-1 text-[11px] leading-snug rounded-[8px] gap-1.5",
  sm: "min-h-[34px] px-3.5 py-1.5 text-xs leading-snug rounded-[9px] gap-1.5",
  md: "min-h-[40px] px-4 py-2 text-sm leading-snug rounded-[10px] gap-2",
  lg: "min-h-[46px] px-6 py-2.5 text-sm leading-snug rounded-[10px] gap-2",
  icon: "h-9 w-9 p-0 rounded-[9px] justify-center",
};

export function buttonVariants({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  return cn(
    "group inline-flex items-center justify-center font-sans font-medium tracking-normal transition-all duration-[150ms] ease-[cubic-bezier(0.2,0,0,1)] cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#36E6A0] disabled:pointer-events-none disabled:opacity-50",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  loadingText?: string;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      isLoading = false,
      loadingText,
      disabled,
      className,
      children,
      type = "button",
      ...props
    },
    ref
  ) {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        className={buttonVariants({ variant, size, className })}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
            {loadingText ?? children}
          </>
        ) : (
          children
        )}
      </button>
    );
  }
);

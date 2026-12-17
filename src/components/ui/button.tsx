import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "primary-light"
  | "secondary"
  | "secondary-light"
  | "outline"
  | "outline-accent"
  | "champagne"
  | "ghost"
  | "destructive";

export type ButtonSize = "compact" | "sm" | "md" | "lg" | "icon";

const OUTLINE_ACCENT_CLASS =
  "bg-[#1B263B]/72 text-[#F4F1DE] border border-[#D4C4A8]/42 hover:border-[#D4C4A8]/78 hover:bg-[#23324D] active:scale-[0.985]";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[#D4C4A8] text-[#0D1B2A] border border-[#D4C4A8]/85 font-semibold shadow-[0_1px_0_rgba(244,241,222,0.28)_inset,0_10px_26px_-14px_rgba(212,196,168,0.48)] hover:bg-[#E2D5BE] hover:shadow-[0_1px_0_rgba(244,241,222,0.34)_inset,0_14px_30px_-12px_rgba(212,196,168,0.58)] active:scale-[0.985]",
  "primary-light":
    "bg-[#1B263B] text-[#F4F1DE] border border-[#415A77] hover:bg-[#D4C4A8] hover:text-[#0D1B2A] hover:border-[#D4C4A8] active:scale-[0.985]",
  secondary:
    "bg-[#1B263B]/92 text-[#F4F1DE] border border-[#415A77]/45 shadow-[0_1px_0_rgba(244,241,222,0.05)_inset] hover:border-[#D4C4A8]/45 hover:bg-[#23324D] active:scale-[0.985]",
  "secondary-light":
    "bg-[#F4F1DE] text-[#0D1B2A] border border-[#D4C4A8]/55 hover:border-[#0D1B2A]",
  outline:
    "bg-[#0D1B2A]/78 text-[#F4F1DE] border border-[#415A77]/50 hover:border-[#D4C4A8]/55 hover:bg-[#1B263B]/85 active:scale-[0.985]",
  "outline-accent": OUTLINE_ACCENT_CLASS,
  champagne:
    "bg-[#D4C4A8]/12 text-[#D4C4A8] border border-[#D4C4A8]/32 hover:bg-[#D4C4A8]/22 hover:border-[#D4C4A8]/58 active:scale-[0.985]",
  ghost:
    "bg-transparent text-[#C4CAD4] border border-transparent hover:bg-[#1B263B]/85 hover:text-[#F4F1DE] active:scale-[0.985]",
  destructive:
    "bg-[#2A1C24]/92 text-[#F6DDDD] border border-[#C97B7B]/48 hover:bg-[#C97B7B] hover:text-[#0D1B2A] hover:border-[#C97B7B] active:scale-[0.985]",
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
    "group inline-flex items-center justify-center font-sans font-medium tracking-normal transition-all duration-[150ms] ease-[cubic-bezier(0.2,0,0,1)] cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4C4A8] disabled:pointer-events-none disabled:opacity-50",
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

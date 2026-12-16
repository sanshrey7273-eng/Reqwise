import {
  forwardRef,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";

const BASE_FIELD_CLASS =
  "w-full rounded-[10px] border border-white/[0.10] bg-[#131816]/94 px-3.5 py-2.5 font-sans text-sm leading-normal tracking-normal text-[#F1F5F2] placeholder:text-[#6E7B74] transition-all duration-[140ms] ease-[cubic-bezier(0.2,0,0,1)] focus:border-[#36E6A0] focus:bg-[#0D1110] focus:ring-2 focus:ring-[#36E6A0]/15 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  surface?: "container" | "surface";
  hasError?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { surface = "container", hasError = false, className, ...props },
  ref
) {
  return (
    <input
      ref={ref}
      aria-invalid={hasError || props["aria-invalid"]}
      className={cn(
        BASE_FIELD_CLASS,
        surface === "surface" && "bg-[#0D1110]/94",
        hasError &&
          "border-[#EF6464]/70 focus:border-[#EF6464] focus:ring-[#EF6464]/20",
        className
      )}
      {...props}
    />
  );
});

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  surface?: "container" | "surface";
  hasError?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea(
    { surface = "container", hasError = false, className, ...props },
    ref
  ) {
    return (
      <textarea
        ref={ref}
        aria-invalid={hasError || props["aria-invalid"]}
        className={cn(
          BASE_FIELD_CLASS,
          "resize-y leading-relaxed",
          surface === "surface" && "bg-[#0D1110]/94",
          hasError &&
            "border-[#EF6464]/70 focus:border-[#EF6464] focus:ring-[#EF6464]/20",
          className
        )}
        {...props}
      />
    );
  }
);

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  surface?: "container" | "surface";
  hasError?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { surface = "container", hasError = false, className, children, ...props },
  ref
) {
  return (
    <select
      ref={ref}
      aria-invalid={hasError || props["aria-invalid"]}
      className={cn(
        BASE_FIELD_CLASS,
        "min-h-[38px] cursor-pointer",
        surface === "surface" && "bg-[#0D1110]/94",
        hasError &&
          "border-[#EF6464]/70 focus:border-[#EF6464] focus:ring-[#EF6464]/20",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
});

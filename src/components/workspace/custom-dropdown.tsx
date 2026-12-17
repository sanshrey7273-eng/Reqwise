"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { cn } from "@/lib/utils";

export interface DropdownOption<T extends string = string> {
  value: T;
  label: string;
  badge?: string;
  description?: string;
}

interface CustomDropdownProps<T extends string = string> {
  id?: string;
  options: ReadonlyArray<DropdownOption<T>>;
  value: T | "";
  placeholder?: string;
  onChange: (value: T) => void;
  disabled?: boolean;
  /** Accessible label used by the synchronized sr-only select if provided */
  nativeSelectLabel?: string;
  ariaLabel?: string;
  align?: "left" | "right";
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
  size?: "sm" | "md";
}

export function CustomDropdown<T extends string = string>({
  id,
  options,
  value,
  placeholder = "Select an option...",
  onChange,
  disabled = false,
  nativeSelectLabel,
  ariaLabel,
  align = "left",
  className,
  triggerClassName,
  menuClassName,
  size = "md",
}: CustomDropdownProps<T>) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const listboxId = `${controlId}-listbox`;

  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  function handleSelect(val: T) {
    onChange(val);
    setIsOpen(false);
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={containerRef}
        className={cn("relative inline-block w-full", className)}
      >
        {/* Synced sr-only native select preserves Playwright selectOption & screen reader compatibility */}
        {nativeSelectLabel && (
          <select
            id={controlId}
            aria-label={nativeSelectLabel}
            value={value}
            disabled={disabled}
            onChange={(e) => {
              const nextVal = e.target.value as T;
              if (nextVal) handleSelect(nextVal);
            }}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
          >
            <option value="">{placeholder}</option>
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.badge ? `${opt.label} (${opt.badge})` : opt.label}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-label={ariaLabel}
          onClick={() => !disabled && setIsOpen((prev) => !prev)}
          className={cn(
            "group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-full border bg-[#1B263B]/92 text-left font-sans transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4C4A8] disabled:cursor-not-allowed disabled:opacity-50",
            size === "sm" ? "px-3.5 py-1.5 text-xs" : "px-4 py-2 text-xs",
            isOpen
              ? "border-[#D4C4A8]/60 bg-[#1B263B] text-[#F4F1DE] shadow-[0_0_24px_-8px_rgba(212, 196, 168,0.45)]"
              : "border-[#D4C4A8]/25 text-[#F4F1DE] hover:border-[#D4C4A8]/45 hover:bg-[#1B263B]",
            triggerClassName
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate font-medium">
              {selectedOption ? selectedOption.label : placeholder}
            </span>
            {selectedOption?.badge && (
              <span className="hidden shrink-0 rounded-full bg-[#D4C4A8]/15 px-2 py-0.5 font-mono text-[10px] text-[#D4C4A8] sm:inline-block">
                {selectedOption.badge}
              </span>
            )}
          </span>
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 shrink-0 text-[#D4C4A8] transition-transform duration-200",
              isOpen && "rotate-180"
            )}
            aria-hidden="true"
          />
        </button>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              id={listboxId}
              role="listbox"
              aria-label={ariaLabel ?? nativeSelectLabel ?? "Options"}
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className={cn(
                "absolute z-50 mt-2 max-h-72 min-w-[260px] w-full overflow-y-auto rounded-[22px] border border-[#D4C4A8]/25 bg-[#0D1B2A]/98 p-1.5 shadow-[0_24px_60px_-16px_rgba(5, 11, 20,0.92),0_0_32px_-14px_rgba(212, 196, 168,0.28)] backdrop-blur-xl",
                align === "right" ? "right-0" : "left-0",
                menuClassName
              )}
            >
              {options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(opt.value)}
                    className={cn(
                      "flex w-full cursor-pointer items-start justify-between gap-2.5 rounded-2xl px-3 py-2 text-left transition-colors",
                      isSelected
                        ? "bg-[#1B263B] text-[#D4C4A8]"
                        : "text-[#F4F1DE] hover:bg-white/[0.05] hover:text-[#F4F1DE]"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium">{opt.label}</span>
                        {opt.badge && (
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 font-mono text-[10px]",
                              isSelected
                                ? "bg-[#D4C4A8]/20 text-[#D4C4A8]"
                                : "bg-white/[0.06] text-[#8FA2B6]"
                            )}
                          >
                            {opt.badge}
                          </span>
                        )}
                      </div>
                      {opt.description && (
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-[#8FA2B6]">
                          {opt.description}
                        </p>
                      )}
                    </div>
                    {isSelected && (
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4C4A8]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

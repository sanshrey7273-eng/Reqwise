"use client";

import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { cn } from "@/lib/utils";

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  ariaLabel: string;
  title?: string;
  description?: string;
  maxWidthClassName?: string;
  children: ReactNode;
}

export function Dialog({
  open,
  onClose,
  ariaLabel,
  title,
  description,
  maxWidthClassName = "max-w-md",
  children,
}: DialogProps) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
            onClick={(event) => {
              if (event.target === event.currentTarget) onClose();
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#091420]/84 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.985 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className={cn(
                "w-full rounded-[14px] border border-[#415A77]/50 bg-[#1B263B]/96 p-5 shadow-2xl shadow-black/75 backdrop-blur-md",
                maxWidthClassName
              )}
            >
              {(title || description) && (
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {title && (
                      <h3 className="font-editorial text-lg font-bold leading-snug text-[#F4F1DE]">
                        {title}
                      </h3>
                    )}
                    {description && (
                      <p className="mt-1 font-sans text-xs leading-relaxed text-[#C4CAD4] [overflow-wrap:anywhere]">
                        {description}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close dialog"
                    className="rounded-[8px] p-1 text-[#C4CAD4] transition-colors duration-[120ms] hover:bg-[#23324D] hover:text-[#F4F1DE] focus-visible:outline-2 focus-visible:outline-[#D4C4A8]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {children}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}

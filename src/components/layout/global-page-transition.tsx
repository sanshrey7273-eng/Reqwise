"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { motion, MotionConfig, useReducedMotion } from "motion/react";

interface GlobalPageTransitionProps {
  children: ReactNode;
}

/**
 * Provides a non-blocking, global page-load progress beam and smooth fade-in
 * on initial load and every route change across all pages without breaking
 * descendant `position: sticky` elements.
 */
export function GlobalPageTransition({ children }: GlobalPageTransitionProps) {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <>{children}</>;
  }

  return (
    <MotionConfig reducedMotion="user">
      {/* Subtle top-edge global page load sweep */}
      <motion.div
        key={`sweep-${pathname}`}
        aria-hidden="true"
        initial={{ scaleX: 0.08, opacity: 0.9 }}
        animate={{ scaleX: 1, opacity: [0.9, 1, 0] }}
        transition={{
          duration: 0.55,
          times: [0, 0.72, 1],
          ease: [0.22, 1, 0.36, 1],
        }}
        className="pointer-events-none fixed inset-x-0 top-0 z-[95] h-[2px] origin-left bg-gradient-to-r from-[#415A77]/40 via-[#D4C4A8] to-[#F4F1DE] shadow-[0_0_8px_rgba(212,196,168,0.35)]"
      />

      {/* Smooth per-page fade-in entrance (opacity only to preserve sticky positioning) */}
      <motion.div
        key={`page-${pathname}`}
        initial={{ opacity: 0.01 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="flex min-h-full flex-1 flex-col"
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}

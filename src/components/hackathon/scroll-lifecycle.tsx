"use client";

import { useRef, type ReactNode } from "react";
import {
  motion,
  MotionConfig,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { cn } from "@/lib/utils";

interface ScrollLifecycleBlockProps {
  children: ReactNode;
  className?: string;
  travel?: number;
  withScale?: boolean;
  withBlur?: boolean;
}

/**
 * Scroll-linked bi-directional lifecycle reveal:
 * - Appears smoothly as it enters the viewport while scrolling down (or up)
 * - Stays fully sharp (opacity 1) throughout the active reading zone (0.14 -> 0.80)
 * - Fades & drifts out gracefully after scrolling past (disappears after scroll)
 */
export function ScrollLifecycleBlock({
  children,
  className,
  travel = 24,
  withScale = false,
  withBlur = false,
}: ScrollLifecycleBlockProps) {
  const targetRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: targetRef,
    offset: ["start end", "end start"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 150,
    damping: 30,
    mass: 0.25,
    restDelta: 0.001,
  });

  const opacity = useTransform(
    smoothProgress,
    [0, 0.14, 0.8, 0.98],
    prefersReduced ? [1, 1, 1, 1] : [0, 1, 1, 0]
  );

  const y = useTransform(
    smoothProgress,
    [0, 0.16, 0.78, 1],
    prefersReduced ? [0, 0, 0, 0] : [travel, 0, 0, -travel]
  );

  const scale = useTransform(
    smoothProgress,
    [0, 0.16, 0.78, 1],
    prefersReduced || !withScale ? [1, 1, 1, 1] : [0.975, 1, 1, 0.98]
  );

  const filter = useTransform(
    smoothProgress,
    [0, 0.14, 0.8, 0.98],
    prefersReduced || !withBlur
      ? ["blur(0px)", "blur(0px)", "blur(0px)", "blur(0px)"]
      : ["blur(4px)", "blur(0px)", "blur(0px)", "blur(4px)"]
  );

  return (
    <MotionConfig reducedMotion="user">
      <div ref={targetRef} className={cn("relative", className)}>
        <motion.div
          style={
            prefersReduced
              ? undefined
              : {
                  opacity,
                  y,
                  scale,
                  filter: withBlur ? filter : undefined,
                  willChange: "opacity, transform",
                }
          }
        >
          {children}
        </motion.div>
      </div>
    </MotionConfig>
  );
}

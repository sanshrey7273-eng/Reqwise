"use client";

import { useRef, useSyncExternalStore, type ReactNode } from "react";
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type Variants,
} from "motion/react";
import { cn } from "@/lib/utils";

export const MOTION_TIMINGS = {
  stateChange: {
    duration: 0.14,
    ease: [0.2, 0, 0, 1] as const,
  },
  tabSwitch: {
    duration: 0.22,
    ease: [0.22, 1, 0.36, 1] as const,
  },
  surfaceEnter: {
    duration: 0.48,
    ease: [0.16, 1, 0.3, 1] as const,
  },
} as const;

const STAGGER_CONTAINER: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.06,
    },
  },
};

const STAGGER_ITEM: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.46,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};

export function ReqwiseMotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export function MotionPageEntrance({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={MOTION_TIMINGS.tabSwitch}
        className={className}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}

export function MotionSectionReveal({
  children,
  className,
  delay = 0,
  y = 18,
  scale = 1,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  scale?: number;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={{ opacity: 0, y, scale }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true, amount: "some" }}
        transition={{
          duration: MOTION_TIMINGS.surfaceEnter.duration,
          delay,
          ease: MOTION_TIMINGS.surfaceEnter.ease,
        }}
        className={className}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}

export function MotionStaggerGroup({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        variants={STAGGER_CONTAINER}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: "some" }}
        className={className}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}

export function MotionStaggerItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div variants={STAGGER_ITEM} className={className}>
      {children}
    </motion.div>
  );
}

export function MotionTabContent({
  tabKey,
  children,
  className,
}: {
  tabKey: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tabKey}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={MOTION_TIMINGS.tabSwitch}
          className={cn(className)}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </MotionConfig>
  );
}

/**
 * Scroll-linked vertical parallax wrapper for non-blocking visual depth layers.
 * Automatically disables transform travel when prefers-reduced-motion is enabled.
 */
export function MotionParallaxLayer({
  children,
  className,
  offsetPx = 28,
}: {
  children: ReactNode;
  className?: string;
  offsetPx?: number;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "end start"],
  });
  const y = useTransform(
    scrollYProgress,
    [0, 1],
    prefersReduced ? [0, 0] : [offsetPx, -offsetPx]
  );

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <motion.div style={{ y }}>{children}</motion.div>
    </div>
  );
}

/**
 * Subtle desktop-only magnetic hover attraction for high-priority CTAs.
 * No-ops cleanly on coarse touch devices or reduced-motion preferences.
 */
function subscribeFinePointer(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia("(pointer: fine)");
  media.addEventListener?.("change", callback);
  return () => media.removeEventListener?.("change", callback);
}

function getFinePointerSnapshot() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(pointer: fine)").matches;
}

function getServerPointerSnapshot() {
  return false;
}

export function MotionMagnetic({
  children,
  className,
  strength = 4,
}: {
  children: ReactNode;
  className?: string;
  strength?: number;
}) {
  const finePointer = useSyncExternalStore(
    subscribeFinePointer,
    getFinePointerSnapshot,
    getServerPointerSnapshot
  );
  const prefersReduced = useReducedMotion();
  const canMagnet = finePointer && !prefersReduced;
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const springX = useSpring(rawX, { stiffness: 320, damping: 24, mass: 0.4 });
  const springY = useSpring(rawY, { stiffness: 320, damping: 24, mass: 0.4 });

  function handleMouseMove(event: React.MouseEvent<HTMLDivElement>) {
    if (!canMagnet) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const dx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const dy = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    rawX.set(dx * strength);
    rawY.set(dy * strength);
  }

  function handleMouseLeave() {
    rawX.set(0);
    rawY.set(0);
  }

  return (
    <motion.div
      style={canMagnet ? { x: springX, y: springY } : undefined}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={cn("inline-flex", className)}
    >
      {children}
    </motion.div>
  );
}

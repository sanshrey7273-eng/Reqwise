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

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

export function HeroParallaxSection({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "relative overflow-x-clip border-b border-[#415A77]/32 bg-transparent pt-5 pb-10 text-[#F4F1DE] sm:pt-7 sm:pb-12 lg:pt-8 lg:pb-12",
        className
      )}
      style={{ perspective: "1400px" }}
    >
      {children}
    </section>
  );
}

export function HeroEntranceItem({
  children,
  delay = 0,
  y = 18,
  className,
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={{ opacity: 0, y }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: 0.38,
          delay: delay * 0.5,
          ease: EASE_OUT_EXPO,
        }}
        className={className}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}

export function HeroDepthColumn({
  children,
  className,
  parallaxOffset = 18,
}: {
  children: ReactNode;
  className?: string;
  parallaxOffset?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    mass: 0.35,
  });

  const y = useTransform(
    smoothProgress,
    [0, 1],
    prefersReduced ? [0, 0] : [0, -parallaxOffset]
  );
  const opacity = useTransform(
    smoothProgress,
    [0, 0.72, 1],
    prefersReduced ? [1, 1, 1] : [1, 0.96, 0.62]
  );

  return (
    <MotionConfig reducedMotion="user">
      <div ref={ref} className={className}>
        <motion.div style={{ y, opacity }}>{children}</motion.div>
      </div>
    </MotionConfig>
  );
}

export function HeroBrandTitle() {
  const ref = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 30%", "end start"],
  });
  const y = useTransform(
    scrollYProgress,
    [0, 1],
    prefersReduced ? [0, 0] : [0, -14]
  );
  const scale = useTransform(
    scrollYProgress,
    [0, 1],
    prefersReduced ? [1, 1] : [1, 0.97]
  );

  return (
    <MotionConfig reducedMotion="user">
      <div ref={ref} className="pt-1">
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.42, delay: 0.02, ease: EASE_OUT_EXPO }}
          style={{ y, scale }}
        >
          <div className="font-display text-[44px] leading-[1.12] font-normal tracking-[0.03em] text-[#F4F1DE] uppercase drop-shadow-[0_4px_24px_rgba(5,11,20,0.65)] sm:text-[54px] lg:text-[60px]">
            REQ<span className="text-[#D4C4A8]">WISE</span>
          </div>
          <motion.div
            aria-hidden="true"
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ duration: 0.55, delay: 0.24, ease: EASE_OUT_EXPO }}
            className="mt-2 h-[3px] w-16 origin-left rounded-full bg-gradient-to-r from-[#D4C4A8] to-transparent"
          />
        </motion.div>
      </div>
    </MotionConfig>
  );
}

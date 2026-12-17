"use client";

import type { ReactNode } from "react";
import { motion, MotionConfig } from "motion/react";
import { cn } from "@/lib/utils";

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number | string | null;
  countVariant?: "neutral" | "unclear" | "danger";
}

interface UnderlineTabsProps<T extends string = string> {
  items: ReadonlyArray<TabItem<T>>;
  activeId: T;
  onSelect: (id: T) => void;
  ariaLabel: string;
  idPrefix?: string;
  layoutGroupId?: string;
  className?: string;
}

export function UnderlineTabs<T extends string = string>({
  items,
  activeId,
  onSelect,
  ariaLabel,
  idPrefix = "tab",
  layoutGroupId = "reqwise-tabs-indicator",
  className,
}: UnderlineTabsProps<T>) {
  return (
    <MotionConfig reducedMotion="user">
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={cn(
          "flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-white/[0.085]",
          className
        )}
      >
        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`${idPrefix}-${item.id}`}
              aria-selected={isActive}
              aria-controls={`tabpanel-${item.id}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onSelect(item.id)}
              className={cn(
                "relative inline-flex items-center gap-2 pb-3 text-sm font-medium transition-colors duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#36E6A0]",
                isActive
                  ? "text-[#F1F5F2]"
                  : "text-[#9AA69F] hover:text-[#F1F5F2]"
              )}
            >
              <span>{item.label}</span>
              {item.count !== undefined && item.count !== null && (
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums leading-none transition-colors duration-150",
                    item.countVariant === "danger"
                      ? "bg-[#311010] text-[#FB7185] border border-[#FB7185]/40"
                      : item.countVariant === "unclear"
                        ? "bg-[#2B1F06] text-[#FFE2A3] border border-[#F5B942]/30"
                        : isActive
                          ? "bg-[#10221A] text-[#36E6A0] border border-[#36E6A0]/30"
                          : "bg-[#1A201D] text-[#9AA69F] border border-white/[0.08]"
                  )}
                >
                  {item.count}
                </span>
              )}
              {isActive && (
                <motion.span
                  layoutId={layoutGroupId}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  aria-hidden="true"
                  className="absolute right-0 bottom-0 left-0 h-[2px] rounded-full bg-gradient-to-r from-[#36E6A0] to-[#D5C6A1]"
                />
              )}
            </button>
          );
        })}
      </div>
    </MotionConfig>
  );
}

export function TabPanel({
  id,
  labelledBy,
  className,
  children,
}: {
  id: string;
  labelledBy: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role="tabpanel"
      id={id}
      aria-labelledby={labelledBy}
      tabIndex={0}
      className={cn("pt-5 focus:outline-none", className)}
    >
      {children}
    </div>
  );
}

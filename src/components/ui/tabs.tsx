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
          "flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-[#415A77]/34",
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
                "relative inline-flex items-center gap-2 pb-3 text-sm font-medium transition-colors duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4C4A8]",
                isActive
                  ? "text-[#F4F1DE]"
                  : "text-[#8FA2B6] hover:text-[#F4F1DE]"
              )}
            >
              <span>{item.label}</span>
              {item.count !== undefined && item.count !== null && (
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums leading-none transition-colors duration-150",
                    item.countVariant === "danger"
                      ? "bg-[#2A1C24] text-[#F6DDDD] border border-[#C97B7B]/45"
                      : item.countVariant === "unclear"
                        ? "bg-[#282520] text-[#F4ECD8] border border-[#D4C4A8]/40"
                        : isActive
                          ? "bg-[#23324D] text-[#D4C4A8] border border-[#D4C4A8]/38"
                          : "bg-[#1B263B] text-[#C4CAD4] border border-[#415A77]/36"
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
                  className="absolute right-0 bottom-0 left-0 h-[2px] rounded-full bg-gradient-to-r from-[#D4C4A8] to-[#F4F1DE]"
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

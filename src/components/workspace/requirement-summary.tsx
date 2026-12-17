"use client";

import { AlertTriangle, CheckCircle2, HelpCircle, XCircle } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import CountUp from "@/components/CountUp";
import { Alert } from "@/components/ui/alert";
import type { SummaryCounts } from "@/types/analysis";

interface RequirementSummaryProps {
  projectTitle: string;
  projectSummary: string;
  summaryCounts: SummaryCounts;
  analysisWarnings: string[];
}

export function RequirementSummary({
  projectTitle,
  projectSummary,
  summaryCounts,
  analysisWarnings,
}: RequirementSummaryProps) {
  const total =
    summaryCounts.total ||
    summaryCounts.confirmed + summaryCounts.unclear + summaryCounts.missing;
  const openCount = summaryCounts.unclear + summaryCounts.missing;

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-3">
        {/* Compact Horizontal Overview Strip */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10.5px] font-semibold tracking-[0.06em] text-[#D4C4A8]">
                ANALYSIS RESULTS
              </span>
              <span
                className={
                  openCount > 0
                    ? "rounded-full bg-[#282520] px-2.5 py-0.5 font-mono text-[10.5px] font-medium text-[#F4ECD8]"
                    : "rounded-full bg-[#162829] px-2.5 py-0.5 font-mono text-[10.5px] font-medium text-[#E3ECE4]"
                }
              >
                {openCount > 0 ? `${openCount} OPEN ITEMS` : "SCOPE CLARIFIED"}
              </span>
            </div>
            <h2 className="mt-1 font-editorial text-xl font-bold leading-snug tracking-[-0.015em] text-[#F4F1DE] sm:text-2xl">
              {projectTitle}
            </h2>
            <p className="mt-0.5 text-xs text-[#C4CAD4] sm:text-[13px]">
              {projectSummary}
            </p>
          </div>

          {/* Inline Pill Metric Triad (Compact, zero oversized boxes) */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="flex items-center gap-2 rounded-full bg-[#1B263B] px-3.5 py-2">
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-[#D4C4A8]"
                aria-hidden="true"
              />
              <span className="font-sans text-lg font-bold text-[#F4F1DE] tabular-nums">
                <CountUp
                  key={`c-${summaryCounts.confirmed}`}
                  from={0}
                  to={summaryCounts.confirmed}
                  duration={0.5}
                  trigger="load"
                />
              </span>
              <span className="text-xs font-medium text-[#E2D5BE]">
                Confirmed
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-full bg-[#282520] px-3.5 py-2">
              <HelpCircle
                className="h-4 w-4 shrink-0 text-[#D4B483]"
                aria-hidden="true"
              />
              <span className="font-sans text-lg font-bold text-[#F4F1DE] tabular-nums">
                <CountUp
                  key={`u-${summaryCounts.unclear}`}
                  from={0}
                  to={summaryCounts.unclear}
                  duration={0.5}
                  trigger="load"
                />
              </span>
              <span className="text-xs font-medium text-[#F4ECD8]">
                Unclear
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-full bg-[#2A1C24] px-3.5 py-2">
              <XCircle
                className="h-4 w-4 shrink-0 text-[#C97B7B]"
                aria-hidden="true"
              />
              <span className="font-sans text-lg font-bold text-[#F4F1DE] tabular-nums">
                <CountUp
                  key={`m-${summaryCounts.missing}`}
                  from={0}
                  to={summaryCounts.missing}
                  duration={0.5}
                  trigger="load"
                />
              </span>
              <span className="text-xs font-medium text-[#F6DDDD]">
                Missing
              </span>
            </div>
          </div>
        </div>

        {total > 0 && (
          <div
            aria-hidden="true"
            className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#0D1B2A]"
          >
            {summaryCounts.confirmed > 0 && (
              <motion.div
                initial={{ width: 0 }}
                animate={{
                  width: `${(summaryCounts.confirmed / total) * 100}%`,
                }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="h-full bg-[#778D7A]"
              />
            )}
            {summaryCounts.unclear > 0 && (
              <motion.div
                initial={{ width: 0 }}
                animate={{
                  width: `${(summaryCounts.unclear / total) * 100}%`,
                }}
                transition={{
                  duration: 0.4,
                  delay: 0.06,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="h-full bg-[#D4B483]"
              />
            )}
            {summaryCounts.missing > 0 && (
              <motion.div
                initial={{ width: 0 }}
                animate={{
                  width: `${(summaryCounts.missing / total) * 100}%`,
                }}
                transition={{
                  duration: 0.4,
                  delay: 0.12,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="h-full bg-[#C97B7B]"
              />
            )}
          </div>
        )}

        {analysisWarnings.length > 0 && (
          <Alert
            variant="warning"
            title="Verification & Analysis Warnings"
            className="flex-col rounded-2xl"
          >
            <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[#F4ECD8]/90">
              {analysisWarnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
            <span className="sr-only">
              <AlertTriangle aria-hidden="true" />
            </span>
          </Alert>
        )}
      </div>
    </MotionConfig>
  );
}

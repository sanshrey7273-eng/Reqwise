"use client";

import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Gauge,
  HelpCircle,
  XCircle,
} from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import CountUp from "@/components/CountUp";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import type { SummaryCounts } from "@/types/analysis";
import type { ConflictDetectionStatus } from "@/types/contradiction";
import type { ReadinessReport } from "@/types/readiness";

interface RequirementSummaryProps {
  projectTitle: string;
  projectSummary: string;
  summaryCounts: SummaryCounts;
  analysisWarnings: string[];
  openConflictsCount?: number;
  conflictDetectionStatus?: ConflictDetectionStatus;
  readiness?: ReadinessReport;
  onReviewConflicts?: () => void;
  onViewReadiness?: () => void;
}

export function RequirementSummary({
  projectTitle,
  projectSummary,
  summaryCounts,
  analysisWarnings,
  openConflictsCount = 0,
  conflictDetectionStatus,
  readiness,
  onReviewConflicts,
  onViewReadiness,
}: RequirementSummaryProps) {
  const total =
    summaryCounts.total ||
    summaryCounts.confirmed + summaryCounts.unclear + summaryCounts.missing;
  const openCount =
    summaryCounts.unclear + summaryCounts.missing + openConflictsCount;

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-3">
        {/* Compact Horizontal Overview Strip */}
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10.5px] font-semibold tracking-[0.06em] text-[#36E6A0]">
                ANALYSIS RESULTS
              </span>
              <span
                className={
                  openCount > 0
                    ? "rounded-full bg-[#2B1F06] px-2.5 py-0.5 font-mono text-[10.5px] font-medium text-[#FFE2A3]"
                    : "rounded-full bg-[#0A291C] px-2.5 py-0.5 font-mono text-[10.5px] font-medium text-[#C9FFE6]"
                }
              >
                {openCount > 0 ? `${openCount} OPEN ITEMS` : "SCOPE CLARIFIED"}
              </span>
            </div>
            <h2 className="mt-1 font-editorial text-xl font-bold leading-snug tracking-[-0.015em] text-[#F1F5F2] sm:text-2xl">
              {projectTitle}
            </h2>
            <p className="mt-0.5 text-xs text-[#9AA69F] sm:text-[13px]">
              {projectSummary}
            </p>
          </div>

          {/* Inline Pill Metric Strip */}
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-full bg-[#0F2119] px-3.5 py-2">
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-[#36E6A0]"
                aria-hidden="true"
              />
              <span className="font-sans text-lg font-bold text-[#F1F5F2] tabular-nums">
                <CountUp
                  key={`c-${summaryCounts.confirmed}`}
                  from={0}
                  to={summaryCounts.confirmed}
                  duration={0.5}
                  trigger="load"
                />
              </span>
              <span className="text-xs font-medium text-[#7CEFC0]">
                Confirmed
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-full bg-[#211909] px-3.5 py-2">
              <HelpCircle
                className="h-4 w-4 shrink-0 text-[#F5B942]"
                aria-hidden="true"
              />
              <span className="font-sans text-lg font-bold text-[#F1F5F2] tabular-nums">
                <CountUp
                  key={`u-${summaryCounts.unclear}`}
                  from={0}
                  to={summaryCounts.unclear}
                  duration={0.5}
                  trigger="load"
                />
              </span>
              <span className="text-xs font-medium text-[#FFE2A3]">
                Unclear
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-full bg-[#210E10] px-3.5 py-2">
              <XCircle
                className="h-4 w-4 shrink-0 text-[#EF6464]"
                aria-hidden="true"
              />
              <span className="font-sans text-lg font-bold text-[#F1F5F2] tabular-nums">
                <CountUp
                  key={`m-${summaryCounts.missing}`}
                  from={0}
                  to={summaryCounts.missing}
                  duration={0.5}
                  trigger="load"
                />
              </span>
              <span className="text-xs font-medium text-[#FFDAD6]">
                Missing
              </span>
            </div>

            <div
              className={cn(
                "flex items-center gap-2 rounded-full px-3.5 py-2",
                openConflictsCount > 0
                  ? "border border-[#FB7185]/45 bg-[#2A1118]"
                  : "bg-[#131816]"
              )}
            >
              <AlertOctagon
                className={cn(
                  "h-4 w-4 shrink-0",
                  openConflictsCount > 0 ? "text-[#FB7185]" : "text-[#9AA69F]"
                )}
                aria-hidden="true"
              />
              <span
                data-testid="open-conflicts-count"
                className="font-sans text-lg font-bold text-[#F1F5F2] tabular-nums"
              >
                {openConflictsCount}
              </span>
              <span
                className={cn(
                  "text-xs font-medium",
                  openConflictsCount > 0 ? "text-[#FECDD3]" : "text-[#9AA69F]"
                )}
              >
                Open Conflicts
              </span>
            </div>
          </div>
        </div>

        {total > 0 && (
          <div
            aria-hidden="true"
            className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#080B0A]"
          >
            {summaryCounts.confirmed > 0 && (
              <motion.div
                initial={{ width: 0 }}
                animate={{
                  width: `${(summaryCounts.confirmed / total) * 100}%`,
                }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="h-full bg-[#36E6A0]"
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
                className="h-full bg-[#F5B942]"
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
                className="h-full bg-[#EF6464]"
              />
            )}
          </div>
        )}

        {readiness && (
          <div
            data-testid="compact-readiness-widget"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#0B110F]/92 px-4 py-2.5 shadow-[inset_0_1px_0_rgba(241,245,242,0.03)]"
          >
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F1F5F2]">
                <Gauge className="h-4 w-4 text-[#36E6A0]" aria-hidden="true" />
                <span>Readiness:</span>
                <span
                  data-testid="compact-readiness-score"
                  className="font-mono text-sm font-bold text-[#36E6A0]"
                >
                  {readiness.score} / 100
                </span>
              </div>
              <span
                data-testid="compact-readiness-status"
                className="rounded-full border border-white/[0.08] bg-[#060908] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#D5C6A1]"
              >
                {readiness.status}
              </span>
              <span className="text-[11.5px] text-[#9AA69F]">
                {readiness.criticalBlockerCount} Critical Blocker
                {readiness.criticalBlockerCount === 1 ? "" : "s"} ·{" "}
                {readiness.openConflictCount} Open Conflict
                {readiness.openConflictCount === 1 ? "" : "s"}
              </span>
            </div>

            {onViewReadiness && (
              <button
                type="button"
                onClick={onViewReadiness}
                className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-full border border-[#36E6A0]/40 bg-[#10221A] px-3 py-1 text-[11px] font-semibold text-[#36E6A0] transition-colors hover:bg-[#36E6A0] hover:text-[#062115]"
              >
                View Breakdown
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {openConflictsCount > 0 && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FB7185]/40 bg-[#FB7185]/10 px-4 py-2.5 text-xs text-[#F1F5F2]"
          >
            <div className="flex items-center gap-2">
              <AlertOctagon
                className="h-4 w-4 shrink-0 text-[#FB7185]"
                aria-hidden="true"
              />
              <span className="font-medium">
                {openConflictsCount === 1
                  ? "1 conflicting requirement needs your review."
                  : `${openConflictsCount} conflicting requirements need your review.`}
              </span>
            </div>
            {onReviewConflicts && (
              <button
                type="button"
                onClick={onReviewConflicts}
                className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-full border border-[#FB7185]/50 bg-[#140B0E] px-3 py-1 text-[11px] font-semibold text-[#FB7185] transition-colors hover:bg-[#FB7185]/15"
              >
                Review Conflicts
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {conflictDetectionStatus === "partial" && (
          <Alert
            variant="warning"
            title="Partial Conflict Detection"
            className="flex-col rounded-2xl"
          >
            <p className="mt-1 text-xs text-[#FFE2A3]/90">
              Semantic AI conflict analysis was incomplete for this run.
              Rule-based contradiction checks remain active, so do not treat
              omitted conflicts as guaranteed conflict-free scope.
            </p>
          </Alert>
        )}

        {analysisWarnings.length > 0 && (
          <Alert
            variant="warning"
            title="Verification & Analysis Warnings"
            className="flex-col rounded-2xl"
          >
            <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[#FFE2A3]/90">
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

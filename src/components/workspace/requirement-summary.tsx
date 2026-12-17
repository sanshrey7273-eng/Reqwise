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

          {/* Inline Pill Metric Triad */}
          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:gap-2.5">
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

            <div
              className={cn(
                "flex items-center gap-2 rounded-full px-3.5 py-2",
                openConflictsCount > 0
                  ? "border border-[#C97B7B]/48 bg-[#2A1C24]"
                  : "bg-[#1B263B]"
              )}
            >
              <AlertOctagon
                className={cn(
                  "h-4 w-4 shrink-0",
                  openConflictsCount > 0 ? "text-[#C97B7B]" : "text-[#8FA2B6]"
                )}
                aria-hidden="true"
              />
              <span
                data-testid="open-conflicts-count"
                className="font-sans text-lg font-bold text-[#F4F1DE] tabular-nums"
              >
                {openConflictsCount}
              </span>
              <span
                className={cn(
                  "text-xs font-medium",
                  openConflictsCount > 0 ? "text-[#F6DDDD]" : "text-[#8FA2B6]"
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

        {readiness && (
          <div
            data-testid="compact-readiness-widget"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#415A77]/36 bg-[#0D1B2A]/92 px-4 py-2.5 shadow-[inset_0_1px_0_rgba(244,241,222,0.03)]"
          >
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F4F1DE]">
                <Gauge className="h-4 w-4 text-[#D4C4A8]" aria-hidden="true" />
                <span>Readiness:</span>
                <span
                  data-testid="compact-readiness-score"
                  className="font-mono text-sm font-bold text-[#D4C4A8]"
                >
                  {readiness.score} / 100
                </span>
              </div>
              <span
                data-testid="compact-readiness-status"
                className="rounded-full border border-[#415A77]/42 bg-[#1B263B] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#D4C4A8]"
              >
                {readiness.status}
              </span>
              <span className="text-[11.5px] text-[#C4CAD4]">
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
                className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-full border border-[#D4C4A8]/42 bg-[#23324D] px-3 py-1 text-[11px] font-semibold text-[#D4C4A8] transition-colors hover:bg-[#D4C4A8] hover:text-[#0D1B2A]"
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
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C97B7B]/48 bg-[#2A1C24]/90 px-4 py-2.5 text-xs text-[#F4F1DE]"
          >
            <div className="flex items-center gap-2">
              <AlertOctagon
                className="h-4 w-4 shrink-0 text-[#C97B7B]"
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
                className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-full border border-[#C97B7B]/50 bg-[#0D1B2A] px-3 py-1 text-[11px] font-semibold text-[#F6DDDD] transition-colors hover:bg-[#C97B7B]/20"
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
            <p className="mt-1 text-xs text-[#F4ECD8]/90">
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

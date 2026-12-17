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
  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-base font-semibold text-[#F4F4F5] sm:text-lg">
          {projectTitle}
        </h2>
        <p className="mt-0.5 text-xs leading-relaxed text-[#A1A1AA]">
          {projectSummary}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <div className="rounded-lg border border-[#16D364]/30 bg-[#141616] p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#16D364]">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Confirmed
          </div>
          <p className="mt-1 text-xl font-semibold text-[#F4F4F5]">
            {summaryCounts.confirmed}
          </p>
        </div>

        <div className="rounded-lg border border-[#F5B942]/30 bg-[#141616] p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#F5B942]">
            <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Unclear
          </div>
          <p className="mt-1 text-xl font-semibold text-[#F4F4F5]">
            {summaryCounts.unclear}
          </p>
        </div>

        <div className="rounded-lg border border-[#EF6464]/30 bg-[#141616] p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#EF6464]">
            <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Missing
          </div>
          <p className="mt-1 text-xl font-semibold text-[#F4F4F5]">
            {summaryCounts.missing}
          </p>
        </div>

        <div
          className={`rounded-lg border p-3 ${
            openConflictsCount > 0
              ? "border-[#FB7185]/45 bg-[#1B1214]"
              : "border-[#272B29] bg-[#141616]"
          }`}
        >
          <div
            className={`flex items-center gap-1.5 text-xs font-medium ${
              openConflictsCount > 0 ? "text-[#FB7185]" : "text-[#A1A1AA]"
            }`}
          >
            <AlertOctagon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Open Conflicts
          </div>
          <p
            data-testid="open-conflicts-count"
            className="mt-1 text-xl font-semibold text-[#F4F4F5]"
          >
            {openConflictsCount}
          </p>
        </div>
      </div>

      {readiness && (
        <div
          data-testid="compact-readiness-widget"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#272B29] bg-[#141616] px-3.5 py-2.5"
        >
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F4F4F5]">
              <Gauge className="h-4 w-4 text-[#16D364]" aria-hidden="true" />
              <span>Readiness:</span>
              <span
                data-testid="compact-readiness-score"
                className="text-sm font-bold text-[#16D364]"
              >
                {readiness.score} / 100
              </span>
            </div>
            <span
              data-testid="compact-readiness-status"
              className="rounded-full border border-[#272B29] bg-[#0E1010] px-2.5 py-0.5 text-[11px] font-medium text-[#F4F4F5]"
            >
              {readiness.status}
            </span>
            <span className="text-[11px] text-[#A1A1AA]">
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
              className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#16D364]/40 bg-[#16D364]/10 px-2.5 py-1 text-[11px] font-semibold text-[#16D364] transition-colors hover:bg-[#16D364] hover:text-[#080909]"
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
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#FB7185]/45 bg-[#FB7185]/10 px-3.5 py-2.5 text-xs text-[#F4F4F5]"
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
              className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#FB7185]/50 bg-[#141616] px-2.5 py-1 text-[11px] font-semibold text-[#FB7185] transition-colors hover:bg-[#FB7185]/15"
            >
              Review Conflicts
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {conflictDetectionStatus === "partial" && (
        <div
          role="status"
          className="rounded-lg border border-[#F5B942]/45 bg-[#F5B942]/10 p-3 text-xs text-[#F4F4F5]"
        >
          <p className="font-semibold text-[#F5B942]">
            Partial Conflict Detection
          </p>
          <p className="mt-1 text-[#F4F4F5]/90">
            Semantic AI conflict analysis was incomplete for this run. Rule-based
            contradiction checks remain active, so do not treat omitted conflicts
            as guaranteed conflict-free scope.
          </p>
        </div>
      )}

      {analysisWarnings.length > 0 && (
        <div
          role="status"
          className="rounded-lg border border-[#F5B942]/40 bg-[#F5B942]/10 p-3 text-xs text-[#F4F4F5]"
        >
          <div className="flex items-center gap-2 font-semibold text-[#F5B942]">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            Verification &amp; Analysis Warnings
          </div>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[#F4F4F5]/90">
            {analysisWarnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

"use client";

import {
  Activity,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  HelpCircle,
  MessageCircleQuestion,
  Quote,
} from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { cn } from "@/lib/utils";
import { computeEvidenceCoverage } from "@/lib/workspace/evidence-coverage";
import type { Requirement } from "@/types/analysis";
import type {
  WorkspaceAnalysisSession,
  WorkspaceTab,
} from "@/types/workspace";

interface SourceSidebarInsightsProps {
  session: WorkspaceAnalysisSession;
  selectedRequirementId: string | null;
  onSelectRequirement: (requirementId: string) => void;
  onSwitchTab: (tab: WorkspaceTab) => void;
}

export function SourceSidebarInsights({
  session,
  selectedRequirementId,
  onSelectRequirement,
  onSwitchTab,
}: SourceSidebarInsightsProps) {
  const { originalRequest, requirements } = session.originalResult;

  const citedRequirements = requirements.filter(
    (r) =>
      Boolean(r.evidenceQuote) &&
      r.evidenceStart !== null &&
      r.evidenceEnd !== null
  );
  const coverage = computeEvidenceCoverage(requirements);
  const missingCount = requirements.filter((r) => r.status === "missing").length;
  const wordCount = originalRequest.trim()
    ? originalRequest.trim().split(/\s+/).length
    : 0;
  const coveragePct = coverage.overallEvidenceCoveragePct;

  // Group requirement counts by category
  const categoryCounts = new Map<string, number>();
  for (const req of requirements) {
    const label = req.category.replace(/_/g, " ");
    categoryCounts.set(label, (categoryCounts.get(label) ?? 0) + 1);
  }
  const categories = Array.from(categoryCounts.entries());

  // Progress telemetry
  const briefEditedCount = session.briefState.editedFields.length;
  const deliverablesDone = session.deliverables.filter(
    (d) => d.isCompleted
  ).length;
  const highQuestions = session.questions.filter((q) => q.priority === "HIGH");
  const previewQuestions = (
    highQuestions.length > 0 ? highQuestions : session.questions
  ).slice(0, 2);

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-3.5">
        {/* 1. Cited Phrases Quick-Jump Pills */}
        {citedRequirements.length > 0 && (
          <section
            aria-label="Cited evidence phrases"
            className="rounded-[24px] bg-[#0D1B2A]/88 p-4 shadow-[0_16px_40px_-24px_rgba(5, 11, 20,0.85)] backdrop-blur-xl"
          >
            <div className="flex items-center justify-between gap-2 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1B263B] text-[#D4C4A8]">
                  <Quote className="h-3 w-3" aria-hidden="true" />
                </span>
                <h3 className="font-editorial text-[13.5px] font-bold text-[#F4F1DE]">
                  Extracted Quotes
                </h3>
              </div>
              <span className="rounded-full bg-[#1B263B] px-2.5 py-0.5 font-mono text-[10px] text-[#D4C4A8]">
                {citedRequirements.length} SPANS
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {citedRequirements.map((req: Requirement) => {
                const isSelected = req.id === selectedRequirementId;
                const isConfirmed = req.status === "confirmed";
                return (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => onSelectRequirement(req.id)}
                    className={cn(
                      "inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#D4C4A8]",
                      isSelected
                        ? isConfirmed
                          ? "bg-[#D4C4A8] font-semibold text-[#0D1B2A]"
                          : "bg-[#D4B483] font-semibold text-[#282520]"
                        : isConfirmed
                          ? "bg-[#1B263B]/85 text-[#E3ECE4] hover:bg-[#1B263B]"
                          : "bg-[#282520]/85 text-[#F4ECD8] hover:bg-[#282520]"
                    )}
                  >
                    <span className="truncate max-w-[160px]">
                      &ldquo;{req.evidenceQuote}&rdquo;
                    </span>
                    <span className="shrink-0 font-mono text-[9.5px] opacity-75">
                      {req.evidenceStart}–{req.evidenceEnd}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 2. Evidence Grounding & Scope Breakdown */}
        <section
          aria-label="Evidence coverage and scope breakdown"
          className="rounded-[24px] bg-[#0D1B2A]/88 p-4 shadow-[0_16px_40px_-24px_rgba(5, 11, 20,0.85)] backdrop-blur-xl"
        >
          <div className="flex items-center justify-between gap-2 pb-3">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1B263B] text-[#D4C4A8]">
                <Activity className="h-3 w-3" aria-hidden="true" />
              </span>
              <h3 className="font-editorial text-[13.5px] font-bold text-[#F4F1DE]">
                Source Coverage
              </h3>
            </div>
            <span className="rounded-full bg-white/[0.05] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#D4C4A8]">
              {coveragePct}% VERIFIED
            </span>
          </div>

          <div
            aria-hidden="true"
            className="h-1.5 w-full overflow-hidden rounded-full bg-[#091420]"
          >
            <motion.div
              initial={false}
              animate={{ width: `${coveragePct}%` }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="h-full rounded-full bg-gradient-to-r from-[#D4C4A8] to-[#D4C4A8]"
            />
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-[#091420]/90 px-2 py-2">
              <p className="font-sans text-sm font-bold text-[#9DB3A0] tabular-nums">
                {coverage.originalMessageCitedCount}/{requirements.length}
              </p>
              <p className="text-[10.5px] text-[#A3B4C6]">Msg spans</p>
            </div>
            <div className="rounded-2xl bg-[#091420]/90 px-2 py-2">
              <p className="font-sans text-sm font-bold text-[#D4C4A8] tabular-nums">
                {coverage.clarificationAnswerCount}
              </p>
              <p className="text-[10.5px] text-[#A3B4C6]">Clarified</p>
            </div>
            <div className="rounded-2xl bg-[#091420]/90 px-2 py-2">
              <p className="font-sans text-sm font-bold text-[#C97B7B] tabular-nums">
                {missingCount}
              </p>
              <p className="text-[10.5px] text-[#A3B4C6]">Missing info</p>
            </div>
          </div>
          <p className="mt-2 text-[10.5px] text-[#A3B4C6]">
            {wordCount} words in Msg 1 • {coveragePct}% client-backed ({coverage.originalMessageCoveragePct}% original msg
            {coverage.humanDecisionCount > 0 ? ` · ${coverage.humanDecisionCount} human-confirmed` : ""})
          </p>

          {categories.length > 0 && (
            <div className="mt-3 border-t border-[#415A77]/36 pt-3">
              <p className="mb-2 text-[10.5px] font-medium text-[#8FA2B6]">
                TOPICS DETECTED
              </p>
              <div className="flex flex-wrap gap-1.5">
                {categories.map(([cat, count]) => (
                  <span
                    key={cat}
                    className="inline-flex items-center gap-1 rounded-full bg-white/[0.045] px-2.5 py-0.5 text-[11px] text-[#C4CAD4] capitalize"
                  >
                    <span>{cat}</span>
                    <span className="font-mono text-[10px] text-[#D4C4A8]">
                      {count}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 3. Workspace Readiness & Priority Questions Preview */}
        <section
          aria-label="Scope readiness snapshot"
          className="rounded-[24px] bg-gradient-to-br from-[#1B263B]/90 to-[#0D1B2A]/92 p-4 shadow-[0_16px_40px_-24px_rgba(5, 11, 20,0.85)] backdrop-blur-xl"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#282520] text-[#D4B483]">
                <HelpCircle className="h-3 w-3" aria-hidden="true" />
              </span>
              <h3 className="font-editorial text-[13.5px] font-bold text-[#F4F1DE]">
                Next Client Actions
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onSwitchTab("questions")}
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[#D4C4A8] hover:underline"
            >
              Open queue
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>

          {previewQuestions.length > 0 ? (
            <ul className="space-y-2">
              {previewQuestions.map((q) => (
                <li
                  key={q.id}
                  className="rounded-2xl bg-[#091420]/88 px-3 py-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 font-mono text-[9.5px] font-semibold",
                        q.priority === "HIGH"
                          ? "bg-[#2A1C24] text-[#F6DDDD]"
                          : "bg-[#282520] text-[#F4ECD8]"
                      )}
                    >
                      {q.priority} PRIORITY
                    </span>
                    <MessageCircleQuestion
                      className="h-3 w-3 text-[#8FA2B6]"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-1.5 leading-snug text-[#F4F1DE]">
                    {q.question}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl bg-[#091420]/88 px-3 py-2.5 text-xs text-[#C4CAD4]">
              No open client questions remain.
            </p>
          )}

          {/* Quick Progress Shortcuts */}
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#415A77]/36 pt-3">
            <button
              type="button"
              onClick={() => onSwitchTab("brief")}
              className="flex cursor-pointer items-center justify-between rounded-2xl bg-[#091420]/88 px-3 py-2 text-left transition-colors hover:bg-white/[0.05]"
            >
              <div>
                <p className="text-[10.5px] text-[#8FA2B6]">Brief Draft</p>
                <p className="font-mono text-xs font-semibold text-[#F4F1DE]">
                  {briefEditedCount}/11 edited
                </p>
              </div>
              <FileCheck2
                className="h-3.5 w-3.5 text-[#D4C4A8]"
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={() => onSwitchTab("deliverables")}
              className="flex cursor-pointer items-center justify-between rounded-2xl bg-[#091420]/88 px-3 py-2 text-left transition-colors hover:bg-white/[0.05]"
            >
              <div>
                <p className="text-[10.5px] text-[#8FA2B6]">Tasks</p>
                <p className="font-mono text-xs font-semibold text-[#D4C4A8]">
                  {deliverablesDone}/{session.deliverables.length} done
                </p>
              </div>
              <CheckCircle2
                className="h-3.5 w-3.5 text-[#D4C4A8]"
                aria-hidden="true"
              />
            </button>
          </div>
        </section>
      </div>
    </MotionConfig>
  );
}

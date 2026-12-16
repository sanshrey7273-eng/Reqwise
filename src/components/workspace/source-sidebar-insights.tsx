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
  const missingCount = requirements.filter((r) => r.status === "missing").length;
  const wordCount = originalRequest.trim()
    ? originalRequest.trim().split(/\s+/).length
    : 0;
  const coveragePct =
    requirements.length > 0
      ? Math.round((citedRequirements.length / requirements.length) * 100)
      : 0;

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
            className="rounded-[24px] bg-[#090E0C]/88 p-4 shadow-[0_16px_40px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl"
          >
            <div className="flex items-center justify-between gap-2 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#10221A] text-[#36E6A0]">
                  <Quote className="h-3 w-3" aria-hidden="true" />
                </span>
                <h3 className="font-editorial text-[13.5px] font-bold text-[#F1F5F2]">
                  Extracted Quotes
                </h3>
              </div>
              <span className="rounded-full bg-[#10221A] px-2.5 py-0.5 font-mono text-[10px] text-[#36E6A0]">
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
                      "inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#36E6A0]",
                      isSelected
                        ? isConfirmed
                          ? "bg-[#36E6A0] font-semibold text-[#051B10]"
                          : "bg-[#F5B942] font-semibold text-[#1B1200]"
                        : isConfirmed
                          ? "bg-[#10221A]/85 text-[#C9FFE6] hover:bg-[#163125]"
                          : "bg-[#241B07]/85 text-[#FFE2A3] hover:bg-[#33270B]"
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
          className="rounded-[24px] bg-[#090E0C]/88 p-4 shadow-[0_16px_40px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl"
        >
          <div className="flex items-center justify-between gap-2 pb-3">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#10221A] text-[#36E6A0]">
                <Activity className="h-3 w-3" aria-hidden="true" />
              </span>
              <h3 className="font-editorial text-[13.5px] font-bold text-[#F1F5F2]">
                Source Coverage
              </h3>
            </div>
            <span className="rounded-full bg-white/[0.05] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#D5C6A1]">
              {coveragePct}% VERIFIED
            </span>
          </div>

          <div
            aria-hidden="true"
            className="h-1.5 w-full overflow-hidden rounded-full bg-[#050807]"
          >
            <motion.div
              initial={false}
              animate={{ width: `${coveragePct}%` }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="h-full rounded-full bg-gradient-to-r from-[#36E6A0] to-[#D5C6A1]"
            />
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-[#060908]/90 px-2 py-2">
              <p className="font-sans text-sm font-bold text-[#F1F5F2] tabular-nums">
                {wordCount}
              </p>
              <p className="text-[10.5px] text-[#7D8C84]">Words</p>
            </div>
            <div className="rounded-2xl bg-[#060908]/90 px-2 py-2">
              <p className="font-sans text-sm font-bold text-[#36E6A0] tabular-nums">
                {citedRequirements.length}
              </p>
              <p className="text-[10.5px] text-[#7D8C84]">Cited spans</p>
            </div>
            <div className="rounded-2xl bg-[#060908]/90 px-2 py-2">
              <p className="font-sans text-sm font-bold text-[#EF6464] tabular-nums">
                {missingCount}
              </p>
              <p className="text-[10.5px] text-[#7D8C84]">Missing info</p>
            </div>
          </div>

          {categories.length > 0 && (
            <div className="mt-3 border-t border-white/[0.06] pt-3">
              <p className="mb-2 text-[10.5px] font-medium text-[#84928B]">
                TOPICS DETECTED
              </p>
              <div className="flex flex-wrap gap-1.5">
                {categories.map(([cat, count]) => (
                  <span
                    key={cat}
                    className="inline-flex items-center gap-1 rounded-full bg-white/[0.045] px-2.5 py-0.5 text-[11px] text-[#C8D4CE] capitalize"
                  >
                    <span>{cat}</span>
                    <span className="font-mono text-[10px] text-[#36E6A0]">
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
          className="rounded-[24px] bg-gradient-to-br from-[#0C1612]/90 to-[#080B0A]/92 p-4 shadow-[0_16px_40px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1B170B] text-[#F5B942]">
                <HelpCircle className="h-3 w-3" aria-hidden="true" />
              </span>
              <h3 className="font-editorial text-[13.5px] font-bold text-[#F1F5F2]">
                Next Client Actions
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onSwitchTab("questions")}
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[#36E6A0] hover:underline"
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
                  className="rounded-2xl bg-[#060908]/88 px-3 py-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 font-mono text-[9.5px] font-semibold",
                        q.priority === "HIGH"
                          ? "bg-[#311010] text-[#FFDAD6]"
                          : "bg-[#2B1F06] text-[#FFE2A3]"
                      )}
                    >
                      {q.priority} PRIORITY
                    </span>
                    <MessageCircleQuestion
                      className="h-3 w-3 text-[#7D8C84]"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-1.5 leading-snug text-[#E4EDE8]">
                    {q.question}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl bg-[#060908]/88 px-3 py-2.5 text-xs text-[#9AA69F]">
              No open client questions remain.
            </p>
          )}

          {/* Quick Progress Shortcuts */}
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/[0.06] pt-3">
            <button
              type="button"
              onClick={() => onSwitchTab("brief")}
              className="flex cursor-pointer items-center justify-between rounded-2xl bg-[#060908]/88 px-3 py-2 text-left transition-colors hover:bg-white/[0.05]"
            >
              <div>
                <p className="text-[10.5px] text-[#84928B]">Brief Draft</p>
                <p className="font-mono text-xs font-semibold text-[#F1F5F2]">
                  {briefEditedCount}/11 edited
                </p>
              </div>
              <FileCheck2
                className="h-3.5 w-3.5 text-[#D5C6A1]"
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={() => onSwitchTab("deliverables")}
              className="flex cursor-pointer items-center justify-between rounded-2xl bg-[#060908]/88 px-3 py-2 text-left transition-colors hover:bg-white/[0.05]"
            >
              <div>
                <p className="text-[10.5px] text-[#84928B]">Tasks</p>
                <p className="font-mono text-xs font-semibold text-[#36E6A0]">
                  {deliverablesDone}/{session.deliverables.length} done
                </p>
              </div>
              <CheckCircle2
                className="h-3.5 w-3.5 text-[#36E6A0]"
                aria-hidden="true"
              />
            </button>
          </div>
        </section>
      </div>
    </MotionConfig>
  );
}

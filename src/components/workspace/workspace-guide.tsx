"use client";

import { useState } from "react";
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileEdit,
  FileSpreadsheet,
  Highlighter,
  MessageSquareText,
  Sparkles,
  X,
} from "lucide-react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InteractiveSpotlightCard } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface WorkspaceGuideProps {
  isOpen: boolean;
  onDismiss: () => void;
  onReopen: () => void;
}

const GUIDE_STEPS = [
  {
    code: "01",
    title: "Add message",
    description:
      "Paste a client chat or email, or choose a ready-made example.",
    tip: "Tip: Pick any preset from the sample dropdown below to try Reqwise in one click.",
    icon: MessageSquareText,
  },
  {
    code: "02",
    title: "Run check",
    description:
      "Start the analysis to extract clear requirements and exact character positions.",
    tip: "Tip: Reqwise keeps your original words untouched so character spans never drift.",
    icon: Sparkles,
  },
  {
    code: "03",
    title: "Review status",
    description:
      "See Confirmed, Unclear, and Missing details with any safety warnings.",
    tip: "Tip: Unverified AI guesses are blocked automatically and flagged for review.",
    icon: CheckCircle2,
  },
  {
    code: "04",
    title: "Click quotes",
    description:
      "Click any quoted phrase to jump right to where it appeared in the original text.",
    tip: "Tip: Matching source passages scroll and pulse in emerald or amber on the left.",
    icon: Highlighter,
  },
  {
    code: "05",
    title: "Refine scope",
    description:
      "Update your brief sections, task list, and open questions freely.",
    tip: "Tip: Every tab edits cleanly in place—unstyled fields stay marked 'To be confirmed'.",
    icon: FileEdit,
  },
  {
    code: "06",
    title: "Export workbook",
    description:
      "Download the 5-sheet file so your client can fill in open answers.",
    tip: "Tip: Opens straight to Client Clarifications with yellow reply cells & dropdowns.",
    icon: FileSpreadsheet,
  },
] as const;

export function WorkspaceGuide({
  isOpen,
  onDismiss,
  onReopen,
}: WorkspaceGuideProps) {
  const [activeStep, setActiveStep] = useState(0);
  const [isCompact, setIsCompact] = useState(false);

  if (!isOpen) {
    return (
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline-emerald"
          size="compact"
          onClick={onReopen}
          className="rounded-full px-4 shadow-[0_8px_24px_-12px_rgba(54,230,160,0.4)]"
        >
          <BookOpen className="h-3.5 w-3.5 text-[#36E6A0]" aria-hidden="true" />
          Show How to Use Guide
        </Button>
      </div>
    );
  }

  const currentStep = GUIDE_STEPS[activeStep] ?? GUIDE_STEPS[0];
  const progressPct = Math.round(
    ((activeStep + 1) / GUIDE_STEPS.length) * 100
  );

  return (
    <MotionConfig reducedMotion="user">
      <section aria-label="Workspace quick guide">
        <InteractiveSpotlightCard
          spotlightColor="#36E6A0"
          intensity={0.14}
          borderGlow={0.62}
          spotlightSize={320}
          className="relative overflow-hidden rounded-[26px] border border-white/[0.095] bg-[#0B110E]/86 p-4 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:p-5"
        >
          {/* Top Emerald Rim Beam Matching Site Cards */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#36E6A0]/55 to-transparent"
          />

          {/* Header Bar */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2.5 pb-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#36E6A0]/30 bg-[#10221A] text-[#36E6A0]">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="font-editorial text-base font-bold text-[#F1F5F2] sm:text-[17px]">
                How to Use This Workspace
              </h2>
              <Badge variant="confirmed" className="font-mono text-[10px]">
                STEP {activeStep + 1} / {GUIDE_STEPS.length}
              </Badge>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="secondary"
                size="compact"
                onClick={() => setIsCompact((prev) => !prev)}
                aria-expanded={!isCompact}
                className="rounded-full px-3 text-[11px]"
              >
                {isCompact ? "Show Step Notes" : "Compact View"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="compact"
                onClick={onDismiss}
                aria-label="Dismiss How to Use guide"
                className="rounded-full px-3 text-[11px] hover:bg-white/[0.06]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Dismiss
              </Button>
            </div>
          </div>

          {/* Animated Step Progress Track */}
          <div
            aria-hidden="true"
            className="relative z-10 mb-3.5 h-[2px] w-full overflow-hidden rounded-full bg-white/[0.07]"
          >
            <motion.div
              initial={false}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="h-full rounded-full bg-gradient-to-r from-[#36E6A0] via-[#7CEFC0] to-[#D5C6A1]"
            />
          </div>

          {/* 6 Interactive Step Tiles */}
          <ol className="relative z-10 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {GUIDE_STEPS.map((step, idx) => {
              const Icon = step.icon;
              const isSelected = activeStep === idx;
              const isPassed = idx < activeStep;
              return (
                <li key={step.code}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveStep(idx)}
                    onClick={() => setActiveStep(idx)}
                    aria-label={`Step ${step.code}: ${step.title}`}
                    aria-current={isSelected ? "step" : undefined}
                    className={cn(
                      "group relative flex h-full w-full cursor-pointer flex-col justify-between gap-2 rounded-2xl border p-3 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#36E6A0]",
                      isSelected
                        ? "border-[#36E6A0]/45 bg-[#10221A]/88 shadow-[0_12px_28px_-16px_rgba(54,230,160,0.45)]"
                        : "border-white/[0.07] bg-[#0D1311]/78 hover:border-white/[0.15] hover:bg-[#121A17]/90"
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span
                        className={cn(
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-xl transition-colors",
                          isSelected
                            ? "bg-[#36E6A0] text-[#051B10] shadow-[0_0_16px_-3px_rgba(54,230,160,0.65)]"
                            : isPassed
                              ? "border border-[#36E6A0]/30 bg-[#10221A] text-[#36E6A0]"
                              : "bg-white/[0.06] text-[#9AA69F] group-hover:text-[#36E6A0]"
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>

                      <span
                        className={cn(
                          "inline-flex items-center gap-1 font-mono text-[10px] font-semibold",
                          isSelected
                            ? "text-[#36E6A0]"
                            : isPassed
                              ? "text-[#7CEFC0]/80"
                              : "text-[#6E7B74]"
                        )}
                      >
                        {isPassed && (
                          <Check className="h-2.5 w-2.5" aria-hidden="true" />
                        )}
                        {step.code}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <p
                        className={cn(
                          "text-xs font-semibold transition-colors",
                          isSelected
                            ? "text-[#F1F5F2]"
                            : "text-[#C6D2CC] group-hover:text-[#F1F5F2]"
                        )}
                      >
                        {step.title}
                      </p>
                      {!isCompact && (
                        <p className="mt-1 text-[11px] leading-[1.45] text-[#8E9B94]">
                          {step.description}
                        </p>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* Interactive Step Inspector & Prev/Next Bar */}
          <div className="relative z-10 mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-white/[0.075] bg-[#080C0A]/85 px-3.5 py-2.5">
            <AnimatePresence mode="wait">
              <motion.p
                key={currentStep.code}
                initial={{ opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -3 }}
                transition={{ duration: 0.16 }}
                className="text-xs text-[#C4D0C9]"
              >
                <span className="mr-2 font-mono text-[10.5px] font-semibold text-[#36E6A0]">
                  STEP {currentStep.code} · {currentStep.title.toUpperCase()}
                </span>
                <span className="text-[#9AA69F]">
                  {isCompact ? currentStep.description : currentStep.tip}
                </span>
              </motion.p>
            </AnimatePresence>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setActiveStep(
                    (prev) =>
                      (prev - 1 + GUIDE_STEPS.length) % GUIDE_STEPS.length
                  )
                }
                aria-label="Previous step"
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/[0.09] bg-[#111715] px-2.5 py-1 font-mono text-[10.5px] text-[#B6C2BC] transition-colors hover:border-white/20 hover:text-[#F1F5F2]"
              >
                <ChevronLeft className="h-3 w-3" aria-hidden="true" />
                Prev
              </button>
              <button
                type="button"
                onClick={() =>
                  setActiveStep((prev) => (prev + 1) % GUIDE_STEPS.length)
                }
                aria-label="Next step"
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#36E6A0]/35 bg-[#10221A] px-2.5 py-1 font-mono text-[10.5px] text-[#36E6A0] transition-colors hover:border-[#36E6A0]/65 hover:bg-[#143024]"
              >
                Next
                <ChevronRight className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          </div>
        </InteractiveSpotlightCard>
      </section>
    </MotionConfig>
  );
}

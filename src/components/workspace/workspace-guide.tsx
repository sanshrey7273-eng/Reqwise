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
          variant="outline-accent"
          size="compact"
          onClick={onReopen}
          className="rounded-full px-4 shadow-[0_8px_24px_-12px_rgba(212, 196, 168,0.4)]"
        >
          <BookOpen className="h-3.5 w-3.5 text-[#D4C4A8]" aria-hidden="true" />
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
          spotlightColor="#D4C4A8"
          intensity={0.14}
          borderGlow={0.62}
          spotlightSize={320}
          className="relative overflow-hidden rounded-[26px] border border-[#415A77]/36 bg-[#1B263B]/86 p-4 shadow-[0_24px_60px_-28px_rgba(5, 11, 20,0.9)] backdrop-blur-xl sm:p-5"
        >
          {/* Top Emerald Rim Beam Matching Site Cards */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4C4A8]/55 to-transparent"
          />

          {/* Header Bar */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2.5 pb-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#D4C4A8]/30 bg-[#1B263B] text-[#D4C4A8]">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="font-editorial text-base font-bold text-[#F4F1DE] sm:text-[17px]">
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
              className="h-full rounded-full bg-gradient-to-r from-[#D4C4A8] via-[#E2D5BE] to-[#D4C4A8]"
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
                      "group relative flex h-full w-full cursor-pointer flex-col justify-between gap-2 rounded-2xl border p-3 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4C4A8]",
                      isSelected
                        ? "border-[#D4C4A8]/45 bg-[#1B263B]/88 shadow-[0_12px_28px_-16px_rgba(212, 196, 168,0.45)]"
                        : "border-[#415A77]/36 bg-[#1B263B]/78 hover:border-[#415A77]/36 hover:bg-[#23324D]/90"
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span
                        className={cn(
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-xl transition-colors",
                          isSelected
                            ? "bg-[#D4C4A8] text-[#0D1B2A] shadow-[0_0_16px_-3px_rgba(212, 196, 168,0.65)]"
                            : isPassed
                              ? "border border-[#D4C4A8]/30 bg-[#1B263B] text-[#D4C4A8]"
                              : "bg-white/[0.06] text-[#C4CAD4] group-hover:text-[#D4C4A8]"
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>

                      <span
                        className={cn(
                          "inline-flex items-center gap-1 font-mono text-[10px] font-semibold",
                          isSelected
                            ? "text-[#D4C4A8]"
                            : isPassed
                              ? "text-[#E2D5BE]/80"
                              : "text-[#8FA2B6]"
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
                            ? "text-[#F4F1DE]"
                            : "text-[#C4CAD4] group-hover:text-[#F4F1DE]"
                        )}
                      >
                        {step.title}
                      </p>
                      {!isCompact && (
                        <p className="mt-1 text-[11px] leading-[1.45] text-[#8FA2B6]">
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
          <div className="relative z-10 mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#415A77]/36 bg-[#0D1B2A]/85 px-3.5 py-2.5">
            <AnimatePresence mode="wait">
              <motion.p
                key={currentStep.code}
                initial={{ opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -3 }}
                transition={{ duration: 0.16 }}
                className="text-xs text-[#C4CAD4]"
              >
                <span className="mr-2 font-mono text-[10.5px] font-semibold text-[#D4C4A8]">
                  STEP {currentStep.code} · {currentStep.title.toUpperCase()}
                </span>
                <span className="text-[#C4CAD4]">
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
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#415A77]/36 bg-[#1B263B] px-2.5 py-1 font-mono text-[10.5px] text-[#C4CAD4] transition-colors hover:border-white/20 hover:text-[#F4F1DE]"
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
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#D4C4A8]/35 bg-[#1B263B] px-2.5 py-1 font-mono text-[10.5px] text-[#D4C4A8] transition-colors hover:border-[#D4C4A8]/65 hover:bg-[#1B263B]"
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

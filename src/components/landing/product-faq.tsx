"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import ScrollReveal from "@/components/react-bits/ScrollReveal";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const FAQS = [
  {
    q: "Can I try Reqwise before creating an account?",
    a: "Yes. Open the Analysis Workspace directly to paste any client message and run Gemini evidence extraction with interactive highlighting and 5-sheet Excel export. Create an account when you want persistent project history.",
  },
  {
    q: "How does Reqwise prevent AI hallucinations?",
    a: "After Gemini extracts structured items, our deterministic verifier scans the untouched source text to confirm exact verbatim substrings and character offsets. Claims without verified spans are downgraded or rejected.",
  },
  {
    q: "What makes Confirmed, Unclear, and Missing different?",
    a: "Confirmed items trace back to clear facts or explicit exclusions in the message. Unclear items represent ambiguous phrasing like 'modern' or 'ASAP' that requires client sign-off. Missing flags critical scope gaps absent from the message.",
  },
  {
    q: "Can I edit the generated project brief before exporting?",
    a: "Yes. Project summaries, assumptions, deliverables, requirement edits, and question statuses remain directly editable inside your workspace and carry cleanly into your 5-sheet .XLSX export.",
  },
  {
    q: "What is included inside the 5-sheet Excel workbook?",
    a: "The exported .xlsx package contains Overview, Requirements, Deliverables, Clarifications, and Evidence Map sheets formatted with Reqwise traceability references.",
  },
  {
    q: "Who owns saved project records and uploaded briefs?",
    a: "Your workspace data belongs to you. Saved projects are stored inside your authenticated Supabase database protected by Row-Level Security so only your account can view or update them.",
  },
] as const;

export function ProductFaq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <MotionConfig reducedMotion="user">
      <section className="relative border-b border-[#415A77]/28 py-20 lg:py-28">
        <div className="reqwise-container">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
            {/* Left Intro Column */}
            <div className="lg:col-span-4">
              <div className="lg:sticky lg:top-28">
                <span className="text-eyebrow mb-3 block">FAQ</span>
                <ScrollReveal
                  as="h2"
                  mode="enter"
                  splitBy="words"
                  effect="fade"
                  stagger={0.024}
                  duration={0.62}
                  baseOpacity={0.18}
                  baseRotation={0}
                  enableBlur={true}
                  blurStrength={2}
                  containerClassName="type-gap-h2"
                  textClassName="type-h2 text-[#F4F1DE]"
                >
                  Answers before you scope.
                </ScrollReveal>
                <p className="type-body-sm mt-3 leading-[1.68] text-[#C4CAD4]">
                  Clear details on evidence verification, guest usage, editable project
                  briefs, and multi-sheet Excel exports.
                </p>
                <div className="mt-6">
                  <Link
                    href="/how-to-use"
                    className={buttonVariants({
                      variant: "outline",
                      size: "sm",
                      className: "group",
                    })}
                  >
                    Read Full Guide
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </div>
            </div>

            {/* Right Accordion Column */}
            <div className="space-y-3 lg:col-span-8">
              {FAQS.map((item, index) => {
                const isOpen = openIndex === index;
                return (
                  <div
                    key={item.q}
                    className={cn(
                      "overflow-hidden rounded-2xl border transition-colors duration-200",
                      isOpen
                        ? "border-[#D4C4A8]/42 bg-[#23324D]/90"
                        : "border-[#415A77]/34 bg-[#1B263B]/80 hover:border-[#415A77]/60"
                    )}
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenIndex(isOpen ? null : index)}
                      className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4.5 text-left sm:px-6 sm:py-5"
                    >
                      <div className="flex items-center gap-3.5">
                        <span className="font-mono text-[11px] font-medium text-[#D4C4A8]">
                          0{index + 1}
                        </span>
                        <span className="font-sans text-[15px] font-semibold text-[#F4F1DE] sm:text-[16px]">
                          {item.q}
                        </span>
                      </div>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 shrink-0 text-[#C4CAD4] transition-transform duration-200",
                          isOpen && "rotate-180 text-[#D4C4A8]"
                        )}
                        aria-hidden="true"
                      />
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                          <p className="border-t border-[#415A77]/28 px-5 pt-3.5 pb-5 pl-12 font-sans text-[14px] leading-[1.7] text-[#C4CAD4] sm:px-6 sm:pl-14">
                            {item.a}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}

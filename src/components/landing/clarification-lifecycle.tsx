"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  HelpCircle,
} from "lucide-react";
import GlareHover from "@/components/GlareHover";
import ScrollReveal from "@/components/react-bits/ScrollReveal";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { InteractiveSpotlightCard } from "@/components/ui/card";
import {
  MotionStaggerGroup,
  MotionStaggerItem,
} from "@/components/ui/motion-primitives";

const CLASSIFICATION_CARDS = [
  {
    state: "Confirmed",
    badgeVariant: "confirmed" as const,
    icon: CheckCircle2,
    iconColor: "text-[#36E6A0]",
    accent: "#36E6A0",
    tagline: "Explicitly stated & verified",
    detail:
      "Every confirmed requirement includes exact verbatim wording and character offsets pointing straight into your client request.",
    example: '"website for my clothing business with login"',
    action: "Enters deliverables & project brief",
  },
  {
    state: "Unclear",
    badgeVariant: "unclear" as const,
    icon: AlertTriangle,
    iconColor: "text-[#F5B942]",
    accent: "#F5B942",
    tagline: "Ambiguous intent or subjective timing",
    detail:
      "Words like 'modern', 'fast', or 'ASAP' carry source quotes but stay visibly marked as ambiguous rather than assumed as scope.",
    example: '"Need it ASAP" · chars 88-92',
    action: "Generates clarification prompt",
  },
  {
    state: "Missing",
    badgeVariant: "missing" as const,
    icon: HelpCircle,
    iconColor: "text-[#EF6464]",
    accent: "#EF6464",
    tagline: "Critical engineering gaps absent",
    detail:
      "Missing hosting responsibilities, brand assets, user volume, or acceptance boundaries are captured before sprint commitments.",
    example: "No target launch date or catalog owner",
    action: "Flags estimation risk question",
  },
] as const;

const WORKBOOK_SHEETS = [
  { name: "Overview", summary: "Executive scope snapshot & readiness metrics" },
  { name: "Requirements", summary: "Confirmed items, categories & priority levels" },
  { name: "Deliverables", summary: "Actionable checklist with acceptance bounds" },
  { name: "Clarifications", summary: "Unclear & Missing client questions to resolve" },
  { name: "Evidence Map", summary: "REQ-ID to verbatim quote & character offset table" },
] as const;

export function ClarificationLifecycle() {
  return (
    <section
      id="classification"
      className="relative scroll-mt-20 border-b border-white/[0.075] py-20 lg:py-28"
    >
      <div className="reqwise-container space-y-12 lg:space-y-16">
        {/* Section Header */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <span className="text-eyebrow mb-3 block">
              EVIDENCE TRIAGE &amp; EXPORT
            </span>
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
              textClassName="type-h2 text-[#F1F5F2]"
            >
              Three evidence states. Zero silent guessing.
            </ScrollReveal>
          </div>

          <ScrollReveal
            as="p"
            mode="enter"
            splitBy="block"
            effect="fade"
            stagger={0}
            duration={0.55}
            baseOpacity={0.2}
            baseRotation={0}
            enableBlur={false}
            containerClassName="max-w-lg"
            textClassName="type-body text-[#9AA69F]"
          >
            Every requirement is audited against the original client message and exported
            into a five-sheet client sign-off workbook.
          </ScrollReveal>
        </div>

        {/* 3-State Cards */}
        <MotionStaggerGroup className="grid grid-cols-1 gap-5 md:grid-cols-3 lg:gap-6">
          {CLASSIFICATION_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <MotionStaggerItem key={card.state} className="h-full">
                <InteractiveSpotlightCard
                  spotlightColor={card.accent}
                  intensity={0.18}
                  borderGlow={0.72}
                  className="relative flex h-full flex-col justify-between gap-5 rounded-2xl border-white/[0.085] bg-[#0B0F0E]/86 p-6 sm:p-7"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-px"
                    style={{
                      background: `linear-gradient(90deg, transparent, ${card.accent}88, transparent)`,
                    }}
                  />

                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={card.badgeVariant} className="gap-2">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: card.accent }}
                        />
                        {card.state}
                      </Badge>
                      <Icon
                        className={`h-4 w-4 ${card.iconColor}`}
                        aria-hidden="true"
                      />
                    </div>

                    <div>
                      <h3 className="type-h3 type-gap-h3 text-[#F1F5F2]">
                        {card.tagline}
                      </h3>
                      <p className="type-body-sm leading-[1.68] text-[#9AA69F]">
                        {card.detail}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 border-t border-white/[0.075] pt-4">
                    <div className="rounded-xl border border-white/[0.07] bg-[#070A09]/90 px-3.5 py-2.5 font-mono text-[11.5px] text-[#C8D3CD]">
                      {card.example}
                    </div>
                    <p
                      className="font-mono text-[11px] font-medium"
                      style={{ color: card.accent }}
                    >
                      → {card.action}
                    </p>
                  </div>
                </InteractiveSpotlightCard>
              </MotionStaggerItem>
            );
          })}
        </MotionStaggerGroup>

        {/* 5-Sheet .XLSX Workbook Highlight */}
        <GlareHover
          width="100%"
          height="auto"
          background="rgba(11, 15, 14, 0.90)"
          borderColor="rgba(54, 230, 160, 0.24)"
          borderRadius="18px"
          glareColor="#36E6A0"
          glareOpacity={0.14}
          glareAngle={-30}
          glareSize={260}
          transitionDuration={650}
          className="relative overflow-hidden shadow-[0_28px_72px_-32px_rgba(0,0,0,0.88)] backdrop-blur-xl"
        >
          <div className="relative z-10 grid grid-cols-1 gap-8 p-6 sm:p-8 lg:grid-cols-12 lg:items-center lg:p-10">
            <div className="space-y-4 lg:col-span-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#36E6A0]/30 bg-[#10221A]/90 px-3 py-1 font-mono text-[11px] font-medium text-[#36E6A0]">
                <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                MULTI-SHEET CLIENT DELIVERABLE
              </div>
              <h3 className="type-h3 text-[22px] text-[#F1F5F2] sm:text-[26px]">
                5-Sheet Structured .XLSX Workbook
              </h3>
              <p className="type-body-sm leading-[1.7] text-[#9AA69F]">
                Export your edited project brief, confirmed deliverables, open client
                questions, and raw offset traceability table into one formatted Excel file
                ready for internal review or client sign-off.
              </p>
              <div className="pt-2">
                <Link
                  href="/workspace/new"
                  className={buttonVariants({
                    variant: "primary",
                    size: "md",
                    className: "group",
                  })}
                >
                  Generate Your Workbook
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7 xl:grid-cols-3">
              {WORKBOOK_SHEETS.map((sheet, idx) => (
                <div
                  key={sheet.name}
                  className="flex flex-col justify-between gap-2.5 rounded-xl border border-white/[0.085] bg-[#070A09]/92 p-4 transition-colors hover:border-[#36E6A0]/35"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold tracking-[0.06em] text-[#7D8C84]">
                      TAB 0{idx + 1}
                    </span>
                    <span className="rounded bg-[#36E6A0]/12 px-1.5 py-0.5 font-mono text-[10px] text-[#36E6A0]">
                      .xlsx
                    </span>
                  </div>
                  <div>
                    <p className="font-sans text-[14px] font-semibold text-[#F1F5F2]">
                      {sheet.name}
                    </p>
                    <p className="mt-1 font-sans text-[12px] leading-[1.5] text-[#9AA69F]">
                      {sheet.summary}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </GlareHover>
      </div>
    </section>
  );
}

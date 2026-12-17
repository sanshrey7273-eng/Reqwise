"use client";

import {
  AlertCircle,
  CheckSquare,
  FileSearch,
  FileSpreadsheet,
  GitBranch,
  Highlighter,
} from "lucide-react";
import {
  MotionStaggerGroup,
  MotionStaggerItem,
} from "@/components/ui/motion-primitives";
import ScrollReveal from "@/components/react-bits/ScrollReveal";
import { InteractiveSpotlightCard } from "@/components/ui/card";

const CAPABILITIES = [
  {
    index: "01",
    tag: "EXACT SUBSTRINGS",
    title: "Evidence-Cited Claims",
    description:
      "Every extracted requirement points directly to exact verbatim substrings inside your client message with validated start and end offsets.",
    icon: Highlighter,
    accent: "#36E6A0",
  },
  {
    index: "02",
    tag: "TRI-STATE ENGINE",
    title: "3-State Classification",
    description:
      "Explicitly separates Confirmed facts, Unclear wording needing confirmation, and Missing gaps instead of guessing requirements.",
    icon: GitBranch,
    accent: "#F5B942",
  },
  {
    index: "03",
    tag: "HIGHLIGHT SYNCHRONIZATION",
    title: "Interactive Source Mapping",
    description:
      "Click any requirement card, deliverable, or clarification prompt to scroll and illuminate its exact supporting passage in the original request.",
    icon: FileSearch,
    accent: "#36E6A0",
  },
  {
    index: "04",
    tag: "EXCLUSION BOUNDARIES",
    title: "Negative Scope Protection",
    description:
      "Explicitly detects statements like 'no payment gateway' or 'phase 2 only' and prevents them from sneaking into v1 scope checklists.",
    icon: CheckSquare,
    accent: "#36E6A0",
  },
  {
    index: "05",
    tag: "ACTIONABLE INTAKE",
    title: "Prioritised Client Questions",
    description:
      "Converts every Unclear and Missing discovery into ready-to-send clarification questions ranked by severity before sprint estimation.",
    icon: AlertCircle,
    accent: "#EF6464",
  },
  {
    index: "06",
    tag: "CLIENT-READY ARTIFACT",
    title: "5-Sheet .XLSX Export",
    description:
      "Download a multi-tab Excel workbook combining Overview, Requirements, Deliverables, Clarifications, and complete Evidence Mapping.",
    icon: FileSpreadsheet,
    accent: "#D5C6A1",
  },
] as const;

export function FeatureBento() {
  return (
    <section
      id="features"
      className="relative scroll-mt-20 border-b border-white/[0.075] py-20 lg:py-28"
    >
      <div className="reqwise-container">
        {/* Editorial Header */}
        <div className="mb-12 flex flex-col gap-6 lg:mb-16 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <span className="text-eyebrow mb-3 block">CAPABILITIES</span>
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
              Built for evidence-grounded scoping.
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
            Six deterministic verification controls designed to stop scope assumptions
            before engineering sprints begin.
          </ScrollReveal>
        </div>

        {/* Asymmetric 3x2 Capabilities Grid */}
        <MotionStaggerGroup className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <MotionStaggerItem key={cap.title} className="h-full">
                <InteractiveSpotlightCard
                  spotlightColor={cap.accent}
                  intensity={0.16}
                  borderGlow={0.7}
                  className="group relative flex h-full flex-col justify-between gap-6 rounded-2xl border-white/[0.085] bg-[#0B0F0E]/86 p-6 sm:p-7"
                >
                  {/* Subtle top hairline shimmer on hover */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-40 transition-opacity duration-300 group-hover:opacity-100"
                    style={{
                      background: `linear-gradient(90deg, transparent, ${cap.accent}, transparent)`,
                    }}
                  />

                  <div className="space-y-5">
                    <div className="flex items-center justify-between gap-3">
                      <div
                        className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.08] bg-[#10221A]/85 transition-transform duration-300 group-hover:scale-105"
                        style={{ color: cap.accent }}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="font-mono text-[11px] font-medium tracking-[0.08em] text-[#7D8C84]">
                        {cap.index} · {cap.tag}
                      </span>
                    </div>

                    <div>
                      <h3 className="type-h3 type-gap-h3 text-[#F1F5F2]">
                        {cap.title}
                      </h3>
                      <p className="type-body-sm leading-[1.68] text-[#9AA69F]">
                        {cap.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/[0.07] pt-4 font-mono text-[11px] text-[#7D8C84]">
                    <span>DETERMINISTIC CHECK</span>
                    <span
                      className="h-1.5 w-1.5 rounded-full opacity-75 transition-transform duration-300 group-hover:scale-125"
                      style={{ backgroundColor: cap.accent }}
                    />
                  </div>
                </InteractiveSpotlightCard>
              </MotionStaggerItem>
            );
          })}
        </MotionStaggerGroup>
      </div>
    </section>
  );
}

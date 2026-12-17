"use client";

import { motion, MotionConfig } from "motion/react";
import FuzzyText from "@/components/react-bits/FuzzyText";
import { InteractiveSpotlightCard } from "@/components/ui/card";

const VERIFICATION_LANES = [
  {
    id: "E-01",
    offset: "chars 15-58",
    claim: "Clothing storefront & user login",
    state: "Confirmed",
    color: "#9DB3A0",
    bg: "rgba(119,141,122,0.14)",
    border: "rgba(119,141,122,0.38)",
  },
  {
    id: "E-02",
    offset: "chars 60-78",
    claim: "Payment gateway excluded from v1",
    state: "Confirmed",
    color: "#9DB3A0",
    bg: "rgba(119,141,122,0.14)",
    border: "rgba(119,141,122,0.38)",
  },
  {
    id: "E-03",
    offset: "chars 88-92",
    claim: "\"ASAP\" target launch window",
    state: "Unclear",
    color: "#D4B483",
    bg: "rgba(212,196,168,0.12)",
    border: "rgba(212,196,168,0.36)",
  },
  {
    id: "GAP-01",
    offset: "ungrounded",
    claim: "Catalog size & brand content owner",
    state: "Missing",
    color: "#C97B7B",
    bg: "rgba(201,123,123,0.12)",
    border: "rgba(201,123,123,0.36)",
  },
] as const;

export function EditorialMonolithArtwork() {
  return (
    <MotionConfig reducedMotion="user">
      <InteractiveSpotlightCard
        spotlightColor="#D4C4A8"
        intensity={0.14}
        borderGlow={0.7}
        spotlightSize={300}
        aria-label="Reqwise Verification Engine diagram showing verbatim character offset grounding into Confirmed, Unclear, and Missing classifications"
        className="relative flex h-full w-full flex-col justify-between rounded-2xl border-[#415A77]/38 bg-[#1B263B]/88 p-5 shadow-[0_28px_72px_-32px_rgba(5,11,20,0.9)] sm:p-6"
      >
        {/* Subtle top rim highlight & atmospheric glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4C4A8]/50 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#415A77]/22 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-[#D4C4A8]/10 blur-3xl"
        />

        {/* Engine Header */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#415A77]/30 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-full bg-[#D4C4A8] shadow-[0_0_10px_rgba(212,196,168,0.75)]" />
            <span className="font-mono text-[11px] font-medium tracking-[0.06em] text-[#C4CAD4]">
              ENGINE PIPELINE · TRACEABILITY CORE
            </span>
          </div>

          <div className="rounded-md border border-[#D4C4A8]/35 bg-[#0D1B2A]/90 px-2.5 py-0.5 font-mono">
            <FuzzyText
              fontSize="11px"
              fontWeight={600}
              fontFamily="var(--font-jetbrains-mono), monospace"
              color="#D4C4A8"
              trigger="hover"
              baseIntensity={0.07}
              hoverIntensity={0.34}
              fuzzRange={8}
              sliceSize={1}
              fps={45}
              direction="horizontal"
              transitionDuration={0.14}
              intro={false}
              enableHover={true}
              clickEffect={false}
              glitchMode={false}
            >
              VERIFIER
            </FuzzyText>
          </div>
        </div>

        {/* Stage 1: Unmodified Client Source Span */}
        <div className="relative z-10 mt-5 rounded-xl border border-[#415A77]/34 bg-[#0D1B2A]/92 p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold tracking-[0.08em] text-[#8FA2B6]">
              STEP 01 · UNTOUCHED SOURCE INPUT
            </span>
            <span className="rounded-full border border-[#415A77]/35 bg-[#1B263B]/75 px-2 py-0.5 font-mono text-[10px] text-[#C4CAD4]">
              94 chars
            </span>
          </div>
          <p className="font-sans text-[13px] leading-[1.65] text-[#F4F1DE]">
            &ldquo;Build a modern{" "}
            <span className="rounded border border-[#778D7A]/45 bg-[#162829] px-1 py-0.5 font-mono text-[11.5px] text-[#E3ECE4]">
              website for my clothing business with login
            </span>
            .{" "}
            <span className="rounded border border-[#778D7A]/40 bg-[#162829] px-1 py-0.5 font-mono text-[11.5px] text-[#E3ECE4]">
              No payment gateway
            </span>
            . Need it{" "}
            <span className="rounded border border-[#D4C4A8]/42 bg-[#282520] px-1 py-0.5 font-mono text-[11.5px] text-[#F4ECD8]">
              ASAP
            </span>
            .&rdquo;
          </p>
        </div>

        {/* Stage 2: Deterministic Substring & Offset Rail */}
        <div className="relative z-10 my-4 flex items-center justify-between gap-3 px-2">
          <div className="h-px flex-1 bg-gradient-to-r from-[#415A77]/20 to-[#D4C4A8]/45" />
          <motion.div
            initial={{ opacity: 0.85 }}
            whileHover={{ scale: 1.02 }}
            className="inline-flex items-center gap-2 rounded-full border border-[#D4C4A8]/35 bg-[#23324D]/90 px-3 py-1 font-mono text-[10.5px] font-medium text-[#D4C4A8]"
          >
            <span>DETERMINISTIC OFFSET &amp; SUBSTRING CHECK</span>
          </motion.div>
          <div className="h-px flex-1 bg-gradient-to-l from-[#415A77]/20 to-[#D4C4A8]/45" />
        </div>

        {/* Stage 3: Multi-State Evidence Output Lanes */}
        <div className="relative z-10 space-y-2.5">
          {VERIFICATION_LANES.map((lane) => (
            <div
              key={lane.id}
              className="flex flex-col gap-1.5 rounded-xl border border-[#415A77]/32 bg-[#0D1B2A]/82 px-3.5 py-2.5 transition-colors hover:border-[#415A77]/55 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-semibold"
                  style={{
                    color: lane.color,
                    backgroundColor: lane.bg,
                    borderColor: lane.border,
                  }}
                >
                  {lane.id}
                </span>
                <span className="truncate font-sans text-[13px] font-medium text-[#F4F1DE]">
                  {lane.claim}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-2.5 pl-0.5 sm:pl-2">
                <span className="font-mono text-[10.5px] text-[#8FA2B6]">
                  {lane.offset}
                </span>
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-sans text-[11px] font-semibold"
                  style={{
                    color: lane.color,
                    backgroundColor: lane.bg,
                    borderColor: lane.border,
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: lane.color }}
                  />
                  {lane.state}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Metadata Footer */}
        <div className="relative z-10 mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#415A77]/30 pt-3.5 font-mono text-[10.5px] text-[#8FA2B6]">
          <span>UNSUPPORTED CLAIMS: REJECTED</span>
          <span className="text-[#D4C4A8]">100% SPAN-CITED OUTPUT</span>
        </div>
      </InteractiveSpotlightCard>
    </MotionConfig>
  );
}

export function EditorialCtaBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div className="absolute -top-32 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(212,196,168,0.16)_0%,rgba(65,90,119,0.22)_44%,transparent_72%)] blur-2xl" />
      <div className="absolute -bottom-36 right-[-10%] h-[320px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(119,141,122,0.12)_0%,transparent_70%)] blur-2xl" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4C4A8]/45 to-transparent" />
    </div>
  );
}

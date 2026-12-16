"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowDown,
  ArrowUpRight,
  CheckCircle2,
  FileSpreadsheet,
  HelpCircle,
  Sparkles,
} from "lucide-react";
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import ScrollReveal from "@/components/react-bits/ScrollReveal";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type ScenarioKey = "clothing" | "portfolio";
type PreviewItemId = "req-1" | "req-2" | "req-3" | "req-4";

interface PreviewCardItem {
  id: PreviewItemId;
  code: string;
  evidenceTag: string;
  title: string;
  detail: string;
  status: "confirmed" | "unclear" | "missing";
  statusLabel: string;
  offsets: string;
  inspectorNote: string;
}

interface PreviewScenario {
  key: ScenarioKey;
  label: string;
  citationsCount: string;
  summaryText: string;
  segments: Array<
    | { type: "text"; value: string }
    | {
        type: "cite";
        itemId: PreviewItemId;
        tag: string;
        value: string;
        tone: "confirmed" | "unclear";
      }
  >;
  cards: PreviewCardItem[];
}

const SCENARIOS: Record<ScenarioKey, PreviewScenario> = {
  clothing: {
    key: "clothing",
    label: "Clothing Shop",
    citationsCount: "3 CITATIONS · 1 GAP",
    summaryText: "2 Confirmed · 1 Unclear · 1 Missing · Ready for 5-sheet .XLSX",
    segments: [
      { type: "text", value: "“Build a modern " },
      {
        type: "cite",
        itemId: "req-1",
        tag: "E-01",
        value: "website for my clothing business with login",
        tone: "confirmed",
      },
      { type: "text", value: ". " },
      {
        type: "cite",
        itemId: "req-2",
        tag: "E-02",
        value: "No payment gateway",
        tone: "confirmed",
      },
      { type: "text", value: ". Need it " },
      {
        type: "cite",
        itemId: "req-3",
        tag: "E-03",
        value: "ASAP",
        tone: "unclear",
      },
      { type: "text", value: ".”" },
    ],
    cards: [
      {
        id: "req-1",
        code: "REQ-01",
        evidenceTag: "E-01",
        title: "Clothing Website & User Login",
        detail: "Verified customer authentication explicitly requested in note.",
        status: "confirmed",
        statusLabel: "Confirmed",
        offsets: "chars 15–58",
        inspectorNote:
          "Exact verbatim match inside request — included in Project Brief & Deliverables.",
      },
      {
        id: "req-2",
        code: "REQ-02",
        evidenceTag: "E-02",
        title: "Payment Gateway Excluded",
        detail: "Explicitly out of scope so checkout is never built by assumption.",
        status: "confirmed",
        statusLabel: "Confirmed",
        offsets: "chars 60–78",
        inspectorNote:
          "Negative boundary locked in Out-of-Scope section of brief & Excel export.",
      },
      {
        id: "req-3",
        code: "REQ-03",
        evidenceTag: "E-03",
        title: "ASAP Delivery Timeline",
        detail: "Ambiguous urgency phrasing — converted into High-priority question.",
        status: "unclear",
        statusLabel: "Unclear",
        offsets: "chars 88–92",
        inspectorNote:
          "Question generated: “What exact target date does ‘ASAP’ represent for launch?”",
      },
      {
        id: "req-4",
        code: "REQ-04",
        evidenceTag: "GAP",
        title: "Catalog Pages & Hosting Undefined",
        detail: "No product count, pages list, or hosting preference mentioned.",
        status: "missing",
        statusLabel: "Missing",
        offsets: "0 matched spans",
        inspectorNote:
          "Question generated: “How many products/categories and which hosting do you prefer?”",
      },
    ],
  },
  portfolio: {
    key: "portfolio",
    label: "Portfolio Site",
    citationsCount: "3 CITATIONS · 1 GAP",
    summaryText: "2 Confirmed · 1 Unclear · 1 Missing · Ready for 5-sheet .XLSX",
    segments: [
      { type: "text", value: "“Build a five-page " },
      {
        type: "cite",
        itemId: "req-3",
        tag: "E-01",
        value: "portfolio website",
        tone: "unclear",
      },
      { type: "text", value: " with " },
      {
        type: "cite",
        itemId: "req-1",
        tag: "E-02",
        value: "Home, About, Projects, Contact and Resume pages",
        tone: "confirmed",
      },
      { type: "text", value: ". " },
      {
        type: "cite",
        itemId: "req-2",
        tag: "E-03",
        value: "Deliver it by 20 December",
        tone: "confirmed",
      },
      { type: "text", value: ".”" },
    ],
    cards: [
      {
        id: "req-1",
        code: "REQ-01",
        evidenceTag: "E-02",
        title: "Five Core Portfolio Pages",
        detail: "Home, About, Projects, Contact & Resume explicitly named.",
        status: "confirmed",
        statusLabel: "Confirmed",
        offsets: "chars 38–88",
        inspectorNote:
          "Exact page list anchored to client text and added to Deliverables checklist.",
      },
      {
        id: "req-2",
        code: "REQ-02",
        evidenceTag: "E-03",
        title: "Target Date: 20 December",
        detail: "Explicit calendar delivery milestone verified in message.",
        status: "confirmed",
        statusLabel: "Confirmed",
        offsets: "chars 129–154",
        inspectorNote:
          "Deadline populated into Project Brief Timeline section automatically.",
      },
      {
        id: "req-3",
        code: "REQ-03",
        evidenceTag: "E-01",
        title: "Visual Theme & Brand Direction",
        detail: "No color palette, theme, or visual layout examples specified.",
        status: "unclear",
        statusLabel: "Unclear",
        offsets: "chars 18–35",
        inspectorNote:
          "Question generated: “Do you prefer light/dark styling or have reference sites?”",
      },
      {
        id: "req-4",
        code: "REQ-04",
        evidenceTag: "GAP",
        title: "Contact Form & Hosting Stack",
        detail: "Contact mechanism (email vs form) and deployment host missing.",
        status: "missing",
        statusLabel: "Missing",
        offsets: "0 matched spans",
        inspectorNote:
          "Question generated: “Should Contact submit emails via form or link directly?”",
      },
    ],
  },
};

function subscribeFinePointer(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia("(pointer: fine)");
  media.addEventListener?.("change", callback);
  return () => media.removeEventListener?.("change", callback);
}

function getFinePointerSnapshot() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(pointer: fine)").matches;
}

function getServerPointerSnapshot() {
  return false;
}

export function ProductPreview() {
  const [scenarioKey, setScenarioKey] = useState<ScenarioKey>("clothing");
  const [selectedId, setSelectedId] = useState<PreviewItemId>("req-1");
  const cardStageRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();
  const finePointer = useSyncExternalStore(
    subscribeFinePointer,
    getFinePointerSnapshot,
    getServerPointerSnapshot
  );

  const scenario = SCENARIOS[scenarioKey];
  const activeCard =
    scenario.cards.find((item) => item.id === selectedId) ?? scenario.cards[0];

  // Scroll-linked 3D depth
  const { scrollYProgress } = useScroll({
    target: cardStageRef,
    offset: ["start start", "end start"],
  });
  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    mass: 0.35,
  });
  const scrollY = useTransform(
    smoothScroll,
    [0, 1],
    prefersReduced ? [0, 0] : [0, -24]
  );
  const scrollScale = useTransform(
    smoothScroll,
    [0, 1],
    prefersReduced ? [1, 1] : [1, 0.985]
  );
  const scrollTiltX = useTransform(
    smoothScroll,
    [0, 1],
    prefersReduced ? [0, 0] : [0, -1.6]
  );
  const dividerTracking = useTransform(
    smoothScroll,
    [0, 1],
    prefersReduced ? ["0.09em", "0.09em"] : ["0.09em", "0.15em"]
  );

  // GPU pointer 3D tilt + magnetic emerald cursor spotlight (zero React re-renders)
  const rawHoverX = useMotionValue(0);
  const rawHoverY = useMotionValue(0);
  const cursorX = useMotionValue(280);
  const cursorY = useMotionValue(180);
  const cursorOpacity = useMotionValue(0);

  const hoverRotateX = useSpring(rawHoverX, {
    stiffness: 240,
    damping: 24,
    mass: 0.35,
  });
  const hoverRotateY = useSpring(rawHoverY, {
    stiffness: 240,
    damping: 24,
    mass: 0.35,
  });
  const smoothCursorX = useSpring(cursorX, { stiffness: 320, damping: 28 });
  const smoothCursorY = useSpring(cursorY, { stiffness: 320, damping: 28 });
  const smoothCursorOpacity = useSpring(cursorOpacity, {
    stiffness: 220,
    damping: 26,
  });

  const combinedRotateX = useTransform(
    [scrollTiltX, hoverRotateX],
    ([sx, hx]: number[]) => sx + hx
  );

  const spotlightBackground = useMotionTemplate`radial-gradient(360px circle at ${smoothCursorX}px ${smoothCursorY}px, rgba(54, 230, 160, 0.14), rgba(213, 198, 161, 0.04) 45%, transparent 72%)`;

  const canTilt = finePointer && !prefersReduced;

  function handleMouseMove(event: React.MouseEvent<HTMLDivElement>) {
    if (!canTilt) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const localX = event.clientX - rect.left;
    const localY = event.clientY - rect.top;
    cursorX.set(localX);
    cursorY.set(localY);
    cursorOpacity.set(1);
    const px = (localX / rect.width - 0.5) * 2;
    const py = (localY / rect.height - 0.5) * 2;
    rawHoverX.set(-py * 2.5);
    rawHoverY.set(px * 2.6);
  }

  function handleMouseLeave() {
    rawHoverX.set(0);
    rawHoverY.set(0);
    cursorOpacity.set(0);
  }

  function handleSelectScenario(nextKey: ScenarioKey) {
    setScenarioKey(nextKey);
    setSelectedId("req-1");
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={cardStageRef}
        className="relative mx-auto w-full max-w-[585px] min-w-0 lg:mr-0 lg:ml-auto"
        style={{ perspective: "1200px" }}
      >
        {/* Atmospheric Deep Forest + Electric Jade glow behind preview frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-4 -z-10 rounded-[28px] bg-[radial-gradient(ellipse_at_50%_40%,rgba(54,230,160,0.16)_0%,rgba(16,34,26,0.28)_50%,transparent_78%)] blur-2xl"
        />

        <motion.div
          initial={{ opacity: 0, y: 12, rotateX: 2 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={{ duration: 0.42, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          style={{
            y: scrollY,
            scale: scrollScale,
            rotateX: combinedRotateX,
            rotateY: canTilt ? hoverRotateY : 0,
            transformStyle: "preserve-3d",
            willChange: "transform",
          }}
          className="relative flex w-full max-w-full flex-col gap-2.5 overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0B100E]/90 p-4 text-[#F1F5F2] shadow-[0_30px_80px_-26px_rgba(0,0,0,0.92)] backdrop-blur-md transition-colors duration-200 hover:border-[#36E6A0]/40 sm:p-4.5"
        >
          {/* Cursor-following radiant emerald aura */}
          {canTilt && (
            <motion.div
              aria-hidden="true"
              style={{
                background: spotlightBackground,
                opacity: smoothCursorOpacity,
              }}
              className="pointer-events-none absolute inset-0 z-0"
            />
          )}

          {/* Top hairline shimmer */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#36E6A0]/65 to-transparent"
          />
          {!prefersReduced && (
            <motion.div
              aria-hidden="true"
              animate={{ x: ["-100%", "220%"] }}
              transition={{
                duration: 4.8,
                repeat: Infinity,
                repeatDelay: 2.5,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="pointer-events-none absolute top-0 left-0 h-px w-1/3 bg-gradient-to-r from-transparent via-[#D5C6A1]/75 to-transparent"
            />
          )}

          {/* Header Bar + Interactive Sample Toggle */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.085] pb-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#EF6464]/75" />
                  <span className="h-2 w-2 rounded-full bg-[#F5B942]/75" />
                  <span className="h-2 w-2 rounded-full bg-[#36E6A0]/85" />
                </span>
                <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#36E6A0] uppercase">
                  REQWISE ENGINE
                </span>
              </div>
              <ScrollReveal
                as="h2"
                mode="enter"
                splitBy="words"
                effect="fade"
                stagger={0.02}
                duration={0.35}
                baseOpacity={0.25}
                baseRotation={0}
                enableBlur={false}
                textClassName="font-editorial text-[16px] leading-snug font-bold tracking-[-0.01em] text-[#F1F5F2] sm:text-[17px]"
              >
                Live Evidence Traceability
              </ScrollReveal>
            </div>

            {/* Interactive Preset Pill Switcher */}
            <div className="flex items-center gap-1 rounded-full border border-white/[0.09] bg-[#080B0A]/90 p-0.5">
              {(["clothing", "portfolio"] as const).map((key) => {
                const active = scenarioKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectScenario(key)}
                    className={cn(
                      "cursor-pointer rounded-full px-2.5 py-1 font-mono text-[10px] font-medium transition-all",
                      active
                        ? "bg-[#10221A] text-[#36E6A0] shadow-[inset_0_0_0_1px_rgba(54,230,160,0.4)]"
                        : "text-[#8E9B94] hover:text-[#F1F5F2]"
                    )}
                  >
                    {SCENARIOS[key].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Untouched Client Message Box */}
          <div className="relative z-10 flex flex-col gap-1.5 rounded-xl border border-white/[0.09] bg-[#080B0A]/92 px-3.5 py-2.5 shadow-[inset_0_1px_0_rgba(241,245,242,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-sans text-[10.5px] font-semibold tracking-[0.09em] text-[#D5C6A1] uppercase">
                SOURCE REQUEST · HOVER OR CLICK QUOTES
              </span>
              <span className="rounded-md border border-[#36E6A0]/25 bg-[#10221A]/85 px-2 py-0.5 font-mono text-[10px] font-medium text-[#36E6A0]">
                {scenario.citationsCount}
              </span>
            </div>

            <p className="font-sans text-[12.5px] leading-[1.7] text-[#BAC8C0]">
              {scenario.segments.map((seg, idx) => {
                if (seg.type === "text") {
                  return <span key={idx}>{seg.value}</span>;
                }
                const active = selectedId === seg.itemId;
                const isConfirmed = seg.tone === "confirmed";
                return (
                  <button
                    key={seg.tag}
                    type="button"
                    onMouseEnter={() => setSelectedId(seg.itemId)}
                    onClick={() => setSelectedId(seg.itemId)}
                    className={cn(
                      "box-decoration-clone inline cursor-pointer rounded-[6px] border-b-2 px-1.5 py-0.5 text-left transition-all duration-[140ms]",
                      active
                        ? isConfirmed
                          ? "border-[#36E6A0] bg-[#10221A] text-[#F1F5F2] shadow-[0_0_16px_-4px_rgba(54,230,160,0.48)]"
                          : "border-[#F5B942] bg-[#2B1F06] text-[#F1F5F2] shadow-[0_0_16px_-4px_rgba(245,185,66,0.42)]"
                        : isConfirmed
                          ? "border-[#36E6A0]/45 bg-[#10221A]/55 text-[#C9FFE6] hover:bg-[#10221A]"
                          : "border-[#F5B942]/45 bg-[#2B1F06]/60 text-[#FFE2A3] hover:bg-[#2B1F06]"
                    )}
                  >
                    <span
                      className={cn(
                        "mr-1 font-mono text-[10px] font-semibold",
                        isConfirmed ? "text-[#36E6A0]" : "text-[#F5B942]"
                      )}
                    >
                      {seg.tag}
                    </span>
                    <span>{seg.value}</span>
                  </button>
                );
              })}
            </p>
          </div>

          {/* Directional Traceability Divider */}
          <div className="relative z-10 flex items-center justify-center gap-2.5">
            <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#36E6A0]/35" />
            <motion.span
              animate={prefersReduced ? undefined : { y: [0, 2, 0] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
              className="inline-flex items-center"
            >
              <ArrowDown
                className="h-3.5 w-3.5 shrink-0 text-[#36E6A0]"
                aria-hidden="true"
              />
            </motion.span>
            <motion.span
              style={{ letterSpacing: dividerTracking }}
              className="font-sans text-[10.5px] font-semibold text-[#9AA69F] uppercase"
            >
              EXTRACTED · VERIFIED · GAP-CHECKED
            </motion.span>
            <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#36E6A0]/35" />
          </div>

          {/* 4-Row Tri-State Requirements List (Confirmed / Unclear / Missing) */}
          <div className="relative z-10 flex flex-col gap-2">
            {scenario.cards.map((card) => {
              const isSelected = selectedId === card.id;
              const isConfirmed = card.status === "confirmed";
              const isUnclear = card.status === "unclear";
              const Icon = isConfirmed
                ? CheckCircle2
                : isUnclear
                  ? HelpCircle
                  : AlertCircle;

              return (
                <button
                  key={card.id}
                  type="button"
                  onMouseEnter={() => setSelectedId(card.id)}
                  onClick={() => setSelectedId(card.id)}
                  className={cn(
                    "group relative flex w-full min-w-0 cursor-pointer items-start justify-between gap-3 rounded-xl border px-3 py-2 text-left transition-all duration-[150ms]",
                    isSelected
                      ? isConfirmed
                        ? "border-[#36E6A0]/55 bg-[#10221A]/85 shadow-[0_12px_28px_-16px_rgba(54,230,160,0.38)]"
                        : isUnclear
                          ? "border-[#F5B942]/55 bg-[#241B07]/85 shadow-[0_12px_28px_-16px_rgba(245,185,66,0.32)]"
                          : "border-[#EF6464]/55 bg-[#281010]/85 shadow-[0_12px_28px_-16px_rgba(239,100,100,0.32)]"
                      : "border-white/[0.08] bg-[#101513]/90 hover:border-white/[0.16] hover:bg-[#141B18]/95"
                  )}
                >
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full",
                        isConfirmed
                          ? "bg-[#36E6A0]"
                          : isUnclear
                            ? "bg-[#F5B942]"
                            : "bg-[#EF6464]"
                      )}
                    />
                  )}

                  <div className="flex min-w-0 flex-1 flex-col gap-0.5 pl-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold leading-none",
                          isConfirmed
                            ? "border-[#36E6A0]/35 bg-[#0A291C] text-[#36E6A0]"
                            : isUnclear
                              ? "border-[#F5B942]/35 bg-[#2B1F06] text-[#F5B942]"
                              : "border-[#EF6464]/35 bg-[#311010] text-[#FFDAD6]"
                        )}
                      >
                        {card.code}
                      </span>
                      <span className="font-editorial text-[14px] leading-snug font-bold tracking-[-0.01em] text-[#F1F5F2]">
                        {card.title}
                      </span>
                      <span className="font-mono text-[10px] text-[#7D8C84]">
                        {card.offsets}
                      </span>
                    </div>

                    <p className="font-sans text-[11.5px] leading-snug text-[#9AA69F]">
                      {card.detail}
                    </p>
                  </div>

                  <Badge
                    variant={card.status}
                    className="mt-0.5 min-w-[86px] shrink-0 justify-center gap-1 py-0.5 text-[10.5px]"
                  >
                    <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                    {card.statusLabel}
                  </Badge>
                </button>
              );
            })}
          </div>

          {/* Live Inspector Bar + Export Summary Footer */}
          <div className="relative z-10 flex flex-col gap-2 rounded-xl border border-white/[0.08] bg-[#080B0A]/92 px-3.5 py-2.5">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${scenarioKey}-${activeCard.id}`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -3 }}
                transition={{ duration: 0.16 }}
                className="flex items-start gap-2"
              >
                <Sparkles
                  className={cn(
                    "mt-0.5 h-3.5 w-3.5 shrink-0",
                    activeCard.status === "confirmed"
                      ? "text-[#36E6A0]"
                      : activeCard.status === "unclear"
                        ? "text-[#F5B942]"
                        : "text-[#EF6464]"
                  )}
                  aria-hidden="true"
                />
                <p className="font-sans text-[11.5px] leading-snug text-[#C8D4CE]">
                  <span className="mr-1.5 font-mono text-[10px] font-semibold text-[#D5C6A1]">
                    [{activeCard.code}]
                  </span>
                  {activeCard.inspectorNote}
                </p>
              </motion.div>
            </AnimatePresence>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#8E9B94]">
                <FileSpreadsheet
                  className="h-3 w-3 text-[#36E6A0]"
                  aria-hidden="true"
                />
                {scenario.summaryText}
              </span>
              <Link
                href={
                  scenarioKey === "clothing"
                    ? "/workspace/new?example=clothing"
                    : "/workspace/new"
                }
                className="inline-flex items-center gap-1 font-mono text-[10.5px] font-medium text-[#36E6A0] transition-colors hover:text-[#7CEFC0]"
              >
                Test live
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </motion.div>
      </div>
    </MotionConfig>
  );
}

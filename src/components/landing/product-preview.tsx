"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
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
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type ScenarioKey = "clothing" | "portfolio";
type PreviewItemId = "req-1" | "req-2" | "req-3" | "req-4";

interface PreviewCardItem {
  id: PreviewItemId;
  title: string;
  detail: string;
  status: "confirmed" | "unclear" | "missing";
  statusLabel: string;
  inspectorNote: string;
}

interface PreviewScenario {
  key: ScenarioKey;
  label: string;
  segments: Array<
    | { type: "text"; value: string }
    | {
        type: "cite";
        itemId: PreviewItemId;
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
    segments: [
      { type: "text", value: "“Build a modern " },
      {
        type: "cite",
        itemId: "req-1",
        value: "website for my clothing business with login",
        tone: "confirmed",
      },
      { type: "text", value: ". " },
      {
        type: "cite",
        itemId: "req-2",
        value: "No payment gateway",
        tone: "confirmed",
      },
      { type: "text", value: ". Need it " },
      {
        type: "cite",
        itemId: "req-3",
        value: "ASAP",
        tone: "unclear",
      },
      { type: "text", value: ".”" },
    ],
    cards: [
      {
        id: "req-1",
        title: "Clothing Website & User Login",
        detail: "Requested directly in the client message.",
        status: "confirmed",
        statusLabel: "Confirmed",
        inspectorNote:
          "Verified verbatim from client note — added to Project Brief.",
      },
      {
        id: "req-2",
        title: "No Payment Gateway",
        detail: "Explicitly excluded from initial scope.",
        status: "confirmed",
        statusLabel: "Confirmed",
        inspectorNote:
          "Locked in Out-of-Scope so checkout is never built by assumption.",
      },
      {
        id: "req-3",
        title: "ASAP Delivery Timeline",
        detail: "Urgent phrasing without a target date.",
        status: "unclear",
        statusLabel: "Unclear",
        inspectorNote:
          "Question queued: “What exact target date does ‘ASAP’ mean?”",
      },
      {
        id: "req-4",
        title: "Catalog Size & Hosting",
        detail: "Not mentioned anywhere in the request.",
        status: "missing",
        statusLabel: "Missing",
        inspectorNote:
          "Question queued: “How many products and which host do you prefer?”",
      },
    ],
  },
  portfolio: {
    key: "portfolio",
    label: "Portfolio Site",
    segments: [
      { type: "text", value: "“Build a five-page " },
      {
        type: "cite",
        itemId: "req-3",
        value: "portfolio website",
        tone: "unclear",
      },
      { type: "text", value: " with " },
      {
        type: "cite",
        itemId: "req-1",
        value: "Home, About, Projects, Contact and Resume pages",
        tone: "confirmed",
      },
      { type: "text", value: ". " },
      {
        type: "cite",
        itemId: "req-2",
        value: "Deliver it by 20 December",
        tone: "confirmed",
      },
      { type: "text", value: ".”" },
    ],
    cards: [
      {
        id: "req-1",
        title: "Five Core Pages",
        detail: "Home, About, Projects, Contact & Resume named.",
        status: "confirmed",
        statusLabel: "Confirmed",
        inspectorNote:
          "Exact page list verified and added to Deliverables.",
      },
      {
        id: "req-2",
        title: "20 December Launch Date",
        detail: "Explicit delivery deadline provided.",
        status: "confirmed",
        statusLabel: "Confirmed",
        inspectorNote:
          "Deadline synced into the Project Brief timeline automatically.",
      },
      {
        id: "req-3",
        title: "Visual Theme & Branding",
        detail: "No style, palette, or references shared.",
        status: "unclear",
        statusLabel: "Unclear",
        inspectorNote:
          "Question queued: “Do you prefer light or dark styling?”",
      },
      {
        id: "req-4",
        title: "Contact Flow & Hosting",
        detail: "Form vs. email and host left unspecified.",
        status: "missing",
        statusLabel: "Missing",
        inspectorNote:
          "Question queued: “Should Contact submit a form or direct email?”",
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

  const confirmedCount = scenario.cards.filter(
    (c) => c.status === "confirmed"
  ).length;
  const unclearCount = scenario.cards.filter(
    (c) => c.status === "unclear"
  ).length;
  const missingCount = scenario.cards.filter(
    (c) => c.status === "missing"
  ).length;

  // Scroll-linked subtle depth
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
    prefersReduced ? [0, 0] : [0, -20]
  );
  const scrollScale = useTransform(
    smoothScroll,
    [0, 1],
    prefersReduced ? [1, 1] : [1, 0.988]
  );
  const scrollTiltX = useTransform(
    smoothScroll,
    [0, 1],
    prefersReduced ? [0, 0] : [0, -1.4]
  );

  // GPU pointer tilt + soft emerald cursor glow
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

  const spotlightBackground = useMotionTemplate`radial-gradient(340px circle at ${smoothCursorX}px ${smoothCursorY}px, rgba(54, 230, 160, 0.10), transparent 70%)`;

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
    rawHoverX.set(-py * 2);
    rawHoverY.set(px * 2.2);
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
        className="relative mx-auto w-full max-w-[570px] min-w-0 lg:mr-0 lg:ml-auto"
        style={{ perspective: "1200px" }}
      >
        {/* Soft ambient backdrop glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-4 -z-10 rounded-[28px] bg-[radial-gradient(ellipse_at_50%_40%,rgba(54,230,160,0.14)_0%,rgba(16,34,26,0.22)_52%,transparent_78%)] blur-2xl"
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
          className="relative flex w-full max-w-full flex-col gap-4 overflow-hidden rounded-2xl border border-white/[0.10] bg-[#0B100E]/92 p-4 text-[#F1F5F2] shadow-[0_28px_72px_-24px_rgba(0,0,0,0.9)] backdrop-blur-md transition-colors duration-200 hover:border-[#36E6A0]/35 sm:p-5"
        >
          {/* Cursor spotlight */}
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

          {/* Top hairline highlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#36E6A0]/55 to-transparent"
          />

          {/* 1. Clean Header + Scenario Switcher */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-[#36E6A0] shadow-[0_0_8px_rgba(54,230,160,0.85)]"
              />
              <h2 className="font-editorial text-[16px] leading-none font-bold tracking-[-0.015em] text-[#F1F5F2] sm:text-[17px]">
                Live Evidence Traceability
              </h2>
            </div>

            <div
              role="tablist"
              aria-label="Sample client requests"
              className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-[#070A09]/90 p-0.5"
            >
              {(["clothing", "portfolio"] as const).map((key) => {
                const active = scenarioKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectScenario(key)}
                    className={cn(
                      "cursor-pointer rounded-full px-3 py-1 font-sans text-[11.5px] font-medium transition-all",
                      active
                        ? "bg-[#12271D] text-[#36E6A0] shadow-[inset_0_0_0_1px_rgba(54,230,160,0.38)]"
                        : "text-[#8E9B94] hover:text-[#F1F5F2]"
                    )}
                  >
                    {SCENARIOS[key].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Client Message Quote */}
          <div className="relative z-10 rounded-xl border border-white/[0.07] bg-[#070B09]/88 px-4 py-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="font-sans text-[11px] font-medium text-[#9AA69F]">
                Client note
              </span>
              <span className="font-sans text-[11px] text-[#6E7B74]">
                Hover or click highlights
              </span>
            </div>

            <p className="font-sans text-[13.5px] leading-[1.75] text-[#B7C4BD]">
              {scenario.segments.map((seg, idx) => {
                if (seg.type === "text") {
                  return <span key={idx}>{seg.value}</span>;
                }
                const active = selectedId === seg.itemId;
                const isConfirmed = seg.tone === "confirmed";
                return (
                  <button
                    key={`${seg.itemId}-${idx}`}
                    type="button"
                    onMouseEnter={() => setSelectedId(seg.itemId)}
                    onClick={() => setSelectedId(seg.itemId)}
                    className={cn(
                      "box-decoration-clone inline cursor-pointer rounded-[4px] px-[3px] py-[1px] text-left underline decoration-[1.5px] underline-offset-[4px] transition-colors duration-150",
                      active
                        ? isConfirmed
                          ? "bg-[#122D21] text-[#F1F5F2] decoration-[#36E6A0]"
                          : "bg-[#2E2107] text-[#F1F5F2] decoration-[#F5B942]"
                        : isConfirmed
                          ? "bg-[#10221A]/55 text-[#CFFAE4] decoration-[#36E6A0]/50 hover:bg-[#122D21]"
                          : "bg-[#2B1F06]/55 text-[#FCE0A2] decoration-[#F5B942]/50 hover:bg-[#2E2107]"
                    )}
                  >
                    {seg.value}
                  </button>
                );
              })}
            </p>
          </div>

          {/* 3. Extracted Requirements List */}
          <div className="relative z-10 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
              <span className="font-sans text-[11px] font-medium text-[#9AA69F]">
                Extracted scope
              </span>

              <div className="flex items-center gap-3 font-sans text-[11px] text-[#8E9B94]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#36E6A0]" />
                  {confirmedCount} Confirmed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#F5B942]" />
                  {unclearCount} Unclear
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#EF6464]" />
                  {missingCount} Missing
                </span>
              </div>
            </div>

            <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08] bg-[#080C0A]/85">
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
                      "relative flex w-full min-w-0 cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors duration-150",
                      isSelected
                        ? isConfirmed
                          ? "bg-[#0F2219]"
                          : isUnclear
                            ? "bg-[#221A08]"
                            : "bg-[#241011]"
                        : "hover:bg-white/[0.025]"
                    )}
                  >
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute top-2 bottom-2 left-0 w-[2.5px] rounded-r-full",
                          isConfirmed
                            ? "bg-[#36E6A0]"
                            : isUnclear
                              ? "bg-[#F5B942]"
                              : "bg-[#EF6464]"
                        )}
                      />
                    )}

                    <div className="flex min-w-0 flex-1 items-start gap-2.5 pl-0.5">
                      <Icon
                        className={cn(
                          "mt-0.5 h-4 w-4 shrink-0",
                          isConfirmed
                            ? "text-[#36E6A0]"
                            : isUnclear
                              ? "text-[#F5B942]"
                              : "text-[#EF6464]"
                        )}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-sans text-[13px] font-semibold leading-snug text-[#F1F5F2]">
                          {card.title}
                        </p>
                        <p className="mt-0.5 font-sans text-[11.5px] leading-snug text-[#8E9B94]">
                          {card.detail}
                        </p>
                      </div>
                    </div>

                    <Badge
                      variant={card.status}
                      className="shrink-0 py-0.5 text-[10.5px] font-medium"
                    >
                      {card.statusLabel}
                    </Badge>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Clean Active Insight + Action Footer */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-3">
            <div className="min-w-0 flex-1">
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${scenarioKey}-${activeCard.id}`}
                  initial={{ opacity: 0, y: 3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -3 }}
                  transition={{ duration: 0.15 }}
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
                  <p className="font-sans text-[11.5px] leading-snug text-[#C5D1CA]">
                    {activeCard.inspectorNote}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>

            <Link
              href={
                scenarioKey === "clothing"
                  ? "/workspace/new?example=clothing"
                  : "/workspace/new"
              }
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#36E6A0]/35 bg-[#10221A]/85 px-3 py-1 font-sans text-[11.5px] font-medium text-[#36E6A0] transition-colors hover:border-[#36E6A0]/60 hover:bg-[#142D22] hover:text-[#7CEFC0]"
            >
              Test live
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </motion.div>
      </div>
    </MotionConfig>
  );
}

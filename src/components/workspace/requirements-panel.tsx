"use client";

import { useState } from "react";
import {
  AlertOctagon,
  Ban,
  Check,
  Copy,
  MapPin,
  MessageSquareCheck,
  MessageSquareText,
} from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { cn } from "@/lib/utils";
import type {
  EvidenceReference,
  Requirement,
  RequirementStatus,
} from "@/types/analysis";
import type { WorkspaceContradictionItem } from "@/types/contradiction";

type FilterValue = "all" | RequirementStatus;

interface RequirementsPanelProps {
  requirements: Requirement[];
  contradictions?: WorkspaceContradictionItem[];
  selectedRequirementId: string | null;
  copiedKey: string | null;
  onSelectEvidence: (requirementId: string) => void;
  onSelectEvidenceRef?: (requirementId: string, ref: EvidenceReference) => void;
  onViewConflict?: (conflictId: string) => void;
  onCopyQuote: (requirementId: string, quote: string) => void;
}

const STATUS_BADGE: Record<
  RequirementStatus,
  { label: string; className: string; dot: string; cardBg: string }
> = {
  confirmed: {
    label: "Confirmed",
    className: "bg-[#0A291C] text-[#C9FFE6]",
    dot: "bg-[#36E6A0]",
    cardBg: "bg-gradient-to-br from-[#0F1B16]/90 to-[#090D0B]/92",
  },
  unclear: {
    label: "Unclear",
    className: "bg-[#2B1F06] text-[#FFE2A3]",
    dot: "bg-[#F5B942]",
    cardBg: "bg-gradient-to-br from-[#19150A]/90 to-[#0B0A08]/92",
  },
  missing: {
    label: "Missing",
    className: "bg-[#311010] text-[#FFDAD6]",
    dot: "bg-[#EF6464]",
    cardBg: "bg-gradient-to-br from-[#180D0E]/90 to-[#0B0909]/92",
  },
};

function formatVerificationLabel(req: Requirement): string {
  if (req.status === "missing") return "No source evidence (omitted)";
  if (req.provenanceType === "clarification_answer") {
    return "Verified via approved client answer";
  }
  if (req.provenanceType === "client_message") {
    return "Verified in follow-up message";
  }
  if (req.verificationStatus === "verified") {
    return "Source matched (verify meaning)";
  }
  if (req.verificationStatus === "flagged") {
    return "Flagged for human review";
  }
  return "Rejected";
}

function formatCategoryLabel(category: Requirement["category"]): string {
  return category.replace(/_/g, " ");
}

export function RequirementsPanel({
  requirements,
  contradictions = [],
  selectedRequirementId,
  copiedKey,
  onSelectEvidence,
  onSelectEvidenceRef,
  onViewConflict,
  onCopyQuote,
}: RequirementsPanelProps) {
  const [filter, setFilter] = useState<FilterValue>("all");

  const openConflictByReqId = new Map<string, WorkspaceContradictionItem>();
  for (const conflict of contradictions) {
    if (conflict.resolutionStatus !== "open") continue;
    if (
      conflict.affectedSourceRequirementId &&
      !openConflictByReqId.has(conflict.affectedSourceRequirementId)
    ) {
      openConflictByReqId.set(conflict.affectedSourceRequirementId, conflict);
    }
    for (const ev of conflict.evidence) {
      if (
        ev.relevantSourceRequirementId &&
        !openConflictByReqId.has(ev.relevantSourceRequirementId)
      ) {
        openConflictByReqId.set(ev.relevantSourceRequirementId, conflict);
      }
    }
  }

  const counts = {
    all: requirements.length,
    confirmed: requirements.filter((r) => r.status === "confirmed").length,
    unclear: requirements.filter((r) => r.status === "unclear").length,
    missing: requirements.filter((r) => r.status === "missing").length,
  };

  const visibleRequirements =
    filter === "all"
      ? requirements
      : requirements.filter((r) => r.status === filter);

  const filterButtons: Array<{ value: FilterValue; label: string }> = [
    { value: "all", label: `All (${counts.all})` },
    { value: "confirmed", label: `Confirmed (${counts.confirmed})` },
    { value: "unclear", label: `Unclear (${counts.unclear})` },
    { value: "missing", label: `Missing (${counts.missing})` },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-3.5">
        <div
          role="group"
          aria-label="Filter requirements by status"
          className="inline-flex flex-wrap gap-1.5 rounded-[20px] bg-[#070B09]/85 p-1 sm:rounded-full"
        >
          {filterButtons.map((btn) => {
            const active = filter === btn.value;
            return (
              <button
                key={btn.value}
                type="button"
                onClick={() => setFilter(btn.value)}
                aria-pressed={active}
                className={cn(
                  "cursor-pointer rounded-full px-3.5 py-1 text-xs font-medium transition-all duration-150",
                  active
                    ? "bg-[#10221A] text-[#36E6A0] shadow-[inset_0_0_0_1px_rgba(54,230,160,0.45)]"
                    : "text-[#9AA69F] hover:text-[#F1F5F2]"
                )}
              >
                {btn.label}
              </button>
            );
          })}
        </div>

        {visibleRequirements.length === 0 ? (
          <p className="rounded-[22px] bg-[#101614]/85 p-4 text-xs text-[#9AA69F]">
            No requirements match the selected filter.
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            {visibleRequirements.map((req, idx) => {
              const badge = STATUS_BADGE[req.status];
              const isSelected = selectedRequirementId === req.id;
              const isExclusion = req.category === "exclusions";
              const isQuoteCopied = copiedKey === `quote-${req.id}`;
              const reqCode = `REQ-${String(idx + 1).padStart(2, "0")}`;
              const linkedConflict = openConflictByReqId.get(req.id);

              return (
                <motion.li
                  key={req.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.16,
                    delay: Math.min(idx * 0.02, 0.14),
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className={cn(
                    "flex flex-col justify-between rounded-[22px] border border-white/[0.06] p-4 transition-all duration-150",
                    badge.cardBg,
                    isSelected
                      ? "ring-1 ring-[#36E6A0]/70 shadow-[0_14px_34px_-18px_rgba(54,230,160,0.45)]"
                      : "hover:-translate-y-0.5 hover:ring-1 hover:ring-white/[0.15]"
                  )}
                >
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10.5px] font-semibold text-[#D5C6A1]">
                          {reqCode}
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                            badge.className
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn("h-1.5 w-1.5 rounded-full", badge.dot)}
                          />
                          {badge.label}
                        </span>
                        <span className="rounded-full bg-white/[0.05] px-2 py-0.5 text-[10.5px] text-[#9AA69F] capitalize">
                          {formatCategoryLabel(req.category)}
                        </span>
                        {isExclusion && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#311010]/85 px-2 py-0.5 text-[10.5px] font-medium text-[#FFDAD6]">
                            <Ban className="h-3 w-3" aria-hidden="true" />
                            Explicit Exclusion
                          </span>
                        )}
                        {req.provenanceType === "clarification_answer" && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-400/15 px-2 py-0.5 text-[10.5px] font-medium text-sky-300">
                            <MessageSquareCheck
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            Clarified via Answer
                          </span>
                        )}
                        {req.provenanceType === "client_message" && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#36E6A0]/40 bg-[#10221A] px-2 py-0.5 text-[10.5px] font-medium text-[#36E6A0]">
                            <MessageSquareText
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            From Follow-Up
                          </span>
                        )}
                        {linkedConflict && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#FB7185]/45 bg-[#2A1118] px-2 py-0.5 text-[10.5px] font-semibold text-[#FB7185]">
                            <AlertOctagon
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            Disputed (Open Conflict)
                          </span>
                        )}
                      </div>

                      <span className="font-mono text-[10px] text-[#7D8C84]">
                        {formatVerificationLabel(req)}
                      </span>
                    </div>

                    <h3 className="mt-2 font-editorial text-[15px] font-bold leading-snug text-[#F1F5F2]">
                      {req.title}
                    </h3>

                    {linkedConflict && onViewConflict && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => onViewConflict(linkedConflict.id)}
                          className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[#FB7185] underline decoration-[#FB7185]/60 underline-offset-2 hover:text-white"
                        >
                          View Conflict: {linkedConflict.title}
                        </button>
                      </div>
                    )}

                    <p className="mt-1 text-xs leading-[1.55] text-[#B8C4BE]">
                      {req.description}
                    </p>

                    <p className="mt-1.5 text-[11.5px] leading-[1.5] text-[#84928B]">
                      <strong className="font-medium text-[#A9B7AF]">
                        {req.status === "unclear"
                          ? "Why clarification is required:"
                          : "Analysis note:"}
                      </strong>{" "}
                      {req.explanation}
                    </p>
                  </div>

                  {/* Seamless Inline Quote Row */}
                  <div className="mt-3 border-t border-white/[0.06] pt-2.5">
                    {req.status === "missing" || !req.evidenceQuote ? (
                      <p className="font-mono text-[11px] text-[#E6A3A3]">
                        Not specified in the original request.
                      </p>
                    ) : req.provenanceType === "clarification_answer" ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-400/25 bg-[#071015]/80 p-2.5">
                        <div className="inline-flex min-w-0 flex-1 items-start gap-2 text-left text-xs text-[#E4EDE8]">
                          <MessageSquareCheck
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-300"
                            aria-hidden="true"
                          />
                          <span className="min-w-0 break-words">
                            <span className="mr-1.5 text-[11px] font-medium text-sky-300">
                              Client answer evidence:
                            </span>
                            &ldquo;{req.evidenceQuote}&rdquo;
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            onCopyQuote(req.id, req.evidenceQuote ?? "")
                          }
                          aria-label={`Copy evidence quote for ${req.title}`}
                          className={cn(
                            "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                            isQuoteCopied
                              ? "bg-[#10221A] text-[#36E6A0]"
                              : "bg-white/[0.06] text-[#B6C2BC] hover:bg-white/[0.12] hover:text-[#F1F5F2]"
                          )}
                        >
                          {isQuoteCopied ? (
                            <>
                              <Check className="h-3 w-3" aria-hidden="true" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" aria-hidden="true" />
                              Copy Quote
                            </>
                          )}
                        </button>
                      </div>
                    ) : req.evidenceReferences &&
                      req.evidenceReferences.length > 0 ? (
                      <div className="space-y-2">
                        {req.evidenceReferences.map((ref, refIdx) => {
                          const sourceLabel =
                            ref.messageLabel ||
                            (ref.messageSequence
                              ? `Message ${ref.messageSequence}`
                              : `Message ${refIdx + 1}`);
                          const refCopyKey = `${req.id}-${ref.messageId}-${ref.evidenceStart}`;
                          const isThisQuoteCopied =
                            copiedKey === `quote-${refCopyKey}` ||
                            (refIdx === 0 && isQuoteCopied);

                          return (
                            <div
                              key={`${ref.messageId}-${ref.evidenceStart}-${ref.evidenceEnd}`}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#070B09]/70 p-2"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  onSelectEvidenceRef
                                    ? onSelectEvidenceRef(req.id, ref)
                                    : onSelectEvidence(req.id)
                                }
                                className="inline-flex min-w-0 flex-1 cursor-pointer items-start gap-2 text-left text-xs text-[#E4EDE8] transition-colors hover:text-[#36E6A0] focus-visible:outline-2 focus-visible:outline-[#36E6A0]"
                              >
                                <MapPin
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#36E6A0]"
                                  aria-hidden="true"
                                />
                                <span className="min-w-0 break-words">
                                  <span className="mr-1.5 inline-block rounded-full border border-white/[0.08] bg-[#10221A] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#36E6A0]">
                                    {ref.messageSequence
                                      ? `#${ref.messageSequence} ${sourceLabel}`
                                      : sourceLabel}
                                  </span>
                                  &ldquo;{ref.evidenceQuote}&rdquo;
                                  <span className="ml-1.5 font-mono text-[10.5px] text-[#D5C6A1]">
                                    ({ref.evidenceStart}–{ref.evidenceEnd})
                                  </span>
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  onCopyQuote(
                                    refIdx === 0 ? req.id : refCopyKey,
                                    ref.evidenceQuote
                                  )
                                }
                                aria-label={`Copy evidence quote for ${req.title} from ${sourceLabel}`}
                                className={cn(
                                  "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                                  isThisQuoteCopied
                                    ? "bg-[#10221A] text-[#36E6A0]"
                                    : "bg-white/[0.06] text-[#B6C2BC] hover:bg-white/[0.12] hover:text-[#F1F5F2]"
                                )}
                              >
                                {isThisQuoteCopied ? (
                                  <>
                                    <Check
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                    Copy Quote
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectEvidence(req.id)}
                          className="inline-flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left text-xs text-[#E4EDE8] transition-colors hover:text-[#36E6A0] focus-visible:outline-2 focus-visible:outline-[#36E6A0]"
                        >
                          <MapPin
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#36E6A0]"
                            aria-hidden="true"
                          />
                          <span className="truncate">
                            &ldquo;{req.evidenceQuote}&rdquo;
                          </span>
                          {req.evidenceStart !== null &&
                          req.evidenceEnd !== null ? (
                            <span className="shrink-0 font-mono text-[10.5px] text-[#D5C6A1]">
                              ({req.evidenceStart}–{req.evidenceEnd})
                            </span>
                          ) : null}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onCopyQuote(req.id, req.evidenceQuote ?? "")
                          }
                          aria-label={`Copy evidence quote for ${req.title}`}
                          className={cn(
                            "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                            isQuoteCopied
                              ? "bg-[#10221A] text-[#36E6A0]"
                              : "bg-white/[0.06] text-[#B6C2BC] hover:bg-white/[0.12] hover:text-[#F1F5F2]"
                          )}
                        >
                          {isQuoteCopied ? (
                            <>
                              <Check className="h-3 w-3" aria-hidden="true" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" aria-hidden="true" />
                              Copy Quote
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </motion.li>
              );
            })}
          </ul>
        )}
      </div>
    </MotionConfig>
  );
}

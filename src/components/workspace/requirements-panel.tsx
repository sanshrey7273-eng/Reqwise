"use client";

import { useState } from "react";
import { AlertOctagon, Ban, Check, Copy, MapPin, MessageSquareCheck, MessageSquareText } from "lucide-react";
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
  { label: string; className: string }
> = {
  confirmed: {
    label: "Confirmed",
    className: "border-[#16D364]/40 bg-[#16D364]/15 text-[#16D364]",
  },
  unclear: {
    label: "Unclear",
    className: "border-[#F5B942]/40 bg-[#F5B942]/15 text-[#F5B942]",
  },
  missing: {
    label: "Missing",
    className: "border-[#EF6464]/40 bg-[#EF6464]/15 text-[#EF6464]",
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
    <div className="space-y-4">
      <div
        role="group"
        aria-label="Filter requirements by status"
        className="flex flex-wrap gap-2"
      >
        {filterButtons.map((btn) => {
          const active = filter === btn.value;
          return (
            <button
              key={btn.value}
              type="button"
              onClick={() => setFilter(btn.value)}
              aria-pressed={active}
              className={`min-h-[34px] rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                active
                  ? "border-[#16D364] bg-[#075C32]/50 text-[#F4F4F5]"
                  : "border-[#272B29] bg-[#141616] text-[#A1A1AA] hover:text-[#F4F4F5]"
              }`}
            >
              {btn.label}
            </button>
          );
        })}
      </div>

      {visibleRequirements.length === 0 ? (
        <p className="rounded-lg border border-[#272B29] bg-[#141616] p-4 text-xs text-[#A1A1AA]">
          No requirements match the selected filter.
        </p>
      ) : (
        <ul className="space-y-3">
          {visibleRequirements.map((req) => {
            const badge = STATUS_BADGE[req.status];
            const isSelected = selectedRequirementId === req.id;
            const isExclusion = req.category === "exclusions";
            const isQuoteCopied = copiedKey === `quote-${req.id}`;
            const linkedConflict = openConflictByReqId.get(req.id);

            return (
              <li
                key={req.id}
                className={`rounded-xl border p-4 transition-colors ${
                  isSelected
                    ? "border-[#16D364] bg-[#1B1E1C]"
                    : "border-[#272B29] bg-[#141616]"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      <span className="rounded-md border border-[#272B29] bg-[#0E1010] px-2 py-0.5 text-[11px] text-[#A1A1AA] capitalize">
                        {formatCategoryLabel(req.category)}
                      </span>
                      {isExclusion && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#EF6464]/40 bg-[#EF6464]/10 px-2 py-0.5 text-[11px] font-medium text-[#EF6464]">
                          <Ban className="h-3 w-3" aria-hidden="true" />
                          Explicit Exclusion
                        </span>
                      )}
                      {req.provenanceType === "clarification_answer" && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-sky-400/40 bg-sky-400/15 px-2 py-0.5 text-[11px] font-medium text-sky-300">
                          <MessageSquareCheck
                            className="h-3 w-3"
                            aria-hidden="true"
                          />
                          Clarified via Answer
                        </span>
                      )}
                      {req.provenanceType === "client_message" && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#16D364]/40 bg-[#075C32]/25 px-2 py-0.5 text-[11px] font-medium text-[#16D364]">
                          <MessageSquareText
                            className="h-3 w-3"
                            aria-hidden="true"
                          />
                          From Follow-Up
                        </span>
                      )}
                      {linkedConflict && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#FB7185]/50 bg-[#FB7185]/15 px-2 py-0.5 text-[11px] font-semibold text-[#FB7185]">
                          <AlertOctagon
                            className="h-3 w-3"
                            aria-hidden="true"
                          />
                          Disputed (Open Conflict)
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-[#F4F4F5]">
                      {req.title}
                    </h3>
                    {linkedConflict && onViewConflict && (
                      <div className="pt-0.5">
                        <button
                          type="button"
                          onClick={() => onViewConflict(linkedConflict.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#FB7185] underline decoration-[#FB7185]/60 underline-offset-2 hover:text-white"
                        >
                          View Conflict: {linkedConflict.title}
                        </button>
                      </div>
                    )}
                  </div>

                  <span className="text-[11px] text-[#71717A]">
                    {formatVerificationLabel(req)}
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
                  {req.description}
                </p>

                <p className="mt-2 text-xs leading-relaxed text-[#71717A]">
                  <strong className="font-medium text-[#A1A1AA]">
                    {req.status === "unclear"
                      ? "Why clarification is required:"
                      : "Analysis note:"}
                  </strong>{" "}
                  {req.explanation}
                </p>

                {req.status === "missing" || !req.evidenceQuote ? (
                  <p className="mt-3 rounded-lg border border-dashed border-[#272B29] bg-[#0E1010] px-3 py-2 text-xs text-[#71717A]">
                    Not specified in the original request.
                  </p>
                ) : req.provenanceType === "clarification_answer" ? (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-400/30 bg-[#0E1010] p-2.5">
                    <div className="inline-flex min-w-0 flex-1 items-start gap-2 text-left text-xs text-[#F4F4F5]">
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
                      className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-md border border-[#272B29] bg-[#141616] px-2.5 py-1 text-[11px] font-medium text-[#A1A1AA] transition-colors hover:text-[#F4F4F5]"
                    >
                      {isQuoteCopied ? (
                        <>
                          <Check
                            className="h-3 w-3 text-[#16D364]"
                            aria-hidden="true"
                          />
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
                ) : req.evidenceReferences && req.evidenceReferences.length > 0 ? (
                  <div className="mt-3 space-y-2">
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
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#272B29] bg-[#0E1010] p-2.5"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onSelectEvidenceRef
                                ? onSelectEvidenceRef(req.id, ref)
                                : onSelectEvidence(req.id)
                            }
                            className="inline-flex min-w-0 flex-1 items-start gap-2 text-left text-xs text-[#F4F4F5] hover:text-[#16D364] focus-visible:outline-2 focus-visible:outline-[#16D364]"
                          >
                            <MapPin
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16D364]"
                              aria-hidden="true"
                            />
                            <span className="min-w-0 break-words">
                              <span className="mr-1.5 inline-block rounded border border-[#272B29] bg-[#141616] px-1.5 py-0.5 text-[10px] font-semibold text-[#16D364]">
                                {ref.messageSequence
                                  ? `#${ref.messageSequence} ${sourceLabel}`
                                  : sourceLabel}
                              </span>
                              &ldquo;{ref.evidenceQuote}&rdquo;
                              <span className="ml-1.5 font-mono text-[11px] text-[#71717A]">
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
                            className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-md border border-[#272B29] bg-[#141616] px-2.5 py-1 text-[11px] font-medium text-[#A1A1AA] transition-colors hover:text-[#F4F4F5]"
                          >
                            {isThisQuoteCopied ? (
                              <>
                                <Check
                                  className="h-3 w-3 text-[#16D364]"
                                  aria-hidden="true"
                                />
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
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#272B29] bg-[#0E1010] p-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectEvidence(req.id)}
                      className="inline-flex min-w-0 flex-1 items-start gap-2 text-left text-xs text-[#F4F4F5] hover:text-[#16D364] focus-visible:outline-2 focus-visible:outline-[#16D364]"
                    >
                      <MapPin
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16D364]"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 break-words">
                        &ldquo;{req.evidenceQuote}&rdquo;
                        {req.evidenceStart !== null &&
                        req.evidenceEnd !== null ? (
                          <span className="ml-1.5 font-mono text-[11px] text-[#71717A]">
                            ({req.evidenceStart}–{req.evidenceEnd})
                          </span>
                        ) : null}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onCopyQuote(req.id, req.evidenceQuote ?? "")
                      }
                      aria-label={`Copy evidence quote for ${req.title}`}
                      className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-md border border-[#272B29] bg-[#141616] px-2.5 py-1 text-[11px] font-medium text-[#A1A1AA] transition-colors hover:text-[#F4F4F5]"
                    >
                      {isQuoteCopied ? (
                        <>
                          <Check
                            className="h-3 w-3 text-[#16D364]"
                            aria-hidden="true"
                          />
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
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

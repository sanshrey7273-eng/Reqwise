"use client";

import { useMemo, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  History,
  Info,
  Loader2,
  MapPin,
  MessageCircleQuestion,
  ShieldAlert,
  Sparkles,
  UserCheck,
  XCircle,
} from "lucide-react";
import { formatUtcDateLabel } from "@/lib/formatters/date";
import type {
  ConflictDetectionStatus,
  ContradictionEvidenceRef,
  ContradictionResolutionAction,
  ContradictionSeverity,
  WorkspaceContradictionItem,
} from "@/types/contradiction";

import type { ApprovedClarificationContext } from "@/types/workspace";

export type ConflictFilterValue =
  | "all"
  | "open"
  | "resolved"
  | "dismissed"
  | "high"
  | "medium"
  | "low";

export type PendingResolutionActionKind =
  | "accept_earlier"
  | "accept_later"
  | "manual_clarified"
  | "accept_revised"
  | "request_clarification"
  | "dismiss_false_positive";

interface ConflictsPanelProps {
  contradictions: WorkspaceContradictionItem[];
  conflictDetectionStatus?: ConflictDetectionStatus;
  selectedConflictId: string | null;
  approvedClarificationsByConflictId?: Record<
    string,
    ApprovedClarificationContext[]
  >;
  isLoading?: boolean;
  errorMessage?: string | null;
  onHighlightConflictSide: (
    conflictId: string,
    ev: ContradictionEvidenceRef
  ) => void;
  onStartResolution?: (
    conflict: WorkspaceContradictionItem,
    action: PendingResolutionActionKind
  ) => void;
  onJumpToQuestions?: () => void;
}

function getSeverityMeta(severity: ContradictionSeverity): {
  label: string;
  className: string;
  Icon: typeof ShieldAlert;
} {
  if (severity === "critical" || severity === "high") {
    return {
      label: "High Priority",
      className: "border-[#FB7185]/45 bg-[#FB7185]/15 text-[#FB7185]",
      Icon: ShieldAlert,
    };
  }
  if (severity === "medium") {
    return {
      label: "Medium Priority",
      className: "border-[#F5B942]/45 bg-[#F5B942]/15 text-[#F5B942]",
      Icon: AlertTriangle,
    };
  }
  return {
    label: "Low Priority",
    className: "border-sky-400/40 bg-sky-400/15 text-sky-300",
    Icon: Info,
  };
}

function getStatusMeta(status: WorkspaceContradictionItem["resolutionStatus"]): {
  label: string;
  className: string;
} {
  switch (status) {
    case "open":
      return {
        label: "Open Conflict",
        className: "border-[#FB7185]/45 bg-[#FB7185]/15 text-[#FB7185]",
      };
    case "resolved":
      return {
        label: "Resolved",
        className: "border-[#36E6A0]/45 bg-[#36E6A0]/15 text-[#36E6A0]",
      };
    case "dismissed":
      return {
        label: "Dismissed",
        className: "border-[#7D8C84]/45 bg-[#272B29] text-[#9AA69F]",
      };
    case "superseded":
      return {
        label: "Superseded",
        className: "border-[#F5B942]/40 bg-[#F5B942]/10 text-[#F5B942]",
      };
  }
}

function formatSubtypeLabel(conflict: WorkspaceContradictionItem): string {
  switch (conflict.subtype) {
    case "deadline":
      return "Deadline Conflict";
    case "feature":
      return "Feature Conflict";
    case "inclusion_exclusion":
      return "Inclusion vs Exclusion";
    case "budget":
      return "Budget Conflict";
    case "numerical_constraint":
      return "Numerical Constraint";
    case "platform":
      return "Platform Conflict";
    case "design":
      return "Design Conflict";
    case "ownership":
      return "Content Ownership";
    case "technical_constraint":
      return "Technical Constraint";
    default:
      return conflict.category.replace(/_/g, " ");
  }
}

function formatDetectionMethodLabel(
  method: WorkspaceContradictionItem["detectionMethod"]
): string {
  if (method === "hybrid") return "Rule + AI";
  if (method === "ai") return "AI Semantic";
  return "Rule Check";
}

function formatActionLabel(action: ContradictionResolutionAction | null): string {
  switch (action) {
    case "accept_earlier":
      return "Accepted Original Statement (A)";
    case "accept_later":
      return "Accepted Updated Statement (B)";
    case "accept_revised":
      return "Accepted Revised Client Decision";
    case "manual_clarified":
      return "Custom Engineer Resolution";
    case "request_clarification":
      return "Clarification Requested from Client";
    case "dismiss_false_positive":
      return "Dismissed as Not a Conflict";
    case "superseded_by_reanalysis":
      return "Superseded by Thread Re-analysis";
    default:
      return "Decision Recorded";
  }
}

export function ConflictsPanel({
  contradictions,
  conflictDetectionStatus,
  selectedConflictId,
  approvedClarificationsByConflictId = {},
  isLoading = false,
  errorMessage = null,
  onHighlightConflictSide,
  onStartResolution,
  onJumpToQuestions,
}: ConflictsPanelProps) {
  const [filter, setFilter] = useState<ConflictFilterValue>("all");

  const counts = useMemo(() => {
    return {
      all: contradictions.length,
      open: contradictions.filter((c) => c.resolutionStatus === "open").length,
      resolved: contradictions.filter((c) => c.resolutionStatus === "resolved")
        .length,
      dismissed: contradictions.filter((c) => c.resolutionStatus === "dismissed")
        .length,
      high: contradictions.filter(
        (c) => c.severity === "critical" || c.severity === "high"
      ).length,
      medium: contradictions.filter((c) => c.severity === "medium").length,
      low: contradictions.filter((c) => c.severity === "low").length,
    };
  }, [contradictions]);

  const visibleConflicts = useMemo(() => {
    return contradictions.filter((c) => {
      if (filter === "all") return true;
      if (filter === "open") return c.resolutionStatus === "open";
      if (filter === "resolved") return c.resolutionStatus === "resolved";
      if (filter === "dismissed") return c.resolutionStatus === "dismissed";
      if (filter === "high") {
        return c.severity === "critical" || c.severity === "high";
      }
      if (filter === "medium") return c.severity === "medium";
      if (filter === "low") return c.severity === "low";
      return true;
    });
  }, [contradictions, filter]);

  const filterButtons: Array<{ value: ConflictFilterValue; label: string }> = [
    { value: "all", label: `All (${counts.all})` },
    { value: "open", label: `Open (${counts.open})` },
    { value: "resolved", label: `Resolved (${counts.resolved})` },
    { value: "dismissed", label: `Dismissed (${counts.dismissed})` },
    { value: "high", label: `High Priority (${counts.high})` },
    { value: "medium", label: `Medium Priority (${counts.medium})` },
    { value: "low", label: `Low Priority (${counts.low})` },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0B110E]/88 p-6 text-xs text-[#9AA69F]">
        <Loader2 className="h-4 w-4 animate-spin text-[#36E6A0]" aria-hidden="true" />
        Checking client statements for contradictions...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-[#EF6464]/45 bg-[#EF6464]/10 p-3 text-xs text-[#EF6464]"
        >
          {errorMessage}
        </div>
      )}

      {conflictDetectionStatus === "partial" && (
        <div
          role="status"
          className="rounded-lg border border-[#F5B942]/45 bg-[#F5B942]/10 p-3 text-xs text-[#F1F5F2]"
        >
          <span className="font-semibold text-[#F5B942]">
            Partial conflict scan:
          </span>{" "}
          Semantic AI conflict review could not complete. Verified deterministic
          findings are shown below; manually review complex clauses as well.
        </div>
      )}

      <div
        role="group"
        aria-label="Filter conflicts by status or priority"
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
                  ? "border-[#36E6A0] bg-[#10221A]/50 text-[#F1F5F2]"
                  : "border-white/[0.08] bg-[#0B110E]/88 text-[#9AA69F] hover:text-[#F1F5F2]"
              }`}
            >
              {btn.label}
            </button>
          );
        })}
      </div>

      {contradictions.length === 0 ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#0B110E]/88 p-5 text-xs text-[#9AA69F]">
          <div className="flex items-center gap-2 font-semibold text-[#36E6A0]">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {conflictDetectionStatus === "partial"
              ? "No rule-based conflicts detected (partial scan)"
              : "No conflicting requirements detected"}
          </div>
          <p className="mt-1.5 leading-relaxed">
            {conflictDetectionStatus === "partial"
              ? "Rule checks did not detect conflicting deadlines, budgets, numeric bounds, exclusions, platforms, or ownership statements. Re-run analysis once AI is available for complete semantic checking."
              : "Compatible additions, distinct user roles, distinct milestones, and compatible numeric ranges remain cleanly grouped without false conflict flags."}
          </p>
        </div>
      ) : visibleConflicts.length === 0 ? (
        <p className="rounded-lg border border-white/[0.08] bg-[#0B110E]/88 p-4 text-xs text-[#9AA69F]">
          No conflicts match the selected filter.
        </p>
      ) : (
        <ul className="space-y-4">
          {visibleConflicts.map((conflict) => {
            const sev = getSeverityMeta(conflict.severity);
            const statusMeta = getStatusMeta(conflict.resolutionStatus);
            const isSelected = selectedConflictId === conflict.id;
            const statementA =
              conflict.evidence.find((e) => e.role === "earlier") ??
              conflict.evidence[0];
            const statementB =
              conflict.evidence.find((e) => e.role === "later") ??
              conflict.evidence[1];
            const supportingEvidence = conflict.evidence.filter(
              (e) => e.role === "supporting"
            );
            const approvedAnswers =
              approvedClarificationsByConflictId[conflict.id] ?? [];
            const isOpen = conflict.resolutionStatus === "open";

            return (
              <li
                key={conflict.id}
                data-testid={`conflict-card-${conflict.subtype}`}
                className={`rounded-xl border p-4 transition-colors ${
                  isSelected
                    ? "border-[#FB7185] bg-[#1B1416]"
                    : isOpen
                      ? "border-white/[0.08] bg-[#0B110E]/88"
                      : "border-white/[0.08] bg-[#070B09]/92"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${sev.className}`}
                      >
                        <sev.Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {sev.label}
                      </span>
                      <span className="rounded-md border border-white/[0.08] bg-[#070B09]/92 px-2 py-0.5 text-[11px] text-[#9AA69F]">
                        {formatSubtypeLabel(conflict)}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${statusMeta.className}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-[#070B09]/92 px-2 py-0.5 text-[10px] text-[#7D8C84]">
                        <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                        {formatDetectionMethodLabel(conflict.detectionMethod)}
                      </span>
                    </div>

                    <h3 className="text-sm font-semibold text-[#F1F5F2] break-words">
                      {conflict.title}
                    </h3>
                  </div>
                </div>

                {/* Statement A & Statement B Evidence Cards */}
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {statementA && (
                    <div className="flex flex-col justify-between rounded-lg border border-[#F59E0B]/35 bg-[#070B09]/92 p-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="inline-flex items-center rounded border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#F59E0B]">
                            Statement A —{" "}
                            {statementA.sourceType === "clarification_answer"
                              ? statementA.sourceLabel
                              : statementA.sourceSequence
                                ? `Msg #${statementA.sourceSequence} (${statementA.sourceLabel})`
                                : statementA.sourceLabel}
                          </span>
                          {typeof statementA.evidenceStart === "number" &&
                            typeof statementA.evidenceEnd === "number" && (
                              <span className="font-mono text-[10px] text-[#7D8C84]">
                                {statementA.evidenceStart}–{statementA.evidenceEnd}
                              </span>
                            )}
                        </div>
                        <p className="text-xs leading-relaxed break-words text-[#F1F5F2]">
                          &ldquo;{statementA.evidenceQuote}&rdquo;
                        </p>
                      </div>
                      {statementA.sourceType === "client_message" && (
                        <button
                          type="button"
                          onClick={() =>
                            onHighlightConflictSide(conflict.id, statementA)
                          }
                          className="mt-2 inline-flex min-h-[30px] items-center gap-1 self-start rounded border border-[#F59E0B]/40 bg-[#0B110E]/88 px-2 py-1 text-[11px] font-medium text-[#F59E0B] hover:bg-[#F59E0B]/15"
                        >
                          <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                          Highlight Statement A
                        </button>
                      )}
                    </div>
                  )}

                  {statementB && (
                    <div className="flex flex-col justify-between rounded-lg border border-[#FB7185]/35 bg-[#070B09]/92 p-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="inline-flex items-center rounded border border-[#FB7185]/40 bg-[#FB7185]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#FB7185]">
                            Statement B —{" "}
                            {statementB.sourceType === "clarification_answer"
                              ? statementB.sourceLabel
                              : statementB.sourceSequence
                                ? `Msg #${statementB.sourceSequence} (${statementB.sourceLabel})`
                                : statementB.sourceLabel}
                          </span>
                          {typeof statementB.evidenceStart === "number" &&
                            typeof statementB.evidenceEnd === "number" && (
                              <span className="font-mono text-[10px] text-[#7D8C84]">
                                {statementB.evidenceStart}–{statementB.evidenceEnd}
                              </span>
                            )}
                        </div>
                        <p className="text-xs leading-relaxed break-words text-[#F1F5F2]">
                          &ldquo;{statementB.evidenceQuote}&rdquo;
                        </p>
                      </div>
                      {statementB.sourceType === "client_message" && (
                        <button
                          type="button"
                          onClick={() =>
                            onHighlightConflictSide(conflict.id, statementB)
                          }
                          className="mt-2 inline-flex min-h-[30px] items-center gap-1 self-start rounded border border-[#FB7185]/40 bg-[#0B110E]/88 px-2 py-1 text-[11px] font-medium text-[#FB7185] hover:bg-[#FB7185]/15"
                        >
                          <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                          Highlight Statement B
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Plain-English Conflict Explanation & Impact */}
                <div className="mt-3 space-y-1.5 text-xs leading-relaxed text-[#9AA69F]">
                  <p className="break-words">
                    <strong className="font-medium text-[#F1F5F2]">
                      Why they conflict:
                    </strong>{" "}
                    {conflict.explanation}
                  </p>
                  <p className="break-words">
                    <strong className="font-medium text-[#F1F5F2]">
                      Potential impact:
                    </strong>{" "}
                    {conflict.impactSummary}
                  </p>
                  <p className="break-words text-[11px] text-[#7D8C84]">
                    <strong className="font-medium text-[#9AA69F]">
                      Priority note:
                    </strong>{" "}
                    {conflict.severityReason}
                  </p>
                </div>

                {/* Suggested Client Question */}
                <div className="mt-3 rounded-lg border border-white/[0.08] bg-[#070B09]/92 p-2.5 text-xs">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#36E6A0]">
                    <MessageCircleQuestion
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    Suggested Client Question
                  </div>
                  <p className="mt-1 break-words text-[#F1F5F2]">
                    {conflict.suggestedQuestion}
                  </p>
                </div>

                {/* Supporting merged evidence spans preserved during semantic deduplication */}
                {supportingEvidence.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.08] bg-[#070B09]/92 px-3 py-2 text-[11px] text-[#9AA69F]">
                    <span className="font-medium text-[#F1F5F2]">
                      Additional verified mentions ({supportingEvidence.length}):
                    </span>
                    {supportingEvidence.map((sup, idx) => (
                      <button
                        key={sup.id ?? `${conflict.id}-sup-${idx}`}
                        type="button"
                        onClick={() => onHighlightConflictSide(conflict.id, sup)}
                        disabled={sup.sourceType !== "client_message"}
                        className="inline-flex items-center gap-1 rounded border border-white/[0.08] bg-[#0B110E]/88 px-2 py-0.5 text-[11px] text-[#9AA69F] hover:border-[#36E6A0]/45 hover:text-[#F1F5F2]"
                      >
                        <MapPin className="h-2.5 w-2.5 text-[#36E6A0]" aria-hidden="true" />
                        &ldquo;{sup.evidenceQuote.slice(0, 60)}
                        {sup.evidenceQuote.length > 60 ? "…" : ""}&rdquo;
                      </button>
                    ))}
                  </div>
                )}

                {/* Linked pending client question indicator */}
                {conflict.linkedQuestionId && isOpen && approvedAnswers.length === 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-400/35 bg-sky-400/10 px-3 py-2 text-xs text-sky-200">
                    <span>
                      Clarification question added to Client Questions. Conflict
                      remains open until you approve the final resolution.
                    </span>
                    {onJumpToQuestions && (
                      <button
                        type="button"
                        onClick={onJumpToQuestions}
                        className="shrink-0 font-semibold text-sky-300 underline underline-offset-2 hover:text-white"
                      >
                        Open Client Questions
                      </button>
                    )}
                  </div>
                )}

                {/* Approved Client Clarification Ready for Direct Use */}
                {isOpen && approvedAnswers.length > 0 && (
                  <div
                    data-testid={`approved-clarification-box-${conflict.id}`}
                    className="mt-2.5 space-y-2 rounded-lg border border-sky-400/45 bg-sky-400/10 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-sky-200">
                        <UserCheck className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                        Approved Client Clarification Available (Human Confirmation Still Required)
                      </span>
                      {onStartResolution && (
                        <button
                          type="button"
                          onClick={() =>
                            onStartResolution(conflict, "accept_revised")
                          }
                          className="inline-flex min-h-[30px] items-center gap-1.5 rounded-md bg-sky-400 px-3 py-1 text-[11px] font-semibold text-[#080909] hover:bg-sky-300"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Use Approved Client Answer
                        </button>
                      )}
                    </div>
                    <p className="break-words text-[#F1F5F2]">
                      &ldquo;{approvedAnswers[0]!.answerText}&rdquo;
                    </p>
                  </div>
                )}

                {/* Actions (Open) OR Resolution History (Resolved / Dismissed / Superseded) */}
                {isOpen && onStartResolution ? (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-white/[0.08] pt-3">
                    <button
                      type="button"
                      onClick={() => onStartResolution(conflict, "accept_earlier")}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#36E6A0]/45 bg-[#10221A]/30 px-2.5 py-1.5 text-xs font-medium text-[#36E6A0] transition-colors hover:bg-[#10221A]/50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Accept Original (A)
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartResolution(conflict, "accept_later")}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#36E6A0]/45 bg-[#10221A]/30 px-2.5 py-1.5 text-xs font-medium text-[#36E6A0] transition-colors hover:bg-[#10221A]/50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Accept Updated (B)
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartResolution(conflict, "manual_clarified")}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#070B09]/92 px-2.5 py-1.5 text-xs font-medium text-[#F1F5F2] transition-colors hover:border-[#36E6A0]/60"
                    >
                      <UserCheck className="h-3.5 w-3.5 shrink-0 text-[#36E6A0]" aria-hidden="true" />
                      Enter Custom Resolution
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onStartResolution(conflict, "request_clarification")
                      }
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-400/10 px-2.5 py-1.5 text-xs font-medium text-sky-300 transition-colors hover:bg-sky-400/20"
                    >
                      <MessageCircleQuestion
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      Ask Client
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onStartResolution(conflict, "dismiss_false_positive")
                      }
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#070B09]/92 px-2.5 py-1.5 text-xs font-medium text-[#9AA69F] transition-colors hover:border-[#EF6464]/50 hover:text-[#EF6464]"
                    >
                      <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Dismiss Conflict
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 rounded-lg border border-white/[0.08] bg-[#0B110E]/88 p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#F1F5F2]">
                        <History className="h-3.5 w-3.5 text-[#36E6A0]" aria-hidden="true" />
                        {formatActionLabel(conflict.resolutionAction)}
                      </span>
                      {conflict.resolvedAt && (
                        <span className="text-[11px] text-[#7D8C84]">
                          Recorded {formatUtcDateLabel(conflict.resolvedAt)}
                        </span>
                      )}
                    </div>
                    {conflict.resolutionExplanation && (
                      <p className="mt-1 break-words text-[#9AA69F]">
                        <strong className="text-[#F1F5F2]">Decision note:</strong>{" "}
                        {conflict.resolutionExplanation}
                      </p>
                    )}
                    {typeof conflict.resolutionValue?.finalRequirementText ===
                      "string" && (
                      <p className="mt-1 break-words text-[#36E6A0]">
                        <strong>Agreed requirement:</strong>{" "}
                        {conflict.resolutionValue.finalRequirementText}
                      </p>
                    )}
                    <div className="mt-2 flex items-center gap-2 text-[11px] text-[#7D8C84]">
                      <AlertOctagon className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>
                        Original Statement A &amp; Statement B remain preserved above.
                        {conflict.detectedScopeRevision
                          ? ` Scope rev v${conflict.detectedScopeRevision}.`
                          : ""}
                      </span>
                    </div>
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

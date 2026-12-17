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
      className: "border-[#C97B7B]/48 bg-[#2A1C24] text-[#F6DDDD]",
      Icon: ShieldAlert,
    };
  }
  if (severity === "medium") {
    return {
      label: "Medium Priority",
      className: "border-[#D4B483]/45 bg-[#282520] text-[#F4ECD8]",
      Icon: AlertTriangle,
    };
  }
  return {
    label: "Low Priority",
    className: "border-[#415A77]/55 bg-[#1B2D44] text-[#DCE6F2]",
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
        className: "border-[#C97B7B]/48 bg-[#2A1C24] text-[#F6DDDD]",
      };
    case "resolved":
      return {
        label: "Resolved",
        className: "border-[#778D7A]/48 bg-[#162829] text-[#E3ECE4]",
      };
    case "dismissed":
      return {
        label: "Dismissed",
        className: "border-[#415A77]/42 bg-[#1B263B] text-[#8FA2B6]",
      };
    case "superseded":
      return {
        label: "Superseded",
        className: "border-[#D4B483]/45 bg-[#282520] text-[#F4ECD8]",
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
      <div className="flex items-center gap-2 rounded-xl border border-[#415A77]/38 bg-[#1B263B]/88 p-6 text-xs text-[#C4CAD4]">
        <Loader2 className="h-4 w-4 animate-spin text-[#D4C4A8]" aria-hidden="true" />
        Checking client statements for contradictions...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-[#C97B7B]/48 bg-[#2A1C24] p-3 text-xs text-[#F6DDDD]"
        >
          {errorMessage}
        </div>
      )}

      {conflictDetectionStatus === "partial" && (
        <div
          role="status"
          className="rounded-lg border border-[#D4B483]/45 bg-[#282520] p-3 text-xs text-[#F4F1DE]"
        >
          <span className="font-semibold text-[#D4B483]">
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
                  ? "border-[#D4C4A8] bg-[#23324D] text-[#F4F1DE]"
                  : "border-[#415A77]/38 bg-[#1B263B]/88 text-[#C4CAD4] hover:text-[#F4F1DE]"
              }`}
            >
              {btn.label}
            </button>
          );
        })}
      </div>

      {contradictions.length === 0 ? (
        <div className="rounded-xl border border-[#415A77]/38 bg-[#1B263B]/88 p-5 text-xs text-[#C4CAD4]">
          <div className="flex items-center gap-2 font-semibold text-[#9DB3A0]">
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
        <p className="rounded-lg border border-[#415A77]/38 bg-[#1B263B]/88 p-4 text-xs text-[#C4CAD4]">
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
                    ? "border-[#C97B7B] bg-[#2A1C24]/90"
                    : isOpen
                      ? "border-[#415A77]/42 bg-[#1B263B]/88"
                      : "border-[#415A77]/34 bg-[#0D1B2A]/90"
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
                      <span className="rounded-md border border-[#415A77]/38 bg-[#0D1B2A]/90 px-2 py-0.5 text-[11px] text-[#C4CAD4]">
                        {formatSubtypeLabel(conflict)}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${statusMeta.className}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#415A77]/38 bg-[#0D1B2A]/90 px-2 py-0.5 text-[10px] text-[#8FA2B6]">
                        <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                        {formatDetectionMethodLabel(conflict.detectionMethod)}
                      </span>
                    </div>

                    <h3 className="text-sm font-semibold text-[#F4F1DE] break-words">
                      {conflict.title}
                    </h3>
                  </div>
                </div>

                {/* Statement A & Statement B Evidence Cards */}
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {statementA && (
                    <div className="flex flex-col justify-between rounded-lg border border-[#D4B483]/40 bg-[#0D1B2A]/92 p-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="inline-flex items-center rounded border border-[#D4B483]/45 bg-[#282520] px-1.5 py-0.5 text-[10px] font-semibold text-[#F4ECD8]">
                            Statement A —{" "}
                            {statementA.sourceType === "clarification_answer"
                              ? statementA.sourceLabel
                              : statementA.sourceSequence
                                ? `Msg #${statementA.sourceSequence} (${statementA.sourceLabel})`
                                : statementA.sourceLabel}
                          </span>
                          {typeof statementA.evidenceStart === "number" &&
                            typeof statementA.evidenceEnd === "number" && (
                              <span className="font-mono text-[10px] text-[#8FA2B6]">
                                {statementA.evidenceStart}–{statementA.evidenceEnd}
                              </span>
                            )}
                        </div>
                        <p className="text-xs leading-relaxed break-words text-[#F4F1DE]">
                          &ldquo;{statementA.evidenceQuote}&rdquo;
                        </p>
                      </div>
                      {statementA.sourceType === "client_message" && (
                        <button
                          type="button"
                          onClick={() =>
                            onHighlightConflictSide(conflict.id, statementA)
                          }
                          className="mt-2 inline-flex min-h-[30px] items-center gap-1 self-start rounded border border-[#D4B483]/45 bg-[#282520] px-2 py-1 text-[11px] font-medium text-[#F4ECD8] hover:bg-[#D4B483]/20"
                        >
                          <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                          Highlight Statement A
                        </button>
                      )}
                    </div>
                  )}

                  {statementB && (
                    <div className="flex flex-col justify-between rounded-lg border border-[#C97B7B]/40 bg-[#0D1B2A]/92 p-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="inline-flex items-center rounded border border-[#C97B7B]/45 bg-[#2A1C24] px-1.5 py-0.5 text-[10px] font-semibold text-[#F6DDDD]">
                            Statement B —{" "}
                            {statementB.sourceType === "clarification_answer"
                              ? statementB.sourceLabel
                              : statementB.sourceSequence
                                ? `Msg #${statementB.sourceSequence} (${statementB.sourceLabel})`
                                : statementB.sourceLabel}
                          </span>
                          {typeof statementB.evidenceStart === "number" &&
                            typeof statementB.evidenceEnd === "number" && (
                              <span className="font-mono text-[10px] text-[#8FA2B6]">
                                {statementB.evidenceStart}–{statementB.evidenceEnd}
                              </span>
                            )}
                        </div>
                        <p className="text-xs leading-relaxed break-words text-[#F4F1DE]">
                          &ldquo;{statementB.evidenceQuote}&rdquo;
                        </p>
                      </div>
                      {statementB.sourceType === "client_message" && (
                        <button
                          type="button"
                          onClick={() =>
                            onHighlightConflictSide(conflict.id, statementB)
                          }
                          className="mt-2 inline-flex min-h-[30px] items-center gap-1 self-start rounded border border-[#C97B7B]/45 bg-[#2A1C24] px-2 py-1 text-[11px] font-medium text-[#F6DDDD] hover:bg-[#C97B7B]/20"
                        >
                          <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                          Highlight Statement B
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Plain-English Conflict Explanation & Impact */}
                <div className="mt-3 space-y-1.5 text-xs leading-relaxed text-[#C4CAD4]">
                  <p className="break-words">
                    <strong className="font-medium text-[#F4F1DE]">
                      Why they conflict:
                    </strong>{" "}
                    {conflict.explanation}
                  </p>
                  <p className="break-words">
                    <strong className="font-medium text-[#F4F1DE]">
                      Potential impact:
                    </strong>{" "}
                    {conflict.impactSummary}
                  </p>
                  <p className="break-words text-[11px] text-[#8FA2B6]">
                    <strong className="font-medium text-[#C4CAD4]">
                      Priority note:
                    </strong>{" "}
                    {conflict.severityReason}
                  </p>
                </div>

                {/* Suggested Client Question */}
                <div className="mt-3 rounded-lg border border-[#415A77]/36 bg-[#0D1B2A]/92 p-2.5 text-xs">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#D4C4A8]">
                    <MessageCircleQuestion
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    Suggested Client Question
                  </div>
                  <p className="mt-1 break-words text-[#F4F1DE]">
                    {conflict.suggestedQuestion}
                  </p>
                </div>

                {/* Supporting merged evidence spans preserved during semantic deduplication */}
                {supportingEvidence.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-lg border border-[#415A77]/36 bg-[#0D1B2A]/92 px-3 py-2 text-[11px] text-[#C4CAD4]">
                    <span className="font-medium text-[#F4F1DE]">
                      Additional verified mentions ({supportingEvidence.length}):
                    </span>
                    {supportingEvidence.map((sup, idx) => (
                      <button
                        key={sup.id ?? `${conflict.id}-sup-${idx}`}
                        type="button"
                        onClick={() => onHighlightConflictSide(conflict.id, sup)}
                        disabled={sup.sourceType !== "client_message"}
                        className="inline-flex items-center gap-1 rounded border border-[#415A77]/42 bg-[#1B263B]/88 px-2 py-0.5 text-[11px] text-[#C4CAD4] hover:border-[#D4C4A8]/45 hover:text-[#F4F1DE]"
                      >
                        <MapPin className="h-2.5 w-2.5 text-[#D4C4A8]" aria-hidden="true" />
                        &ldquo;{sup.evidenceQuote.slice(0, 60)}
                        {sup.evidenceQuote.length > 60 ? "…" : ""}&rdquo;
                      </button>
                    ))}
                  </div>
                )}

                {/* Linked pending client question indicator */}
                {conflict.linkedQuestionId && isOpen && approvedAnswers.length === 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#415A77]/55 bg-[#1B2D44]/85 px-3 py-2 text-xs text-[#DCE6F2]">
                    <span>
                      Clarification question added to Client Questions. Conflict
                      remains open until you approve the final resolution.
                    </span>
                    {onJumpToQuestions && (
                      <button
                        type="button"
                        onClick={onJumpToQuestions}
                        className="shrink-0 font-semibold text-[#D4C4A8] underline underline-offset-2 hover:text-[#F4F1DE]"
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
                    className="mt-2.5 space-y-2 rounded-lg border border-[#415A77]/55 bg-[#1B2D44]/85 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#DCE6F2]">
                        <UserCheck className="h-3.5 w-3.5 text-[#89A4C2]" aria-hidden="true" />
                        Approved Client Clarification Available (Human Confirmation Still Required)
                      </span>
                      {onStartResolution && (
                        <button
                          type="button"
                          onClick={() =>
                            onStartResolution(conflict, "accept_revised")
                          }
                          className="inline-flex min-h-[30px] items-center gap-1.5 rounded-md bg-[#D4C4A8] px-3 py-1 text-[11px] font-semibold text-[#0D1B2A] hover:bg-[#E2D5BE]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Use Approved Client Answer
                        </button>
                      )}
                    </div>
                    <p className="break-words text-[#F4F1DE]">
                      &ldquo;{approvedAnswers[0]!.answerText}&rdquo;
                    </p>
                  </div>
                )}

                {/* Actions (Open) OR Resolution History (Resolved / Dismissed / Superseded) */}
                {isOpen && onStartResolution ? (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-[#415A77]/36 pt-3">
                    <button
                      type="button"
                      onClick={() => onStartResolution(conflict, "accept_earlier")}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#778D7A]/48 bg-[#162829] px-2.5 py-1.5 text-xs font-medium text-[#E3ECE4] transition-colors hover:bg-[#1E3637]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#9DB3A0]" aria-hidden="true" />
                      Accept Original (A)
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartResolution(conflict, "accept_later")}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#778D7A]/48 bg-[#162829] px-2.5 py-1.5 text-xs font-medium text-[#E3ECE4] transition-colors hover:bg-[#1E3637]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#9DB3A0]" aria-hidden="true" />
                      Accept Updated (B)
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartResolution(conflict, "manual_clarified")}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#415A77]/42 bg-[#0D1B2A]/90 px-2.5 py-1.5 text-xs font-medium text-[#F4F1DE] transition-colors hover:border-[#D4C4A8]/60"
                    >
                      <UserCheck className="h-3.5 w-3.5 shrink-0 text-[#D4C4A8]" aria-hidden="true" />
                      Enter Custom Resolution
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onStartResolution(conflict, "request_clarification")
                      }
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#415A77]/55 bg-[#1B2D44] px-2.5 py-1.5 text-xs font-medium text-[#DCE6F2] transition-colors hover:bg-[#233852]"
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
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#415A77]/42 bg-[#0D1B2A]/90 px-2.5 py-1.5 text-xs font-medium text-[#C4CAD4] transition-colors hover:border-[#C97B7B]/50 hover:text-[#F6DDDD]"
                    >
                      <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Dismiss Conflict
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 rounded-lg border border-[#415A77]/36 bg-[#1B263B]/88 p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#F4F1DE]">
                        <History className="h-3.5 w-3.5 text-[#9DB3A0]" aria-hidden="true" />
                        {formatActionLabel(conflict.resolutionAction)}
                      </span>
                      {conflict.resolvedAt && (
                        <span className="text-[11px] text-[#8FA2B6]">
                          Recorded {formatUtcDateLabel(conflict.resolvedAt)}
                        </span>
                      )}
                    </div>
                    {typeof conflict.resolutionValue?.finalRequirementText ===
                      "string" && (
                      <p className="mt-1.5 rounded-md border border-[#778D7A]/40 bg-[#162829] px-2.5 py-1.5 break-words text-[#E3ECE4]">
                        <strong className="text-[#9DB3A0]">Agreed requirement:</strong>{" "}
                        {conflict.resolutionValue.finalRequirementText}
                      </p>
                    )}
                    {conflict.resolutionExplanation &&
                      conflict.resolutionExplanation !==
                        conflict.resolutionValue?.finalRequirementText && (
                        <p className="mt-1.5 break-words text-[#C4CAD4]">
                          <strong className="text-[#F4F1DE]">Decision rationale:</strong>{" "}
                          {conflict.resolutionExplanation}
                        </p>
                      )}
                    <div className="mt-2 flex items-center gap-2 text-[11px] text-[#8FA2B6]">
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

"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileDiff,
  Inbox,
  Loader2,
  Quote,
  RefreshCw,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import { formatUtcDateLabel } from "@/lib/formatters/date";
import {
  generateClarificationProposalsViaApi,
  getClarificationSessionDetailViaApi,
  reviewClarificationProposalsViaApi,
} from "@/lib/workspace/clarification-api";
import type {
  ClarificationAnswerStatus,
  ClarificationSessionDetailDto,
  ProposalTargetType,
  RequirementChangeProposalRecord,
} from "@/types/clarification";

interface ClarificationSessionInboxProps {
  projectId: string;
  sessionId: string;
  clientLabel: string | null;
  onProposalsApplied: (
    appliedProposals: RequirementChangeProposalRecord[]
  ) => Promise<void>;
  onClose: () => void;
}

const ANSWER_STATUS_STYLE: Record<
  ClarificationAnswerStatus,
  { label: string; className: string }
> = {
  answered: {
    label: "Answered",
    className: "border-[#778D7A]/48 bg-[#162829] text-[#E3ECE4]",
  },
  needs_discussion: {
    label: "Needs Discussion",
    className: "border-[#D4B483]/45 bg-[#D4B483]/15 text-[#D4B483]",
  },
  not_applicable: {
    label: "Not Applicable",
    className: "border-[#8FA2B6]/45 bg-[#8FA2B6]/15 text-[#C4CAD4]",
  },
};

const BRIEF_FIELD_LABELS: Record<string, string> = {
  projectOverview: "Project Overview",
  objective: "Project Objective",
  confirmedScope: "Confirmed Scope",
  functionalRequirements: "Functional Requirements",
  designRequirements: "Design Preferences",
  timeline: "Timeline & Milestones",
  contentOwnership: "Content Ownership",
  responsibilities: "Responsibilities",
  constraintsAndExclusions: "Constraints & Exclusions",
  acceptanceCriteria: "Acceptance Criteria",
  openDecisions: "Open Decisions",
};

const TARGET_TYPE_LABEL: Record<ProposalTargetType, string> = {
  requirement: "Requirement Update",
  brief_field: "Project Brief Field",
  deliverable: "New Deliverable",
};

function formatProposalValue(value: unknown): string {
  if (value === null || value === undefined) return "To be confirmed";
  if (typeof value === "string") {
    return value.trim() || "To be confirmed";
  }
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(" • ") : "None specified";
  }
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if ("value" in obj) return formatProposalValue(obj.value);
    if ("title" in obj) {
      const title = typeof obj.title === "string" ? obj.title : "";
      const desc = typeof obj.description === "string" ? obj.description : "";
      const status = typeof obj.status === "string" ? obj.status : "";
      const parts = [
        status ? `[${status.toUpperCase()}]` : "",
        title,
        desc ? `— ${desc}` : "",
      ].filter(Boolean);
      return parts.join(" ");
    }
    if (obj.exists === false) return "Not yet in deliverables";
  }
  return String(value);
}

export function ClarificationSessionInbox({
  projectId,
  sessionId,
  clientLabel,
  onProposalsApplied,
  onClose,
}: ClarificationSessionInboxProps) {
  const [detail, setDetail] = useState<ClarificationSessionDetailDto | null>(
    null
  );
  const [loadedSessionId, setLoadedSessionId] = useState<string | null>(null);
  const [isRefreshingDetail, setIsRefreshingDetail] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isReviewing, setIsReviewing] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccessNotice, setReviewSuccessNotice] = useState<string | null>(
    null
  );

  const isLoading =
    isRefreshingDetail || (loadedSessionId !== sessionId && !loadError);

  const loadDetail = useCallback(async () => {
    setIsRefreshingDetail(true);
    setLoadError(null);
    const res = await getClarificationSessionDetailViaApi(projectId, sessionId);
    setLoadedSessionId(sessionId);
    if (!res.ok) {
      setLoadError(res.message);
      setIsRefreshingDetail(false);
      return;
    }
    setDetail(res.detail);
    setSelectedIds((prev) =>
      prev.filter((id) =>
        res.detail.proposals.some(
          (p) => p.id === id && p.reviewStatus === "pending"
        )
      )
    );
    setIsRefreshingDetail(false);
  }, [projectId, sessionId]);

  useEffect(() => {
    let cancelled = false;
    async function fetchInitialDetail() {
      const res = await getClarificationSessionDetailViaApi(
        projectId,
        sessionId
      );
      if (cancelled) return;
      setLoadedSessionId(sessionId);
      if (!res.ok) {
        setLoadError(res.message);
        return;
      }
      setLoadError(null);
      setDetail(res.detail);
      setSelectedIds((prev) =>
        prev.filter((id) =>
          res.detail.proposals.some(
            (p) => p.id === id && p.reviewStatus === "pending"
          )
        )
      );
    }
    void fetchInitialDetail();
    return () => {
      cancelled = true;
    };
  }, [projectId, sessionId]);

  async function handleGenerateProposals(regenerate: boolean) {
    if (isGenerating) return;
    setIsGenerating(true);
    setGenerateError(null);
    setReviewError(null);
    setReviewSuccessNotice(null);

    const res = await generateClarificationProposalsViaApi(
      projectId,
      sessionId,
      regenerate
    );
    if (!res.ok) {
      setGenerateError(res.message);
      setIsGenerating(false);
      return;
    }

    const safeWarnings = Array.isArray(res.data.warnings)
      ? res.data.warnings
      : [];
    const safeProposals = Array.isArray(res.data.proposals)
      ? res.data.proposals
      : [];
    setWarnings(safeWarnings);
    setDetail((prev) =>
      prev ? { ...prev, proposals: safeProposals } : prev
    );
    setSelectedIds(
      safeProposals
        .filter((p) => p.reviewStatus === "pending")
        .map((p) => p.id)
    );
    setIsGenerating(false);
  }

  async function handleReviewProposals(
    proposalIds: string[],
    decision: "approved" | "rejected"
  ) {
    if (isReviewing || proposalIds.length === 0) return;
    setIsReviewing(true);
    setReviewError(null);
    setReviewSuccessNotice(null);

    const targetProposals =
      detail?.proposals.filter((p) => proposalIds.includes(p.id)) ?? [];

    const res = await reviewClarificationProposalsViaApi(
      projectId,
      sessionId,
      proposalIds,
      decision
    );

    if (!res.ok) {
      setReviewError(res.message);
      if (res.status === 409) {
        await loadDetail();
      }
      setIsReviewing(false);
      return;
    }

    setDetail((prev) =>
      prev ? { ...prev, proposals: res.data.proposals } : prev
    );
    setSelectedIds((prev) => prev.filter((id) => !proposalIds.includes(id)));

    if (decision === "approved") {
      await onProposalsApplied(targetProposals);
      setReviewSuccessNotice(
        `Applied ${res.data.reviewedCount} approved update(s) to project scope (revision ${res.data.newScopeRevision}).`
      );
    } else {
      setReviewSuccessNotice(
        `Rejected ${res.data.reviewedCount} proposal(s). Original requirements remain unchanged.`
      );
    }

    setIsReviewing(false);
  }

  const proposals = detail?.proposals ?? [];
  const pendingProposals = proposals.filter((p) => p.reviewStatus === "pending");
  const reviewedProposals = proposals.filter(
    (p) => p.reviewStatus !== "pending"
  );
  const questions = detail?.questions ?? [];
  const hasDirectAnsweredReply = questions.some(
    (q) =>
      q.answer?.answerStatus === "answered" &&
      Boolean(q.answer.answerText && q.answer.answerText.trim().length > 0)
  );

  function toggleSelection(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleSelectAllPending() {
    if (selectedIds.length === pendingProposals.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(pendingProposals.map((p) => p.id));
    }
  }

  return (
    <div
      data-testid="clarification-session-inbox"
      className="space-y-4 rounded-xl border border-[#415A77]/50 bg-[#1B263B] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#415A77] pb-3">
        <div className="flex items-center gap-2">
          <Inbox className="h-4 w-4 text-[#89A4C2]" aria-hidden="true" />
          <div>
            <h4 className="text-sm font-semibold text-[#F4F1DE]">
              Clarification Inbox — {clientLabel || "Client Session"}
            </h4>
            <p className="text-[11px] text-[#C4CAD4]">
              Review received answers, analyze suggested updates, and approve
              changes before they modify your project scope.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#415A77] bg-[#1B263B] px-2.5 py-1 text-[11px] font-medium text-[#C4CAD4] hover:text-[#F4F1DE]"
        >
          <X className="h-3 w-3" aria-hidden="true" />
          Close Inbox
        </button>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 rounded-lg border border-[#415A77] bg-[#1B263B] p-3 text-xs text-[#C4CAD4]">
          <Loader2
            className="h-4 w-4 animate-spin text-[#D4C4A8]"
            aria-hidden="true"
          />
          Loading submitted clarification answers...
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#C97B7B]/45 bg-[#C97B7B]/10 p-3 text-xs text-[#C97B7B]"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadDetail()}
            className="rounded border border-[#C97B7B]/50 px-2.5 py-1 text-[11px] font-semibold text-[#F4F1DE]"
          >
            Retry
          </button>
        </div>
      ) : detail ? (
        <>
          <div className="space-y-2.5">
            <h5 className="text-xs font-semibold text-[#C4CAD4]">
              Client Responses ({questions.length})
            </h5>
            <ul className="space-y-2">
              {questions.map((q) => {
                const ans = q.answer;
                const statusMeta = ans
                  ? ANSWER_STATUS_STYLE[ans.answerStatus]
                  : null;
                return (
                  <li
                    key={q.id}
                    className="space-y-2 rounded-lg border border-[#415A77] bg-[#1B263B] p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-medium text-[#F4F1DE]">
                        {q.questionText}
                      </p>
                      {statusMeta ? (
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      ) : (
                        <span className="rounded-md border border-[#415A77] px-2 py-0.5 text-[11px] text-[#8FA2B6]">
                          Skipped (Optional)
                        </span>
                      )}
                    </div>

                    {ans?.answerText && (
                      <div className="rounded-md border border-[#415A77] bg-[#0D1B2A] px-3 py-2 text-xs leading-relaxed text-[#F4F1DE] break-words">
                        {ans.answerText}
                      </div>
                    )}

                    {ans?.submittedAt && (
                      <p className="text-[11px] text-[#8FA2B6]">
                        Submitted {formatUtcDateLabel(ans.submittedAt)}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="space-y-3 border-t border-[#415A77] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h5 className="text-xs font-semibold text-[#F4F1DE]">
                  AI Reclassification &amp; Update Proposals
                </h5>
                <p className="text-[11px] text-[#8FA2B6]">
                  Human approval is required before any update modifies
                  confirmed requirements, brief fields, or deliverables.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {pendingProposals.length === 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      void handleGenerateProposals(proposals.length > 0)
                    }
                    disabled={isGenerating || !hasDirectAnsweredReply}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#D4C4A8] px-3.5 py-1.5 text-xs font-semibold text-[#0D1B2A] hover:bg-[#E2D5BE] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                        Analyzing Answers...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        Analyze Answers &amp; Propose Updates
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleGenerateProposals(true)}
                    disabled={isGenerating || isReviewing}
                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#415A77] bg-[#1B263B] px-3 py-1 text-xs font-medium text-[#C4CAD4] hover:text-[#F4F1DE] disabled:opacity-45"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${isGenerating ? "animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                    Regenerate Proposals
                  </button>
                )}
              </div>
            </div>

            {!hasDirectAnsweredReply && (
              <p className="rounded-lg border border-[#D4B483]/35 bg-[#D4B483]/10 px-3 py-2 text-xs text-[#D4B483]">
                All client responses in this session were marked Needs
                Discussion or Not Applicable. Unclear and Missing items remain
                unresolved until clarified.
              </p>
            )}

            {generateError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#C97B7B]/45 bg-[#C97B7B]/10 px-3 py-2 text-xs text-[#C97B7B]"
              >
                <span className="flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {generateError}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void handleGenerateProposals(proposals.length > 0)
                  }
                  className="rounded border border-[#C97B7B]/50 px-2.5 py-1 text-[11px] font-semibold text-[#F4F1DE]"
                >
                  Retry
                </button>
              </div>
            )}

            {warnings.length > 0 && (
              <div className="space-y-1 rounded-lg border border-[#D4B483]/40 bg-[#D4B483]/10 p-3 text-xs text-[#D4B483]">
                {warnings.map((w, idx) => (
                  <p key={idx}>{w}</p>
                ))}
              </div>
            )}

            {reviewError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#C97B7B]/45 bg-[#C97B7B]/10 px-3 py-2 text-xs text-[#C97B7B]"
              >
                <span>{reviewError}</span>
                <button
                  type="button"
                  onClick={() => void loadDetail()}
                  className="rounded border border-[#C97B7B]/50 px-2.5 py-1 text-[11px] font-semibold text-[#F4F1DE]"
                >
                  Reload Proposals
                </button>
              </div>
            )}

            {reviewSuccessNotice && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-lg border border-[#778D7A]/48 bg-[#162829] px-3 py-2 text-xs text-[#E3ECE4]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#9DB3A0]" aria-hidden="true" />
                <span>{reviewSuccessNotice}</span>
              </div>
            )}

            {pendingProposals.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#415A77] bg-[#1B263B] px-3 py-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#F4F1DE]">
                    <input
                      type="checkbox"
                      checked={
                        selectedIds.length > 0 &&
                        selectedIds.length === pendingProposals.length
                      }
                      onChange={toggleSelectAllPending}
                      className="h-3.5 w-3.5 rounded border-[#415A77] accent-[#D4C4A8]"
                    />
                    Pending Review ({pendingProposals.length})
                  </label>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void handleReviewProposals(selectedIds, "approved")
                      }
                      disabled={isReviewing || selectedIds.length === 0}
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-md bg-[#D4C4A8] px-3 py-1 text-[11px] font-semibold text-[#0D1B2A] hover:bg-[#E2D5BE] disabled:opacity-45"
                    >
                      {isReviewing ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Check className="h-3 w-3" />
                      )}
                      Approve Selected ({selectedIds.length})
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleReviewProposals(selectedIds, "rejected")
                      }
                      disabled={isReviewing || selectedIds.length === 0}
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#C97B7B]/45 bg-[#C97B7B]/10 px-3 py-1 text-[11px] font-semibold text-[#C97B7B] hover:bg-[#C97B7B]/20 disabled:opacity-45"
                    >
                      <XCircle className="h-3 w-3" />
                      Reject Selected ({selectedIds.length})
                    </button>
                  </div>
                </div>

                <ul className="space-y-2.5">
                  {pendingProposals.map((proposal) => {
                    const isChecked = selectedIds.includes(proposal.id);
                    const targetLabel =
                      proposal.targetType === "brief_field"
                        ? (BRIEF_FIELD_LABELS[proposal.targetIdentifier] ??
                          proposal.targetIdentifier)
                        : proposal.targetIdentifier;

                    return (
                      <li
                        key={proposal.id}
                        data-testid={`pending-proposal-${proposal.targetType}`}
                        className="space-y-2.5 rounded-xl border border-[#415A77] bg-[#1B263B] p-3.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <label className="flex cursor-pointer items-start gap-2.5">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleSelection(proposal.id)}
                              className="mt-0.5 h-3.5 w-3.5 rounded border-[#415A77] accent-[#D4C4A8]"
                            />
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 rounded border border-[#D4C4A8]/40 bg-[#D4C4A8]/10 px-2 py-0.5 text-[11px] font-semibold text-[#D4C4A8]">
                                  <FileDiff
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  {TARGET_TYPE_LABEL[proposal.targetType]}
                                </span>
                                <span className="text-xs font-semibold text-[#F4F1DE]">
                                  {targetLabel}
                                </span>
                              </div>
                            </div>
                          </label>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                void handleReviewProposals(
                                  [proposal.id],
                                  "approved"
                                )
                              }
                              disabled={isReviewing}
                              className="inline-flex min-h-[28px] items-center gap-1 rounded-md bg-[#D4C4A8] px-2.5 py-1 text-[11px] font-semibold text-[#0D1B2A] hover:bg-[#E2D5BE] disabled:opacity-45"
                            >
                              <Check className="h-3 w-3" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleReviewProposals(
                                  [proposal.id],
                                  "rejected"
                                )
                              }
                              disabled={isReviewing}
                              className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-[#C97B7B]/45 bg-[#C97B7B]/10 px-2.5 py-1 text-[11px] font-semibold text-[#C97B7B] hover:bg-[#C97B7B]/20 disabled:opacity-45"
                            >
                              <XCircle className="h-3 w-3" />
                              Reject
                            </button>
                          </div>
                        </div>

                        <div className="grid gap-2 sm:grid-cols-2">
                          <div className="rounded-lg border border-[#415A77] bg-[#1B263B] p-2.5">
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8FA2B6]">
                              Before
                            </p>
                            <p className="mt-1 text-xs text-[#C4CAD4] break-words">
                              {formatProposalValue(proposal.previousValue)}
                            </p>
                          </div>
                          <div className="rounded-lg border border-[#D4C4A8]/35 bg-[#162829]/15 p-2.5">
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#D4C4A8]">
                              Proposed After
                            </p>
                            <p className="mt-1 text-xs text-[#F4F1DE] break-words">
                              {formatProposalValue(proposal.proposedValue)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2 rounded-lg border border-[#415A77] bg-[#0D1B2A] px-3 py-2 text-xs text-[#C4CAD4]">
                          <Quote
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4C4A8]"
                            aria-hidden="true"
                          />
                          <div className="space-y-1">
                            <p className="text-[#F4F1DE] break-words">
                              &ldquo;{proposal.evidenceProvenance.evidenceQuote}
                              &rdquo;
                            </p>
                            <p className="text-[11px] text-[#8FA2B6]">
                              {proposal.explanation}
                            </p>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {reviewedProposals.length > 0 && (
              <div className="space-y-2 pt-2">
                <h6 className="text-[11px] font-semibold uppercase tracking-wide text-[#8FA2B6]">
                  Reviewed History ({reviewedProposals.length})
                </h6>
                <ul className="space-y-1.5">
                  {reviewedProposals.map((proposal) => (
                    <li
                      key={proposal.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#415A77] bg-[#1B263B] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <span className="font-medium text-[#F4F1DE]">
                          {TARGET_TYPE_LABEL[proposal.targetType]}:{" "}
                          {proposal.targetType === "brief_field"
                            ? (BRIEF_FIELD_LABELS[proposal.targetIdentifier] ??
                              proposal.targetIdentifier)
                            : proposal.targetIdentifier}
                        </span>
                        <p className="truncate text-[11px] text-[#8FA2B6]">
                          {proposal.explanation}
                        </p>
                      </div>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize ${
                          proposal.reviewStatus === "approved"
                            ? "border-[#778D7A]/48 bg-[#162829] text-[#E3ECE4]"
                            : "border-[#C97B7B]/40 bg-[#C97B7B]/15 text-[#C97B7B]"
                        }`}
                      >
                        {proposal.reviewStatus}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}

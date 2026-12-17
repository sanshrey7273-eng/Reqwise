"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MessageCircleQuestion,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import {
  buildConflictResolutionPreview,
  buildContextualConflictQuestion,
  doesResolutionContradictClarification,
  findApprovedClarificationsForConflict,
  type ConflictResolutionPreview,
  type ResolvableConflictAction,
} from "@/lib/workspace/conflict-resolution";
import type { PendingResolutionActionKind } from "@/components/workspace/conflicts-panel";
import type { ClarificationPriority } from "@/types/analysis";
import type { WorkspaceContradictionItem } from "@/types/contradiction";
import type { WorkspaceAnalysisSession } from "@/types/workspace";

interface ConflictResolutionDialogProps {
  conflict: WorkspaceContradictionItem;
  actionKind: PendingResolutionActionKind;
  session: WorkspaceAnalysisSession;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  onConfirmResolution: (preview: ConflictResolutionPreview) => Promise<void> | void;
  onConfirmAskClient: (payload: {
    conflict: WorkspaceContradictionItem;
    question: string;
    priority: ClarificationPriority;
    reason: string;
  }) => Promise<void> | void;
  onSwitchAction?: (nextAction: PendingResolutionActionKind) => void;
  onCancel: () => void;
}

export function ConflictResolutionDialog({
  conflict,
  actionKind,
  session,
  isSubmitting = false,
  errorMessage = null,
  onConfirmResolution,
  onConfirmAskClient,
  onSwitchAction,
  onCancel,
}: ConflictResolutionDialogProps) {
  const defaultQuestion = useMemo(
    () => buildContextualConflictQuestion(conflict),
    [conflict]
  );

  const approvedClarifications = useMemo(
    () => findApprovedClarificationsForConflict(conflict, session),
    [conflict, session]
  );
  const primaryClarification = approvedClarifications[0] ?? null;

  const [customText, setCustomText] = useState(
    actionKind === "accept_revised" && primaryClarification
      ? primaryClarification.answerText
      : ""
  );
  const [reasonText, setReasonText] = useState("");
  const [questionDraft, setQuestionDraft] = useState(defaultQuestion.question);
  const [questionPriority, setQuestionPriority] = useState<ClarificationPriority>(
    defaultQuestion.priority
  );
  const [localError, setLocalError] = useState<string | null>(null);

  const isAskClient = actionKind === "request_clarification";
  const isDismiss = actionKind === "dismiss_false_positive";
  const isCustom = actionKind === "manual_clarified";
  const isAcceptRevised = actionKind === "accept_revised";

  const preview: ConflictResolutionPreview | null = useMemo(() => {
    if (isAskClient) return null;
    return buildConflictResolutionPreview({
      conflict,
      action: actionKind as ResolvableConflictAction,
      customRequirementText: customText,
      resolutionExplanation: reasonText,
      session,
    });
  }, [isAskClient, conflict, actionKind, customText, reasonText, session]);

  const clarificationContradictionWarning = useMemo(() => {
    if (!preview || !primaryClarification || isDismiss || isAskClient) return null;
    return doesResolutionContradictClarification(
      preview.proposedFinalRequirementText,
      primaryClarification.answerText,
      conflict
    );
  }, [preview, primaryClarification, isDismiss, isAskClient, conflict]);

  async function handleConfirm() {
    setLocalError(null);
    if (isAskClient) {
      if (questionDraft.trim().length < 5) {
        setLocalError("Please enter a clear question for the client (at least 5 characters).");
        return;
      }
      await onConfirmAskClient({
        conflict,
        question: questionDraft.trim(),
        priority: questionPriority,
        reason: defaultQuestion.reason,
      });
      return;
    }

    if ((isCustom || isAcceptRevised) && customText.trim().length < 3) {
      setLocalError("Please enter or select the agreed resolution before confirming.");
      return;
    }

    if (isDismiss && reasonText.trim().length < 5) {
      setLocalError("Please record why this conflict is being dismissed as a false positive.");
      return;
    }

    if (preview) {
      await onConfirmResolution(preview);
    }
  }

  const heading = isAskClient
    ? "Ask Client for Clarification"
    : isDismiss
      ? "Dismiss False Positive Conflict"
      : isAcceptRevised
        ? "Confirm Approved Client Clarification Answer"
        : actionKind === "accept_earlier"
          ? "Confirm Accepting Statement A (Original)"
          : actionKind === "accept_later"
            ? "Confirm Accepting Statement B (Updated)"
            : "Enter Custom Engineer Resolution";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="conflict-resolution-dialog-title"
      className="rounded-xl border border-[#36E6A0]/50 bg-[#070B09]/92 p-4 shadow-xl sm:p-5"
    >
      <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#36E6A0]">
            Human Review Required
          </p>
          <h3
            id="conflict-resolution-dialog-title"
            className="mt-0.5 text-sm font-semibold text-[#F1F5F2] sm:text-base"
          >
            {heading}
          </h3>
          <p className="mt-0.5 text-xs text-[#9AA69F]">{conflict.title}</p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          aria-label="Cancel conflict resolution"
          className="rounded-lg border border-white/[0.08] bg-[#0B110E]/88 p-1.5 text-[#9AA69F] hover:text-white disabled:opacity-50"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-4 space-y-4 text-xs">
        {(localError || errorMessage) && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-[#EF6464]/45 bg-[#EF6464]/10 p-3 text-[#EF6464]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{localError || errorMessage}</span>
          </div>
        )}

        {primaryClarification && !isAskClient && (
          <div
            data-testid="dialog-approved-clarification"
            className="space-y-2 rounded-lg border border-sky-400/40 bg-sky-400/10 p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-200">
                <UserCheck className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                Approved Client Clarification Response
              </span>
              {!isAcceptRevised && !isDismiss && (
                <button
                  type="button"
                  onClick={() => {
                    if (isCustom) {
                      setCustomText(primaryClarification.answerText);
                    } else if (onSwitchAction) {
                      setCustomText(primaryClarification.answerText);
                      onSwitchAction("accept_revised");
                    }
                  }}
                  className="rounded border border-sky-300/45 bg-[#070B09]/92 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-400/20"
                >
                  {isCustom
                    ? "Insert Approved Answer"
                    : "Use Approved Client Answer Instead"}
                </button>
              )}
            </div>
            <p className="text-[11px] text-[#9AA69F]">
              Question: {primaryClarification.questionText}
            </p>
            <p className="break-words text-xs font-medium text-[#F1F5F2]">
              &ldquo;{primaryClarification.answerText}&rdquo;
            </p>
          </div>
        )}

        {clarificationContradictionWarning && (
          <div
            role="alert"
            data-testid="clarification-contradiction-warning"
            className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-[#F5B942]/55 bg-[#F5B942]/15 p-3 text-[#F5B942]"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">
                  Contradicts Approved Client Clarification
                </p>
                <p className="mt-0.5 text-[11px] text-[#F1F5F2]">
                  {clarificationContradictionWarning}
                </p>
              </div>
            </div>
            {onSwitchAction && primaryClarification && (
              <button
                type="button"
                onClick={() => {
                  setCustomText(primaryClarification.answerText);
                  onSwitchAction("accept_revised");
                }}
                className="shrink-0 rounded-md bg-[#F5B942] px-2.5 py-1 text-[11px] font-semibold text-[#080909] hover:bg-[#e5aa35]"
              >
                Switch to Approved Answer
              </button>
            )}
          </div>
        )}

        {isAskClient ? (
          <div className="space-y-3">
            <p className="text-[#9AA69F]">
              Review or adjust the contextual question below before adding it to
              Client Questions. The conflict will stay open until the client responds
              and you approve the final resolution.
            </p>
            <div>
              <label
                htmlFor="conflict-ask-question"
                className="block text-[11px] font-medium text-[#F1F5F2]"
              >
                Clarification Question
              </label>
              <textarea
                id="conflict-ask-question"
                rows={3}
                maxLength={320}
                value={questionDraft}
                onChange={(e) => setQuestionDraft(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/[0.08] bg-[#0B110E]/88 p-2.5 text-xs text-[#F1F5F2] focus:border-[#36E6A0] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="conflict-ask-priority"
                className="block text-[11px] font-medium text-[#F1F5F2]"
              >
                Priority
              </label>
              <select
                id="conflict-ask-priority"
                value={questionPriority}
                onChange={(e) =>
                  setQuestionPriority(e.target.value as ClarificationPriority)
                }
                className="mt-1 rounded-lg border border-white/[0.08] bg-[#0B110E]/88 px-3 py-1.5 text-xs text-[#F1F5F2]"
              >
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </select>
            </div>
          </div>
        ) : (
          <>
            {(isCustom || isAcceptRevised) && (
              <div>
                <label
                  htmlFor="custom-resolution-input"
                  className="flex items-center gap-1.5 text-[11px] font-medium text-[#F1F5F2]"
                >
                  <UserCheck className="h-3.5 w-3.5 text-[#36E6A0]" aria-hidden="true" />
                  {isAcceptRevised
                    ? "Agreed Requirement (Pre-filled from Approved Client Clarification)"
                    : "Final Agreed Requirement (Recorded as Human-Provided Decision)"}
                </label>
                <textarea
                  id="custom-resolution-input"
                  rows={2}
                  maxLength={300}
                  placeholder="e.g., Agreed ₹40,000 fixed budget across 6 pages delivered by 18 December 2026."
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/[0.08] bg-[#0B110E]/88 p-2.5 text-xs text-[#F1F5F2] focus:border-[#36E6A0] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="conflict-resolution-reason"
                className="block text-[11px] font-medium text-[#F1F5F2]"
              >
                {isDismiss
                  ? "Dismissal Reason (Required)"
                  : "Decision Rationale / Notes (Optional)"}
              </label>
              <input
                id="conflict-resolution-reason"
                type="text"
                maxLength={500}
                placeholder={
                  isDismiss
                    ? "e.g., Refers to separate user roles / compatible stage rather than conflict."
                    : "e.g., Confirmed with stakeholder on call."
                }
                value={reasonText}
                onChange={(e) => setReasonText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/[0.08] bg-[#0B110E]/88 px-3 py-2 text-xs text-[#F1F5F2] focus:border-[#36E6A0] focus:outline-none"
              />
            </div>

            {/* Before & After Preview */}
            {preview && (
              <div
                data-testid="resolution-preview-box"
                className="space-y-3 rounded-lg border border-white/[0.08] bg-[#0B110E]/88 p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#F1F5F2]">
                    Before &amp; After Impact Preview
                  </span>
                  {preview.proposedIsHumanProvided && (
                    <span className="rounded border border-sky-400/40 bg-sky-400/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                      Human-Provided Decision
                    </span>
                  )}
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded border border-white/[0.08] bg-[#070B09]/92 p-2.5">
                    <p className="text-[10px] font-semibold uppercase text-[#9AA69F]">
                      Before (Existing / Conflicting)
                    </p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-[#9AA69F]">
                      {preview.existingRequirementsSummary.map((item) => (
                        <li key={item} className="break-words">
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded border border-[#36E6A0]/35 bg-[#10221A]/15 p-2.5">
                    <p className="text-[10px] font-semibold uppercase text-[#36E6A0]">
                      After (Proposed Final Requirement)
                    </p>
                    <p className="mt-1 break-words font-medium text-[#F1F5F2]">
                      {preview.proposedFinalRequirementText}
                    </p>
                  </div>
                </div>

                {preview.briefChanges.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold text-[#F1F5F2]">
                      Affected Project Brief Fields
                    </p>
                    <ul className="space-y-1.5">
                      {preview.briefChanges.map((change) => (
                        <li
                          key={change.field}
                          className="rounded border border-white/[0.08] bg-[#070B09]/92 p-2 text-[11px]"
                        >
                          <span className="font-semibold text-[#36E6A0]">
                            {change.label}:
                          </span>{" "}
                          <span className="text-[#7D8C84] line-through">
                            {change.before}
                          </span>{" "}
                          <ArrowRight
                            className="mx-1 inline h-3 w-3 text-[#9AA69F]"
                            aria-hidden="true"
                          />{" "}
                          <span className="text-[#F1F5F2]">{change.after}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {preview.deliverableChanges.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold text-[#F1F5F2]">
                      Affected Deliverables
                    </p>
                    <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-[#9AA69F]">
                      {preview.deliverableChanges.map((d, i) => (
                        <li key={`${d.title}-${i}`}>
                          <span className="capitalize text-[#F1F5F2]">
                            {d.action}:
                          </span>{" "}
                          {d.afterTitle ? `${d.title} -> ${d.afterTitle}` : d.title}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {preview.questionChanges.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold text-[#F1F5F2]">
                      Affected Clarification Questions
                    </p>
                    <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-[#9AA69F]">
                      {preview.questionChanges.map((q) => (
                        <li key={q.question}>
                          Remove resolved question: &ldquo;{q.question}&rdquo;
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        <div className="flex flex-wrap justify-end gap-2 border-t border-white/[0.08] pt-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="min-h-[36px] rounded-lg border border-white/[0.08] bg-[#0B110E]/88 px-4 py-1.5 text-xs font-medium text-[#9AA69F] hover:text-white disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={isSubmitting}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#36E6A0] px-4 py-1.5 text-xs font-semibold text-[#080909] hover:bg-[#25D18C] disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Applying...
              </>
            ) : isAskClient ? (
              <>
                <MessageCircleQuestion className="h-3.5 w-3.5" aria-hidden="true" />
                Add to Client Questions
              </>
            ) : isDismiss ? (
              <>
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Confirm Dismissal
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Confirm Resolution
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

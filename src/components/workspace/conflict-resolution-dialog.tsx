"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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

  const dialogRef = useRef<HTMLDivElement>(null);
  const customInputRef = useRef<HTMLTextAreaElement>(null);
  const askInputRef = useRef<HTMLTextAreaElement>(null);
  const reasonInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const target = isAskClient
      ? askInputRef.current
      : isCustom || isAcceptRevised
        ? customInputRef.current
        : reasonInputRef.current ?? dialogRef.current;
    target?.focus();
  }, [isAskClient, isCustom, isAcceptRevised]);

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
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="conflict-resolution-dialog-title"
      className="rounded-xl border border-[#415A77]/50 bg-[#1B263B]/96 p-4 shadow-xl focus:outline-none sm:p-5"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[#415A77]/36 pb-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#D4C4A8]">
            Human Review Required
          </p>
          <h3
            id="conflict-resolution-dialog-title"
            className="mt-0.5 text-sm font-semibold text-[#F4F1DE] sm:text-base"
          >
            {heading}
          </h3>
          <p className="mt-0.5 text-xs text-[#C4CAD4]">{conflict.title}</p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          aria-label="Cancel conflict resolution"
          className="rounded-lg border border-[#415A77]/42 bg-[#0D1B2A]/88 p-1.5 text-[#C4CAD4] hover:text-[#F4F1DE] disabled:opacity-50"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-4 space-y-4 text-xs">
        {(localError || errorMessage) && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-[#C97B7B]/48 bg-[#2A1C24] p-3 text-[#F6DDDD]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C97B7B]" aria-hidden="true" />
            <span>{localError || errorMessage}</span>
          </div>
        )}

        {primaryClarification && !isAskClient && (
          <div
            data-testid="dialog-approved-clarification"
            className="space-y-2 rounded-lg border border-[#415A77]/55 bg-[#1B2D44]/85 p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#DCE6F2]">
                <UserCheck className="h-3.5 w-3.5 text-[#89A4C2]" aria-hidden="true" />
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
                  className="rounded border border-[#89A4C2]/45 bg-[#0D1B2A]/90 px-2.5 py-1 text-[11px] font-semibold text-[#DCE6F2] hover:bg-[#233852]"
                >
                  {isCustom
                    ? "Insert Approved Answer"
                    : "Use Approved Client Answer Instead"}
                </button>
              )}
            </div>
            <p className="text-[11px] text-[#C4CAD4]">
              Question: {primaryClarification.questionText}
            </p>
            <p className="break-words text-xs font-medium text-[#F4F1DE]">
              &ldquo;{primaryClarification.answerText}&rdquo;
            </p>
          </div>
        )}

        {clarificationContradictionWarning && (
          <div
            role="alert"
            data-testid="clarification-contradiction-warning"
            className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-[#D4B483]/55 bg-[#282520] p-3 text-[#F4ECD8]"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D4B483]" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#D4C4A8]">
                  Contradicts Approved Client Clarification
                </p>
                <p className="mt-0.5 text-[11px] text-[#F4F1DE]">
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
                className="shrink-0 rounded-md bg-[#D4C4A8] px-2.5 py-1 text-[11px] font-semibold text-[#0D1B2A] hover:bg-[#E2D5BE]"
              >
                Switch to Approved Answer
              </button>
            )}
          </div>
        )}

        {isAskClient ? (
          <div className="space-y-3">
            <p className="text-[#C4CAD4]">
              Review or adjust the contextual question below before adding it to
              Client Questions. The conflict will stay open until the client responds
              and you approve the final resolution.
            </p>
            <div>
              <label
                htmlFor="conflict-ask-question"
                className="block text-[11px] font-medium text-[#F4F1DE]"
              >
                Clarification Question
              </label>
              <textarea
                ref={askInputRef}
                id="conflict-ask-question"
                rows={3}
                maxLength={320}
                value={questionDraft}
                onChange={(e) => setQuestionDraft(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#415A77]/42 bg-[#091420]/90 p-2.5 text-xs text-[#F4F1DE] focus:border-[#D4C4A8] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="conflict-ask-priority"
                className="block text-[11px] font-medium text-[#F4F1DE]"
              >
                Priority
              </label>
              <select
                id="conflict-ask-priority"
                value={questionPriority}
                onChange={(e) =>
                  setQuestionPriority(e.target.value as ClarificationPriority)
                }
                className="mt-1 rounded-lg border border-[#415A77]/42 bg-[#091420]/90 px-3 py-1.5 text-xs text-[#F4F1DE]"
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
                  className="flex items-center gap-1.5 text-[11px] font-medium text-[#F4F1DE]"
                >
                  <UserCheck className="h-3.5 w-3.5 text-[#D4C4A8]" aria-hidden="true" />
                  {isAcceptRevised
                    ? "Agreed Requirement (Pre-filled from Approved Client Clarification)"
                    : "Final Agreed Requirement (Recorded as Human-Provided Decision)"}
                </label>
                <textarea
                  ref={customInputRef}
                  id="custom-resolution-input"
                  rows={3}
                  maxLength={1000}
                  placeholder="e.g., Agreed ₹40,000 fixed budget across 4 approved pages delivered by 18 December 2026."
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#415A77]/42 bg-[#091420]/90 p-2.5 text-xs text-[#F4F1DE] focus:border-[#D4C4A8] focus:outline-none"
                />
                <div className="mt-1 flex items-center justify-between text-[11px] text-[#8FA2B6]">
                  <span>Full decision text will be preserved without truncation.</span>
                  <span>{customText.length}/1000</span>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="conflict-resolution-reason"
                className="block text-[11px] font-medium text-[#F4F1DE]"
              >
                {isDismiss
                  ? "Dismissal Reason (Required)"
                  : "Decision Rationale / Notes (Optional)"}
              </label>
              <input
                ref={reasonInputRef}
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
                className="mt-1 w-full rounded-lg border border-[#415A77]/42 bg-[#091420]/90 px-3 py-2 text-xs text-[#F4F1DE] focus:border-[#D4C4A8] focus:outline-none"
              />
            </div>

            {/* Before & After Preview */}
            {preview && (
              <div
                data-testid="resolution-preview-box"
                className="space-y-3 rounded-lg border border-[#415A77]/38 bg-[#0D1B2A]/88 p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#F4F1DE]">
                    Before &amp; After Impact Preview
                  </span>
                  {preview.proposedIsHumanProvided && (
                    <span className="rounded border border-[#415A77]/55 bg-[#1B2D44] px-2 py-0.5 text-[10px] font-semibold text-[#DCE6F2]">
                      Human-Provided Decision
                    </span>
                  )}
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded border border-[#415A77]/36 bg-[#1B263B]/90 p-2.5">
                    <p className="text-[10px] font-semibold uppercase text-[#8FA2B6]">
                      Before (Existing / Conflicting)
                    </p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-[#C4CAD4]">
                      {preview.existingRequirementsSummary.map((item) => (
                        <li key={item} className="break-words">
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded border border-[#778D7A]/45 bg-[#162829] p-2.5">
                    <p className="text-[10px] font-semibold uppercase text-[#9DB3A0]">
                      After (Proposed Final Requirement)
                    </p>
                    <p className="mt-1 break-words font-medium text-[#F4F1DE]">
                      {preview.proposedFinalRequirementText}
                    </p>
                  </div>
                </div>

                {preview.briefChanges.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold text-[#F4F1DE]">
                      Affected Project Brief Fields
                    </p>
                    <ul className="space-y-1.5">
                      {preview.briefChanges.map((change) => (
                        <li
                          key={change.field}
                          className="rounded border border-[#415A77]/36 bg-[#1B263B]/90 p-2 text-[11px]"
                        >
                          <span className="font-semibold text-[#D4C4A8]">
                            {change.label}:
                          </span>{" "}
                          <span className="text-[#8FA2B6] line-through">
                            {change.before}
                          </span>{" "}
                          <ArrowRight
                            className="mx-1 inline h-3 w-3 text-[#C4CAD4]"
                            aria-hidden="true"
                          />{" "}
                          <span className="text-[#F4F1DE]">{change.after}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {preview.deliverableChanges.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold text-[#F4F1DE]">
                      Affected Deliverables
                    </p>
                    <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-[#C4CAD4]">
                      {preview.deliverableChanges.map((d, i) => (
                        <li key={`${d.title}-${i}`}>
                          <span className="capitalize text-[#F4F1DE]">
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
                    <p className="text-[11px] font-semibold text-[#F4F1DE]">
                      Affected Clarification Questions
                    </p>
                    <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-[#C4CAD4]">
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

        <div className="flex flex-wrap justify-end gap-2 border-t border-[#415A77]/36 pt-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="min-h-[36px] rounded-lg border border-[#415A77]/42 bg-[#0D1B2A]/88 px-4 py-1.5 text-xs font-medium text-[#C4CAD4] hover:text-[#F4F1DE] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={isSubmitting}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#D4C4A8] px-4 py-1.5 text-xs font-semibold text-[#0D1B2A] hover:bg-[#E2D5BE] disabled:opacity-50"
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

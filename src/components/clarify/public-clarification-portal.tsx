"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileCheck2,
  Loader2,
  Send,
  ShieldX,
} from "lucide-react";
import { ReqwiseLogo } from "@/components/brand/reqwise-logo";
import { formatUtcDateLabel } from "@/lib/formatters/date";
import {
  MAX_CLARIFICATION_ANSWER_CHARS,
  validatePublicClarificationDraft,
} from "@/lib/validation/clarification-schema";
import type { ClarificationPriority } from "@/types/analysis";
import type {
  ClarificationAnswerStatus,
  PublicClarificationActiveResponse,
  PublicClarificationAnswerDraft,
  PublicClarificationLookupResponse,
  SubmitPublicClarificationSuccessResponse,
} from "@/types/clarification";

interface PublicClarificationPortalProps {
  token: string;
}

const PRIORITY_BADGES: Record<ClarificationPriority, string> = {
  HIGH: "border-[#C97B7B]/48 bg-[#2A1C24] text-[#F6DDDD]",
  MEDIUM: "border-[#D4C4A8]/45 bg-[#282520] text-[#F4ECD8]",
  LOW: "border-[#778D7A]/48 bg-[#162829] text-[#E3ECE4]",
};

const ANSWER_STATUS_OPTIONS: Array<{
  value: ClarificationAnswerStatus;
  label: string;
  helper: string;
}> = [
  {
    value: "answered",
    label: "Answered",
    helper: "Provide your direct response below.",
  },
  {
    value: "needs_discussion",
    label: "Needs Discussion",
    helper: "Keep open to review live with the engineering team.",
  },
  {
    value: "not_applicable",
    label: "Not Applicable",
    helper: "Confirm this item is not needed for your project.",
  },
];

async function requestPublicClarification(
  token: string,
  signal?: AbortSignal
): Promise<
  | { kind: "aborted" }
  | { kind: "network_error"; message: string }
  | { kind: "loaded"; httpStatus: number; data: PublicClarificationLookupResponse }
> {
  try {
    const res = await fetch(`/api/clarify/${encodeURIComponent(token)}`, {
      method: "GET",
      cache: "no-store",
      signal,
    });
    const data = (await res.json().catch(() => null)) as
      | PublicClarificationLookupResponse
      | null;

    if (signal?.aborted) return { kind: "aborted" };
    if (!data) {
      return {
        kind: "network_error",
        message:
          "Unable to load the clarification questionnaire right now. Please refresh and try again.",
      };
    }

    return { kind: "loaded", httpStatus: res.status, data };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { kind: "aborted" };
    }
    return {
      kind: "network_error",
      message:
        "Network error while loading this clarification link. Please check your connection and retry.",
    };
  }
}

export function PublicClarificationPortal({
  token,
}: PublicClarificationPortalProps) {
  const [lookupState, setLookupState] = useState<
    | { kind: "loading" }
    | { kind: "network_error"; message: string }
    | { kind: "loaded"; httpStatus: number; data: PublicClarificationLookupResponse }
  >({ kind: "loading" });

  const [drafts, setDrafts] = useState<
    Record<string, PublicClarificationAnswerDraft>
  >({});
  const [hasValidatedOnce, setHasValidatedOnce] = useState(false);
  const [validationNotice, setValidationNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedConfirmation, setSubmittedConfirmation] =
    useState<SubmitPublicClarificationSuccessResponse | null>(null);
  const submitInFlightRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    async function loadInitial() {
      const outcome = await requestPublicClarification(token, controller.signal);
      if (outcome.kind === "aborted") return;
      setLookupState(outcome);
    }
    void loadInitial();
    return () => controller.abort();
  }, [token]);

  async function handleRetryLoad() {
    setLookupState({ kind: "loading" });
    const outcome = await requestPublicClarification(token);
    if (outcome.kind === "aborted") return;
    setLookupState(outcome);
  }

  const loadedData = lookupState.kind === "loaded" ? lookupState.data : null;
  const activeSession: PublicClarificationActiveResponse | null =
    loadedData && loadedData.status === "active" ? loadedData : null;
  const nonActiveData =
    loadedData && loadedData.status !== "active" ? loadedData : null;

  const validation = useMemo(() => {
    if (!activeSession) return null;
    return validatePublicClarificationDraft(activeSession.questions, drafts);
  }, [activeSession, drafts]);

  function handleStatusChange(
    questionId: string,
    answerStatus: ClarificationAnswerStatus
  ) {
    setValidationNotice(null);
    setDrafts((prev) => ({
      ...prev,
      [questionId]: {
        answerStatus,
        answerText: prev[questionId]?.answerText ?? "",
      },
    }));
  }

  function handleAnswerTextChange(questionId: string, nextText: string) {
    setValidationNotice(null);
    setDrafts((prev) => {
      const current = prev[questionId];
      const nextStatus: ClarificationAnswerStatus | null =
        current?.answerStatus ?? (nextText.trim().length > 0 ? "answered" : null);
      return {
        ...prev,
        [questionId]: {
          answerStatus: nextStatus,
          answerText: nextText,
        },
      };
    });
  }

  function handleCheckDrafts() {
    setHasValidatedOnce(true);
    setSubmitError(null);
    if (!validation) return;

    if (!validation.valid) {
      setValidationNotice(
        "Please fix the highlighted responses before submitting."
      );
      return;
    }

    setValidationNotice(
      `All ${validation.progress.requiredCount} required questions are valid (${validation.payloadAnswers.length} response(s) ready to submit).`
    );
  }

  async function handleSubmitResponses(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSession || !validation || submitInFlightRef.current) return;

    setHasValidatedOnce(true);
    setSubmitError(null);
    setValidationNotice(null);

    if (!validation.valid) {
      setSubmitError("Please fix the highlighted responses before submitting.");
      return;
    }

    if (validation.payloadAnswers.length === 0) {
      setSubmitError("Please provide a response to at least one question before submitting.");
      return;
    }

    submitInFlightRef.current = true;
    setIsSubmitting(true);

    try {
      const res = await fetch(
        `/api/clarify/${encodeURIComponent(token)}/submit`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answers: validation.payloadAnswers }),
        }
      );

      const data = (await res.json().catch(() => null)) as
        | SubmitPublicClarificationSuccessResponse
        | {
            status?: "expired" | "revoked" | "submitted" | "error";
            code?: string;
            error?: string;
            expiresAt?: string;
          }
        | null;

      if (
        res.ok &&
        data &&
        "submitted" in data &&
        data.submitted === true
      ) {
        setSubmittedConfirmation(data);
        return;
      }

      if (
        (res.status === 409 || res.status === 410) &&
        data &&
        "status" in data &&
        (data.status === "expired" ||
          data.status === "revoked" ||
          data.status === "submitted") &&
        !("submitted" in data)
      ) {
        setLookupState({
          kind: "loaded",
          httpStatus: res.status,
          data: {
            status: data.status,
            code:
              data.status === "expired"
                ? "SESSION_EXPIRED"
                : data.status === "revoked"
                  ? "SESSION_REVOKED"
                  : "SESSION_ALREADY_SUBMITTED",
            error:
              data.error ??
              "This clarification link is no longer accepting submissions.",
            expiresAt: data.expiresAt,
            questionnaireReady: false,
            submissionReady: false,
          },
        });
        return;
      }

      setSubmitError(
        (data && "error" in data && data.error) ||
          "Unable to save your responses right now. Your answers are preserved—please retry."
      );
    } catch {
      setSubmitError(
        "Network error while submitting responses. Your entered answers are preserved—please try again."
      );
    } finally {
      submitInFlightRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-transparent text-[#F4F1DE]">
      <header className="border-b border-[#415A77]/34 bg-[#0D1B2A]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <ReqwiseLogo href="" size="sm" />
          <span className="rounded-full border border-[#415A77]/42 bg-[#1B263B] px-2.5 py-0.5 text-[11px] font-medium text-[#C4CAD4]">
            Client Clarification Portal
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
        {lookupState.kind === "loading" && (
          <section
            aria-live="polite"
            className="flex items-center gap-3 rounded-xl border border-[#415A77]/38 bg-[#1B263B]/88 p-6 backdrop-blur-md"
          >
            <Loader2
              className="h-5 w-5 animate-spin text-[#D4C4A8]"
              aria-hidden="true"
            />
            <div>
              <h1 className="font-sans text-base font-semibold tracking-[-0.01em] text-[#F4F1DE]">
                Loading Client Clarification
              </h1>
              <p className="mt-0.5 text-xs text-[#C4CAD4]">
                Verifying your clarification link and preparing questions...
              </p>
            </div>
          </section>
        )}

        {lookupState.kind === "network_error" && (
          <section
            role="alert"
            className="space-y-3 rounded-xl border border-[#C97B7B]/48 bg-[#2A1C24]/90 p-6 backdrop-blur-md"
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0 text-[#C97B7B]"
                aria-hidden="true"
              />
              <div>
                <h1 className="font-sans text-base font-semibold tracking-[-0.01em] text-[#F4F1DE]">
                  Unable to Load Clarification Link
                </h1>
                <p className="mt-1 text-xs text-[#F6DDDD]">
                  {lookupState.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRetryLoad}
              className="min-h-[36px] cursor-pointer rounded-lg bg-[#D4C4A8] px-4 py-1.5 text-xs font-semibold text-[#0D1B2A] transition-colors hover:bg-[#E2D5BE]"
            >
              Retry
            </button>
          </section>
        )}

        {nonActiveData && (
          <section
            role="status"
            className="space-y-3 rounded-xl border border-[#415A77]/38 bg-[#1B263B]/88 p-6 backdrop-blur-md"
          >
            {nonActiveData.status === "expired" ? (
              <div className="flex items-start gap-3">
                <Clock
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#D4B483]"
                  aria-hidden="true"
                />
                <div>
                  <h1 className="font-sans text-base font-semibold tracking-[-0.01em] text-[#F4F1DE]">
                    Clarification Link Expired
                  </h1>
                  <p className="mt-1 text-xs text-[#C4CAD4]">
                    {nonActiveData.error}
                    {nonActiveData.expiresAt
                      ? ` Expired on ${formatUtcDateLabel(nonActiveData.expiresAt)}.`
                      : ""}{" "}
                    Please ask your project contact to generate a fresh link.
                  </p>
                </div>
              </div>
            ) : nonActiveData.status === "revoked" ? (
              <div className="flex items-start gap-3">
                <ShieldX
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#C97B7B]"
                  aria-hidden="true"
                />
                <div>
                  <h1 className="font-sans text-base font-semibold tracking-[-0.01em] text-[#F4F1DE]">
                    Clarification Link Unavailable
                  </h1>
                  <p className="mt-1 text-xs text-[#C4CAD4]">
                    {nonActiveData.error} Please contact your project owner if
                    you still need to share clarifications.
                  </p>
                </div>
              </div>
            ) : nonActiveData.status === "submitted" ? (
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#9DB3A0]"
                  aria-hidden="true"
                />
                <div>
                  <h1 className="font-sans text-base font-semibold tracking-[-0.01em] text-[#F4F1DE]">
                    Clarification Responses Already Submitted
                  </h1>
                  <p className="mt-1 text-xs text-[#C4CAD4]">
                    {nonActiveData.error} Previously submitted answers are
                    locked and hidden for privacy.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#C97B7B]"
                  aria-hidden="true"
                />
                <div>
                  <h1 className="font-sans text-base font-semibold tracking-[-0.01em] text-[#F4F1DE]">
                    {nonActiveData.code === "RATE_LIMIT_EXCEEDED"
                      ? "Too Many Requests"
                      : nonActiveData.code === "SERVICE_UNAVAILABLE" ||
                          nonActiveData.code === "RATE_LIMITER_UNAVAILABLE"
                        ? "Clarification Service Temporarily Unavailable"
                        : "Invalid or Unavailable Clarification Link"}
                  </h1>
                  <p className="mt-1 text-xs text-[#C4CAD4]">
                    {nonActiveData.error}
                  </p>
                </div>
              </div>
            )}
          </section>
        )}

        {submittedConfirmation && (
          <section
            role="status"
            aria-live="polite"
            className="space-y-3 rounded-xl border border-[#778D7A]/48 bg-[#162829]/90 p-6 backdrop-blur-md"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-[#9DB3A0]"
                aria-hidden="true"
              />
              <div>
                <h1 className="font-sans text-base font-semibold tracking-[-0.01em] text-[#F4F1DE]">
                  Clarification Responses Submitted
                </h1>
                <p className="mt-1 text-xs text-[#E3ECE4]">
                  Thank you. We recorded{" "}
                  <strong className="text-[#F4F1DE]">
                    {submittedConfirmation.answerCount}
                  </strong>{" "}
                  response(s) on{" "}
                  {formatUtcDateLabel(submittedConfirmation.submittedAt)}. This
                  link is now locked against duplicate submissions.
                </p>
              </div>
            </div>
          </section>
        )}

        {activeSession && validation && !submittedConfirmation && (
          <>
            <section className="space-y-3 rounded-xl border border-[#415A77]/38 bg-[#1B263B]/88 p-5 backdrop-blur-md">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-[#D4C4A8]">
                    Client Clarification
                  </p>
                  <h1 className="mt-1 font-sans text-[22px] font-semibold leading-snug tracking-[-0.015em] text-[#F4F1DE]">
                    {activeSession.projectTitle}
                  </h1>
                  {activeSession.clientLabel && (
                    <p className="mt-1 text-xs text-[#C4CAD4]">
                      Session: <span className="text-[#F4F1DE]">{activeSession.clientLabel}</span>
                    </p>
                  )}
                </div>

                <span className="rounded-md border border-[#415A77]/42 bg-[#0D1B2A]/85 px-2.5 py-1 text-[11px] text-[#C4CAD4]">
                  Expires {formatUtcDateLabel(activeSession.expiresAt)}
                </span>
              </div>

              <p className="text-[13px] leading-relaxed text-[#C4CAD4]">
                Please review each clarification question below and choose{" "}
                <strong className="font-medium text-[#F4F1DE]">Answered</strong>,{" "}
                <strong className="font-medium text-[#F4F1DE]">
                  Needs Discussion
                </strong>
                , or{" "}
                <strong className="font-medium text-[#F4F1DE]">
                  Not Applicable
                </strong>
                . No account is required. Your wording is preserved verbatim
                without storing drafts in browser storage.
              </p>

              <div
                aria-live="polite"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#415A77]/36 bg-[#0D1B2A]/85 px-3.5 py-2.5 text-xs"
              >
                <span className="font-medium text-[#F4F1DE]">
                  Progress: {validation.progress.addressedCount} of{" "}
                  {validation.progress.totalCount} questions addressed
                </span>
                <span className="text-[#C4CAD4]">
                  Required completed:{" "}
                  <strong className="text-[#D4C4A8]">
                    {validation.progress.addressedRequiredCount}/
                    {validation.progress.requiredCount}
                  </strong>
                </span>
              </div>
            </section>

            <form onSubmit={handleSubmitResponses} noValidate className="space-y-4">
              <ol className="space-y-3.5">
                {activeSession.questions.map((question, index) => {
                  const draft = drafts[question.id] ?? {
                    answerStatus: null,
                    answerText: "",
                  };
                  const fieldError = hasValidatedOnce
                    ? validation.errorsByQuestionId[question.id]
                    : undefined;
                  const answerLength = draft.answerText.length;
                  const errorId = `question-error-${question.id}`;
                  const textareaId = `question-answer-${question.id}`;

                  return (
                    <li
                      key={question.id}
                      className={`space-y-3 rounded-xl border bg-[#1B263B]/88 p-4 backdrop-blur-md sm:p-5 ${
                        fieldError
                          ? "border-[#C97B7B]/75"
                          : "border-[#415A77]/38"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#C4CAD4]">
                            Question {index + 1} of{" "}
                            {activeSession.questions.length}
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${PRIORITY_BADGES[question.priority]}`}
                          >
                            {question.priority}
                          </span>
                        </div>

                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                            question.isRequired
                              ? "border-[#D4C4A8]/42 bg-[#282520] text-[#D4C4A8]"
                              : "border-[#415A77]/40 bg-[#0D1B2A]/85 text-[#C4CAD4]"
                          }`}
                        >
                          {question.isRequired ? "Required" : "Optional"}
                        </span>
                      </div>

                      <h2 className="text-sm font-medium leading-relaxed text-[#F4F1DE] break-words">
                        {question.questionText}
                      </h2>

                      <fieldset className="space-y-1.5">
                        <legend className="text-xs font-medium text-[#C4CAD4]">
                          Response Status
                        </legend>
                        <div className="grid gap-2 sm:grid-cols-3">
                          {ANSWER_STATUS_OPTIONS.map((opt) => {
                            const selected = draft.answerStatus === opt.value;
                            return (
                              <label
                                key={opt.value}
                                className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                                  selected
                                    ? "border-[#D4C4A8] bg-[#23324D] text-[#F4F1DE]"
                                    : "border-[#415A77]/38 bg-[#0D1B2A]/80 text-[#C4CAD4] hover:text-[#F4F1DE]"
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`status-${question.id}`}
                                  value={opt.value}
                                  checked={selected}
                                  onChange={() =>
                                    handleStatusChange(question.id, opt.value)
                                  }
                                  className="mt-0.5 h-3.5 w-3.5 accent-[#D4C4A8]"
                                />
                                <span>
                                  <span className="block font-medium">
                                    {opt.label}
                                  </span>
                                  <span className="mt-0.5 block text-[11px] text-[#8FA2B6]">
                                    {opt.helper}
                                  </span>
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={textareaId}
                            className="text-xs font-medium text-[#C4CAD4]"
                          >
                            {draft.answerStatus === "needs_discussion"
                              ? "Discussion Notes (Optional)"
                              : draft.answerStatus === "not_applicable"
                                ? "Reason / Context (Optional)"
                                : "Your Answer"}
                          </label>
                          <span
                            className={`text-[11px] ${
                              answerLength > MAX_CLARIFICATION_ANSWER_CHARS
                                ? "text-[#C97B7B]"
                                : "text-[#8FA2B6]"
                            }`}
                          >
                            {answerLength}/{MAX_CLARIFICATION_ANSWER_CHARS}
                          </span>
                        </div>

                        <textarea
                          id={textareaId}
                          rows={3}
                          value={draft.answerText}
                          onChange={(e) =>
                            handleAnswerTextChange(question.id, e.target.value)
                          }
                          aria-invalid={Boolean(fieldError)}
                          aria-describedby={fieldError ? errorId : undefined}
                          placeholder={
                            draft.answerStatus === "needs_discussion"
                              ? "Add any points you'd like to discuss on a call (optional)..."
                              : draft.answerStatus === "not_applicable"
                                ? "Optional note explaining why this isn't needed..."
                                : "Type your clear answer for the project team..."
                          }
                          className="w-full rounded-lg border border-[#415A77]/42 bg-[#091420]/92 px-3 py-2 text-xs text-[#F4F1DE] placeholder:text-[#8FA2B6] focus:border-[#D4C4A8] focus:ring-2 focus:ring-[#D4C4A8]/20 focus:outline-none"
                        />

                        {fieldError && (
                          <p
                            id={errorId}
                            role="alert"
                            className="flex items-center gap-1.5 text-xs text-[#C97B7B]"
                          >
                            <AlertCircle
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            {fieldError}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>

              {(submitError || validationNotice || validation.formError) && (
                <div
                  role={
                    !submitError && validation.valid && !validation.formError
                      ? "status"
                      : "alert"
                  }
                  className={`flex items-start gap-2 rounded-xl border p-3.5 text-xs ${
                    !submitError && validation.valid && !validation.formError
                      ? "border-[#778D7A]/48 bg-[#162829] text-[#E3ECE4]"
                      : "border-[#C97B7B]/48 bg-[#2A1C24] text-[#F6DDDD]"
                  }`}
                >
                  <FileCheck2
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {submitError ?? validation.formError ?? validationNotice}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#415A77]/38 bg-[#1B263B]/88 p-4 backdrop-blur-md">
                <button
                  type="button"
                  onClick={handleCheckDrafts}
                  disabled={isSubmitting}
                  className="min-h-[38px] cursor-pointer rounded-lg border border-[#415A77]/48 bg-[#0D1B2A]/85 px-4 py-2 text-xs font-semibold text-[#C4CAD4] transition-colors hover:border-[#D4C4A8]/45 hover:text-[#F4F1DE] disabled:opacity-50"
                >
                  Validate Responses
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg bg-[#D4C4A8] px-5 py-2 text-xs font-semibold text-[#0D1B2A] transition-colors hover:bg-[#E2D5BE] disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                      Submitting Responses...
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      Submit Answers
                    </>
                  )}
                </button>
              </div>
            </form>
          </>
        )}
      </main>
    </div>
  );
}

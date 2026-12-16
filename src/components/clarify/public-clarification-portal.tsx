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
  HIGH: "border-[#EF6464]/40 bg-[#EF6464]/15 text-[#EF6464]",
  MEDIUM: "border-[#F5B942]/40 bg-[#F5B942]/15 text-[#F5B942]",
  LOW: "border-[#16D364]/40 bg-[#16D364]/15 text-[#16D364]",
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
    <div className="min-h-screen bg-[#080909] text-[#F4F4F5]">
      <header className="border-b border-[#272B29] bg-[#0E1010]/95">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <ReqwiseLogo href="" size="sm" />
          <span className="rounded-full border border-[#272B29] bg-[#141616] px-2.5 py-0.5 text-[11px] font-medium text-[#A1A1AA]">
            Client Clarification Portal
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
        {lookupState.kind === "loading" && (
          <section
            aria-live="polite"
            className="flex items-center gap-3 rounded-xl border border-[#272B29] bg-[#0E1010] p-6"
          >
            <Loader2
              className="h-5 w-5 animate-spin text-[#16D364]"
              aria-hidden="true"
            />
            <div>
              <h1 className="text-base font-semibold text-[#F4F4F5]">
                Loading Client Clarification
              </h1>
              <p className="mt-0.5 text-xs text-[#A1A1AA]">
                Verifying your clarification link and preparing questions...
              </p>
            </div>
          </section>
        )}

        {lookupState.kind === "network_error" && (
          <section
            role="alert"
            className="space-y-3 rounded-xl border border-[#EF6464]/45 bg-[#141616] p-6"
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0 text-[#EF6464]"
                aria-hidden="true"
              />
              <div>
                <h1 className="text-base font-semibold text-[#F4F4F5]">
                  Unable to Load Clarification Link
                </h1>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  {lookupState.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRetryLoad}
              className="min-h-[36px] rounded-lg bg-[#16D364] px-4 py-1.5 text-xs font-semibold text-[#080909] hover:bg-[#12B956]"
            >
              Retry
            </button>
          </section>
        )}

        {nonActiveData && (
          <section
            role="status"
            className="space-y-3 rounded-xl border border-[#272B29] bg-[#0E1010] p-6"
          >
            {nonActiveData.status === "expired" ? (
              <div className="flex items-start gap-3">
                <Clock
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#F5B942]"
                  aria-hidden="true"
                />
                <div>
                  <h1 className="text-base font-semibold text-[#F4F4F5]">
                    Clarification Link Expired
                  </h1>
                  <p className="mt-1 text-xs text-[#A1A1AA]">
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
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#EF6464]"
                  aria-hidden="true"
                />
                <div>
                  <h1 className="text-base font-semibold text-[#F4F4F5]">
                    Clarification Link Unavailable
                  </h1>
                  <p className="mt-1 text-xs text-[#A1A1AA]">
                    {nonActiveData.error} Please contact your project owner if
                    you still need to share clarifications.
                  </p>
                </div>
              </div>
            ) : nonActiveData.status === "submitted" ? (
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#16D364]"
                  aria-hidden="true"
                />
                <div>
                  <h1 className="text-base font-semibold text-[#F4F4F5]">
                    Clarification Responses Already Submitted
                  </h1>
                  <p className="mt-1 text-xs text-[#A1A1AA]">
                    {nonActiveData.error} Previously submitted answers are
                    locked and hidden for privacy.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#EF6464]"
                  aria-hidden="true"
                />
                <div>
                  <h1 className="text-base font-semibold text-[#F4F4F5]">
                    {nonActiveData.code === "RATE_LIMIT_EXCEEDED"
                      ? "Too Many Requests"
                      : nonActiveData.code === "SERVICE_UNAVAILABLE" ||
                          nonActiveData.code === "RATE_LIMITER_UNAVAILABLE"
                        ? "Clarification Service Temporarily Unavailable"
                        : "Invalid or Unavailable Clarification Link"}
                  </h1>
                  <p className="mt-1 text-xs text-[#A1A1AA]">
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
            className="space-y-3 rounded-xl border border-[#16D364]/45 bg-[#075C32]/20 p-6"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-[#16D364]"
                aria-hidden="true"
              />
              <div>
                <h1 className="text-base font-semibold text-[#F4F4F5]">
                  Clarification Responses Submitted
                </h1>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  Thank you. We recorded{" "}
                  <strong className="text-[#F4F4F5]">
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
            <section className="space-y-3 rounded-xl border border-[#272B29] bg-[#0E1010] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-[#16D364]">
                    Client Clarification
                  </p>
                  <h1 className="mt-1 text-xl font-semibold text-[#F4F4F5]">
                    {activeSession.projectTitle}
                  </h1>
                  {activeSession.clientLabel && (
                    <p className="mt-1 text-xs text-[#A1A1AA]">
                      Session: <span className="text-[#F4F4F5]">{activeSession.clientLabel}</span>
                    </p>
                  )}
                </div>

                <span className="rounded-md border border-[#272B29] bg-[#141616] px-2.5 py-1 text-[11px] text-[#A1A1AA]">
                  Expires {formatUtcDateLabel(activeSession.expiresAt)}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-[#A1A1AA]">
                Please review each clarification question below and choose{" "}
                <strong className="text-[#F4F4F5]">Answered</strong>,{" "}
                <strong className="text-[#F4F4F5]">Needs Discussion</strong>, or{" "}
                <strong className="text-[#F4F4F5]">Not Applicable</strong>. No
                account is required. Your wording is preserved verbatim without
                storing drafts in browser storage.
              </p>

              <div
                aria-live="polite"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#272B29] bg-[#141616] px-3.5 py-2.5 text-xs"
              >
                <span className="font-medium text-[#F4F4F5]">
                  Progress: {validation.progress.addressedCount} of{" "}
                  {validation.progress.totalCount} questions addressed
                </span>
                <span className="text-[#A1A1AA]">
                  Required completed:{" "}
                  <strong className="text-[#16D364]">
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
                      className={`space-y-3 rounded-xl border bg-[#0E1010] p-4 sm:p-5 ${
                        fieldError
                          ? "border-[#EF6464]/70"
                          : "border-[#272B29]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#A1A1AA]">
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
                              ? "border-[#16D364]/35 bg-[#075C32]/25 text-[#16D364]"
                              : "border-[#272B29] bg-[#141616] text-[#A1A1AA]"
                          }`}
                        >
                          {question.isRequired ? "Required" : "Optional"}
                        </span>
                      </div>

                      <h2 className="text-sm font-medium leading-relaxed text-[#F4F4F5] break-words">
                        {question.questionText}
                      </h2>

                      <fieldset className="space-y-1.5">
                        <legend className="text-xs font-medium text-[#A1A1AA]">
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
                                    ? "border-[#16D364] bg-[#075C32]/25 text-[#F4F4F5]"
                                    : "border-[#272B29] bg-[#141616] text-[#A1A1AA] hover:text-[#F4F4F5]"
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
                                  className="mt-0.5 h-3.5 w-3.5 accent-[#16D364]"
                                />
                                <span>
                                  <span className="block font-medium">
                                    {opt.label}
                                  </span>
                                  <span className="mt-0.5 block text-[11px] text-[#71717A]">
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
                            className="text-xs font-medium text-[#A1A1AA]"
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
                                ? "text-[#EF6464]"
                                : "text-[#71717A]"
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
                          className="w-full rounded-lg border border-[#272B29] bg-[#141616] px-3 py-2 text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#16D364] focus:outline-none"
                        />

                        {fieldError && (
                          <p
                            id={errorId}
                            role="alert"
                            className="flex items-center gap-1.5 text-xs text-[#EF6464]"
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
                      ? "border-[#16D364]/45 bg-[#075C32]/20 text-[#F4F4F5]"
                      : "border-[#EF6464]/45 bg-[#EF6464]/10 text-[#EF6464]"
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

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#272B29] bg-[#0E1010] p-4">
                <button
                  type="button"
                  onClick={handleCheckDrafts}
                  disabled={isSubmitting}
                  className="min-h-[38px] rounded-lg border border-[#272B29] bg-[#141616] px-4 py-2 text-xs font-semibold text-[#A1A1AA] hover:text-[#F4F4F5] disabled:opacity-50"
                >
                  Validate Responses
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#16D364] px-5 py-2 text-xs font-semibold text-[#080909] transition-colors hover:bg-[#12B956] disabled:opacity-60"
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

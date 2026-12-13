"use client";

import { useEffect, useId, useState } from "react";
import {
  AlertCircle,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  SAMPLE_PROJECT_REQUESTS,
  type SampleProjectRequest,
} from "@/components/workspace/sample-requests";
import {
  DEFAULT_MAX_REQUEST_CHARS,
  MAX_PROJECT_TITLE_CHARS,
} from "@/lib/validation/analysis-schema";

const LOADING_MESSAGES = [
  "Analysing your client request...",
  "Identifying requirements and source evidence...",
  "Preparing your project brief...",
];

interface RequestInputProps {
  projectTitle: string;
  requestText: string;
  isLoading: boolean;
  errorMessage: string | null;
  retryAfterSeconds?: number;
  hasExistingResult: boolean;
  onProjectTitleChange: (value: string) => void;
  onRequestTextChange: (value: string) => void;
  onSelectSample: (sample: SampleProjectRequest) => void;
  onClear: () => void;
  onSubmit: () => void;
  onRetry: () => void;
}

export function RequestInput({
  projectTitle,
  requestText,
  isLoading,
  errorMessage,
  retryAfterSeconds,
  hasExistingResult,
  onProjectTitleChange,
  onRequestTextChange,
  onSelectSample,
  onClear,
  onSubmit,
  onRetry,
}: RequestInputProps) {
  const titleId = useId();
  const textareaId = useId();
  const sampleId = useId();
  const validationId = useId();

  const [selectedSampleId, setSelectedSampleId] = useState<string>("");
  const [loadingMessageIndex, setLoadingMessageIndex] = useState(0);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      return;
    }
    const interval = setInterval(() => {
      setLoadingMessageIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 2400);
    return () => clearInterval(interval);
  }, [isLoading]);

  const charCount = requestText.length;
  const isEmpty = requestText.trim().length === 0;
  const isOversized = charCount > DEFAULT_MAX_REQUEST_CHARS;
  const validationMessage = isOversized
    ? `Request exceeds the ${DEFAULT_MAX_REQUEST_CHARS.toLocaleString("en-US")} character limit (${charCount.toLocaleString("en-US")} characters). Please shorten it before analysing.`
    : touched && isEmpty
      ? "Please paste a client request or select a sample before analysing."
      : null;

  const canSubmit = !isLoading && !isEmpty && !isOversized;

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!canSubmit) return;
    setLoadingMessageIndex(0);
    onSubmit();
  }

  function handleSampleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const id = e.target.value;
    setSelectedSampleId(id);
    const found = SAMPLE_PROJECT_REQUESTS.find((s) => s.id === id);
    if (found) {
      setTouched(false);
      onSelectSample(found);
    }
  }

  function handleClearClick() {
    setSelectedSampleId("");
    setTouched(false);
    onClear();
  }

  return (
    <section
      aria-label="Project request input"
      className="rounded-2xl border border-[#272B29] bg-[#0E1010] p-5 sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-[#F4F4F5] sm:text-lg">
            Client Request Input
          </h2>
          <p className="mt-0.5 text-xs text-[#A1A1AA]">
            Paste an informal chat, email, or message exactly as received.
            Reqwise preserves original wording to verify source evidence.
          </p>
        </div>

        <div className="flex flex-col gap-1 sm:min-w-[240px]">
          <label
            htmlFor={sampleId}
            className="text-[11px] font-medium text-[#A1A1AA]"
          >
            Load a sample request (populates input only)
          </label>
          <select
            id={sampleId}
            value={selectedSampleId}
            onChange={handleSampleChange}
            disabled={isLoading}
            className="min-h-[38px] rounded-lg border border-[#272B29] bg-[#141616] px-3 py-1.5 text-xs text-[#F4F4F5] transition-colors focus:border-[#16D364] focus:outline-none disabled:opacity-50"
          >
            <option value="">Select an example...</option>
            {SAMPLE_PROJECT_REQUESTS.map((sample) => (
              <option key={sample.id} value={sample.id}>
                {sample.label} ({sample.category})
              </option>
            ))}
          </select>
        </div>
      </div>

      <form onSubmit={handleFormSubmit} className="mt-4 space-y-4" noValidate>
        <div>
          <label
            htmlFor={titleId}
            className="block text-xs font-medium text-[#A1A1AA]"
          >
            Project Title <span className="text-[#71717A]">(optional)</span>
          </label>
          <input
            id={titleId}
            type="text"
            value={projectTitle}
            maxLength={MAX_PROJECT_TITLE_CHARS}
            disabled={isLoading}
            onChange={(e) => onProjectTitleChange(e.target.value)}
            placeholder="e.g., Clothing Business Website"
            className="mt-1.5 w-full rounded-lg border border-[#272B29] bg-[#141616] px-3.5 py-2 text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#16D364] focus:outline-none disabled:opacity-50"
          />
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor={textareaId}
              className="block text-xs font-medium text-[#A1A1AA]"
            >
              Original Client Request <span className="text-[#EF6464]">*</span>
            </label>
            <span
              className={`text-xs font-mono ${
                isOversized ? "font-semibold text-[#EF6464]" : "text-[#71717A]"
              }`}
              aria-live="polite"
            >
              {charCount.toLocaleString("en-US")} /{" "}
              {DEFAULT_MAX_REQUEST_CHARS.toLocaleString("en-US")} characters
            </span>
          </div>

          <textarea
            id={textareaId}
            rows={7}
            value={requestText}
            disabled={isLoading}
            aria-invalid={Boolean(validationMessage)}
            aria-describedby={validationMessage ? validationId : undefined}
            onChange={(e) => {
              onRequestTextChange(e.target.value);
              if (!touched) setTouched(true);
            }}
            placeholder='Paste the raw client message here, e.g.: "Build a modern website for my clothing business with login. No payment gateway. Need it ASAP."'
            className="mt-1.5 w-full resize-y rounded-lg border border-[#272B29] bg-[#141616] px-3.5 py-2.5 text-sm leading-relaxed text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#16D364] focus:outline-none disabled:opacity-50"
          />

          {validationMessage && (
            <p
              id={validationId}
              role="alert"
              className="mt-1.5 flex items-center gap-1.5 text-xs text-[#EF6464]"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {validationMessage}
            </p>
          )}
        </div>

        <div className="flex items-start gap-2 rounded-lg border border-[#272B29]/80 bg-[#141616]/80 px-3 py-2.5 text-xs text-[#A1A1AA]">
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-[#F5B942]"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            <strong className="font-medium text-[#F4F4F5]">
              External AI &amp; Guest Mode Notice:
            </strong>{" "}
            Submitted text is sent to Google Gemini for structured analysis. Do
            not paste passwords, API keys, or confidential data without
            permission. Guest results stay in temporary browser memory only and
            are cleared if you refresh or close the tab.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-lg border border-[#EF6464]/40 bg-[#EF6464]/10 p-3.5 text-xs text-[#F4F4F5] sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#EF6464]"
                aria-hidden="true"
              />
              <div>
                <p className="font-medium text-[#EF6464]">Analysis Failed</p>
                <p className="mt-0.5 text-[#F4F4F5]/90">
                  {errorMessage}
                  {retryAfterSeconds
                    ? ` Retry suggested in ~${retryAfterSeconds}s.`
                    : ""}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRetry}
              disabled={!canSubmit}
              className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#EF6464]/50 bg-[#141616] px-3 py-1.5 text-xs font-medium text-[#F4F4F5] transition-colors hover:bg-[#1B1E1C] disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry Analysis
            </button>
          </div>
        )}

        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-3 rounded-lg border border-[#16D364]/40 bg-[#075C32]/25 px-4 py-3 text-sm text-[#F4F4F5]"
          >
            <Loader2
              className="h-4 w-4 shrink-0 animate-spin text-[#16D364]"
              aria-hidden="true"
            />
            <span>{LOADING_MESSAGES[loadingMessageIndex]}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={handleClearClick}
            disabled={isLoading || (!projectTitle && !requestText)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#272B29] bg-[#141616] px-4 py-2 text-xs font-medium text-[#A1A1AA] transition-colors hover:border-[#71717A] hover:text-[#F4F4F5] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear Input
          </button>

          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#16D364] px-6 py-2 text-sm font-semibold text-[#080909] shadow-lg shadow-[#16D364]/15 transition-colors hover:bg-[#12B956] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16D364] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Analysing...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {hasExistingResult ? "Re-analyse Request" : "Analyse Request"}
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}

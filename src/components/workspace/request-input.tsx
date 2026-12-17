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
import { motion, MotionConfig } from "motion/react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import {
  CustomDropdown,
  type DropdownOption,
} from "@/components/workspace/custom-dropdown";
import {
  SAMPLE_PROJECT_REQUESTS,
  type SampleProjectRequest,
} from "@/components/workspace/sample-requests";
import {
  DEFAULT_MAX_REQUEST_CHARS,
  MAX_PROJECT_TITLE_CHARS,
} from "@/lib/validation/analysis-schema";
import { cn } from "@/lib/utils";

const LOADING_MESSAGES = [
  "Analysing your client request...",
  "Finding clear facts and missing details...",
  "Building your project brief and questions...",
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

const SAMPLE_OPTIONS: DropdownOption<string>[] = SAMPLE_PROJECT_REQUESTS.map(
  (sample) => ({
    value: sample.id,
    label: sample.label,
    badge: sample.category,
    description: sample.request,
  })
);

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
  const usagePct = Math.min(
    100,
    Math.round((charCount / DEFAULT_MAX_REQUEST_CHARS) * 100)
  );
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

  function handleSampleSelect(id: string) {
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
    <MotionConfig reducedMotion="user">
      <section
        aria-label="Project request input"
        className="relative rounded-[28px] bg-[#1B263B]/82 p-5 shadow-[0_24px_60px_-28px_rgba(5, 11, 20,0.88)] backdrop-blur-xl sm:p-6"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-10 h-52 w-52 rounded-full bg-[#D4C4A8]/8 blur-3xl"
        />

        {/* Composer Top Bar — Clean inline flow, no outer wrapper boxes */}
        <div className="relative flex flex-col gap-3 border-b border-[#415A77]/36 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-editorial text-lg font-bold text-[#F4F1DE] sm:text-xl">
              Client Request Input
            </h2>
            <p className="mt-0.5 text-xs text-[#C4CAD4]">
              Paste an exact chat or email message so every requirement links
              back to real words.
            </p>
          </div>

          <div className="w-full sm:w-72 shrink-0">
            <CustomDropdown
              id={sampleId}
              options={SAMPLE_OPTIONS}
              value={selectedSampleId}
              placeholder="Try a sample client message..."
              onChange={handleSampleSelect}
              disabled={isLoading}
              nativeSelectLabel="Load a sample request (populates input only)"
              align="right"
            />
          </div>
        </div>

        <form onSubmit={handleFormSubmit} className="mt-4 space-y-4" noValidate>
          {/* Fluid Two-Row Single Canvas (Zero inner rectangular card boxes) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-8">
              <label
                htmlFor={titleId}
                className="block text-xs font-medium text-[#C4CAD4]"
              >
                Project Title <span className="text-[#8FA2B6]">(optional)</span>
              </label>
              <Input
                id={titleId}
                type="text"
                value={projectTitle}
                maxLength={MAX_PROJECT_TITLE_CHARS}
                disabled={isLoading}
                onChange={(e) => onProjectTitleChange(e.target.value)}
                placeholder="e.g., Clothing Business Website"
                className="mt-1.5 rounded-2xl border-[#415A77]/36 bg-[#0D1B2A]/85"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pb-2 sm:col-span-4 sm:justify-end">
              <span
                className={cn(
                  "rounded-full px-3 py-1 font-mono text-[11px] tabular-nums",
                  isOversized
                    ? "bg-[#2A1C24] font-semibold text-[#F6DDDD]"
                    : usagePct >= 80
                      ? "bg-[#282520] text-[#F4ECD8]"
                      : "bg-white/[0.05] text-[#C4CAD4]"
                )}
                aria-live="polite"
              >
                {charCount.toLocaleString()} /{" "}
                {DEFAULT_MAX_REQUEST_CHARS.toLocaleString()} characters
              </span>
              <span className="font-mono text-[10.5px] text-[#8FA2B6]">
                {usagePct}%
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor={textareaId}
              className="block text-xs font-medium text-[#F4F1DE]"
            >
              Original Client Request <span className="text-[#C97B7B]">*</span>
            </label>

            <Textarea
              id={textareaId}
              rows={6}
              value={requestText}
              disabled={isLoading}
              hasError={Boolean(validationMessage)}
              aria-describedby={validationMessage ? validationId : undefined}
              onChange={(e) => {
                onRequestTextChange(e.target.value);
                if (!touched) setTouched(true);
              }}
              placeholder='Paste the raw client message here, e.g.: "Build a modern website for my clothing business with login. No payment gateway. Need it ASAP."'
              className="mt-1.5 min-h-[150px] rounded-[22px] border-[#415A77]/36 bg-[#091420]/92 p-4 leading-[1.7] focus:border-[#D4C4A8]/55"
            />

            <div
              aria-hidden="true"
              className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]"
            >
              <motion.div
                initial={false}
                animate={{ width: `${usagePct}%` }}
                transition={{ duration: 0.2 }}
                className={cn(
                  "h-full rounded-full",
                  isOversized
                    ? "bg-[#C97B7B]"
                    : "bg-gradient-to-r from-[#D4C4A8] to-[#D4C4A8]"
                )}
              />
            </div>

            {validationMessage && (
              <p
                id={validationId}
                role="alert"
                className="mt-2 flex items-center gap-1.5 text-xs text-[#F6DDDD]"
              >
                <AlertCircle
                  className="h-3.5 w-3.5 shrink-0 text-[#C97B7B]"
                  aria-hidden="true"
                />
                {validationMessage}
              </p>
            )}
          </div>

          {errorMessage && (
            <Alert
              variant="error"
              title="Analysis Failed"
              className="rounded-2xl"
              action={
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={onRetry}
                  disabled={!canSubmit}
                  className="rounded-full"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Retry Analysis
                </Button>
              }
            >
              {errorMessage}
              {retryAfterSeconds
                ? ` Retry suggested in ~${retryAfterSeconds}s.`
                : ""}
            </Alert>
          )}

          {isLoading && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center justify-between gap-3 rounded-full bg-[#1B263B]/90 px-4 py-2.5 text-sm text-[#F4F1DE]"
            >
              <div className="flex items-center gap-2.5">
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin text-[#D4C4A8]"
                  aria-hidden="true"
                />
                <span>{LOADING_MESSAGES[loadingMessageIndex]}</span>
              </div>
              <span className="font-mono text-[10px] text-[#D4C4A8]">
                VERIFYING
              </span>
            </div>
          )}

          {/* Footer: Inline privacy note + Pill Actions */}
          <div className="flex flex-col gap-3 border-t border-[#415A77]/36 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2 text-[11.5px] text-[#8FA2B6] sm:max-w-xl">
              <ShieldAlert
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4C4A8]"
                aria-hidden="true"
              />
              <span>
                Text is sent to Google Gemini for analysis—avoid passwords or
                secrets. Guest sessions stay in this tab only.
              </span>
            </p>

            <div className="flex shrink-0 items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearClick}
                disabled={isLoading || (!projectTitle && !requestText)}
                className="rounded-full px-4"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear Input
              </Button>

              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isLoading}
                loadingText="Analysing..."
                className="rounded-full px-6 shadow-[0_0_24px_-6px_rgba(212, 196, 168,0.55)]"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {hasExistingResult ? "Re-analyse Request" : "Analyse Request"}
              </Button>
            </div>
          </div>
        </form>
      </section>
    </MotionConfig>
  );
}

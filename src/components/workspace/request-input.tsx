"use client";

import { useEffect, useId, useState } from "react";
import {
  AlertCircle,
  Loader2,
  MessageSquarePlus,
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
  MAX_MESSAGE_LABEL_CHARS,
  MAX_MESSAGES_PER_THREAD,
  MAX_PROJECT_TITLE_CHARS,
  MAX_TOTAL_THREAD_CHARS,
} from "@/lib/validation/analysis-schema";
import { cn } from "@/lib/utils";

export interface FollowUpDraftItem {
  id: string;
  sourceType: "follow_up_email" | "client_chat" | "other";
  label: string;
  body: string;
  clientSentAt?: string;
}

const LOADING_MESSAGES = [
  "Analysing your client request...",
  "Finding clear facts and missing details...",
  "Building your project brief and questions...",
];

interface RequestInputProps {
  projectTitle: string;
  requestText: string;
  followUpDrafts?: FollowUpDraftItem[];
  isLoading: boolean;
  errorMessage: string | null;
  retryAfterSeconds?: number;
  hasExistingResult: boolean;
  onProjectTitleChange: (value: string) => void;
  onRequestTextChange: (value: string) => void;
  onFollowUpDraftsChange?: (drafts: FollowUpDraftItem[]) => void;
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

const FOLLOWUP_SOURCE_OPTIONS: DropdownOption<FollowUpDraftItem["sourceType"]>[] =
  [
    { value: "follow_up_email", label: "Follow-up Email" },
    { value: "client_chat", label: "Client Chat" },
    { value: "other", label: "Other Client Message" },
  ];

export function RequestInput({
  projectTitle,
  requestText,
  followUpDrafts = [],
  isLoading,
  errorMessage,
  retryAfterSeconds,
  hasExistingResult,
  onProjectTitleChange,
  onRequestTextChange,
  onFollowUpDraftsChange,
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
  const totalThreadChars =
    charCount +
    followUpDrafts.reduce((sum, item) => sum + item.body.length, 0);
  const totalMessageCount = 1 + followUpDrafts.length;
  const isEmpty = requestText.trim().length === 0;
  const hasEmptyFollowUp = followUpDrafts.some(
    (d) => d.body.trim().length === 0 || d.label.trim().length === 0
  );
  const oversizedFollowUp = followUpDrafts.find(
    (d) => d.body.length > DEFAULT_MAX_REQUEST_CHARS
  );
  const isOversized =
    charCount > DEFAULT_MAX_REQUEST_CHARS ||
    Boolean(oversizedFollowUp) ||
    totalThreadChars > MAX_TOTAL_THREAD_CHARS ||
    totalMessageCount > MAX_MESSAGES_PER_THREAD;

  const validationMessage =
    charCount > DEFAULT_MAX_REQUEST_CHARS
      ? `Request exceeds the ${DEFAULT_MAX_REQUEST_CHARS.toLocaleString("en-US")} character limit (${charCount.toLocaleString("en-US")} characters). Please shorten it before analysing.`
      : oversizedFollowUp
        ? `"${oversizedFollowUp.label || "Follow-up message"}" exceeds the ${DEFAULT_MAX_REQUEST_CHARS.toLocaleString("en-US")} character per-message limit.`
        : totalThreadChars > MAX_TOTAL_THREAD_CHARS
          ? `Combined conversation exceeds the ${MAX_TOTAL_THREAD_CHARS.toLocaleString("en-US")} character thread limit (${totalThreadChars.toLocaleString("en-US")} characters).`
          : totalMessageCount > MAX_MESSAGES_PER_THREAD
            ? `Thread exceeds the maximum of ${MAX_MESSAGES_PER_THREAD} messages.`
            : touched && isEmpty
              ? "Please paste a client request or select a sample before analysing."
              : touched && hasEmptyFollowUp
                ? "Each added follow-up message requires both a label and non-empty text (or remove unused drafts)."
                : null;

  const canSubmit = !isLoading && !isEmpty && !hasEmptyFollowUp && !isOversized;

  function handleAddFollowUp() {
    if (!onFollowUpDraftsChange) return;
    if (1 + followUpDrafts.length >= MAX_MESSAGES_PER_THREAD) return;
    const nextNum = followUpDrafts.length + 2;
    const newId = `msg-${nextNum}-${Date.now().toString(36)}`;
    onFollowUpDraftsChange([
      ...followUpDrafts,
      {
        id: newId,
        sourceType: "follow_up_email",
        label: `Follow-up Message ${followUpDrafts.length + 1}`,
        body: "",
      },
    ]);
  }

  function handleUpdateFollowUp(
    id: string,
    patch: Partial<FollowUpDraftItem>
  ) {
    if (!onFollowUpDraftsChange) return;
    onFollowUpDraftsChange(
      followUpDrafts.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      )
    );
  }

  function handleRemoveFollowUp(id: string) {
    if (!onFollowUpDraftsChange) return;
    onFollowUpDraftsChange(followUpDrafts.filter((item) => item.id !== id));
  }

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
        className="relative rounded-[28px] border border-white/[0.08] bg-[#0B110E]/82 p-5 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.88)] backdrop-blur-xl sm:p-6"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-10 h-52 w-52 rounded-full bg-[#36E6A0]/8 blur-3xl"
        />

        {/* Composer Top Bar */}
        <div className="relative flex flex-col gap-3 border-b border-white/[0.07] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-editorial text-lg font-bold text-[#F1F5F2] sm:text-xl">
              Client Request Input
            </h2>
            <p className="mt-0.5 text-xs text-[#9AA69F]">
              Paste an exact chat or email message so every requirement links
              back to real words.
            </p>
          </div>

          <div className="w-full shrink-0 sm:w-72">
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-8">
              <label
                htmlFor={titleId}
                className="block text-xs font-medium text-[#A9B7AF]"
              >
                Project Title <span className="text-[#7D8C84]">(optional)</span>
              </label>
              <Input
                id={titleId}
                type="text"
                value={projectTitle}
                maxLength={MAX_PROJECT_TITLE_CHARS}
                disabled={isLoading}
                onChange={(e) => onProjectTitleChange(e.target.value)}
                placeholder="e.g., Clothing Business Website"
                className="mt-1.5 rounded-2xl border-white/[0.08] bg-[#070B09]/85"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pb-2 sm:col-span-4 sm:justify-end">
              <span
                className={cn(
                  "rounded-full px-3 py-1 font-mono text-[11px] tabular-nums",
                  isOversized
                    ? "bg-[#2A1010] font-semibold text-[#FFDAD6]"
                    : usagePct >= 80
                      ? "bg-[#241B07] text-[#FFE2A3]"
                      : "bg-white/[0.05] text-[#9AA69F]"
                )}
                aria-live="polite"
              >
                {charCount.toLocaleString("en-US")} /{" "}
                {DEFAULT_MAX_REQUEST_CHARS.toLocaleString("en-US")} characters
              </span>
              <span className="font-mono text-[10.5px] text-[#7D8C84]">
                {usagePct}%
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor={textareaId}
              className="block text-xs font-medium text-[#F1F5F2]"
            >
              Original Client Request <span className="text-[#EF6464]">*</span>
            </label>

            <Textarea
              id={textareaId}
              rows={6}
              value={requestText}
              disabled={isLoading}
              aria-invalid={Boolean(validationMessage)}
              hasError={Boolean(validationMessage)}
              aria-describedby={validationMessage ? validationId : undefined}
              onChange={(e) => {
                onRequestTextChange(e.target.value);
                if (!touched) setTouched(true);
              }}
              placeholder='Paste the raw client message here, e.g.: "Build a modern website for my clothing business with login. No payment gateway. Need it ASAP."'
              className="mt-1.5 min-h-[150px] rounded-[22px] border-white/[0.08] bg-[#060908]/92 p-4 leading-[1.7] focus:border-[#36E6A0]/55"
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
                    ? "bg-[#EF6464]"
                    : "bg-gradient-to-r from-[#36E6A0] to-[#D5C6A1]"
                )}
              />
            </div>

            {validationMessage && (
              <p
                id={validationId}
                role="alert"
                className="mt-2 flex items-center gap-1.5 text-xs text-[#FFDAD6]"
              >
                <AlertCircle
                  className="h-3.5 w-3.5 shrink-0 text-[#EF6464]"
                  aria-hidden="true"
                />
                {validationMessage}
              </p>
            )}
          </div>

          {onFollowUpDraftsChange && (
            <div className="space-y-3 rounded-[22px] border border-white/[0.07] bg-[#070B09]/80 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#F1F5F2]">
                    Follow-up Client Messages{" "}
                    <span className="font-normal text-[#7D8C84]">
                      (Optional Thread)
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#84928B]">
                    Add pasted emails or chats to analyse together with Message
                    1 ({totalMessageCount}/{MAX_MESSAGES_PER_THREAD} messages •{" "}
                    {totalThreadChars.toLocaleString("en-US")}/
                    {MAX_TOTAL_THREAD_CHARS.toLocaleString("en-US")} chars).
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline-emerald"
                  size="sm"
                  onClick={handleAddFollowUp}
                  disabled={
                    isLoading || totalMessageCount >= MAX_MESSAGES_PER_THREAD
                  }
                  className="rounded-full"
                >
                  <MessageSquarePlus
                    className="h-3.5 w-3.5 text-[#36E6A0]"
                    aria-hidden="true"
                  />
                  Add Follow-Up Message
                </Button>
              </div>

              {followUpDrafts.length > 0 && (
                <div className="space-y-3">
                  {followUpDrafts.map((draft, idx) => {
                    const seqNum = idx + 2;
                    const bodyOversized =
                      draft.body.length > DEFAULT_MAX_REQUEST_CHARS;
                    return (
                      <div
                        key={draft.id}
                        data-testid={`followup-draft-${seqNum}`}
                        className="space-y-2.5 rounded-2xl border border-white/[0.07] bg-[#060908]/95 p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded-full bg-[#10221A] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#36E6A0]">
                            Message {seqNum}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveFollowUp(draft.id)}
                            disabled={isLoading}
                            aria-label={`Remove follow-up message ${seqNum}`}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#EF6464]/35 px-2.5 py-1 text-[11px] text-[#EF6464] transition-colors hover:bg-[#EF6464]/15 disabled:opacity-45"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            Remove
                          </button>
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor={`${draft.id}-source`}
                              className="mb-1 block text-[11px] text-[#9AA69F]"
                            >
                              Message Source
                            </label>
                            <CustomDropdown<FollowUpDraftItem["sourceType"]>
                              id={`${draft.id}-source`}
                              options={FOLLOWUP_SOURCE_OPTIONS}
                              value={draft.sourceType}
                              onChange={(val) =>
                                handleUpdateFollowUp(draft.id, {
                                  sourceType: val,
                                })
                              }
                              disabled={isLoading}
                              nativeSelectLabel={`Message Source for Message ${seqNum}`}
                              size="sm"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`${draft.id}-label`}
                              className="mb-1 block text-[11px] text-[#9AA69F]"
                            >
                              Message Label
                            </label>
                            <Input
                              id={`${draft.id}-label`}
                              type="text"
                              value={draft.label}
                              maxLength={MAX_MESSAGE_LABEL_CHARS}
                              disabled={isLoading}
                              onChange={(e) =>
                                handleUpdateFollowUp(draft.id, {
                                  label: e.target.value,
                                })
                              }
                              placeholder={`Follow-up Message ${seqNum - 1}`}
                              className="h-8 rounded-full border-white/[0.08] bg-[#0B110E] px-3 text-xs"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor={`${draft.id}-body`}
                              className="block text-[11px] text-[#9AA69F]"
                            >
                              Follow-up Message {seqNum} Body
                            </label>
                            <span
                              className={cn(
                                "font-mono text-[11px]",
                                bodyOversized
                                  ? "text-[#EF6464]"
                                  : "text-[#7D8C84]"
                              )}
                            >
                              {draft.body.length.toLocaleString("en-US")} /{" "}
                              {DEFAULT_MAX_REQUEST_CHARS.toLocaleString("en-US")}
                            </span>
                          </div>
                          <Textarea
                            id={`${draft.id}-body`}
                            rows={3}
                            value={draft.body}
                            disabled={isLoading}
                            onChange={(e) => {
                              if (!touched) setTouched(true);
                              handleUpdateFollowUp(draft.id, {
                                body: e.target.value,
                              });
                            }}
                            placeholder="Paste exact follow-up email or chat wording here..."
                            className="mt-1 rounded-2xl border-white/[0.08] bg-[#0B110E] px-3.5 py-2 text-xs leading-relaxed"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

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
                : !errorMessage.toLowerCase().includes("retry")
                  ? " Your input is preserved — please retry shortly."
                  : ""}
            </Alert>
          )}

          {isLoading && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center justify-between gap-3 rounded-full bg-[#10221A]/90 px-4 py-2.5 text-sm text-[#F1F5F2]"
            >
              <div className="flex items-center gap-2.5">
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin text-[#36E6A0]"
                  aria-hidden="true"
                />
                <span>{LOADING_MESSAGES[loadingMessageIndex]}</span>
              </div>
              <span className="font-mono text-[10px] text-[#36E6A0]">
                VERIFYING
              </span>
            </div>
          )}

          {/* Footer */}
          <div className="flex flex-col gap-3 border-t border-white/[0.06] pt-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2 text-[11.5px] text-[#84928B] sm:max-w-xl">
              <ShieldAlert
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D5C6A1]"
                aria-hidden="true"
              />
              <span>
                External AI &amp; Guest Mode Notice: Text is sent to Google
                Gemini for structured analysis—avoid passwords or secrets. Guest
                results stay in temporary browser memory for this tab only.
              </span>
            </p>

            <div className="flex shrink-0 items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearClick}
                disabled={
                  isLoading ||
                  (!projectTitle && !requestText && followUpDrafts.length === 0)
                }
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
                className="rounded-full px-6 shadow-[0_0_24px_-6px_rgba(54,230,160,0.55)]"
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

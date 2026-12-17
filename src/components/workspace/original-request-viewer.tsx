"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileSearch,
  Loader2,
  Mail,
  MessageSquare,
  MessageSquarePlus,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import {
  CustomDropdown,
  type DropdownOption,
} from "@/components/workspace/custom-dropdown";
import { EvidenceHighlight } from "@/components/workspace/evidence-highlight";
import { formatUtcDateLabel } from "@/lib/formatters/date";
import { cn } from "@/lib/utils";
import {
  DEFAULT_MAX_REQUEST_CHARS,
  MAX_MESSAGE_LABEL_CHARS,
  MAX_MESSAGES_PER_THREAD,
  MAX_TOTAL_THREAD_CHARS,
} from "@/lib/validation/analysis-schema";
import {
  buildEvidenceSegments,
  type ConflictHighlightSpan,
} from "@/lib/workspace/evidence-segments";
import type {
  ClientMessageItem,
  ClientMessageSourceType,
  Requirement,
} from "@/types/analysis";
import type {
  ContradictionEvidenceRole,
  WorkspaceContradictionItem,
} from "@/types/contradiction";

export interface SelectedEvidenceTarget {
  requirementId: string;
  messageId?: string;
  evidenceStart?: number;
  evidenceEnd?: number;
}

export interface SelectedConflictTarget {
  conflictId: string;
  messageId?: string;
  role?: ContradictionEvidenceRole;
}

interface OriginalRequestViewerProps {
  originalRequest: string;
  messages?: ClientMessageItem[];
  requirements: Requirement[];
  contradictions?: WorkspaceContradictionItem[];
  selectedRequirementId: string | null;
  selectedEvidenceTarget?: SelectedEvidenceTarget | null;
  selectedConflictTarget?: SelectedConflictTarget | null;
  copiedKey: string | null;
  canAppendFollowUp?: boolean;
  isAppendingFollowUp?: boolean;
  isReanalyzingThread?: boolean;
  threadErrorMessage?: string | null;
  threadNoticeMessage?: string | null;
  onSelectRequirement: (requirementId: string) => void;
  onSelectConflict?: (conflictId: string) => void;
  onCopyOriginal: () => void;
  onAppendFollowUp?: (payload: {
    sourceType: "follow_up_email" | "client_chat" | "other";
    label: string;
    body: string;
  }) => Promise<boolean>;
  onReanalyzeThread?: () => Promise<void>;
}

const SOURCE_TYPE_LABEL: Record<ClientMessageSourceType, string> = {
  original_request: "Original Request",
  follow_up_email: "Follow-up Email",
  client_chat: "Client Chat",
  other: "Other Message",
};

const FOLLOWUP_SOURCE_OPTIONS: DropdownOption<
  "follow_up_email" | "client_chat" | "other"
>[] = [
  { value: "follow_up_email", label: "Follow-up Email" },
  { value: "client_chat", label: "Client Chat" },
  { value: "other", label: "Other Client Message" },
];

function buildRequirementsForMessage(
  msg: ClientMessageItem,
  allRequirements: Requirement[]
): Requirement[] {
  const mapped: Requirement[] = [];

  for (const req of allRequirements) {
    if (
      req.status === "missing" ||
      req.provenanceType === "clarification_answer" ||
      req.provenanceType === "human_edit"
    ) {
      continue;
    }

    if (req.evidenceReferences && req.evidenceReferences.length > 0) {
      for (const ref of req.evidenceReferences) {
        if (ref.messageId === msg.id) {
          mapped.push({
            ...req,
            evidenceQuote: ref.evidenceQuote,
            evidenceStart: ref.evidenceStart,
            evidenceEnd: ref.evidenceEnd,
          });
        }
      }
      continue;
    }

    if (msg.sequenceNumber === 1 && req.provenanceType !== "client_message") {
      mapped.push(req);
    }
  }

  return mapped;
}

export function OriginalRequestViewer({
  originalRequest,
  messages,
  requirements,
  contradictions = [],
  selectedRequirementId,
  selectedEvidenceTarget,
  selectedConflictTarget,
  copiedKey,
  canAppendFollowUp = false,
  isAppendingFollowUp = false,
  isReanalyzingThread = false,
  threadErrorMessage = null,
  threadNoticeMessage = null,
  onSelectRequirement,
  onSelectConflict,
  onCopyOriginal,
  onAppendFollowUp,
  onReanalyzeThread,
}: OriginalRequestViewerProps) {
  const segmentRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const conflictSegmentRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [collapsedOverrides, setCollapsedOverrides] = useState<
    Record<string, boolean>
  >({});

  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [draftSourceType, setDraftSourceType] = useState<
    "follow_up_email" | "client_chat" | "other"
  >("follow_up_email");
  const [draftLabel, setDraftLabel] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);

  const threadMessages: ClientMessageItem[] = useMemo(() => {
    if (messages && messages.length > 0) return messages;
    return [
      {
        id: "msg-1",
        sequenceNumber: 1,
        label: "Original Request",
        sourceType: "original_request",
        body: originalRequest,
      },
    ];
  }, [messages, originalRequest]);

  const isMultiMessage = threadMessages.length > 1;
  const totalThreadChars = threadMessages.reduce(
    (sum, m) => sum + m.body.length,
    0
  );
  const hasPendingMessages = threadMessages.some(
    (m) => m.analysisStatus === "pending_analysis"
  );

  const selectedRequirement = selectedRequirementId
    ? requirements.find((r) => r.id === selectedRequirementId)
    : undefined;

  const activeTargetMessageId = useMemo(() => {
    if (selectedEvidenceTarget?.messageId) {
      return selectedEvidenceTarget.messageId;
    }
    if (selectedRequirement?.evidenceReferences?.[0]?.messageId) {
      return selectedRequirement.evidenceReferences[0].messageId;
    }
    if (selectedRequirement?.sourceMessageId) {
      return selectedRequirement.sourceMessageId;
    }
    return threadMessages[0]?.id;
  }, [selectedEvidenceTarget, selectedRequirement, threadMessages]);

  const conflictMessageIds = useMemo(() => {
    const ids = new Set<string>();
    if (!selectedConflictTarget) return ids;
    const active = contradictions.find(
      (c) => c.id === selectedConflictTarget.conflictId
    );
    if (!active) return ids;
    for (const ev of active.evidence) {
      if (ev.sourceType === "client_message" && ev.messageId) {
        ids.add(ev.messageId);
      } else if (ev.sourceSequence) {
        const match = threadMessages.find(
          (m) => m.sequenceNumber === ev.sourceSequence
        );
        if (match) ids.add(match.id);
      }
    }
    return ids;
  }, [selectedConflictTarget, contradictions, threadMessages]);

  const perMessageSegments = useMemo(() => {
    const visibleContradictions = contradictions.filter(
      (c) =>
        c.resolutionStatus === "open" ||
        c.id === selectedConflictTarget?.conflictId
    );

    return threadMessages.map((msg) => {
      const msgReqs = buildRequirementsForMessage(msg, requirements);
      const activeReqIdForMsg =
        activeTargetMessageId === msg.id ? selectedRequirementId : null;

      const msgConflictSpans: ConflictHighlightSpan[] = [];
      for (const conflict of visibleContradictions) {
        for (const ev of conflict.evidence) {
          if (ev.sourceType !== "client_message") continue;
          const matchesMessage =
            ev.messageId === msg.id ||
            (ev.sourceSequence === msg.sequenceNumber && !ev.messageId);
          if (
            matchesMessage &&
            typeof ev.evidenceStart === "number" &&
            typeof ev.evidenceEnd === "number"
          ) {
            msgConflictSpans.push({
              conflictId: conflict.id,
              role: ev.role,
              start: ev.evidenceStart,
              end: ev.evidenceEnd,
              quote: ev.evidenceQuote,
            });
          }
        }
      }

      return {
        msg,
        segments: buildEvidenceSegments(
          msg.body,
          msgReqs,
          activeReqIdForMsg,
          msgConflictSpans,
          selectedConflictTarget ?? null
        ),
      };
    });
  }, [
    threadMessages,
    requirements,
    contradictions,
    selectedRequirementId,
    activeTargetMessageId,
    selectedConflictTarget,
  ]);

  useEffect(() => {
    if (!selectedRequirementId) return;
    const targetKey = activeTargetMessageId
      ? `${activeTargetMessageId}:${selectedRequirementId}`
      : selectedRequirementId;
    const node =
      segmentRefs.current.get(targetKey) ??
      segmentRefs.current.get(selectedRequirementId);
    if (node && typeof node.scrollIntoView === "function") {
      node.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [selectedRequirementId, activeTargetMessageId, selectedEvidenceTarget]);

  useEffect(() => {
    if (!selectedConflictTarget) return;
    const exactKey = selectedConflictTarget.role
      ? `${selectedConflictTarget.conflictId}:${selectedConflictTarget.role}`
      : selectedConflictTarget.conflictId;
    const msgScopedKey = selectedConflictTarget.messageId
      ? `${selectedConflictTarget.messageId}:${exactKey}`
      : exactKey;
    const node =
      conflictSegmentRefs.current.get(msgScopedKey) ??
      conflictSegmentRefs.current.get(exactKey) ??
      conflictSegmentRefs.current.get(selectedConflictTarget.conflictId);
    if (node && typeof node.scrollIntoView === "function") {
      node.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [selectedConflictTarget]);

  function makeRegisterSegmentRef(messageId: string) {
    return (requirementId: string, node: HTMLButtonElement | null) => {
      const compositeKey = `${messageId}:${requirementId}`;
      if (node) {
        segmentRefs.current.set(compositeKey, node);
        segmentRefs.current.set(requirementId, node);
      } else {
        segmentRefs.current.delete(compositeKey);
      }
    };
  }

  function makeRegisterConflictRef(messageId: string) {
    return (conflictKey: string, node: HTMLButtonElement | null) => {
      const compositeKey = `${messageId}:${conflictKey}`;
      if (node) {
        conflictSegmentRefs.current.set(compositeKey, node);
        conflictSegmentRefs.current.set(conflictKey, node);
      } else {
        conflictSegmentRefs.current.delete(compositeKey);
      }
    };
  }

  function isMessageExpanded(msgId: string): boolean {
    if (selectedRequirementId && activeTargetMessageId === msgId) {
      return true;
    }
    if (conflictMessageIds.has(msgId)) {
      return true;
    }
    return collapsedOverrides[msgId] !== true;
  }

  function toggleMessageExpanded(msgId: string) {
    const currentlyExpanded = isMessageExpanded(msgId);
    setCollapsedOverrides((prev) => ({
      ...prev,
      [msgId]: currentlyExpanded,
    }));
  }

  async function handleComposerSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onAppendFollowUp || isAppendingFollowUp || isReanalyzingThread) return;

    const cleanLabel =
      draftLabel.trim() || `Follow-up Message ${threadMessages.length}`;
    if (draftBody.trim().length === 0) {
      setDraftError("Please paste the follow-up message text before saving.");
      return;
    }
    if (draftBody.length > DEFAULT_MAX_REQUEST_CHARS) {
      setDraftError(
        `Follow-up message exceeds ${DEFAULT_MAX_REQUEST_CHARS.toLocaleString("en-US")} characters.`
      );
      return;
    }
    if (threadMessages.length >= MAX_MESSAGES_PER_THREAD) {
      setDraftError(
        `Maximum of ${MAX_MESSAGES_PER_THREAD} messages reached for this thread.`
      );
      return;
    }
    if (totalThreadChars + draftBody.length > MAX_TOTAL_THREAD_CHARS) {
      setDraftError(
        `Combined conversation cannot exceed ${MAX_TOTAL_THREAD_CHARS.toLocaleString("en-US")} characters.`
      );
      return;
    }

    setDraftError(null);
    const ok = await onAppendFollowUp({
      sourceType: draftSourceType,
      label: cleanLabel.slice(0, MAX_MESSAGE_LABEL_CHARS),
      body: draftBody,
    });
    if (ok) {
      setDraftLabel("");
      setDraftBody("");
      setIsComposerOpen(false);
    }
  }

  const isCopied = copiedKey === "original";
  const citedCount = requirements.filter((r) => Boolean(r.evidenceQuote)).length;

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-label="Untouched original client request"
        className="relative flex flex-col rounded-[26px] border border-white/[0.08] bg-[#090E0C]/88 p-5 shadow-[0_20px_50px_-26px_rgba(0,0,0,0.88)] backdrop-blur-xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#10221A] text-[#36E6A0]">
              <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-editorial text-base font-bold text-[#F1F5F2]">
                {isMultiMessage
                  ? `Client Conversation Thread (${threadMessages.length})`
                  : "Original Client Request"}
              </h2>
              <p className="text-[11px] text-[#84928B]">
                {isMultiMessage
                  ? `${citedCount} cited quotes · ${totalThreadChars.toLocaleString("en-US")} thread chars`
                  : `${citedCount} cited quotes · ${originalRequest.length.toLocaleString("en-US")} chars`}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant={isCopied ? "outline-emerald" : "secondary"}
            size="compact"
            onClick={onCopyOriginal}
            className="rounded-full"
          >
            {isCopied ? (
              <>
                <Check
                  className="h-3.5 w-3.5 text-[#36E6A0]"
                  aria-hidden="true"
                />
                {isMultiMessage ? "Copied Original" : "Copied Request"}
              </>
            ) : (
              <>
                <Copy
                  className="h-3.5 w-3.5 text-[#9AA69F]"
                  aria-hidden="true"
                />
                Copy Original Request
              </>
            )}
          </Button>
        </div>

        {/* Inline Legend Pills */}
        <div
          aria-label="Evidence highlight legend"
          className="flex flex-wrap items-center gap-1.5 pb-3 text-[11px] text-[#9AA69F]"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10221A]/85 px-2.5 py-0.5 text-[#C9FFE6]">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 rounded-full bg-[#36E6A0]"
            />
            Confirmed evidence
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#241B07]/85 px-2.5 py-0.5 text-[#FFE2A3]">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 rounded-full bg-[#F5B942]"
            />
            Unclear phrase
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] px-2.5 py-0.5 text-[#F1F5F2]">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 rounded-full bg-[#F1F5F2]"
            />
            Selected phrase
          </span>
          {contradictions.length > 0 && (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#291B07]/90 px-2.5 py-0.5 text-[#FDE68A]">
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-1.5 rounded-full bg-[#F59E0B]"
                />
                Conflict Side A
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2D1219]/90 px-2.5 py-0.5 text-[#FECDD3]">
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-1.5 rounded-full bg-[#FB7185]"
                />
                Conflict Side B
              </span>
            </>
          )}
        </div>

        {/* Pending reanalysis / error banners for saved follow-up messages */}
        {threadErrorMessage && (
          <Alert
            variant="error"
            className="mb-3 rounded-2xl"
            action={
              onReanalyzeThread ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="compact"
                  onClick={() => void onReanalyzeThread()}
                  disabled={isReanalyzingThread}
                  className="rounded-full"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Retry Re-analysis
                </Button>
              ) : undefined
            }
          >
            {threadErrorMessage}
          </Alert>
        )}

        {threadNoticeMessage && !threadErrorMessage && (
          <div
            role="status"
            className="mb-3 rounded-2xl border border-[#36E6A0]/35 bg-[#10221A]/80 px-3.5 py-2 text-xs text-[#C9FFE6]"
          >
            {threadNoticeMessage}
          </div>
        )}

        {hasPendingMessages && onReanalyzeThread && !threadErrorMessage && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F5B942]/40 bg-[#241B07]/85 p-3 text-xs text-[#FFE2A3]">
            <span>
              New follow-up message saved. Re-analyse thread to extract updated
              requirements.
            </span>
            <Button
              type="button"
              variant="primary"
              size="compact"
              onClick={() => void onReanalyzeThread()}
              disabled={isReanalyzingThread}
              className="rounded-full"
            >
              {isReanalyzingThread ? (
                <>
                  <Loader2
                    className="h-3 w-3 animate-spin"
                    aria-hidden="true"
                  />
                  Re-analysing...
                </>
              ) : (
                <>
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Re-analyse Thread
                </>
              )}
            </Button>
          </div>
        )}

        {/* Untouched source text — Single-message OR Interactive Multi-Message Thread */}
        {!isMultiMessage ? (
          <div className="max-h-[340px] overflow-y-auto rounded-[20px] bg-[#050807]/95 p-4 font-sans text-[14.5px] leading-[1.85] break-words whitespace-pre-wrap text-[#F1F5F2]">
            {perMessageSegments[0]?.segments.map((segment) => (
              <EvidenceHighlight
                key={`${segment.start}-${segment.end}`}
                segment={segment}
                onSelectRequirement={onSelectRequirement}
                onSelectConflict={onSelectConflict}
                registerSegmentRef={makeRegisterSegmentRef(
                  perMessageSegments[0]!.msg.id
                )}
                registerConflictSegmentRef={makeRegisterConflictRef(
                  perMessageSegments[0]!.msg.id
                )}
              />
            ))}
          </div>
        ) : (
          <div
            data-testid="message-thread-viewer"
            className="max-h-[460px] space-y-2.5 overflow-y-auto pr-0.5"
          >
            {perMessageSegments.map(({ msg, segments }) => {
              const expanded = isMessageExpanded(msg.id);
              const isTargetMsg =
                (Boolean(selectedRequirementId) &&
                  activeTargetMessageId === msg.id) ||
                conflictMessageIds.has(msg.id);

              return (
                <div
                  key={msg.id}
                  data-testid={`thread-message-${msg.sequenceNumber}`}
                  className={cn(
                    "rounded-[20px] border bg-[#050807]/95 transition-colors",
                    isTargetMsg
                      ? "border-[#36E6A0]/65 ring-1 ring-[#36E6A0]/30"
                      : "border-white/[0.08]"
                  )}
                >
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => toggleMessageExpanded(msg.id)}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left"
                  >
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#10221A] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#36E6A0]">
                        #{msg.sequenceNumber}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#F1F5F2]">
                        {msg.sourceType === "follow_up_email" ? (
                          <Mail
                            className="h-3.5 w-3.5 text-[#36E6A0]"
                            aria-hidden="true"
                          />
                        ) : (
                          <MessageSquare
                            className="h-3.5 w-3.5 text-[#36E6A0]"
                            aria-hidden="true"
                          />
                        )}
                        {msg.label}
                      </span>
                      <span className="rounded-full bg-white/[0.05] px-2 py-0.5 text-[10px] text-[#9AA69F]">
                        {SOURCE_TYPE_LABEL[msg.sourceType]}
                      </span>
                      {msg.analysisStatus === "pending_analysis" && (
                        <span className="rounded-full border border-[#F5B942]/40 bg-[#2B1F06] px-2 py-0.5 text-[10px] font-semibold text-[#FFE2A3]">
                          Pending Analysis
                        </span>
                      )}
                      {msg.createdAt && (
                        <span className="font-mono text-[10px] text-[#7D8C84]">
                          {formatUtcDateLabel(msg.createdAt)}
                        </span>
                      )}
                    </div>
                    {expanded ? (
                      <ChevronUp
                        className="h-4 w-4 shrink-0 text-[#9AA69F]"
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronDown
                        className="h-4 w-4 shrink-0 text-[#9AA69F]"
                        aria-hidden="true"
                      />
                    )}
                  </button>

                  {expanded && (
                    <div className="border-t border-white/[0.07] px-3.5 py-3 font-sans text-[14px] leading-[1.8] break-words whitespace-pre-wrap text-[#F1F5F2]">
                      {segments.map((segment) => (
                        <EvidenceHighlight
                          key={`${msg.id}-${segment.start}-${segment.end}`}
                          segment={segment}
                          onSelectRequirement={onSelectRequirement}
                          onSelectConflict={onSelectConflict}
                          registerSegmentRef={makeRegisterSegmentRef(msg.id)}
                          registerConflictSegmentRef={makeRegisterConflictRef(
                            msg.id
                          )}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Live Traceability Inspector Footer */}
        {selectedRequirement ? (
          <motion.div
            key={selectedRequirement.id}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
            aria-live="polite"
            className={cn(
              "mt-3.5 rounded-[20px] p-3.5 text-xs",
              selectedRequirement.status === "confirmed"
                ? "bg-[#0D1E16]/95"
                : selectedRequirement.status === "unclear"
                  ? "bg-[#1C1609]/95"
                  : "bg-[#1C0E0F]/95"
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-medium text-[#F1F5F2]">
                Selected: <span>{selectedRequirement.title}</span>
              </div>
              {selectedEvidenceTarget?.evidenceStart !== undefined &&
              selectedEvidenceTarget.evidenceEnd !== undefined ? (
                <span className="rounded-full bg-[#060908] px-2.5 py-0.5 font-mono text-[10.5px] text-[#D5C6A1]">
                  [
                  {threadMessages.find((m) => m.id === activeTargetMessageId)
                    ?.label ?? "Source"}{" "}
                  chars {selectedEvidenceTarget.evidenceStart}–
                  {selectedEvidenceTarget.evidenceEnd}]
                </span>
              ) : selectedRequirement.evidenceStart !== null &&
                selectedRequirement.evidenceEnd !== null ? (
                <span className="rounded-full bg-[#060908] px-2.5 py-0.5 font-mono text-[10.5px] text-[#D5C6A1]">
                  [
                  {isMultiMessage
                    ? `${threadMessages.find((m) => m.id === activeTargetMessageId)?.label ?? "Source"} `
                    : ""}
                  chars {selectedRequirement.evidenceStart}–
                  {selectedRequirement.evidenceEnd}]
                </span>
              ) : selectedRequirement.provenanceType ===
                "clarification_answer" ? (
                <span className="rounded-full bg-[#0B1E2A] px-2.5 py-0.5 font-mono text-[10.5px] text-sky-300">
                  (Verified via approved client clarification answer)
                </span>
              ) : (
                <span className="font-mono text-[10.5px] text-[#EF6464]">
                  (Not specified in the original request)
                </span>
              )}
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#A4B2AB]">
              {selectedRequirement.explanation}
            </p>
          </motion.div>
        ) : (
          <div className="mt-3.5 flex items-center gap-2 rounded-full bg-white/[0.03] px-3.5 py-2 text-[11.5px] text-[#7D8C84]">
            <Sparkles
              className="h-3.5 w-3.5 shrink-0 text-[#36E6A0]"
              aria-hidden="true"
            />
            <span>
              Click any highlighted phrase above or a requirement quote to
              inspect its exact span.
            </span>
          </div>
        )}

        {/* Saved Project Follow-Up Composer */}
        {canAppendFollowUp && onAppendFollowUp && (
          <div className="mt-3.5 border-t border-white/[0.07] pt-3.5">
            {!isComposerOpen ? (
              <Button
                type="button"
                variant="outline-emerald"
                size="sm"
                onClick={() => {
                  setDraftError(null);
                  setDraftLabel(`Follow-up Message ${threadMessages.length}`);
                  setIsComposerOpen(true);
                }}
                disabled={
                  isAppendingFollowUp ||
                  isReanalyzingThread ||
                  threadMessages.length >= MAX_MESSAGES_PER_THREAD
                }
                className="w-full justify-center rounded-full"
              >
                <MessageSquarePlus
                  className="h-3.5 w-3.5 text-[#36E6A0]"
                  aria-hidden="true"
                />
                Add Follow-Up Message to Saved Project
              </Button>
            ) : (
              <form
                onSubmit={(e) => void handleComposerSubmit(e)}
                className="space-y-3 rounded-[22px] border border-white/[0.08] bg-[#060908]/95 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#F1F5F2]">
                    Append Follow-Up Client Message (#
                    {threadMessages.length + 1})
                  </h3>
                  <span className="font-mono text-[11px] text-[#7D8C84]">
                    {totalThreadChars.toLocaleString("en-US")}/
                    {MAX_TOTAL_THREAD_CHARS.toLocaleString("en-US")} thread
                    chars
                  </span>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="saved-followup-source"
                      className="mb-1 block text-[11px] text-[#9AA69F]"
                    >
                      Source Type
                    </label>
                    <CustomDropdown<
                      "follow_up_email" | "client_chat" | "other"
                    >
                      id="saved-followup-source"
                      options={FOLLOWUP_SOURCE_OPTIONS}
                      value={draftSourceType}
                      onChange={(val) => setDraftSourceType(val)}
                      nativeSelectLabel="Source Type"
                      size="sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="saved-followup-label"
                      className="mb-1 block text-[11px] text-[#9AA69F]"
                    >
                      Message Label
                    </label>
                    <Input
                      id="saved-followup-label"
                      type="text"
                      value={draftLabel}
                      maxLength={MAX_MESSAGE_LABEL_CHARS}
                      onChange={(e) => setDraftLabel(e.target.value)}
                      placeholder="e.g., Follow-up Email #2"
                      className="h-8 rounded-full border-white/[0.08] bg-[#0B110E] px-3 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="saved-followup-body"
                      className="block text-[11px] text-[#9AA69F]"
                    >
                      Follow-Up Message Text
                    </label>
                    <span className="font-mono text-[11px] text-[#7D8C84]">
                      {draftBody.length}/{DEFAULT_MAX_REQUEST_CHARS}
                    </span>
                  </div>
                  <Textarea
                    id="saved-followup-body"
                    rows={3}
                    value={draftBody}
                    onChange={(e) => setDraftBody(e.target.value)}
                    placeholder="Paste the exact follow-up email or chat message received from the client..."
                    className="mt-1 rounded-2xl border-white/[0.08] bg-[#0B110E] px-3.5 py-2 text-xs leading-relaxed"
                  />
                </div>

                {draftError && (
                  <p role="alert" className="text-xs text-[#EF6464]">
                    {draftError}
                  </p>
                )}

                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="compact"
                    onClick={() => setIsComposerOpen(false)}
                    disabled={isAppendingFollowUp || isReanalyzingThread}
                    className="rounded-full"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="compact"
                    disabled={isAppendingFollowUp || isReanalyzingThread}
                    className="rounded-full"
                  >
                    {isAppendingFollowUp || isReanalyzingThread ? (
                      <>
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                        {isAppendingFollowUp
                          ? "Saving Message..."
                          : "Re-analysing Thread..."}
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        Save &amp; Re-analyse Thread
                      </>
                    )}
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </section>
    </MotionConfig>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Loader2,
  Mail,
  MessageSquare,
  MessageSquarePlus,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { EvidenceHighlight } from "@/components/workspace/evidence-highlight";
import { formatUtcDateLabel } from "@/lib/formatters/date";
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

    // Legacy single-message fallback: associate only with Message 1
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

  return (
    <section
      aria-label="Untouched original client request"
      className="flex flex-col rounded-xl border border-[#272B29] bg-[#0E1010] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#272B29] pb-3">
        <div>
          <h2 className="text-sm font-semibold text-[#F4F4F5] sm:text-base">
            {isMultiMessage
              ? `Client Conversation Thread (${threadMessages.length})`
              : "Original Client Request"}
          </h2>
          <p className="text-xs text-[#71717A]">
            {isMultiMessage
              ? "Immutable ordered client messages with per-message character offsets"
              : "Untouched source wording with verified character offsets"}
          </p>
        </div>

        <button
          type="button"
          onClick={onCopyOriginal}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#272B29] bg-[#141616] px-3 py-1.5 text-xs font-medium text-[#F4F4F5] transition-colors hover:border-[#16D364]/60 hover:bg-[#1B1E1C]"
        >
          {isCopied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#16D364]" aria-hidden="true" />
              {isMultiMessage ? "Copied Original" : "Copied Request"}
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-[#A1A1AA]" aria-hidden="true" />
              Copy Original Request
            </>
          )}
        </button>
      </div>

      {/* Evidence Legend */}
      <div
        aria-label="Evidence highlight legend"
        className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[#A1A1AA]"
      >
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-xs border-b-2 border-[#16D364] bg-[#16D364]/30"
          />
          Confirmed evidence
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-xs border-b-2 border-[#F5B942] bg-[#F5B942]/30"
          />
          Unclear phrase
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-xs border-b-2 border-[#F4F4F5] bg-[#16D364]/50"
          />
          Selected phrase
        </span>
        {contradictions.length > 0 && (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 rounded-xs border-b-2 border-[#F59E0B] bg-[#F59E0B]/30"
              />
              Conflict Side A
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 rounded-xs border-b-2 border-[#FB7185] bg-[#FB7185]/30"
              />
              Conflict Side B
            </span>
          </>
        )}
      </div>

      {/* Pending reanalysis / error banners for persisted follow-up messages */}
      {threadErrorMessage && (
        <div
          role="alert"
          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#EF6464]/45 bg-[#EF6464]/10 p-3 text-xs text-[#EF6464]"
        >
          <span className="flex items-start gap-1.5">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{threadErrorMessage}</span>
          </span>
          {onReanalyzeThread && (
            <button
              type="button"
              onClick={() => void onReanalyzeThread()}
              disabled={isReanalyzingThread}
              className="inline-flex min-h-[28px] items-center gap-1 rounded border border-[#EF6464]/50 bg-[#141616] px-2.5 py-1 text-[11px] font-semibold text-[#F4F4F5] disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Retry Re-analysis
            </button>
          )}
        </div>
      )}

      {threadNoticeMessage && !threadErrorMessage && (
        <div
          role="status"
          className="mt-3 rounded-lg border border-[#16D364]/40 bg-[#075C32]/20 px-3 py-2 text-xs text-[#16D364]"
        >
          {threadNoticeMessage}
        </div>
      )}

      {hasPendingMessages && onReanalyzeThread && !threadErrorMessage && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F5B942]/45 bg-[#F5B942]/10 p-3 text-xs text-[#F5B942]">
          <span>
            New follow-up message saved. Re-analyse thread to extract updated
            requirements.
          </span>
          <button
            type="button"
            onClick={() => void onReanalyzeThread()}
            disabled={isReanalyzingThread}
            className="inline-flex min-h-[30px] items-center gap-1.5 rounded-md bg-[#F5B942] px-3 py-1 text-[11px] font-semibold text-[#080909] disabled:opacity-50"
          >
            {isReanalyzingThread ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                Re-analysing...
              </>
            ) : (
              <>
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Re-analyse Thread
              </>
            )}
          </button>
        </div>
      )}

      {/* Untouched source text — Single-message OR Interactive Multi-Message Thread */}
      {!isMultiMessage ? (
        <div className="mt-3 max-h-[420px] overflow-y-auto rounded-lg border border-[#272B29] bg-[#141616] p-4 font-sans text-sm leading-7 break-words whitespace-pre-wrap text-[#F4F4F5]">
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
          className="mt-3 max-h-[540px] space-y-2.5 overflow-y-auto pr-0.5"
        >
          {perMessageSegments.map(({ msg, segments }) => {
            const expanded = isMessageExpanded(msg.id);
            const isTargetMsg =
              (Boolean(selectedRequirementId) && activeTargetMessageId === msg.id) ||
              conflictMessageIds.has(msg.id);

            return (
              <div
                key={msg.id}
                data-testid={`thread-message-${msg.sequenceNumber}`}
                className={`rounded-lg border transition-colors ${
                  isTargetMsg
                    ? "border-[#16D364]/70 bg-[#141616]"
                    : "border-[#272B29] bg-[#141616]"
                }`}
              >
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => toggleMessageExpanded(msg.id)}
                  className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="rounded bg-[#0E1010] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#16D364]">
                      #{msg.sequenceNumber}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#F4F4F5]">
                      {msg.sourceType === "follow_up_email" ? (
                        <Mail
                          className="h-3.5 w-3.5 text-[#16D364]"
                          aria-hidden="true"
                        />
                      ) : (
                        <MessageSquare
                          className="h-3.5 w-3.5 text-[#16D364]"
                          aria-hidden="true"
                        />
                      )}
                      {msg.label}
                    </span>
                    <span className="rounded border border-[#272B29] bg-[#0E1010] px-1.5 py-0.5 text-[10px] text-[#A1A1AA]">
                      {SOURCE_TYPE_LABEL[msg.sourceType]}
                    </span>
                    {msg.analysisStatus === "pending_analysis" && (
                      <span className="rounded border border-[#F5B942]/40 bg-[#F5B942]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#F5B942]">
                        Pending Analysis
                      </span>
                    )}
                    {msg.createdAt && (
                      <span className="text-[10px] text-[#71717A]">
                        {formatUtcDateLabel(msg.createdAt)}
                      </span>
                    )}
                  </div>
                  {expanded ? (
                    <ChevronUp
                      className="h-4 w-4 shrink-0 text-[#A1A1AA]"
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronDown
                      className="h-4 w-4 shrink-0 text-[#A1A1AA]"
                      aria-hidden="true"
                    />
                  )}
                </button>

                {expanded && (
                  <div className="border-t border-[#272B29] px-3.5 py-3 font-sans text-sm leading-7 break-words whitespace-pre-wrap text-[#F4F4F5]">
                    {segments.map((segment) => (
                      <EvidenceHighlight
                        key={`${msg.id}-${segment.start}-${segment.end}`}
                        segment={segment}
                        onSelectRequirement={onSelectRequirement}
                        onSelectConflict={onSelectConflict}
                        registerSegmentRef={makeRegisterSegmentRef(msg.id)}
                        registerConflictSegmentRef={makeRegisterConflictRef(msg.id)}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Selected Evidence summary */}
      {selectedRequirement && (
        <div
          aria-live="polite"
          className="mt-3 rounded-lg border border-[#272B29] bg-[#141616] px-3 py-2 text-xs text-[#A1A1AA]"
        >
          <span className="font-medium text-[#F4F4F5]">Selected:</span>{" "}
          {selectedRequirement.title}
          {selectedEvidenceTarget?.evidenceStart !== undefined &&
          selectedEvidenceTarget.evidenceEnd !== undefined ? (
            <span className="ml-2 font-mono text-[#71717A]">
              [
              {threadMessages.find((m) => m.id === activeTargetMessageId)
                ?.label ?? "Source"}{" "}
              chars {selectedEvidenceTarget.evidenceStart}–
              {selectedEvidenceTarget.evidenceEnd}]
            </span>
          ) : selectedRequirement.evidenceStart !== null &&
            selectedRequirement.evidenceEnd !== null ? (
            <span className="ml-2 font-mono text-[#71717A]">
              [
              {isMultiMessage
                ? `${threadMessages.find((m) => m.id === activeTargetMessageId)?.label ?? "Source"} `
                : ""}
              chars {selectedRequirement.evidenceStart}–
              {selectedRequirement.evidenceEnd}]
            </span>
          ) : selectedRequirement.provenanceType === "clarification_answer" ? (
            <span className="ml-2 text-sky-300">
              (Verified via approved client clarification answer)
            </span>
          ) : (
            <span className="ml-2 text-[#EF6464]">
              (Not specified in the original request)
            </span>
          )}
        </div>
      )}

      {/* Saved Project Follow-Up Composer */}
      {canAppendFollowUp && onAppendFollowUp && (
        <div className="mt-3 border-t border-[#272B29] pt-3">
          {!isComposerOpen ? (
            <button
              type="button"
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
              className="inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#16D364]/45 bg-[#075C32]/25 px-3 py-1.5 text-xs font-semibold text-[#F4F4F5] hover:bg-[#075C32]/50 disabled:opacity-45"
            >
              <MessageSquarePlus
                className="h-3.5 w-3.5 text-[#16D364]"
                aria-hidden="true"
              />
              Add Follow-Up Message to Saved Project
            </button>
          ) : (
            <form
              onSubmit={(e) => void handleComposerSubmit(e)}
              className="space-y-3 rounded-lg border border-[#272B29] bg-[#141616] p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[#F4F4F5]">
                  Append Follow-Up Client Message (#{threadMessages.length + 1})
                </h3>
                <span className="text-[11px] text-[#71717A]">
                  {totalThreadChars.toLocaleString("en-US")}/
                  {MAX_TOTAL_THREAD_CHARS.toLocaleString("en-US")} thread chars
                </span>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="saved-followup-source"
                    className="block text-[11px] text-[#A1A1AA]"
                  >
                    Source Type
                  </label>
                  <select
                    id="saved-followup-source"
                    value={draftSourceType}
                    onChange={(e) =>
                      setDraftSourceType(
                        e.target.value as
                          | "follow_up_email"
                          | "client_chat"
                          | "other"
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-[#272B29] bg-[#0E1010] px-2.5 py-1.5 text-xs text-[#F4F4F5]"
                  >
                    <option value="follow_up_email">Follow-up Email</option>
                    <option value="client_chat">Client Chat</option>
                    <option value="other">Other Client Message</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="saved-followup-label"
                    className="block text-[11px] text-[#A1A1AA]"
                  >
                    Message Label
                  </label>
                  <input
                    id="saved-followup-label"
                    type="text"
                    value={draftLabel}
                    maxLength={MAX_MESSAGE_LABEL_CHARS}
                    onChange={(e) => setDraftLabel(e.target.value)}
                    placeholder="e.g., Follow-up Email #2"
                    className="mt-1 w-full rounded-lg border border-[#272B29] bg-[#0E1010] px-2.5 py-1.5 text-xs text-[#F4F4F5]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="saved-followup-body"
                    className="block text-[11px] text-[#A1A1AA]"
                  >
                    Follow-Up Message Text
                  </label>
                  <span className="font-mono text-[11px] text-[#71717A]">
                    {draftBody.length}/{DEFAULT_MAX_REQUEST_CHARS}
                  </span>
                </div>
                <textarea
                  id="saved-followup-body"
                  rows={3}
                  value={draftBody}
                  onChange={(e) => setDraftBody(e.target.value)}
                  placeholder="Paste the exact follow-up email or chat message received from the client..."
                  className="mt-1 w-full rounded-lg border border-[#272B29] bg-[#0E1010] px-3 py-2 text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#16D364] focus:outline-none"
                />
              </div>

              {draftError && (
                <p role="alert" className="text-xs text-[#EF6464]">
                  {draftError}
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsComposerOpen(false)}
                  disabled={isAppendingFollowUp || isReanalyzingThread}
                  className="min-h-[32px] rounded-lg border border-[#272B29] bg-[#0E1010] px-3 py-1 text-xs text-[#A1A1AA] hover:text-[#F4F4F5]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAppendingFollowUp || isReanalyzingThread}
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-[#16D364] px-3.5 py-1 text-xs font-semibold text-[#080909] hover:bg-[#12B956] disabled:opacity-50"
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
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </section>
  );
}

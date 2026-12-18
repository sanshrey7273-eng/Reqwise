"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  RefreshCw,
  RotateCw,
  ShieldAlert,
  X,
} from "lucide-react";
import { ClarificationSessionInbox } from "@/components/workspace/clarification-session-inbox";
import { formatUtcDateLabel } from "@/lib/formatters/date";
import {
  ALLOWED_CLARIFICATION_EXPIRY_DAYS,
  DEFAULT_CLARIFICATION_EXPIRY_DAYS,
} from "@/lib/validation/clarification-schema";
import {
  createClarificationSessionViaApi,
  getClarificationSessionDetailViaApi,
  listClarificationSessionsViaApi,
  revokeClarificationSessionViaApi,
} from "@/lib/workspace/clarification-api";
import type {
  ClarificationExpiryDays,
  ClarificationSessionDto,
  ClarificationSessionStatus,
  CreateProjectClarificationSessionResponse,
  RequirementChangeProposalRecord,
} from "@/types/clarification";
import type { WorkspaceQuestion } from "@/types/workspace";

interface ClientClarificationsPanelProps {
  isAuthenticated: boolean;
  projectId?: string;
  questions: WorkspaceQuestion[];
  hasUnsavedEdits?: boolean;
  copiedKey: string | null;
  onCopyShareUrl: (shareUrl: string) => void;
  onProposalsApplied?: (
    appliedProposals: RequirementChangeProposalRecord[]
  ) => Promise<void>;
}

interface QuestionDraftConfig {
  selected: boolean;
  isRequired: boolean;
  questionText: string;
}

const SESSION_STATUS_STYLES: Record<
  ClarificationSessionStatus,
  { label: string; badgeClass: string }
> = {
  active: {
    label: "Active",
    badgeClass: "border-[#D4C4A8]/40 bg-[#D4C4A8]/15 text-[#D4C4A8]",
  },
  submitted: {
    label: "Submitted",
    badgeClass: "border-[#415A77]/55 bg-[#1B2D44] text-[#DCE6F2]",
  },
  expired: {
    label: "Expired",
    badgeClass: "border-[#D4B483]/40 bg-[#D4B483]/15 text-[#D4B483]",
  },
  revoked: {
    label: "Revoked",
    badgeClass: "border-[#C97B7B]/40 bg-[#C97B7B]/15 text-[#C97B7B]",
  },
};

const SESSION_LINK_STORAGE_PREFIX = "reqwise:clarify-links:";

function readStoredSessionLinks(
  projectId: string | undefined
): Record<string, string> {
  if (!projectId || typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(
      `${SESSION_LINK_STORAGE_PREFIX}${projectId}`
    );
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string" && v.includes("/clarify/")) {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function writeStoredSessionLinks(
  projectId: string | undefined,
  links: Record<string, string>
): void {
  if (!projectId || typeof window === "undefined") return;
  try {
    if (Object.keys(links).length === 0) {
      window.sessionStorage.removeItem(
        `${SESSION_LINK_STORAGE_PREFIX}${projectId}`
      );
    } else {
      window.sessionStorage.setItem(
        `${SESSION_LINK_STORAGE_PREFIX}${projectId}`,
        JSON.stringify(links)
      );
    }
  } catch {
    // Ignore storage quota/privacy mode failures
  }
}

function pickRemainingExpiryDays(expiresAtIso: string): ClarificationExpiryDays {
  const remainingMs = Date.parse(expiresAtIso) - Date.now();
  const remainingDays = Math.max(1, Math.ceil(remainingMs / 86_400_000));
  for (const allowed of ALLOWED_CLARIFICATION_EXPIRY_DAYS) {
    if (allowed >= remainingDays) return allowed;
  }
  return DEFAULT_CLARIFICATION_EXPIRY_DAYS;
}

export function ClientClarificationsPanel({
  isAuthenticated,
  projectId,
  questions,
  hasUnsavedEdits = false,
  copiedKey,
  onCopyShareUrl,
  onProposalsApplied,
}: ClientClarificationsPanelProps) {
  const canPersistSessions = Boolean(isAuthenticated && projectId);

  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [draftOverrides, setDraftOverrides] = useState<
    Record<string, Partial<QuestionDraftConfig>>
  >({});
  const [clientLabel, setClientLabel] = useState("");
  const [expiryDays, setExpiryDays] = useState<ClarificationExpiryDays>(
    DEFAULT_CLARIFICATION_EXPIRY_DAYS
  );

  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [generatedResult, setGeneratedResult] =
    useState<CreateProjectClarificationSessionResponse | null>(null);

  const [sessions, setSessions] = useState<ClarificationSessionDto[]>([]);
  const [loadedProjectId, setLoadedProjectId] = useState<string | null>(null);
  const [isRefreshingSessions, setIsRefreshingSessions] = useState(false);
  const [sessionsError, setSessionsError] = useState<string | null>(null);

  const [pendingRevokeSession, setPendingRevokeSession] =
    useState<ClarificationSessionDto | null>(null);
  const [selectedInboxSessionId, setSelectedInboxSessionId] = useState<
    string | null
  >(null);
  const [isRevoking, setIsRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [shareUrlsBySessionId, setShareUrlsBySessionId] = useState<
    Record<string, string>
  >({});
  const [copiedSessionId, setCopiedSessionId] = useState<string | null>(null);
  const [reissuingSessionId, setReissuingSessionId] = useState<string | null>(
    null
  );
  const [reissueError, setReissueError] = useState<string | null>(null);

  const isLoadingSessions =
    isRefreshingSessions ||
    (canPersistSessions && Boolean(projectId) && loadedProjectId !== projectId && !sessionsError);

  function getQuestionDraft(q: WorkspaceQuestion): QuestionDraftConfig {
    const override = draftOverrides[q.id];
    return {
      selected: override?.selected ?? true,
      isRequired: override?.isRequired ?? true,
      questionText: override?.questionText ?? q.question,
    };
  }

  useEffect(() => {
    if (!canPersistSessions || !projectId) {
      return;
    }

    let cancelled = false;
    async function fetchInitialSessions(targetProjectId: string) {
      const res = await listClarificationSessionsViaApi(targetProjectId);
      if (cancelled) return;
      if (!res.ok) {
        setSessionsError(res.message);
        setLoadedProjectId(targetProjectId);
        return;
      }
      setSessionsError(null);
      setSessions(res.sessions);
      const activeIds = new Set(
        res.sessions.filter((s) => s.status === "active").map((s) => s.id)
      );
      const stored = readStoredSessionLinks(targetProjectId);
      const filtered: Record<string, string> = {};
      for (const [sid, url] of Object.entries(stored)) {
        if (activeIds.has(sid)) {
          filtered[sid] = url;
        }
      }
      writeStoredSessionLinks(targetProjectId, filtered);
      setShareUrlsBySessionId(filtered);
      setLoadedProjectId(targetProjectId);
    }

    void fetchInitialSessions(projectId);
    return () => {
      cancelled = true;
    };
  }, [canPersistSessions, projectId]);

  const loadSessions = useCallback(async () => {
    if (!canPersistSessions || !projectId) {
      setSessions([]);
      return;
    }

    setIsRefreshingSessions(true);
    setSessionsError(null);
    const res = await listClarificationSessionsViaApi(projectId);
    setIsRefreshingSessions(false);
    setLoadedProjectId(projectId);
    if (!res.ok) {
      setSessionsError(res.message);
      return;
    }

    setSessions(res.sessions);
    const activeIds = new Set(
      res.sessions.filter((s) => s.status === "active").map((s) => s.id)
    );
    setShareUrlsBySessionId((prev) => {
      const merged = { ...readStoredSessionLinks(projectId), ...prev };
      const filtered: Record<string, string> = {};
      for (const [sid, url] of Object.entries(merged)) {
        if (activeIds.has(sid)) {
          filtered[sid] = url;
        }
      }
      writeStoredSessionLinks(projectId, filtered);
      return filtered;
    });
  }, [canPersistSessions, projectId]);

  function handleSelectAll() {
    setDraftOverrides((prev) => {
      const next: Record<string, Partial<QuestionDraftConfig>> = { ...prev };
      for (const q of questions) {
        next[q.id] = { ...prev[q.id], selected: true };
      }
      return next;
    });
  }

  function handleDeselectAll() {
    setDraftOverrides((prev) => {
      const next: Record<string, Partial<QuestionDraftConfig>> = { ...prev };
      for (const q of questions) {
        next[q.id] = { ...prev[q.id], selected: false };
      }
      return next;
    });
  }

  const selectedQuestions = questions.filter(
    (q) => getQuestionDraft(q).selected
  );

  async function handleGenerateLink(e: React.FormEvent) {
    e.preventDefault();
    if (!projectId || isGenerating) return;

    const prepared = selectedQuestions.map((q) => {
      const draft = getQuestionDraft(q);
      return {
        stableQuestionId: q.stableQuestionId ?? q.id,
        questionText: draft.questionText.trim(),
        isRequired: draft.isRequired,
      };
    });

    if (prepared.length === 0) {
      setGenerateError("Select at least one clarification question to share.");
      return;
    }

    if (prepared.some((item) => item.questionText.length === 0)) {
      setGenerateError("Selected clarification questions cannot be empty.");
      return;
    }

    setIsGenerating(true);
    setGenerateError(null);

    const trimmedLabel = clientLabel.trim();
    const res = await createClarificationSessionViaApi(projectId, {
      clientLabel: trimmedLabel.length > 0 ? trimmedLabel : null,
      expiryDays,
      questions: prepared,
    });

    setIsGenerating(false);

    if (!res.ok) {
      setGenerateError(res.message);
      return;
    }

    setGeneratedResult(res.data);
    setSessions((prev) => [res.data.session, ...prev]);
    setShareUrlsBySessionId((prev) => {
      const next = {
        ...prev,
        [res.data.session.id]: res.data.shareUrl,
      };
      writeStoredSessionLinks(projectId, next);
      return next;
    });
    setClientLabel("");
    setIsBuilderOpen(false);
  }

  async function handleCopySessionUrl(sessionId: string, shareUrl: string) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedSessionId(sessionId);
        window.setTimeout(() => {
          setCopiedSessionId((prev) => (prev === sessionId ? null : prev));
        }, 2000);
        return;
      }
    } catch {
      // Fallback to workspace clipboard handler below
    }
    onCopyShareUrl(shareUrl);
  }

  async function handleReissueSessionLink(item: ClarificationSessionDto) {
    if (!projectId || reissuingSessionId) return;
    setReissuingSessionId(item.id);
    setReissueError(null);

    try {
      const detailRes = await getClarificationSessionDetailViaApi(
        projectId,
        item.id
      );
      if (!detailRes.ok || detailRes.detail.questions.length === 0) {
        setReissueError(
          detailRes.ok
            ? "Session has no questions to share."
            : detailRes.message
        );
        return;
      }

      const createRes = await createClarificationSessionViaApi(projectId, {
        clientLabel: item.clientLabel ?? null,
        expiryDays: pickRemainingExpiryDays(item.expiresAt),
        questions: detailRes.detail.questions.map((q) => ({
          stableQuestionId: q.stableQuestionId,
          questionText: q.questionText,
          isRequired: q.isRequired,
        })),
      });

      if (!createRes.ok) {
        setReissueError(createRes.message);
        return;
      }

      const revokeRes = await revokeClarificationSessionViaApi(
        projectId,
        item.id
      );

      setGeneratedResult(createRes.data);
      setSessions((prev) => {
        const mapped = prev.map((entry) =>
          entry.id === item.id && revokeRes.ok ? revokeRes.session : entry
        );
        return [createRes.data.session, ...mapped];
      });
      setShareUrlsBySessionId((prev) => {
        const next = { ...prev };
        if (revokeRes.ok) {
          delete next[item.id];
        }
        next[createRes.data.session.id] = createRes.data.shareUrl;
        writeStoredSessionLinks(projectId, next);
        return next;
      });
    } finally {
      setReissuingSessionId(null);
    }
  }

  async function handleConfirmRevoke() {
    if (!projectId || !pendingRevokeSession || isRevoking) return;
    setIsRevoking(true);
    setRevokeError(null);

    const res = await revokeClarificationSessionViaApi(
      projectId,
      pendingRevokeSession.id
    );
    setIsRevoking(false);

    if (!res.ok) {
      setRevokeError(res.message);
      return;
    }

    setSessions((prev) =>
      prev.map((item) => (item.id === res.session.id ? res.session : item))
    );
    setShareUrlsBySessionId((prev) => {
      if (!(res.session.id in prev)) return prev;
      const next = { ...prev };
      delete next[res.session.id];
      writeStoredSessionLinks(projectId, next);
      return next;
    });
    if (generatedResult?.session.id === res.session.id) {
      setGeneratedResult(null);
    }
    setPendingRevokeSession(null);
  }

  const isShareUrlCopied = copiedKey === "clarify-share-url";

  return (
    <section
      aria-labelledby="client-clarifications-heading"
      className="space-y-4 rounded-xl border border-[#415A77] bg-[#1B263B] p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3
            id="client-clarifications-heading"
            className="flex items-center gap-2 text-sm font-semibold text-[#F4F1DE]"
          >
            <Link2 className="h-4 w-4 text-[#D4C4A8]" aria-hidden="true" />
            Client Clarifications & Shareable Links
          </h3>
          <p className="mt-1 text-xs text-[#C4CAD4]">
            Generate secure, expiring clarification links for clients without
            requiring them to create an account. Submitted answers appear below
            for review and requirement updates.
          </p>
        </div>

        {canPersistSessions && (
          <div className="flex flex-col items-end gap-1">
            <button
              type="button"
              onClick={() => {
                setIsBuilderOpen((prev) => !prev);
                setGenerateError(null);
              }}
              disabled={questions.length === 0}
              title={
                questions.length === 0
                  ? "No open clarification questions remain. All items are currently resolved or confirmed."
                  : "Create a secure shareable link for selected client questions"
              }
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#D4C4A8] px-3.5 py-1.5 text-xs font-semibold text-[#0D1B2A] transition-colors hover:bg-[#E2D5BE] disabled:opacity-40"
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              {isBuilderOpen ? "Close Link Builder" : "Generate Client Link"}
            </button>
            {questions.length === 0 && (
              <span className="text-[11px] text-[#9DB3A0]">
                All clarification questions are currently resolved.
              </span>
            )}
          </div>
        )}
      </div>

      {!isAuthenticated ? (
        <div
          role="note"
          className="rounded-lg border border-[#415A77] bg-[#1B263B] p-3 text-xs text-[#C4CAD4]"
        >
          <p className="font-medium text-[#F4F1DE]">
            Sign in and save this project to generate shareable client links
          </p>
          <p className="mt-1">
            Guest analysis works directly in browser memory. Creating persistent
            clarification sessions requires an authenticated saved project.{" "}
            <Link
              href="/login"
              className="font-medium text-[#D4C4A8] underline-offset-2 hover:underline"
            >
              Sign in
            </Link>{" "}
            or{" "}
            <Link
              href="/signup"
              className="font-medium text-[#D4C4A8] underline-offset-2 hover:underline"
            >
              create an account
            </Link>
            .
          </p>
        </div>
      ) : !projectId ? (
        <div
          role="note"
          className="rounded-lg border border-[#D4B483]/35 bg-[#D4B483]/10 p-3 text-xs text-[#F4F1DE]"
        >
          Save this project first using <strong>Save Project</strong> above
          before creating persistent client clarification links.
        </div>
      ) : (
        <>
          {hasUnsavedEdits && (
            <div
              role="note"
              className="rounded-lg border border-[#D4B483]/35 bg-[#D4B483]/10 px-3 py-2 text-xs text-[#D4B483]"
            >
              You have unsaved workspace edits. Save the project first if you
              added new questions before sharing them.
            </div>
          )}

          {generatedResult && (
            <div
              aria-live="polite"
              className="space-y-2.5 rounded-lg border border-[#D4C4A8]/45 bg-[#162829]/20 p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#D4C4A8]">
                    Shareable Client Link Ready (Shown Once)
                  </span>
                  <span className="rounded border border-[#415A77] bg-[#1B263B] px-2 py-0.5 text-[11px] text-[#C4CAD4]">
                    {generatedResult.isLocalOnly
                      ? "Localhost Development URL"
                      : "External Share URL"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setGeneratedResult(null)}
                  aria-label="Dismiss generated link banner"
                  className="rounded p-1 text-[#C4CAD4] hover:text-[#F4F1DE]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  readOnly
                  value={generatedResult.shareUrl}
                  aria-label="Generated client clarification share URL"
                  onFocus={(e) => e.currentTarget.select()}
                  className="min-w-0 flex-1 rounded-lg border border-[#415A77] bg-[#0D1B2A] px-3 py-2 font-mono text-xs text-[#F4F1DE] focus:border-[#D4C4A8] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => onCopyShareUrl(generatedResult.shareUrl)}
                  className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#D4C4A8] px-3.5 py-1.5 text-xs font-semibold text-[#0D1B2A] hover:bg-[#E2D5BE]"
                >
                  {isShareUrlCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Copied Link
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy Link
                    </>
                  )}
                </button>
                <a
                  href={generatedResult.shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#D4C4A8]/55 bg-[#1B263B] px-3.5 py-1.5 text-xs font-semibold text-[#F4F1DE] transition-colors hover:border-[#D4C4A8] hover:bg-[#23324D]"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-[#D4C4A8]" aria-hidden="true" />
                  Open Link
                </a>
              </div>

              <p className="text-[11px] text-[#C4CAD4]">
                {generatedResult.notice}
              </p>
            </div>
          )}

          {isBuilderOpen && (
            <form
              onSubmit={handleGenerateLink}
              className="space-y-4 rounded-lg border border-[#415A77] bg-[#1B263B] p-3.5"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="clarify-client-label"
                    className="block text-xs font-medium text-[#F4F1DE]"
                  >
                    Client Label (Optional)
                  </label>
                  <input
                    id="clarify-client-label"
                    type="text"
                    maxLength={120}
                    value={clientLabel}
                    onChange={(e) => setClientLabel(e.target.value)}
                    placeholder="e.g. Founder Review — Round 1"
                    className="mt-1 w-full rounded-lg border border-[#415A77] bg-[#1B263B] px-3 py-2 text-xs text-[#F4F1DE] placeholder:text-[#8FA2B6] focus:border-[#D4C4A8] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="clarify-expiry-days"
                    className="block text-xs font-medium text-[#F4F1DE]"
                  >
                    Link Expiration
                  </label>
                  <select
                    id="clarify-expiry-days"
                    value={expiryDays}
                    onChange={(e) =>
                      setExpiryDays(
                        Number(e.target.value) as ClarificationExpiryDays
                      )
                    }
                    className="mt-1 min-h-[36px] w-full rounded-lg border border-[#415A77] bg-[#1B263B] px-3 py-2 text-xs text-[#F4F1DE] focus:border-[#D4C4A8] focus:outline-none"
                  >
                    {ALLOWED_CLARIFICATION_EXPIRY_DAYS.map((days) => (
                      <option key={days} value={days}>
                        {days} {days === 1 ? "day" : "days"}
                        {days === DEFAULT_CLARIFICATION_EXPIRY_DAYS
                          ? " (Default)"
                          : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#F4F1DE]">
                    Select Questions ({selectedQuestions.length}/
                    {questions.length})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="rounded border border-[#415A77] bg-[#1B263B] px-2.5 py-1 text-[11px] font-medium text-[#C4CAD4] hover:text-[#F4F1DE]"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={handleDeselectAll}
                      className="rounded border border-[#415A77] bg-[#1B263B] px-2.5 py-1 text-[11px] font-medium text-[#C4CAD4] hover:text-[#F4F1DE]"
                    >
                      Deselect All
                    </button>
                  </div>
                </div>

                <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
                  {questions.map((q) => {
                    const draft = getQuestionDraft(q);
                    return (
                      <li
                        key={q.id}
                        className="space-y-2 rounded-lg border border-[#415A77] bg-[#1B263B] p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#F4F1DE]">
                            <input
                              type="checkbox"
                              checked={draft.selected}
                              onChange={(e) =>
                                setDraftOverrides((prev) => ({
                                  ...prev,
                                  [q.id]: {
                                    ...prev[q.id],
                                    selected: e.target.checked,
                                  },
                                }))
                              }
                              className="h-3.5 w-3.5 accent-[#D4C4A8]"
                            />
                            <span className="rounded border border-[#415A77] bg-[#1B263B] px-1.5 py-0.5 text-[10px] font-semibold text-[#C4CAD4]">
                              {q.priority}
                            </span>
                            <span>Include in link</span>
                          </label>

                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#C4CAD4]">
                            <input
                              type="checkbox"
                              checked={draft.isRequired}
                              disabled={!draft.selected}
                              onChange={(e) =>
                                setDraftOverrides((prev) => ({
                                  ...prev,
                                  [q.id]: {
                                    ...prev[q.id],
                                    isRequired: e.target.checked,
                                  },
                                }))
                              }
                              className="h-3.5 w-3.5 accent-[#D4C4A8] disabled:opacity-40"
                            />
                            <span>
                              {draft.isRequired ? "Required" : "Optional"}
                            </span>
                          </label>
                        </div>

                        <div>
                          <label
                            htmlFor={`session-q-text-${q.id}`}
                            className="sr-only"
                          >
                            Client-facing question wording
                          </label>
                          <textarea
                            id={`session-q-text-${q.id}`}
                            rows={2}
                            maxLength={500}
                            disabled={!draft.selected}
                            value={draft.questionText}
                            onChange={(e) =>
                              setDraftOverrides((prev) => ({
                                ...prev,
                                [q.id]: {
                                  ...prev[q.id],
                                  questionText: e.target.value,
                                },
                              }))
                            }
                            className="w-full rounded-md border border-[#415A77] bg-[#1B263B] px-2.5 py-1.5 text-xs text-[#F4F1DE] focus:border-[#D4C4A8] focus:outline-none disabled:opacity-45"
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {generateError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[#C97B7B]/45 bg-[#C97B7B]/10 px-3 py-2 text-xs text-[#C97B7B]"
                >
                  <AlertCircle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{generateError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsBuilderOpen(false)}
                  className="min-h-[34px] rounded-lg border border-[#415A77] bg-[#1B263B] px-3 py-1.5 text-xs font-medium text-[#C4CAD4] hover:text-[#F4F1DE]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isGenerating || selectedQuestions.length === 0}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#D4C4A8] px-4 py-1.5 text-xs font-semibold text-[#0D1B2A] hover:bg-[#E2D5BE] disabled:opacity-45"
                >
                  {isGenerating ? (
                    <>
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                      Generating Link...
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Create Share Link
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-[#C4CAD4]">
                Session History ({sessions.length})
              </h4>
              <button
                type="button"
                onClick={() => void loadSessions()}
                disabled={isLoadingSessions}
                className="inline-flex items-center gap-1 rounded border border-[#415A77] bg-[#1B263B] px-2 py-1 text-[11px] text-[#C4CAD4] hover:text-[#F4F1DE] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3 w-3 ${isLoadingSessions ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                Refresh
              </button>
            </div>

            {reissueError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#C97B7B]/45 bg-[#C97B7B]/10 px-3 py-2 text-xs text-[#C97B7B]"
              >
                <AlertCircle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{reissueError}</span>
              </div>
            )}

            {isLoadingSessions ? (
              <div className="flex items-center gap-2 rounded-lg border border-[#415A77] bg-[#1B263B] p-3 text-xs text-[#C4CAD4]">
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-[#D4C4A8]"
                  aria-hidden="true"
                />
                Loading clarification sessions...
              </div>
            ) : sessionsError ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#C97B7B]/45 bg-[#C97B7B]/10 p-3 text-xs text-[#C97B7B]"
              >
                <span>{sessionsError}</span>
                <button
                  type="button"
                  onClick={() => void loadSessions()}
                  className="rounded border border-[#C97B7B]/50 px-2.5 py-1 text-[11px] font-semibold text-[#F4F1DE]"
                >
                  Retry
                </button>
              </div>
            ) : sessions.length === 0 ? (
              <p className="rounded-lg border border-[#415A77] bg-[#1B263B] p-3 text-xs text-[#8FA2B6]">
                No client clarification links generated for this project yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {sessions.map((item) => {
                  const statusStyle = SESSION_STATUS_STYLES[item.status];
                  const knownShareUrl = shareUrlsBySessionId[item.id];
                  const isRowCopied = copiedSessionId === item.id;
                  const isRowReissuing = reissuingSessionId === item.id;
                  return (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#415A77] bg-[#1B263B] px-3.5 py-2.5"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-medium text-[#F4F1DE]">
                            {item.clientLabel || "Client Clarification Link"}
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${statusStyle.badgeClass}`}
                          >
                            {statusStyle.label}
                          </span>
                          <span className="text-[11px] text-[#8FA2B6]">
                            {item.questionCount}{" "}
                            {item.questionCount === 1
                              ? "question"
                              : "questions"}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#C4CAD4]">
                          Created {formatUtcDateLabel(item.createdAt)} • Expires{" "}
                          {formatUtcDateLabel(item.expiresAt)}
                          {item.submittedAt
                            ? ` • Submitted ${formatUtcDateLabel(item.submittedAt)}`
                            : ""}
                          {item.revokedAt
                            ? ` • Revoked ${formatUtcDateLabel(item.revokedAt)}`
                            : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {item.status === "submitted" && (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedInboxSessionId((prev) =>
                                prev === item.id ? null : item.id
                              )
                            }
                            className={`min-h-[30px] rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              selectedInboxSessionId === item.id
                                ? "border-[#D4C4A8] bg-[#162829]/40 text-[#D4C4A8]"
                                : "border-[#415A77]/60 bg-[#1B2D44] text-[#DCE6F2] hover:bg-[#233852]"
                            }`}
                          >
                            {selectedInboxSessionId === item.id
                              ? "Hide Responses & Proposals"
                              : "Review Responses & Proposals"}
                          </button>
                        )}
                        {item.status === "active" && (
                          <>
                            {knownShareUrl ? (
                              <>
                                <a
                                  href={knownShareUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#D4C4A8]/55 bg-[#D4C4A8]/12 px-2.5 py-1 text-[11px] font-semibold text-[#F4F1DE] transition-colors hover:border-[#D4C4A8] hover:bg-[#D4C4A8]/22"
                                >
                                  <ExternalLink
                                    className="h-3 w-3 text-[#D4C4A8]"
                                    aria-hidden="true"
                                  />
                                  Open Link
                                </a>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopySessionUrl(
                                      item.id,
                                      knownShareUrl
                                    )
                                  }
                                  className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#415A77]/65 bg-[#0D1B2A]/80 px-2.5 py-1 text-[11px] font-semibold text-[#D4C4A8] transition-colors hover:border-[#D4C4A8]/60 hover:text-[#F4F1DE]"
                                >
                                  {isRowCopied ? (
                                    <>
                                      <Check
                                        className="h-3 w-3 text-[#9DB4A0]"
                                        aria-hidden="true"
                                      />
                                      Copied Link
                                    </>
                                  ) : (
                                    <>
                                      <Copy
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                      Copy Link
                                    </>
                                  )}
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleReissueSessionLink(item)
                                }
                                disabled={Boolean(reissuingSessionId)}
                                title="Raw links are only shown once at creation for security. Click to issue a fresh active link and open or copy it."
                                className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#D4C4A8]/55 bg-[#D4C4A8]/12 px-2.5 py-1 text-[11px] font-semibold text-[#F4F1DE] transition-colors hover:border-[#D4C4A8] hover:bg-[#D4C4A8]/22 disabled:opacity-50"
                              >
                                {isRowReissuing ? (
                                  <>
                                    <Loader2
                                      className="h-3 w-3 animate-spin text-[#D4C4A8]"
                                      aria-hidden="true"
                                    />
                                    Issuing Link...
                                  </>
                                ) : (
                                  <>
                                    <RotateCw
                                      className="h-3 w-3 text-[#D4C4A8]"
                                      aria-hidden="true"
                                    />
                                    Get Fresh Link
                                  </>
                                )}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setRevokeError(null);
                                setPendingRevokeSession(item);
                              }}
                              className="min-h-[30px] rounded-md border border-[#C97B7B]/45 bg-[#C97B7B]/10 px-2.5 py-1 text-[11px] font-semibold text-[#C97B7B] hover:bg-[#C97B7B]/20"
                            >
                              Revoke Link
                            </button>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {projectId &&
            selectedInboxSessionId &&
            (() => {
              const selectedSession = sessions.find(
                (s) => s.id === selectedInboxSessionId
              );
              if (!selectedSession || selectedSession.status !== "submitted") {
                return null;
              }
              return (
                <ClarificationSessionInbox
                  projectId={projectId}
                  sessionId={selectedSession.id}
                  clientLabel={selectedSession.clientLabel}
                  onProposalsApplied={async (appliedProposals) => {
                    if (onProposalsApplied) {
                      await onProposalsApplied(appliedProposals);
                    }
                    await loadSessions();
                  }}
                  onClose={() => setSelectedInboxSessionId(null)}
                />
              );
            })()}
        </>
      )}

      {pendingRevokeSession && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="revoke-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-md space-y-4 rounded-xl border border-[#415A77] bg-[#1B263B] p-5 shadow-2xl">
            <div className="flex items-start gap-3">
              <ShieldAlert
                className="mt-0.5 h-5 w-5 shrink-0 text-[#C97B7B]"
                aria-hidden="true"
              />
              <div>
                <h4
                  id="revoke-dialog-title"
                  className="text-sm font-semibold text-[#F4F1DE]"
                >
                  Revoke Client Clarification Link?
                </h4>
                <p className="mt-1 text-xs text-[#C4CAD4]">
                  Clients using{" "}
                  <strong className="text-[#F4F1DE]">
                    {pendingRevokeSession.clientLabel ||
                      "this clarification link"}
                  </strong>{" "}
                  will no longer be able to access or submit answers. Session
                  history will remain visible.
                </p>
              </div>
            </div>

            {revokeError && (
              <p
                role="alert"
                className="rounded-lg border border-[#C97B7B]/45 bg-[#C97B7B]/10 px-3 py-2 text-xs text-[#C97B7B]"
              >
                {revokeError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingRevokeSession(null)}
                disabled={isRevoking}
                className="min-h-[34px] rounded-lg border border-[#415A77] bg-[#1B263B] px-3 py-1.5 text-xs font-medium text-[#C4CAD4] hover:text-[#F4F1DE]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmRevoke()}
                disabled={isRevoking}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#C97B7B] px-3.5 py-1.5 text-xs font-semibold text-[#0D1B2A] hover:bg-[#B86A6A] disabled:opacity-50"
              >
                {isRevoking ? (
                  <>
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    Revoking...
                  </>
                ) : (
                  "Confirm Revoke"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

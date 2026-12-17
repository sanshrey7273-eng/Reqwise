"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { ReqwiseLogo } from "@/components/brand/reqwise-logo";
import { dispatchNavigationStart } from "@/components/layout/navigation-loader";
import ScrollReveal from "@/components/react-bits/ScrollReveal";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MotionPageEntrance,
  MotionTabContent,
} from "@/components/ui/motion-primitives";
import { UnderlineTabs, type TabItem } from "@/components/ui/tabs";
import { BriefEditor } from "@/components/workspace/brief-editor";
import { ClientQuestions } from "@/components/workspace/client-questions";
import { ConflictResolutionDialog } from "@/components/workspace/conflict-resolution-dialog";
import {
  ConflictsPanel,
  type PendingResolutionActionKind,
} from "@/components/workspace/conflicts-panel";
import { DeliverablesChecklist } from "@/components/workspace/deliverables-checklist";
import { ExportPreviewModal } from "@/components/workspace/export-preview";
import {
  OriginalRequestViewer,
  type SelectedConflictTarget,
  type SelectedEvidenceTarget,
} from "@/components/workspace/original-request-viewer";
import { ReadinessPanel } from "@/components/workspace/readiness-panel";
import {
  RequestInput,
  type FollowUpDraftItem,
} from "@/components/workspace/request-input";
import { RequirementSummary } from "@/components/workspace/requirement-summary";
import { RequirementsPanel } from "@/components/workspace/requirements-panel";
import type { SampleProjectRequest } from "@/components/workspace/sample-requests";
import { SourceSidebarInsights } from "@/components/workspace/source-sidebar-insights";
import { WorkspaceActions } from "@/components/workspace/workspace-actions";
import { WorkspaceGuide } from "@/components/workspace/workspace-guide";
import {
  formatBriefForCopy,
  formatChecklistForCopy,
  formatCompleteAnalysisForCopy,
  formatQuestionsForCopy,
  formatSingleQuestionForCopy,
} from "@/lib/formatters/export-text";
import { calculateProjectReadiness } from "@/lib/readiness/readiness-calculator";
import { analyzeClientRequestViaApi } from "@/lib/workspace/api-client";
import { synchronizeApprovedClarifications } from "@/lib/workspace/clarification-sync";
import { copyTextToClipboard } from "@/lib/workspace/clipboard";
import {
  applyConflictResolutionToSession,
  findApprovedClarificationsForConflict,
  type ConflictResolutionPreview,
} from "@/lib/workspace/conflict-resolution";
import {
  buildDocumentExportPayload,
  downloadMarkdownExport,
  downloadPdfExport,
  generateLocalPreviewPackage,
} from "@/lib/workspace/export-document-client";
import { exportWorkspaceToExcel } from "@/lib/workspace/export-excel-client";
import { ILLUSTRATIVE_EXAMPLE_REQUEST } from "@/lib/workspace/illustrative-sample";
import {
  appendProjectMessageViaApi,
  linkContradictionQuestionViaApi,
  reanalyzeProjectThreadViaApi,
  resolveProjectContradictionViaApi,
  saveProjectViaApi,
} from "@/lib/workspace/project-api";
import type {
  AnalysisResult,
  ClarificationPriority,
  ClientMessageItem,
  EvidenceReference,
  ProjectBrief,
} from "@/types/analysis";
import type { RequirementChangeProposalRecord } from "@/types/clarification";
import type {
  ContradictionEvidenceRef,
  WorkspaceContradictionItem,
} from "@/types/contradiction";
import type {
  ReadinessActionLink,
  ReadinessSuggestedQuestion,
} from "@/types/readiness";
import type {
  BriefFieldKey,
  WorkspaceAnalysisSession,
  WorkspaceQuestion,
  WorkspaceTab,
} from "@/types/workspace";

function cloneBrief(brief: ProjectBrief): ProjectBrief {
  return {
    projectOverview: brief.projectOverview,
    objective: brief.objective,
    confirmedScope: [...brief.confirmedScope],
    functionalRequirements: [...brief.functionalRequirements],
    designRequirements: [...brief.designRequirements],
    constraintsAndExclusions: [...brief.constraintsAndExclusions],
    timeline: brief.timeline,
    responsibilities: brief.responsibilities,
    contentOwnership: brief.contentOwnership,
    acceptanceCriteria: brief.acceptanceCriteria,
    openDecisions: [...brief.openDecisions],
  };
}

function createSessionFromResult(
  result: AnalysisResult
): WorkspaceAnalysisSession {
  return {
    originalResult: result,
    briefState: {
      draft: cloneBrief(result.brief),
      editedFields: [],
    },
    deliverables: result.deliverables.map((d) => ({
      ...d,
      source: "ai" as const,
      isEdited: false,
    })),
    questions: result.clarificationQuestions.map((q) => ({
      ...q,
      source: "ai" as const,
      isEdited: false,
    })),
  };
}

interface AnalysisWorkspaceProps {
  mode?: "new" | "saved";
  isAuthenticated?: boolean;
  initialProjectId?: string;
  initialScopeRevision?: number;
  initialSession?: WorkspaceAnalysisSession;
  initialExample?: "clothing";
}

export function AnalysisWorkspace({
  mode = "new",
  isAuthenticated = false,
  initialProjectId,
  initialScopeRevision,
  initialSession,
  initialExample,
}: AnalysisWorkspaceProps) {
  const router = useRouter();

  const shouldPrepopulateClothing =
    mode === "new" && !initialSession && initialExample === "clothing";

  const [projectId, setProjectId] = useState<string | undefined>(
    initialProjectId
  );
  const [savedTitle, setSavedTitle] = useState<string>(
    initialSession?.originalResult.projectTitle ?? ""
  );
  const [projectTitle, setProjectTitle] = useState(
    initialSession?.originalResult.projectTitle ??
      (shouldPrepopulateClothing ? "Clothing Business Website" : "")
  );
  const [requestText, setRequestText] = useState(
    initialSession?.originalResult.originalRequest ??
      (shouldPrepopulateClothing ? ILLUSTRATIVE_EXAMPLE_REQUEST : "")
  );
  const [followUpDrafts, setFollowUpDrafts] = useState<FollowUpDraftItem[]>([]);
  const [scopeRevision, setScopeRevision] = useState<number>(
    initialScopeRevision ?? 1
  );
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryAfterSeconds, setRetryAfterSeconds] = useState<
    number | undefined
  >(undefined);
  const [isAppendingFollowUp, setIsAppendingFollowUp] = useState(false);
  const [isReanalyzingThread, setIsReanalyzingThread] = useState(false);
  const [threadErrorMessage, setThreadErrorMessage] = useState<string | null>(
    null
  );
  const [threadNoticeMessage, setThreadNoticeMessage] = useState<string | null>(
    null
  );

  const [session, setSession] = useState<WorkspaceAnalysisSession | null>(
    initialSession ?? null
  );
  const [dirtySinceSave, setDirtySinceSave] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatusMessage, setSaveStatusMessage] = useState<string | null>(
    initialProjectId ? "Saved to your account." : null
  );
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [activeExportKind, setActiveExportKind] = useState<
    "pdf" | "markdown" | "excel" | null
  >(null);
  const [showExportPreview, setShowExportPreview] = useState(false);
  const [exportStatusMessage, setExportStatusMessage] = useState<string | null>(
    null
  );
  const [exportErrorMessage, setExportErrorMessage] = useState<string | null>(
    null
  );

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("requirements");
  const [selectedRequirementId, setSelectedRequirementId] = useState<
    string | null
  >(null);
  const [selectedEvidenceTarget, setSelectedEvidenceTarget] =
    useState<SelectedEvidenceTarget | null>(null);
  const [selectedConflictTarget, setSelectedConflictTarget] =
    useState<SelectedConflictTarget | null>(null);
  const [activeResolutionDraft, setActiveResolutionDraft] = useState<{
    conflict: WorkspaceContradictionItem;
    action: PendingResolutionActionKind;
  } | null>(null);
  const [isResolvingConflict, setIsResolvingConflict] = useState(false);
  const [conflictActionError, setConflictActionError] = useState<string | null>(
    null
  );
  const [isGuideOpen, setIsGuideOpen] = useState(mode === "new");
  const [isInputExpanded, setIsInputExpanded] = useState(
    mode === "new" && !initialSession
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [clipboardFallback, setClipboardFallback] = useState<{
    label: string;
    text: string;
    error: string;
  } | null>(null);

  const inFlightRef = useRef(false);
  const saveInFlightRef = useRef(false);
  const exportInFlightRef = useRef(false);
  const originalPanelRef = useRef<HTMLDivElement | null>(null);
  const resultsPanelRef = useRef<HTMLDivElement | null>(null);

  const hasUnsavedEdits = useMemo(() => {
    if (!session) return false;
    if (dirtySinceSave) return true;
    if (mode === "new" && !projectId) {
      if (session.briefState.editedFields.length > 0) return true;
      if (
        session.deliverables.some(
          (d) => d.source === "manual" || d.isEdited || d.isCompleted
        )
      ) {
        return true;
      }
      if (session.questions.some((q) => q.source === "manual" || q.isEdited)) {
        return true;
      }
    }
    return false;
  }, [session, dirtySinceSave, mode, projectId]);

  const displayedTitle =
    (mode === "saved" ? savedTitle : session?.originalResult.projectTitle) ||
    "Untitled Project";

  const readinessReport = useMemo(() => {
    if (!session) return null;
    const openContradictions = (session.originalResult.contradictions ?? []).filter(
      (c) => c.resolutionStatus === "open"
    );
    const disputedIds = new Set<string>();
    for (const c of openContradictions) {
      if (c.affectedSourceRequirementId) disputedIds.add(c.affectedSourceRequirementId);
      if (c.affectedRequirementId) disputedIds.add(c.affectedRequirementId);
    }
    const synced = synchronizeApprovedClarifications({
      requirements: session.originalResult.requirements,
      brief: session.briefState.draft,
      editedBriefFields: session.briefState.editedFields,
      questions: session.questions,
      approvedClarifications: session.approvedClarifications,
      disputedIds,
    });
    return calculateProjectReadiness({
      projectTitle: displayedTitle,
      originalRequest: session.originalResult.originalRequest,
      requirements: session.originalResult.requirements,
      contradictions: session.originalResult.contradictions ?? [],
      brief: synced.brief,
      questions: synced.filteredQuestions,
      messages: session.originalResult.messages,
      approvedClarifications: session.approvedClarifications,
      conflictDetectionStatus: session.originalResult.conflictDetectionStatus,
      analysisWarnings: session.originalResult.analysisWarnings,
      pendingSubmittedSessionsCount: session.pendingSubmittedSessionsCount ?? 0,
    });
  }, [session, displayedTitle]);

  async function runCopy(key: string, label: string, text: string) {
    const res = await copyTextToClipboard(text);
    if (res.ok) {
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } else {
      setClipboardFallback({
        label,
        text: res.text,
        error: res.error ?? "Clipboard unavailable.",
      });
    }
  }

  async function handleExportExcel() {
    if (!session || exportInFlightRef.current) return;
    exportInFlightRef.current = true;
    setIsExporting(true);
    setActiveExportKind("excel");
    setExportStatusMessage(null);
    setExportErrorMessage(null);

    try {
      const res = await exportWorkspaceToExcel({
        projectTitle: displayedTitle,
        projectSummary: session.originalResult.projectSummary,
        originalRequest: session.originalResult.originalRequest,
        summaryCounts: session.originalResult.summaryCounts,
        requirements: session.originalResult.requirements,
        brief: session.briefState.draft,
        editedBriefFields: session.briefState.editedFields,
        deliverables: session.deliverables,
        questions: session.questions,
        contradictions: session.originalResult.contradictions,
        approvedClarifications: session.approvedClarifications,
        conflictDetectionStatus: session.originalResult.conflictDetectionStatus,
        analysisWarnings: session.originalResult.analysisWarnings,
        pendingSubmittedSessionsCount:
          session.pendingSubmittedSessionsCount ?? 0,
        isThreadStale: (session.originalResult.messages ?? []).some(
          (m) => m.analysisStatus === "pending_analysis"
        ),
        exportedAtIso: new Date().toISOString(),
      });

      if (!res.ok) {
        setExportErrorMessage(res.message);
        return;
      }

      setExportStatusMessage(`Downloaded ${res.filename}`);
      setTimeout(() => {
        setExportStatusMessage((prev) =>
          prev === `Downloaded ${res.filename}` ? null : prev
        );
      }, 4500);
    } finally {
      exportInFlightRef.current = false;
      setIsExporting(false);
      setActiveExportKind(null);
    }
  }

  async function handleExportDocument(kind: "pdf" | "markdown") {
    if (!session || exportInFlightRef.current) return;
    exportInFlightRef.current = true;
    setIsExporting(true);
    setActiveExportKind(kind);
    setExportStatusMessage(null);
    setExportErrorMessage(null);

    try {
      const payload = buildDocumentExportPayload({
        session,
        projectTitle: displayedTitle,
        projectId,
        hasUnsavedEdits,
        scopeRevision,
      });

      const res =
        kind === "pdf"
          ? await downloadPdfExport(payload)
          : await downloadMarkdownExport(payload);

      if (!res.ok) {
        const retryNote =
          typeof res.retryAfterSeconds === "number"
            ? ` Retry in ${res.retryAfterSeconds}s.`
            : "";
        setExportErrorMessage(
          `${res.message ?? "Export failed."}${retryNote}`
        );
        return;
      }

      if (res.filename) {
        const downloadedMsg = `Downloaded ${res.filename}`;
        setExportStatusMessage(downloadedMsg);
        setTimeout(() => {
          setExportStatusMessage((prev) =>
            prev === downloadedMsg ? null : prev
          );
        }, 4500);
      }
    } finally {
      exportInFlightRef.current = false;
      setIsExporting(false);
      setActiveExportKind(null);
    }
  }

  function handleCopyMarkdown() {
    if (!session) return;
    const pkg = generateLocalPreviewPackage({
      session,
      projectTitle: displayedTitle,
      projectId,
      hasUnsavedEdits,
      scopeRevision,
    });
    void runCopy("markdown", "Markdown Project Brief", pkg.markdown);
  }

  async function executeAnalysis() {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setIsLoading(true);
    setErrorMessage(null);
    setRetryAfterSeconds(undefined);

    try {
      const structuredMessages: ClientMessageItem[] | undefined =
        followUpDrafts.length > 0
          ? [
              {
                id: "msg-1",
                sequenceNumber: 1,
                label: "Original Request",
                sourceType: "original_request",
                body: requestText,
              },
              ...followUpDrafts.map((draft, idx) => ({
                id: draft.id,
                sequenceNumber: idx + 2,
                label: draft.label.trim() || `Follow-up Message ${idx + 1}`,
                sourceType: draft.sourceType,
                body: draft.body,
                ...(draft.clientSentAt
                  ? { clientSentAt: draft.clientSentAt }
                  : {}),
              })),
            ]
          : undefined;

      const response = await analyzeClientRequestViaApi({
        projectTitle,
        request: requestText,
        messages: structuredMessages,
      });

      if (!response.ok) {
        setErrorMessage(response.message);
        setRetryAfterSeconds(response.retryAfterSeconds);
        return;
      }

      setProjectId(undefined);
      setSavedTitle(response.data.projectTitle);
      setSession(createSessionFromResult(response.data));
      setDirtySinceSave(true);
      setSaveStatusMessage(null);
      setSaveErrorMessage(null);
      setThreadErrorMessage(null);
      setThreadNoticeMessage(null);
      setActiveTab("requirements");
      setSelectedRequirementId(null);
      setSelectedEvidenceTarget(null);
      setSelectedConflictTarget(null);
      setActiveResolutionDraft(null);
      setConflictActionError(null);
      setIsInputExpanded(false);
    } finally {
      inFlightRef.current = false;
      setIsLoading(false);
    }
  }

  async function handleSaveProject() {
    if (!session || !isAuthenticated || saveInFlightRef.current) return;

    saveInFlightRef.current = true;
    setIsSaving(true);
    setSaveErrorMessage(null);

    try {
      const resolvedTitle =
        (mode === "saved" ? savedTitle : projectTitle).trim() ||
        session.originalResult.projectTitle;

      const res = await saveProjectViaApi({
        projectId,
        title: resolvedTitle,
        originalRequest: session.originalResult.originalRequest,
        originalAnalysis: session.originalResult,
        brief: session.briefState.draft,
        deliverables: session.deliverables,
        questions: session.questions,
        ...(session.originalResult.messages &&
        session.originalResult.messages.length > 0
          ? { messages: session.originalResult.messages }
          : {}),
      });

      if (!res.ok) {
        setSaveErrorMessage(res.message);
        return;
      }

      const isFirstSave = !projectId;
      setProjectId(res.projectId);
      setScopeRevision((prev) => (isFirstSave ? 1 : prev + 1));
      setDirtySinceSave(false);
      setSaveStatusMessage(
        `Saved at ${new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })}`
      );

      if (isFirstSave && mode === "new") {
        dispatchNavigationStart();
        router.push(`/workspace/${res.projectId}`);
      }
      router.refresh();
    } finally {
      saveInFlightRef.current = false;
      setIsSaving(false);
    }
  }

  function handleSelectSample(sample: SampleProjectRequest) {
    setProjectTitle(sample.projectTitle);
    setRequestText(sample.request);
    setFollowUpDrafts([]);
    setErrorMessage(null);
    setRetryAfterSeconds(undefined);
  }

  function handleClearInput() {
    setProjectTitle("");
    setRequestText("");
    setFollowUpDrafts([]);
    setErrorMessage(null);
    setRetryAfterSeconds(undefined);
  }

  function handleNewAnalysis() {
    setProjectId(undefined);
    setSession(null);
    setProjectTitle("");
    setSavedTitle("");
    setRequestText("");
    setFollowUpDrafts([]);
    setDirtySinceSave(false);
    setSaveStatusMessage(null);
    setSaveErrorMessage(null);
    setErrorMessage(null);
    setThreadErrorMessage(null);
    setThreadNoticeMessage(null);
    setRetryAfterSeconds(undefined);
    setSelectedRequirementId(null);
    setSelectedEvidenceTarget(null);
    setSelectedConflictTarget(null);
    setActiveResolutionDraft(null);
    setConflictActionError(null);
    setActiveTab("requirements");
    setIsInputExpanded(true);
  }

  function handleSelectRequirementFromViewer(reqId: string) {
    setSelectedRequirementId(reqId);
    setSelectedEvidenceTarget(null);
    setSelectedConflictTarget(null);
    setActiveTab("requirements");
  }

  function handleSelectEvidenceFromCard(reqId: string) {
    setSelectedRequirementId(reqId);
    setSelectedEvidenceTarget(null);
    setSelectedConflictTarget(null);
  }

  function handleSelectEvidenceRefFromCard(
    reqId: string,
    ref: EvidenceReference
  ) {
    setSelectedRequirementId(reqId);
    setSelectedConflictTarget(null);
    setSelectedEvidenceTarget({
      requirementId: reqId,
      messageId: ref.messageId,
      evidenceStart: ref.evidenceStart,
      evidenceEnd: ref.evidenceEnd,
    });
  }

  function handleSelectConflict(conflictId: string) {
    setSelectedRequirementId(null);
    setSelectedEvidenceTarget(null);
    setSelectedConflictTarget({ conflictId });
    setActiveTab("conflicts");
  }

  function handleHighlightConflictSide(
    conflictId: string,
    ev: ContradictionEvidenceRef
  ) {
    setSelectedRequirementId(null);
    setSelectedEvidenceTarget(null);
    setSelectedConflictTarget({
      conflictId,
      messageId: ev.messageId ?? undefined,
      role: ev.role,
    });
  }

  async function reloadLatestSavedProject() {
    if (!projectId) return;
    try {
      const res = await fetch(
        `/api/projects/${encodeURIComponent(projectId)}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        project?: {
          title?: string;
          scopeRevision?: number;
          session?: WorkspaceAnalysisSession;
        };
      };
      if (res.ok && data.project?.session) {
        setSession(data.project.session);
        if (typeof data.project.scopeRevision === "number") {
          setScopeRevision(data.project.scopeRevision);
        }
        if (data.project.title) {
          setSavedTitle(data.project.title);
        }
        setDirtySinceSave(false);
      }
    } catch {
      // Leave local recovery notice visible
    }
  }

  async function handleConfirmConflictResolution(
    preview: ConflictResolutionPreview
  ) {
    if (!session) return;
    setIsResolvingConflict(true);
    setConflictActionError(null);
    try {
      if (isAuthenticated && projectId) {
        const res = await resolveProjectContradictionViaApi(projectId, {
          contradictionId: preview.conflictId,
          expectedScopeRevision: scopeRevision,
          resolutionAction: preview.action,
          customRequirementText:
            preview.action === "manual_clarified" ||
            preview.action === "accept_revised"
              ? preview.proposedFinalRequirementText
              : undefined,
          resolutionExplanation: preview.resolutionExplanation,
        });

        if (!res.ok) {
          if (res.status === 409) {
            await reloadLatestSavedProject();
            setActiveResolutionDraft(null);
          }
          setConflictActionError(res.message);
          return;
        }

        setSession(res.project.session);
        setScopeRevision(res.newScopeRevision);
        setSavedTitle(res.project.title);
        setDirtySinceSave(false);
        setSaveStatusMessage("Conflict decision saved atomically.");
        setActiveResolutionDraft(null);
        setSelectedConflictTarget({ conflictId: preview.conflictId });
        router.refresh();
        return;
      }

      setSession((prev) =>
        prev ? applyConflictResolutionToSession(prev, preview) : prev
      );
      setDirtySinceSave(true);
      setActiveResolutionDraft(null);
      setSelectedConflictTarget({ conflictId: preview.conflictId });
    } finally {
      setIsResolvingConflict(false);
    }
  }

  async function handleConfirmConflictAskClient(payload: {
    conflict: WorkspaceContradictionItem;
    question: string;
    priority: ClarificationPriority;
    reason: string;
  }) {
    if (!session) return;
    setIsResolvingConflict(true);
    setConflictActionError(null);
    try {
      if (isAuthenticated && projectId) {
        const res = await linkContradictionQuestionViaApi(projectId, {
          contradictionId: payload.conflict.id,
          expectedScopeRevision: scopeRevision,
          question: payload.question,
          priority: payload.priority,
          reason: payload.reason,
        });

        if (!res.ok) {
          if (res.status === 409) {
            await reloadLatestSavedProject();
            setActiveResolutionDraft(null);
          }
          setConflictActionError(res.message);
          return;
        }

        setSession(res.project.session);
        setScopeRevision(res.newScopeRevision);
        setDirtySinceSave(false);
        setActiveResolutionDraft(null);
        router.refresh();
        return;
      }

      setSession((prev) => {
        if (!prev) return prev;
        const normalizedNew = payload.question.trim().toLowerCase();
        const existing = prev.questions.find(
          (q) => q.question.trim().toLowerCase() === normalizedNew
        );
        const targetQuestionId =
          existing?.id ?? `conflict-q-${Date.now()}`;
        const nextQuestions: WorkspaceQuestion[] = existing
          ? prev.questions
          : [
              ...prev.questions,
              {
                id: targetQuestionId,
                requirementId:
                  payload.conflict.affectedSourceRequirementId ?? "manual",
                question: payload.question.trim(),
                priority: payload.priority,
                reason: payload.reason,
                source: "manual",
                isEdited: true,
              },
            ];
        const nextContradictions = (
          prev.originalResult.contradictions ?? []
        ).map((c) =>
          c.id === payload.conflict.id
            ? { ...c, linkedQuestionId: targetQuestionId }
            : c
        );
        return {
          ...prev,
          originalResult: {
            ...prev.originalResult,
            contradictions: nextContradictions,
          },
          questions: nextQuestions,
        };
      });
      setDirtySinceSave(true);
      setActiveResolutionDraft(null);
    } finally {
      setIsResolvingConflict(false);
    }
  }

  async function handleRetryThreadReanalysis(revisionOverride?: number) {
    if (!projectId || !isAuthenticated || isReanalyzingThread) return;
    setIsReanalyzingThread(true);
    setThreadErrorMessage(null);

    try {
      const targetRevision = revisionOverride ?? scopeRevision;
      const res = await reanalyzeProjectThreadViaApi(projectId, targetRevision);
      if (!res.ok) {
        setThreadErrorMessage(res.message);
        setThreadNoticeMessage(null);
        if (res.status === 409) {
          router.refresh();
        }
        return;
      }

      const refreshedSession = res.project.session;
      if (typeof res.project.scopeRevision === "number") {
        setScopeRevision(res.project.scopeRevision);
      } else {
        setScopeRevision((prev) => prev + 1);
      }

      setSession((prev) => {
        if (!prev || !dirtySinceSave) {
          return refreshedSession;
        }
        const mergedDraft: ProjectBrief = {
          ...refreshedSession.briefState.draft,
        };
        const mergedEditedFields = new Set(
          refreshedSession.briefState.editedFields
        );
        for (const editedKey of prev.briefState.editedFields) {
          (mergedDraft as Record<BriefFieldKey, string | string[]>)[editedKey] =
            prev.briefState.draft[editedKey];
          mergedEditedFields.add(editedKey);
        }
        return {
          ...refreshedSession,
          briefState: {
            draft: mergedDraft,
            editedFields: Array.from(mergedEditedFields),
          },
        };
      });

      setThreadNoticeMessage(
        "Thread re-analysed cleanly. All previous approved requirements remain preserved."
      );
      setTimeout(() => {
        setThreadNoticeMessage((prev) =>
          prev?.includes("Thread re-analysed") ? null : prev
        );
      }, 4500);
      router.refresh();
    } finally {
      setIsReanalyzingThread(false);
    }
  }

  async function handleAppendFollowUp(payload: {
    sourceType: "follow_up_email" | "client_chat" | "other";
    label: string;
    body: string;
  }): Promise<boolean> {
    if (!projectId || !isAuthenticated || isAppendingFollowUp) return false;
    setIsAppendingFollowUp(true);
    setThreadErrorMessage(null);
    setThreadNoticeMessage(null);

    let savedRev: number | undefined;
    try {
      const appendRes = await appendProjectMessageViaApi(projectId, payload);
      if (!appendRes.ok) {
        setThreadErrorMessage(appendRes.message);
        return false;
      }

      savedRev = appendRes.scopeRevision;
      setScopeRevision(appendRes.scopeRevision);
      setSession((prev) => {
        if (!prev) return prev;
        const currentMessages: ClientMessageItem[] =
          prev.originalResult.messages &&
          prev.originalResult.messages.length > 0
            ? prev.originalResult.messages
            : [
                {
                  id: "msg-1",
                  sequenceNumber: 1,
                  label: "Original Request",
                  sourceType: "original_request",
                  body: prev.originalResult.originalRequest,
                  analysisStatus: "analyzed",
                },
              ];
        return {
          ...prev,
          originalResult: {
            ...prev.originalResult,
            messages: [...currentMessages, appendRes.message],
            analysisWarnings: [
              ...prev.originalResult.analysisWarnings,
              ...appendRes.warnings,
            ].filter((w, i, arr) => arr.indexOf(w) === i),
          },
        };
      });

      setThreadNoticeMessage(
        `Saved "${appendRes.message.label}". Re-analysing complete thread...`
      );
    } finally {
      setIsAppendingFollowUp(false);
    }

    await handleRetryThreadReanalysis(savedRev);
    return true;
  }

  async function handleProposalsApplied(
    appliedProposals: RequirementChangeProposalRecord[]
  ) {
    if (!projectId) return;

    try {
      const res = await fetch(
        `/api/projects/${encodeURIComponent(projectId)}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        project?: {
          title?: string;
          scopeRevision?: number;
          session?: WorkspaceAnalysisSession;
        };
      };

      if (!res.ok || !data.project?.session) {
        router.refresh();
        return;
      }

      if (typeof data.project.scopeRevision === "number") {
        setScopeRevision(data.project.scopeRevision);
      }

      const serverSession = data.project.session;
      const serverTitle = data.project.title;
      const approvedBriefKeys = new Set(
        appliedProposals
          .filter((p) => p.targetType === "brief_field")
          .map((p) => p.targetIdentifier as BriefFieldKey)
      );

      if (serverTitle && !dirtySinceSave) {
        setSavedTitle(serverTitle);
      }

      setSession((prev) => {
        if (!prev || !dirtySinceSave) {
          return serverSession;
        }

        const mergedDraft: ProjectBrief = {
          ...serverSession.briefState.draft,
        };
        const mergedEditedFields = new Set(
          serverSession.briefState.editedFields
        );

        for (const editedKey of prev.briefState.editedFields) {
          if (!approvedBriefKeys.has(editedKey)) {
            (mergedDraft as Record<BriefFieldKey, string | string[]>)[
              editedKey
            ] = prev.briefState.draft[editedKey];
            mergedEditedFields.add(editedKey);
          }
        }

        const existingDeliverableTitles = new Set(
          prev.deliverables.map((d) => d.title.trim().toLowerCase())
        );
        const newlyApprovedDeliverables = serverSession.deliverables.filter(
          (d) => !existingDeliverableTitles.has(d.title.trim().toLowerCase())
        );

        const syncedApplied = synchronizeApprovedClarifications({
          requirements: serverSession.originalResult.requirements,
          brief: mergedDraft,
          editedBriefFields: Array.from(mergedEditedFields),
          questions: prev.questions,
          approvedClarifications: serverSession.approvedClarifications,
        });

        return {
          ...serverSession,
          briefState: {
            draft: syncedApplied.brief,
            editedFields: Array.from(mergedEditedFields),
          },
          deliverables: [...prev.deliverables, ...newlyApprovedDeliverables],
          questions: syncedApplied.filteredQuestions,
        };
      });

      router.refresh();
    } catch {
      router.refresh();
    }
  }

  function handleReadinessAction(
    action: ReadinessActionLink,
    suggestedQuestion?: ReadinessSuggestedQuestion
  ) {
    switch (action.type) {
      case "view_requirement":
        setSelectedConflictTarget(null);
        setSelectedEvidenceTarget(null);
        setSelectedRequirementId(action.targetId ?? null);
        setActiveTab("requirements");
        break;
      case "review_conflict":
        setSelectedRequirementId(null);
        setSelectedEvidenceTarget(null);
        setSelectedConflictTarget(
          action.targetId ? { conflictId: action.targetId } : null
        );
        setActiveTab("conflicts");
        break;
      case "view_evidence":
        if (
          action.messageId &&
          typeof action.evidenceStart === "number" &&
          typeof action.evidenceEnd === "number"
        ) {
          const matchedConflict = (
            session?.originalResult.contradictions ?? []
          ).find((c) => c.id === action.targetId);
          if (matchedConflict) {
            setSelectedRequirementId(null);
            setSelectedEvidenceTarget(null);
            setSelectedConflictTarget({
              conflictId: matchedConflict.id,
              messageId: action.messageId,
            });
            setActiveTab("conflicts");
          } else {
            setSelectedConflictTarget(null);
            setSelectedRequirementId(action.targetId ?? null);
            setSelectedEvidenceTarget({
              requirementId: action.targetId ?? "",
              messageId: action.messageId,
              evidenceStart: action.evidenceStart,
              evidenceEnd: action.evidenceEnd,
            });
          }
          originalPanelRef.current?.scrollIntoView({ behavior: "smooth" });
        } else {
          setSelectedRequirementId(action.targetId ?? null);
          setActiveTab("requirements");
        }
        break;
      case "ask_client":
        if (suggestedQuestion && session) {
          const normalized = suggestedQuestion.question.trim().toLowerCase();
          const alreadyExists = session.questions.some(
            (q) => q.question.trim().toLowerCase() === normalized
          );
          if (!alreadyExists) {
            setDirtySinceSave(true);
            setSession((prev) => {
              if (!prev) return prev;
              const nextQ: WorkspaceQuestion = {
                id: `readiness-q-${Date.now()}`,
                requirementId: "manual",
                question: suggestedQuestion.question,
                priority: suggestedQuestion.priority,
                reason: suggestedQuestion.reason,
                source: "manual",
              };
              return {
                ...prev,
                questions: [...prev.questions, nextQ],
              };
            });
          }
        }
        setActiveTab("questions");
        break;
      case "review_client_response":
      case "view_question":
        setActiveTab("questions");
        break;
      case "open_brief":
        setActiveTab("brief");
        if (action.targetId && typeof window !== "undefined") {
          window.requestAnimationFrame(() => {
            const el = document.getElementById(`brief-${action.targetId}`);
            el?.scrollIntoView({ behavior: "smooth", block: "center" });
            el?.focus();
          });
        }
        break;
      case "reanalyze_thread":
        if (isAuthenticated && projectId) {
          void handleRetryThreadReanalysis();
        } else {
          originalPanelRef.current?.scrollIntoView({ behavior: "smooth" });
        }
        break;
    }
  }

  function handleUpdateBriefField(
    key: BriefFieldKey,
    value: string | string[]
  ) {
    setDirtySinceSave(true);
    setSession((prev) => {
      if (!prev) return prev;
      const nextEdited = prev.briefState.editedFields.includes(key)
        ? prev.briefState.editedFields
        : [...prev.briefState.editedFields, key];
      return {
        ...prev,
        briefState: {
          draft: {
            ...prev.briefState.draft,
            [key]: value,
          },
          editedFields: nextEdited,
        },
      };
    });
  }

  function handleResetBrief() {
    setDirtySinceSave(true);
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        briefState: {
          draft: cloneBrief(prev.originalResult.brief),
          editedFields: [],
        },
      };
    });
  }

  function handleToggleDeliverable(id: string) {
    setDirtySinceSave(true);
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        deliverables: prev.deliverables.map((d) =>
          d.id === id ? { ...d, isCompleted: !d.isCompleted } : d
        ),
      };
    });
  }

  function handleAddDeliverable(title: string) {
    setDirtySinceSave(true);
    setSession((prev) => {
      if (!prev) return prev;
      const newId = `manual-deliv-${Date.now()}`;
      return {
        ...prev,
        deliverables: [
          ...prev.deliverables,
          {
            id: newId,
            requirementId: "manual",
            title,
            isCompleted: false,
            source: "manual",
            isEdited: false,
          },
        ],
      };
    });
  }

  function handleEditDeliverable(id: string, title: string) {
    setDirtySinceSave(true);
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        deliverables: prev.deliverables.map((d) =>
          d.id === id ? { ...d, title, isEdited: true } : d
        ),
      };
    });
  }

  function handleRemoveDeliverable(id: string) {
    setDirtySinceSave(true);
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        deliverables: prev.deliverables.filter((d) => d.id !== id),
      };
    });
  }

  function handleEditQuestion(id: string, nextQuestion: string) {
    setDirtySinceSave(true);
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        questions: prev.questions.map((q) =>
          q.id === id ? { ...q, question: nextQuestion, isEdited: true } : q
        ),
      };
    });
  }

  function handleAddManualQuestion(
    question: string,
    priority: ClarificationPriority
  ) {
    setDirtySinceSave(true);
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        questions: [
          ...prev.questions,
          {
            id: `manual-q-${Date.now()}`,
            requirementId: "manual",
            question,
            priority,
            reason: "Added manually by engineer/reviewer.",
            source: "manual",
            isEdited: false,
          },
        ],
      };
    });
  }

  function handleRemoveQuestion(id: string) {
    setDirtySinceSave(true);
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        questions: prev.questions.filter((q) => q.id !== id),
      };
    });
  }

  function handleShareWithClientNavigation(focusManualInput = false) {
    setActiveTab("questions");
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        if (focusManualInput) {
          const inputEl = document.getElementById("manual-question-input");
          inputEl?.scrollIntoView({ behavior: "smooth", block: "center" });
          inputEl?.focus();
          return;
        }
        const sectionEl = document.getElementById(
          "client-clarifications-section"
        );
        sectionEl?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  const openConflictsCount = session
    ? (session.originalResult.contradictions ?? []).filter(
        (c) => c.resolutionStatus === "open"
      ).length
    : 0;

  const workspaceTabs: Array<TabItem<WorkspaceTab>> = session
    ? [
        {
          id: "requirements",
          label: "Requirements",
          count: session.originalResult.requirements.length,
        },
        {
          id: "readiness",
          label: "Readiness",
          count: readinessReport ? `${readinessReport.score}%` : null,
        },
        {
          id: "conflicts",
          label: "Conflicts",
          count: openConflictsCount,
          countVariant: openConflictsCount > 0 ? "danger" : "neutral",
        },
        { id: "brief", label: "Project Brief" },
        {
          id: "deliverables",
          label: "Deliverables",
          count: session.deliverables.length,
        },
        {
          id: "questions",
          label: "Client Questions",
          count: session.questions.length,
          countVariant: "unclear",
        },
      ]
    : [];

  return (
    <div className="min-h-screen bg-transparent text-[#F4F1DE]">
      <header className="sticky top-0 z-30 border-b border-[#415A77]/36 bg-[#0D1B2A]/86 backdrop-blur-xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#D4C4A8]/35 to-transparent"
        />
        <div className="reqwise-container flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-3">
            <ReqwiseLogo
              href={isAuthenticated ? "/dashboard" : "/"}
              size="sm"
              showUnderline
            />
            <span className="rounded-full border border-[#D4C4A8]/30 bg-[#D4C4A8]/10 px-3 py-0.5 font-sans text-[10.5px] font-semibold tracking-[0.06em] text-[#D4C4A8]">
              {mode === "saved" ? "SAVED WORKSPACE" : "ANALYSIS WORKSPACE"}
            </span>
          </div>

          <nav className="flex flex-wrap items-center gap-2">
            <Link
              href="/how-to-use"
              className={buttonVariants({
                variant: "secondary",
                size: "compact",
                className: "rounded-full",
              })}
            >
              <BookOpen
                className="h-3.5 w-3.5 text-[#D4C4A8]"
                aria-hidden="true"
              />
              How to Use
            </Link>
            {isAuthenticated ? (
              <>
                <Link
                  href="/dashboard"
                  className={buttonVariants({
                    variant: "outline",
                    size: "compact",
                    className: "rounded-full",
                  })}
                >
                  Dashboard
                </Link>
                {mode === "saved" && (
                  <Link
                    href="/workspace/new"
                    className={buttonVariants({
                      variant: "ghost",
                      size: "compact",
                      className: "rounded-full",
                    })}
                  >
                    New Analysis
                  </Link>
                )}
                <Link
                  href="/settings"
                  className={buttonVariants({
                    variant: "ghost",
                    size: "compact",
                    className: "rounded-full",
                  })}
                >
                  Settings
                </Link>
                <LogoutButton
                  className={buttonVariants({
                    variant: "outline",
                    size: "compact",
                    className: "rounded-full hover:border-[#C97B7B]/50",
                  })}
                />
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className={buttonVariants({
                    variant: "outline",
                    size: "compact",
                    className: "rounded-full",
                  })}
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className={buttonVariants({
                    variant: "primary",
                    size: "compact",
                    className: "rounded-full",
                  })}
                >
                  Sign Up
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="reqwise-container space-y-4 py-5">
        <MotionPageEntrance className="space-y-4">
          {mode === "new" && !session && (
            <div className="flex flex-col gap-3 px-1 pt-1 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B263B]/90 px-3 py-0.5 font-mono text-[10px] font-semibold tracking-[0.06em] text-[#D4C4A8]">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-[#778D7A]"
                    />
                    EVIDENCE WORKSPACE
                  </span>
                  {shouldPrepopulateClothing && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B263B] px-3 py-0.5 text-xs font-medium text-[#D4C4A8]">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      Example loaded — click Analyse Request below
                    </span>
                  )}
                </div>

                <ScrollReveal
                  as="h1"
                  mode="enter"
                  splitBy="words"
                  effect="fade"
                  stagger={0.02}
                  duration={0.32}
                  baseOpacity={0.25}
                  baseRotation={0}
                  enableBlur={false}
                  containerClassName="mt-2 mb-1.5"
                  textClassName="font-display text-[32px] font-normal leading-[1.12] tracking-[-0.025em] text-[#F4F1DE] sm:text-[38px]"
                >
                  Analyse a Client Request
                </ScrollReveal>
                <p className="text-body-sm leading-[1.55] text-[#C4CAD4] sm:text-[14.5px]">
                  Paste a raw client message or thread below to separate clear
                  facts, contradictions, unclear wording, and readiness gaps.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-[#1B263B]/85 px-3 py-1 font-medium text-[#E2D5BE]">
                  Quote Verification
                </span>
                <span className="rounded-full bg-white/[0.05] px-3 py-1 font-medium text-[#C4CAD4]">
                  Conflict &amp; Readiness Engine
                </span>
                <span className="rounded-full bg-[#282520]/90 px-3 py-1 font-medium text-[#E2D5BE]">
                  5-Sheet Excel Export
                </span>
              </div>
            </div>
          )}

          <WorkspaceActions
            mode={mode}
            isAuthenticated={isAuthenticated}
            isSavedProject={Boolean(projectId)}
            hasSession={Boolean(session)}
            hasUnsavedEdits={hasUnsavedEdits}
            questionCount={session?.questions.length ?? 0}
            pendingSubmittedSessionsCount={
              session?.pendingSubmittedSessionsCount ?? 0
            }
            isSaving={isSaving}
            saveStatusMessage={saveStatusMessage}
            saveErrorMessage={saveErrorMessage}
            isExporting={isExporting}
            activeExportKind={activeExportKind}
            exportStatusMessage={exportStatusMessage}
            exportErrorMessage={exportErrorMessage}
            copiedKey={copiedKey}
            clipboardFallback={clipboardFallback}
            onCopyAll={() => {
              if (!session) return;
              const formatted = formatCompleteAnalysisForCopy({
                result: {
                  ...session.originalResult,
                  projectTitle: displayedTitle,
                },
                brief: session.briefState.draft,
                editedBriefFields: session.briefState.editedFields,
                deliverables: session.deliverables,
                questions: session.questions,
                approvedClarifications: session.approvedClarifications,
                pendingSubmittedSessionsCount:
                  session.pendingSubmittedSessionsCount ?? 0,
              });
              void runCopy("all", "Complete Analysis", formatted);
            }}
            onExportPdf={() => void handleExportDocument("pdf")}
            onExportMarkdown={() => void handleExportDocument("markdown")}
            onCopyMarkdown={handleCopyMarkdown}
            onExportExcel={() => void handleExportExcel()}
            onOpenExportPreview={() => setShowExportPreview(true)}
            onNewAnalysis={handleNewAnalysis}
            onSaveProject={() => void handleSaveProject()}
            onShareWithClient={() => handleShareWithClientNavigation(false)}
            onAddQuestionsShortcut={() => handleShareWithClientNavigation(true)}
            onCloseFallback={() => setClipboardFallback(null)}
          />

          {mode === "saved" && session && (
            <div className="relative overflow-hidden rounded-[28px] border border-[#415A77]/36 bg-gradient-to-br from-[#1B263B]/94 to-[#0D1B2A]/96 p-5 backdrop-blur-xl sm:p-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4C4A8]/45 to-transparent"
              />
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#415A77]/36 pb-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4C4A8]/30 bg-[#1B263B] px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.06em] text-[#D4C4A8]">
                    SAVED WORKSPACE
                  </span>
                  <h1 className="mt-2 mb-1 font-display text-2xl font-normal leading-[1.14] tracking-[-0.02em] text-[#F4F1DE] sm:text-3xl">
                    {savedTitle || "Saved Project"}
                  </h1>
                </div>
                <span className="rounded-full border border-[#D4C4A8]/25 bg-[#1B263B]/85 px-3 py-1 font-mono text-[11px] text-[#D4C4A8]">
                  ACCOUNT SYNCED
                </span>
              </div>
              <label
                htmlFor="saved-project-title"
                className="block text-xs font-medium text-[#C4CAD4]"
              >
                Saved Project Title
              </label>
              <Input
                id="saved-project-title"
                type="text"
                maxLength={120}
                value={savedTitle}
                onChange={(e) => {
                  setSavedTitle(e.target.value);
                  setDirtySinceSave(true);
                }}
                className="mt-1.5 rounded-xl font-medium sm:max-w-md"
              />
            </div>
          )}

          <WorkspaceGuide
            isOpen={isGuideOpen}
            onDismiss={() => setIsGuideOpen(false)}
            onReopen={() => setIsGuideOpen(true)}
          />

          {mode === "new" &&
            (session && !isInputExpanded ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-full border border-[#415A77]/36 bg-[#1B263B]/92 px-5 py-2.5 backdrop-blur-md">
                <span className="text-xs text-[#C4CAD4]">
                  Need to update the message or test a different request?
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="compact"
                  onClick={() => setIsInputExpanded(true)}
                  className="rounded-full"
                >
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit Input / Run New Request
                </Button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {session && (
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="compact"
                      onClick={() => setIsInputExpanded(false)}
                      className="rounded-full"
                    >
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      Collapse Input
                    </Button>
                  </div>
                )}
                <RequestInput
                  projectTitle={projectTitle}
                  requestText={requestText}
                  followUpDrafts={followUpDrafts}
                  isLoading={isLoading}
                  isAuthenticated={isAuthenticated}
                  errorMessage={errorMessage}
                  retryAfterSeconds={retryAfterSeconds}
                  hasExistingResult={Boolean(session)}
                  onProjectTitleChange={setProjectTitle}
                  onRequestTextChange={setRequestText}
                  onFollowUpDraftsChange={setFollowUpDrafts}
                  onSelectSample={handleSelectSample}
                  onClear={handleClearInput}
                  onSubmit={() => {
                    void executeAnalysis();
                  }}
                  onRetry={() => {
                    void executeAnalysis();
                  }}
                />
              </div>
            ))}

          {session && (
            <div className="space-y-4">
              {/* Unified Full-Width Results Overview + Tab Bar */}
              <div className="space-y-4 rounded-[26px] border border-[#415A77]/36 bg-[#1B263B]/88 p-5 shadow-[0_20px_50px_-26px_rgba(5,11,20,0.88)] backdrop-blur-xl">
                <RequirementSummary
                  projectTitle={displayedTitle}
                  projectSummary={session.originalResult.projectSummary}
                  summaryCounts={session.originalResult.summaryCounts}
                  analysisWarnings={session.originalResult.analysisWarnings}
                  openConflictsCount={openConflictsCount}
                  conflictDetectionStatus={
                    session.originalResult.conflictDetectionStatus
                  }
                  readiness={readinessReport ?? undefined}
                  onReviewConflicts={() => setActiveTab("conflicts")}
                  onViewReadiness={() => setActiveTab("readiness")}
                />

                <UnderlineTabs
                  items={workspaceTabs}
                  activeId={activeTab}
                  onSelect={setActiveTab}
                  ariaLabel="Analysis result sections"
                  idPrefix="tab"
                  layoutGroupId="workspace-tabs-underline"
                />
              </div>

              <div className="flex gap-2 lg:hidden">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    originalPanelRef.current?.scrollIntoView({
                      behavior: "smooth",
                    })
                  }
                  className="flex-1 rounded-full"
                >
                  <ArrowUp
                    className="h-3.5 w-3.5 text-[#D4C4A8]"
                    aria-hidden="true"
                  />
                  Original Request
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    resultsPanelRef.current?.scrollIntoView({
                      behavior: "smooth",
                    })
                  }
                  className="flex-1 rounded-full"
                >
                  <ArrowDown
                    className="h-3.5 w-3.5 text-[#D4C4A8]"
                    aria-hidden="true"
                  />
                  Analysis Results
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
                <div
                  ref={originalPanelRef}
                  className="space-y-3.5 lg:sticky lg:top-20 lg:col-span-4 lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto lg:pr-0.5"
                >
                  <OriginalRequestViewer
                    originalRequest={session.originalResult.originalRequest}
                    messages={session.originalResult.messages}
                    requirements={session.originalResult.requirements}
                    contradictions={
                      session.originalResult.contradictions ?? []
                    }
                    selectedRequirementId={selectedRequirementId}
                    selectedEvidenceTarget={selectedEvidenceTarget}
                    selectedConflictTarget={selectedConflictTarget}
                    copiedKey={copiedKey}
                    canAppendFollowUp={Boolean(isAuthenticated && projectId)}
                    isAppendingFollowUp={isAppendingFollowUp}
                    isReanalyzingThread={isReanalyzingThread}
                    threadErrorMessage={threadErrorMessage}
                    threadNoticeMessage={threadNoticeMessage}
                    onSelectRequirement={handleSelectRequirementFromViewer}
                    onSelectConflict={handleSelectConflict}
                    onCopyOriginal={() => {
                      void runCopy(
                        "original",
                        "Original Request",
                        session.originalResult.originalRequest
                      );
                    }}
                    onAppendFollowUp={handleAppendFollowUp}
                    onReanalyzeThread={() => handleRetryThreadReanalysis()}
                  />

                  <SourceSidebarInsights
                    session={session}
                    selectedRequirementId={selectedRequirementId}
                    onSelectRequirement={handleSelectRequirementFromViewer}
                    onSwitchTab={setActiveTab}
                  />
                </div>

                <div ref={resultsPanelRef} className="min-w-0 lg:col-span-8">
                  <div
                    role="tabpanel"
                    id={`tabpanel-${activeTab}`}
                    aria-labelledby={`tab-${activeTab}`}
                  >
                    <MotionTabContent tabKey={activeTab}>
                      {activeTab === "requirements" && (
                        <RequirementsPanel
                          requirements={session.originalResult.requirements}
                          contradictions={
                            session.originalResult.contradictions ?? []
                          }
                          selectedRequirementId={selectedRequirementId}
                          copiedKey={copiedKey}
                          onSelectEvidence={handleSelectEvidenceFromCard}
                          onSelectEvidenceRef={handleSelectEvidenceRefFromCard}
                          onViewConflict={handleSelectConflict}
                          onCopyQuote={(reqId, quote) => {
                            void runCopy(
                              `quote-${reqId}`,
                              "Evidence Quote",
                              quote
                            );
                          }}
                        />
                      )}

                      {activeTab === "readiness" && readinessReport && (
                        <ReadinessPanel
                          report={readinessReport}
                          onExecuteAction={handleReadinessAction}
                        />
                      )}

                      {activeTab === "conflicts" && (
                        <div className="space-y-4">
                          {activeResolutionDraft && (
                            <ConflictResolutionDialog
                              key={`${activeResolutionDraft.conflict.id}-${activeResolutionDraft.action}`}
                              conflict={activeResolutionDraft.conflict}
                              actionKind={activeResolutionDraft.action}
                              session={session}
                              isSubmitting={isResolvingConflict}
                              errorMessage={conflictActionError}
                              onConfirmResolution={
                                handleConfirmConflictResolution
                              }
                              onConfirmAskClient={
                                handleConfirmConflictAskClient
                              }
                              onSwitchAction={(nextAction) =>
                                setActiveResolutionDraft((prev) =>
                                  prev ? { ...prev, action: nextAction } : prev
                                )
                              }
                              onCancel={() => {
                                setActiveResolutionDraft(null);
                                setConflictActionError(null);
                              }}
                            />
                          )}
                          <ConflictsPanel
                            contradictions={
                              session.originalResult.contradictions ?? []
                            }
                            conflictDetectionStatus={
                              session.originalResult.conflictDetectionStatus
                            }
                            selectedConflictId={
                              selectedConflictTarget?.conflictId ?? null
                            }
                            approvedClarificationsByConflictId={Object.fromEntries(
                              (session.originalResult.contradictions ?? []).map(
                                (c) => [
                                  c.id,
                                  findApprovedClarificationsForConflict(
                                    c,
                                    session
                                  ),
                                ]
                              )
                            )}
                            isLoading={isLoading || isReanalyzingThread}
                            errorMessage={conflictActionError}
                            onHighlightConflictSide={
                              handleHighlightConflictSide
                            }
                            onStartResolution={(conflict, action) => {
                              setConflictActionError(null);
                              setActiveResolutionDraft({ conflict, action });
                            }}
                            onJumpToQuestions={() => setActiveTab("questions")}
                          />
                        </div>
                      )}

                      {activeTab === "brief" && (
                        <BriefEditor
                          draft={session.briefState.draft}
                          editedFields={session.briefState.editedFields}
                          copiedKey={copiedKey}
                          onUpdateField={handleUpdateBriefField}
                          onResetBrief={handleResetBrief}
                          onCopyBrief={() => {
                            const text = formatBriefForCopy(
                              displayedTitle,
                              session.briefState.draft,
                              session.briefState.editedFields
                            );
                            void runCopy("brief", "Project Brief", text);
                          }}
                        />
                      )}

                      {activeTab === "deliverables" && (
                        <DeliverablesChecklist
                          deliverables={session.deliverables}
                          requirements={session.originalResult.requirements}
                          copiedKey={copiedKey}
                          onToggleItem={handleToggleDeliverable}
                          onAddItem={handleAddDeliverable}
                          onEditItem={handleEditDeliverable}
                          onRemoveItem={handleRemoveDeliverable}
                          onSelectRequirement={(reqId) => {
                            setSelectedRequirementId(reqId);
                            setActiveTab("requirements");
                          }}
                          onCopyChecklist={() => {
                            const text = formatChecklistForCopy(
                              displayedTitle,
                              session.deliverables
                            );
                            void runCopy(
                              "checklist",
                              "Deliverables Checklist",
                              text
                            );
                          }}
                        />
                      )}

                      {activeTab === "questions" && (
                        <ClientQuestions
                          questions={session.questions}
                          requirements={session.originalResult.requirements}
                          copiedKey={copiedKey}
                          isAuthenticated={isAuthenticated}
                          projectId={projectId}
                          hasUnsavedEdits={hasUnsavedEdits}
                          onEditQuestion={handleEditQuestion}
                          onAddManualQuestion={handleAddManualQuestion}
                          onRemoveQuestion={handleRemoveQuestion}
                          onCopyQuestion={(q) => {
                            void runCopy(
                              `question-${q.id}`,
                              "Client Question",
                              formatSingleQuestionForCopy(q)
                            );
                          }}
                          onCopyAllQuestions={() => {
                            const text = formatQuestionsForCopy(
                              displayedTitle,
                              session.questions
                            );
                            void runCopy(
                              "questions-all",
                              "Client Questions",
                              text
                            );
                          }}
                          onCopyShareUrl={(shareUrl) => {
                            void runCopy(
                              "clarify-share-url",
                              "Client Clarification Link",
                              shareUrl
                            );
                          }}
                          onProposalsApplied={handleProposalsApplied}
                        />
                      )}
                    </MotionTabContent>
                  </div>
                </div>
              </div>
            </div>
          )}
        </MotionPageEntrance>
      </main>

      {session && showExportPreview && (() => {
        const previewPkg = generateLocalPreviewPackage({
          session,
          projectTitle: displayedTitle,
          projectId,
          hasUnsavedEdits,
          scopeRevision,
        });
        return (
          <ExportPreviewModal
            open={showExportPreview}
            onClose={() => setShowExportPreview(false)}
            documentData={previewPkg.document}
            markdownSource={previewPkg.markdown}
            pdfFilename={previewPkg.pdfFilename}
            mdFilename={previewPkg.mdFilename}
            isExporting={isExporting}
            activeExportKind={activeExportKind}
            exportErrorMessage={exportErrorMessage}
            copiedMarkdown={copiedKey === "markdown"}
            onDownloadPdf={() => void handleExportDocument("pdf")}
            onDownloadMarkdown={() => void handleExportDocument("markdown")}
            onCopyMarkdown={handleCopyMarkdown}
            onDownloadExcel={() => void handleExportExcel()}
          />
        );
      })()}
    </div>
  );
}

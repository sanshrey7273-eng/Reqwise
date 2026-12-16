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
import { BriefEditor } from "@/components/workspace/brief-editor";
import { ClientQuestions } from "@/components/workspace/client-questions";
import { DeliverablesChecklist } from "@/components/workspace/deliverables-checklist";
import { OriginalRequestViewer } from "@/components/workspace/original-request-viewer";
import { RequestInput } from "@/components/workspace/request-input";
import { RequirementSummary } from "@/components/workspace/requirement-summary";
import { RequirementsPanel } from "@/components/workspace/requirements-panel";
import type { SampleProjectRequest } from "@/components/workspace/sample-requests";
import { WorkspaceActions } from "@/components/workspace/workspace-actions";
import { WorkspaceGuide } from "@/components/workspace/workspace-guide";
import { ILLUSTRATIVE_EXAMPLE_REQUEST } from "@/lib/workspace/illustrative-sample";
import {
  formatBriefForCopy,
  formatChecklistForCopy,
  formatCompleteAnalysisForCopy,
  formatQuestionsForCopy,
  formatSingleQuestionForCopy,
} from "@/lib/formatters/export-text";
import { analyzeClientRequestViaApi } from "@/lib/workspace/api-client";
import { copyTextToClipboard } from "@/lib/workspace/clipboard";
import { exportWorkspaceToExcel } from "@/lib/workspace/export-excel-client";
import { saveProjectViaApi } from "@/lib/workspace/project-api";
import type {
  AnalysisResult,
  ClarificationPriority,
  ProjectBrief,
} from "@/types/analysis";
import type { RequirementChangeProposalRecord } from "@/types/clarification";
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

const TABS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: "requirements", label: "Requirements" },
  { id: "brief", label: "Project Brief" },
  { id: "deliverables", label: "Deliverables" },
  { id: "questions", label: "Client Questions" },
];

interface AnalysisWorkspaceProps {
  mode?: "new" | "saved";
  isAuthenticated?: boolean;
  initialProjectId?: string;
  initialSession?: WorkspaceAnalysisSession;
  initialExample?: "clothing";
}

export function AnalysisWorkspace({
  mode = "new",
  isAuthenticated = false,
  initialProjectId,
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
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryAfterSeconds, setRetryAfterSeconds] = useState<
    number | undefined
  >(undefined);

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
  const [isGuideOpen, setIsGuideOpen] = useState(mode === "new");
  const [isInputExpanded, setIsInputExpanded] = useState(mode === "new" && !initialSession);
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
    }
  }

  async function executeAnalysis() {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setIsLoading(true);
    setErrorMessage(null);
    setRetryAfterSeconds(undefined);

    try {
      const response = await analyzeClientRequestViaApi({
        projectTitle,
        request: requestText,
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
      setActiveTab("requirements");
      setSelectedRequirementId(null);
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
      });

      if (!res.ok) {
        setSaveErrorMessage(res.message);
        return;
      }

      const isFirstSave = !projectId;
      setProjectId(res.projectId);
      setDirtySinceSave(false);
      setSaveStatusMessage(
        `Saved at ${new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })}`
      );

      if (isFirstSave && mode === "new") {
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
    setErrorMessage(null);
    setRetryAfterSeconds(undefined);
  }

  function handleClearInput() {
    setProjectTitle("");
    setRequestText("");
    setErrorMessage(null);
    setRetryAfterSeconds(undefined);
  }

  function handleNewAnalysis() {
    setProjectId(undefined);
    setSession(null);
    setProjectTitle("");
    setSavedTitle("");
    setRequestText("");
    setDirtySinceSave(false);
    setSaveStatusMessage(null);
    setSaveErrorMessage(null);
    setErrorMessage(null);
    setRetryAfterSeconds(undefined);
    setSelectedRequirementId(null);
    setActiveTab("requirements");
    setIsInputExpanded(true);
  }

  function handleSelectRequirementFromViewer(reqId: string) {
    setSelectedRequirementId(reqId);
    setActiveTab("requirements");
  }

  function handleSelectEvidenceFromCard(reqId: string) {
    setSelectedRequirementId(reqId);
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
          session?: WorkspaceAnalysisSession;
        };
      };

      if (!res.ok || !data.project?.session) {
        router.refresh();
        return;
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

        return {
          ...serverSession,
          briefState: {
            draft: mergedDraft,
            editedFields: Array.from(mergedEditedFields),
          },
          deliverables: [...prev.deliverables, ...newlyApprovedDeliverables],
          questions: prev.questions,
        };
      });

      router.refresh();
    } catch {
      router.refresh();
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
      const newQuestion: WorkspaceQuestion = {
        id: `manual-q-${Date.now()}`,
        requirementId: "manual",
        question,
        priority,
        reason: "Added manually during requirement review.",
        source: "manual",
      };
      return {
        ...prev,
        questions: [...prev.questions, newQuestion],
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

  const displayedTitle =
    (mode === "saved" ? savedTitle : session?.originalResult.projectTitle) ||
    "Untitled Project";

  return (
    <div className="min-h-screen bg-[#080909] text-[#F4F4F5]">
      <header className="border-b border-[#272B29] bg-[#0E1010]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <ReqwiseLogo href={isAuthenticated ? "/dashboard" : "/"} size="sm" />
            <span className="rounded-full border border-[#272B29] bg-[#141616] px-2.5 py-0.5 text-[11px] font-medium text-[#A1A1AA]">
              {mode === "saved" ? "Saved Workspace" : "Analysis Workspace"}
            </span>
          </div>

          <nav className="flex flex-wrap items-center gap-2">
            <Link
              href="/how-to-use"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#272B29] bg-[#141616] px-3 py-1.5 text-xs font-medium text-[#A1A1AA] transition-colors hover:border-[#16D364]/40 hover:text-[#F4F4F5]"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              How to Use
            </Link>
            {isAuthenticated ? (
              <>
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-[34px] items-center rounded-full border border-[#272B29] bg-[#141616] px-3.5 py-1.5 text-xs font-medium text-[#F4F4F5] transition-colors hover:border-[#16D364]/50"
                >
                  Dashboard
                </Link>
                {mode === "saved" && (
                  <Link
                    href="/workspace/new"
                    className="inline-flex min-h-[34px] items-center rounded-full border border-[#272B29] bg-[#141616] px-3.5 py-1.5 text-xs font-medium text-[#A1A1AA] transition-colors hover:text-[#F4F4F5]"
                  >
                    New Analysis
                  </Link>
                )}
                <Link
                  href="/settings"
                  className="inline-flex min-h-[34px] items-center rounded-full border border-[#272B29] bg-[#141616] px-3.5 py-1.5 text-xs font-medium text-[#A1A1AA] transition-colors hover:text-[#F4F4F5]"
                >
                  Settings
                </Link>
                <LogoutButton />
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex min-h-[34px] items-center rounded-full border border-[#272B29] bg-[#141616] px-3.5 py-1.5 text-xs font-medium text-[#F4F4F5] transition-colors hover:border-[#16D364]/50"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex min-h-[34px] items-center rounded-full bg-[#16D364] px-4 py-1.5 text-xs font-semibold text-[#080909] transition-colors hover:bg-[#12B956]"
                >
                  Sign Up
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {mode === "new" && !session && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-[#F4F4F5] sm:text-2xl">
                Analyse a Client Request
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA] sm:text-sm">
                Paste a raw client message below to separate confirmed facts,
                vague language, and missing project decisions.
              </p>
            </div>
            {shouldPrepopulateClothing && (
              <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-[#16D364]/40 bg-[#075C32]/30 px-3 py-1 text-xs font-medium text-[#16D364]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Example loaded — click Analyse Request below
              </span>
            )}
          </div>
        )}
        <WorkspaceActions
          mode={mode}
          isAuthenticated={isAuthenticated}
          hasSession={Boolean(session)}
          hasUnsavedEdits={hasUnsavedEdits}
          isSaving={isSaving}
          saveStatusMessage={saveStatusMessage}
          saveErrorMessage={saveErrorMessage}
          isExporting={isExporting}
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
            });
            void runCopy("all", "Complete Analysis", formatted);
          }}
          onExportExcel={() => void handleExportExcel()}
          onNewAnalysis={handleNewAnalysis}
          onSaveProject={() => void handleSaveProject()}
          onCloseFallback={() => setClipboardFallback(null)}
        />

        {mode === "saved" && session && (
          <div className="rounded-xl border border-[#272B29] bg-[#0E1010] p-4">
            <label
              htmlFor="saved-project-title"
              className="block text-xs font-medium text-[#A1A1AA]"
            >
              Saved Project Title
            </label>
            <input
              id="saved-project-title"
              type="text"
              maxLength={120}
              value={savedTitle}
              onChange={(e) => {
                setSavedTitle(e.target.value);
                setDirtySinceSave(true);
              }}
              className="mt-1.5 w-full rounded-lg border border-[#272B29] bg-[#141616] px-3.5 py-2 text-sm font-medium text-[#F4F4F5] focus:border-[#16D364] focus:outline-none sm:max-w-md"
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
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#272B29] bg-[#0E1010] px-4 py-3">
              <span className="text-xs text-[#A1A1AA]">
                Editing input or running another request?
              </span>
              <button
                type="button"
                onClick={() => setIsInputExpanded(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#272B29] bg-[#141616] px-3 py-1.5 text-xs font-medium text-[#F4F4F5] hover:border-[#16D364]/50"
              >
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                Edit Input / Run New Request
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {session && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setIsInputExpanded(false)}
                    className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs text-[#A1A1AA] hover:text-[#F4F4F5]"
                  >
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    Collapse Input
                  </button>
                </div>
              )}
              <RequestInput
                projectTitle={projectTitle}
                requestText={requestText}
                isLoading={isLoading}
                errorMessage={errorMessage}
                retryAfterSeconds={retryAfterSeconds}
                hasExistingResult={Boolean(session)}
                onProjectTitleChange={setProjectTitle}
                onRequestTextChange={setRequestText}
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
            <div className="flex gap-2 lg:hidden">
              <button
                type="button"
                onClick={() =>
                  originalPanelRef.current?.scrollIntoView({
                    behavior: "smooth",
                  })
                }
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#272B29] bg-[#141616] py-2 text-xs font-medium text-[#F4F4F5]"
              >
                <ArrowUp
                  className="h-3.5 w-3.5 text-[#16D364]"
                  aria-hidden="true"
                />
                Original Request
              </button>
              <button
                type="button"
                onClick={() =>
                  resultsPanelRef.current?.scrollIntoView({
                    behavior: "smooth",
                  })
                }
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#272B29] bg-[#141616] py-2 text-xs font-medium text-[#F4F4F5]"
              >
                <ArrowDown
                  className="h-3.5 w-3.5 text-[#16D364]"
                  aria-hidden="true"
                />
                Analysis Results
              </button>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
              <div
                ref={originalPanelRef}
                className="lg:sticky lg:top-4 lg:col-span-5"
              >
                <OriginalRequestViewer
                  originalRequest={session.originalResult.originalRequest}
                  requirements={session.originalResult.requirements}
                  selectedRequirementId={selectedRequirementId}
                  copiedKey={copiedKey}
                  onSelectRequirement={handleSelectRequirementFromViewer}
                  onCopyOriginal={() => {
                    void runCopy(
                      "original",
                      "Original Request",
                      session.originalResult.originalRequest
                    );
                  }}
                />
              </div>

              <div
                ref={resultsPanelRef}
                className="space-y-4 rounded-xl border border-[#272B29] bg-[#0E1010] p-4 sm:p-5 lg:col-span-7"
              >
                <RequirementSummary
                  projectTitle={displayedTitle}
                  projectSummary={session.originalResult.projectSummary}
                  summaryCounts={session.originalResult.summaryCounts}
                  analysisWarnings={session.originalResult.analysisWarnings}
                />

                <div
                  role="tablist"
                  aria-label="Analysis result sections"
                  className="flex flex-wrap gap-1.5 border-b border-[#272B29] pb-3"
                >
                  {TABS.map((tab) => {
                    const isActive = activeTab === tab.id;
                    const countLabel =
                      tab.id === "requirements"
                        ? session.originalResult.requirements.length
                        : tab.id === "deliverables"
                          ? session.deliverables.length
                          : tab.id === "questions"
                            ? session.questions.length
                            : null;

                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        id={`tab-${tab.id}`}
                        aria-selected={isActive}
                        aria-controls={`tabpanel-${tab.id}`}
                        onClick={() => setActiveTab(tab.id)}
                        className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16D364] ${
                          isActive
                            ? "bg-[#16D364] text-[#080909]"
                            : "border border-[#272B29] bg-[#141616] text-[#A1A1AA] hover:text-[#F4F4F5]"
                        }`}
                      >
                        {tab.label}
                        {countLabel !== null ? ` (${countLabel})` : ""}
                      </button>
                    );
                  })}
                </div>

                <div
                  role="tabpanel"
                  id={`tabpanel-${activeTab}`}
                  aria-labelledby={`tab-${activeTab}`}
                >
                  {activeTab === "requirements" && (
                    <RequirementsPanel
                      requirements={session.originalResult.requirements}
                      selectedRequirementId={selectedRequirementId}
                      copiedKey={copiedKey}
                      onSelectEvidence={handleSelectEvidenceFromCard}
                      onCopyQuote={(reqId, quote) => {
                        void runCopy(`quote-${reqId}`, "Evidence Quote", quote);
                      }}
                    />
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
                        void runCopy("checklist", "Deliverables Checklist", text);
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
                        void runCopy("questions-all", "Client Questions", text);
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
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

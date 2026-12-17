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
import { DeliverablesChecklist } from "@/components/workspace/deliverables-checklist";
import { OriginalRequestViewer } from "@/components/workspace/original-request-viewer";
import { RequestInput } from "@/components/workspace/request-input";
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
import { analyzeClientRequestViaApi } from "@/lib/workspace/api-client";
import { copyTextToClipboard } from "@/lib/workspace/clipboard";
import { exportWorkspaceToExcel } from "@/lib/workspace/export-excel-client";
import { ILLUSTRATIVE_EXAMPLE_REQUEST } from "@/lib/workspace/illustrative-sample";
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

  const displayedTitle =
    (mode === "saved" ? savedTitle : session?.originalResult.projectTitle) ||
    "Untitled Project";

  const workspaceTabs: Array<TabItem<WorkspaceTab>> = session
    ? [
        {
          id: "requirements",
          label: "Requirements",
          count: session.originalResult.requirements.length,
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
              href="/"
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
              <BookOpen className="h-3.5 w-3.5 text-[#D4C4A8]" aria-hidden="true" />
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
                  Paste a raw client message below to separate clear facts,
                  unclear wording, and missing details.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-[#1B263B]/85 px-3 py-1 font-medium text-[#E2D5BE]">
                  Quote Verification
                </span>
                <span className="rounded-full bg-white/[0.05] px-3 py-1 font-medium text-[#C4CAD4]">
                  Requirement Breakdown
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
              {/* Unified Full-Width Results Overview + Tab Bar (Eliminates vertical offset & empty left-column voids) */}
              <div className="space-y-4 rounded-[26px] bg-[#1B263B]/88 p-5 shadow-[0_20px_50px_-26px_rgba(5, 11, 20,0.88)] backdrop-blur-xl">
                <RequirementSummary
                  projectTitle={displayedTitle}
                  projectSummary={session.originalResult.projectSummary}
                  summaryCounts={session.originalResult.summaryCounts}
                  analysisWarnings={session.originalResult.analysisWarnings}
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

                  <SourceSidebarInsights
                    session={session}
                    selectedRequirementId={selectedRequirementId}
                    onSelectRequirement={handleSelectRequirementFromViewer}
                    onSwitchTab={setActiveTab}
                  />
                </div>

                <div
                  ref={resultsPanelRef}
                  className="min-w-0 lg:col-span-8"
                >
                  <div
                    role="tabpanel"
                    id={`tabpanel-${activeTab}`}
                    aria-labelledby={`tab-${activeTab}`}
                  >
                    <MotionTabContent tabKey={activeTab}>
                      {activeTab === "requirements" && (
                        <RequirementsPanel
                          requirements={session.originalResult.requirements}
                          selectedRequirementId={selectedRequirementId}
                          copiedKey={copiedKey}
                          onSelectEvidence={handleSelectEvidenceFromCard}
                          onCopyQuote={(reqId, quote) => {
                            void runCopy(
                              `quote-${reqId}`,
                              "Evidence Quote",
                              quote
                            );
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
    </div>
  );
}

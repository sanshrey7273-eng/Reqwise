"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp } from "lucide-react";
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
import {
  formatBriefForCopy,
  formatChecklistForCopy,
  formatCompleteAnalysisForCopy,
  formatQuestionsForCopy,
  formatSingleQuestionForCopy,
} from "@/lib/formatters/export-text";
import { analyzeClientRequestViaApi } from "@/lib/workspace/api-client";
import { copyTextToClipboard } from "@/lib/workspace/clipboard";
import type {
  AnalysisResult,
  ClarificationPriority,
  ProjectBrief,
} from "@/types/analysis";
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

export function AnalysisWorkspace() {
  const [projectTitle, setProjectTitle] = useState("");
  const [requestText, setRequestText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryAfterSeconds, setRetryAfterSeconds] = useState<
    number | undefined
  >(undefined);

  const [session, setSession] = useState<WorkspaceAnalysisSession | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("requirements");
  const [selectedRequirementId, setSelectedRequirementId] = useState<
    string | null
  >(null);
  const [isGuideOpen, setIsGuideOpen] = useState(true);
  const [isInputExpanded, setIsInputExpanded] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [clipboardFallback, setClipboardFallback] = useState<{
    label: string;
    text: string;
    error: string;
  } | null>(null);

  const inFlightRef = useRef(false);
  const originalPanelRef = useRef<HTMLDivElement | null>(null);
  const resultsPanelRef = useRef<HTMLDivElement | null>(null);

  const hasUnsavedEdits = useMemo(() => {
    if (!session) return false;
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
    return false;
  }, [session]);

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

      setSession(createSessionFromResult(response.data));
      setActiveTab("requirements");
      setSelectedRequirementId(null);
      setIsInputExpanded(false);
    } finally {
      inFlightRef.current = false;
      setIsLoading(false);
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
    setSession(null);
    setProjectTitle("");
    setRequestText("");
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

  function handleUpdateBriefField(
    key: BriefFieldKey,
    value: string | string[]
  ) {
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
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        deliverables: prev.deliverables.filter((d) => d.id !== id),
      };
    });
  }

  function handleEditQuestion(id: string, nextQuestion: string) {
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
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        questions: prev.questions.filter((q) => q.id !== id),
      };
    });
  }

  return (
    <div className="min-h-screen bg-[#080909] text-[#F4F4F5]">
      <header className="border-b border-[#272B29] bg-[#0E1010]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-base font-semibold tracking-tight text-[#F4F4F5] hover:text-[#16D364]"
            >
              Reqwise
            </Link>
            <span className="rounded border border-[#272B29] bg-[#141616] px-2 py-0.5 text-[11px] font-medium text-[#A1A1AA]">
              Analysis Workspace
            </span>
          </div>
          <p className="hidden text-xs text-[#71717A] sm:block">
            Not Just AI. Verified Requirements.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        <WorkspaceActions
          hasSession={Boolean(session)}
          hasUnsavedEdits={hasUnsavedEdits}
          copiedKey={copiedKey}
          clipboardFallback={clipboardFallback}
          onCopyAll={() => {
            if (!session) return;
            const formatted = formatCompleteAnalysisForCopy({
              result: session.originalResult,
              brief: session.briefState.draft,
              editedBriefFields: session.briefState.editedFields,
              deliverables: session.deliverables,
              questions: session.questions,
            });
            void runCopy("all", "Complete Analysis", formatted);
          }}
          onNewAnalysis={handleNewAnalysis}
          onCloseFallback={() => setClipboardFallback(null)}
        />

        <WorkspaceGuide
          isOpen={isGuideOpen}
          onDismiss={() => setIsGuideOpen(false)}
          onReopen={() => setIsGuideOpen(true)}
        />

        {session && !isInputExpanded ? (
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
        )}

        {session && (
          <div className="space-y-4">
            {/* Mobile quick jump bar */}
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
                <ArrowUp className="h-3.5 w-3.5 text-[#16D364]" aria-hidden="true" />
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
                <ArrowDown className="h-3.5 w-3.5 text-[#16D364]" aria-hidden="true" />
                Analysis Results
              </button>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
              {/* Left pane: Original Client Request */}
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

              {/* Right pane: Summary + 4 Tabs */}
              <div
                ref={resultsPanelRef}
                className="space-y-4 rounded-xl border border-[#272B29] bg-[#0E1010] p-4 sm:p-5 lg:col-span-7"
              >
                <RequirementSummary
                  projectTitle={session.originalResult.projectTitle}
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
                          session.originalResult.projectTitle,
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
                          session.originalResult.projectTitle,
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
                          session.originalResult.projectTitle,
                          session.questions
                        );
                        void runCopy("questions-all", "Client Questions", text);
                      }}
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

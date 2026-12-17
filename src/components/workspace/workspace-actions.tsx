"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  FilePlus2,
  FileSpreadsheet,
  Info,
  Link2,
  Save,
  Table2,
} from "lucide-react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface WorkspaceActionsProps {
  mode: "new" | "saved";
  isAuthenticated: boolean;
  isSavedProject?: boolean;
  hasSession: boolean;
  hasUnsavedEdits: boolean;
  questionCount?: number;
  pendingSubmittedSessionsCount?: number;
  isSaving: boolean;
  saveStatusMessage: string | null;
  saveErrorMessage: string | null;
  isExporting: boolean;
  exportStatusMessage: string | null;
  exportErrorMessage: string | null;
  copiedKey: string | null;
  clipboardFallback: { label: string; text: string; error: string } | null;
  onCopyAll: () => void;
  onExportExcel: () => void;
  onNewAnalysis: () => void;
  onSaveProject: () => void;
  onShareWithClient?: () => void;
  onAddQuestionsShortcut?: () => void;
  onCloseFallback: () => void;
}

const WORKBOOK_SHEETS_PREVIEW = [
  {
    id: "clarifications",
    code: "01",
    name: "Client Clarifications",
    detail:
      "Lists unclear and missing items with yellow reply cells and Status dropdowns.",
    columns: ["ID", "Priority", "Clarification Question", "Client Answer", "Status"],
    rows: [
      ["Q-01", "HIGH", "What target launch date do you need?", "Waiting on client...", "Open"],
      ["Q-02", "MEDIUM", "Which pages should be included?", "Waiting on client...", "Open"],
    ],
    highlightYellowCol: 3,
  },
  {
    id: "overview",
    code: "02",
    name: "Project Overview",
    detail:
      "Exports every edited Project Brief section in a structured client sign-off layout.",
    columns: ["#", "Brief Section", "Status", "Content Preview"],
    rows: [
      ["01", "Project Overview", "Extracted", "Confirmed goals and exclusions summary"],
      ["06", "Constraints & Exclusions", "Verified", "Explicit client exclusions listed clearly"],
    ],
    highlightYellowCol: -1,
  },
  {
    id: "confirmed",
    code: "03",
    name: "Confirmed Requirements",
    detail:
      "Includes only scope items backed directly by exact client words and exclusions.",
    columns: ["Code", "Category", "Title", "Verification", "Cited Quote"],
    rows: [
      ["REQ-01", "Features", "User account login", "Verified", "\"login for users\""],
      ["REQ-02", "Exclusions", "No payment gateway", "Verified", "\"No payment gateway\""],
    ],
    highlightYellowCol: -1,
  },
  {
    id: "deliverables",
    code: "04",
    name: "Deliverables Checklist",
    detail:
      "Includes both AI-generated and custom items along with current completion status.",
    columns: ["Code", "Deliverable", "Source", "State"],
    rows: [
      ["DEL-01", "Implement user login flow", "Source-backed", "Completed"],
      ["DEL-02", "Client kickoff review call", "Manual item", "Pending"],
    ],
    highlightYellowCol: -1,
  },
  {
    id: "evidence",
    code: "05",
    name: "Evidence Map",
    detail:
      "Auditable log mapping every requirement to exact character positions in the message.",
    columns: ["Requirement", "Quote Span", "Start", "End", "Match Status"],
    rows: [
      ["REQ-01", "\"login for users\"", "38", "53", "Exact Substring"],
      ["REQ-03", "\"modern\"", "11", "17", "Flagged Ambiguous"],
    ],
    highlightYellowCol: -1,
  },
] as const;

export function WorkspaceActions({
  mode,
  isAuthenticated,
  isSavedProject = mode === "saved",
  hasSession,
  hasUnsavedEdits,
  questionCount = 0,
  pendingSubmittedSessionsCount = 0,
  isSaving,
  saveStatusMessage,
  saveErrorMessage,
  isExporting,
  exportStatusMessage,
  exportErrorMessage,
  copiedKey,
  clipboardFallback,
  onCopyAll,
  onExportExcel,
  onNewAnalysis,
  onSaveProject,
  onShareWithClient,
  onAddQuestionsShortcut,
  onCloseFallback,
}: WorkspaceActionsProps) {
  const [confirmingNew, setConfirmingNew] = useState(false);
  const [showGuestSavePrompt, setShowGuestSavePrompt] = useState(false);
  const [showGuestSharePrompt, setShowGuestSharePrompt] = useState(false);
  const [showSaveToSharePrompt, setShowSaveToSharePrompt] = useState(false);
  const [showNoQuestionsPrompt, setShowNoQuestionsPrompt] = useState(false);
  const [showWorkbookPreview, setShowWorkbookPreview] = useState(false);
  const [activeSheetId, setActiveSheetId] =
    useState<(typeof WORKBOOK_SHEETS_PREVIEW)[number]["id"]>("clarifications");

  const isCopiedAll = copiedKey === "all";
  const activeSheet =
    WORKBOOK_SHEETS_PREVIEW.find((s) => s.id === activeSheetId) ??
    WORKBOOK_SHEETS_PREVIEW[0];

  function handleNewClick() {
    if (hasUnsavedEdits) {
      setConfirmingNew(true);
    } else {
      onNewAnalysis();
    }
  }

  function handleConfirmNew() {
    setConfirmingNew(false);
    onNewAnalysis();
  }

  function handleSaveClick() {
    if (!isAuthenticated) {
      setShowGuestSavePrompt(true);
      return;
    }
    onSaveProject();
  }

  function handleShareClick() {
    if (!isAuthenticated) {
      setShowGuestSharePrompt(true);
      return;
    }
    if (!isSavedProject) {
      setShowSaveToSharePrompt(true);
      return;
    }
    if (questionCount === 0 && pendingSubmittedSessionsCount === 0) {
      setShowNoQuestionsPrompt(true);
      return;
    }
    onShareWithClient?.();
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-2.5">
        {/* Clean Pill Dock Toolbar (Zero heavy outer rectangular framing) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[24px] bg-[#0B110E]/75 px-4 py-2.5 backdrop-blur-xl xl:rounded-full">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#9AA69F]">
            {isAuthenticated ? (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10221A] px-3 py-1 font-medium text-[#36E6A0]">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[#36E6A0]"
                  />
                  {mode === "saved" ? "Saved Project" : "Signed In"}
                </span>
                <span>
                  {hasUnsavedEdits
                    ? "Unsaved edits in session."
                    : saveStatusMessage || "Click Save anytime to keep edits."}
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D5C6A1]/12 px-3 py-1 font-medium text-[#D5C6A1]">
                  <Info className="h-3.5 w-3.5" aria-hidden="true" />
                  Guest Workspace
                </span>
                <span>Temporary tab memory only. Refreshing clears work.</span>
              </>
            )}
          </div>

          {hasSession && (
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant="outline-emerald"
                size="compact"
                onClick={handleSaveClick}
                isLoading={isSaving}
                loadingText="Saving..."
                className="rounded-full"
              >
                <Save className="h-3.5 w-3.5 text-[#36E6A0]" aria-hidden="true" />
                {mode === "saved" ? "Save Changes" : "Save Project"}
              </Button>

              {onShareWithClient && (
                <Button
                  type="button"
                  variant="secondary"
                  size="compact"
                  onClick={handleShareClick}
                  data-testid="share-with-client-button"
                  className="rounded-full border border-[#36E6A0]/30 bg-[#10221A]/85 text-[#C9FFE6] hover:border-[#36E6A0]/60 hover:bg-[#142D22]"
                >
                  <Link2
                    className="h-3.5 w-3.5 text-[#36E6A0]"
                    aria-hidden="true"
                  />
                  <span>
                    {!isAuthenticated
                      ? "Sign In to Share"
                      : !isSavedProject
                        ? "Save to Share"
                        : pendingSubmittedSessionsCount > 0
                          ? `Share / Inbox (${pendingSubmittedSessionsCount})`
                          : "Share with Client"}
                  </span>
                </Button>
              )}

              <Button
                type="button"
                variant="secondary"
                size="compact"
                onClick={onExportExcel}
                isLoading={isExporting}
                loadingText="Exporting..."
                className="rounded-full"
              >
                <FileSpreadsheet
                  className="h-3.5 w-3.5 text-[#D5C6A1]"
                  aria-hidden="true"
                />
                Export Excel
              </Button>

              <Button
                type="button"
                variant={showWorkbookPreview ? "outline" : "ghost"}
                size="compact"
                aria-expanded={showWorkbookPreview}
                onClick={() => setShowWorkbookPreview((prev) => !prev)}
                className="rounded-full px-3 text-[#D5C6A1] hover:text-[#F1F5F2]"
              >
                <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                Preview Workbook
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 transition-transform duration-200",
                    showWorkbookPreview && "rotate-180"
                  )}
                  aria-hidden="true"
                />
              </Button>

              <Button
                type="button"
                variant="primary"
                size="compact"
                onClick={onCopyAll}
                className="rounded-full"
              >
                {isCopiedAll ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Copied All
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy All Output
                  </>
                )}
              </Button>

              {mode === "new" &&
                (!confirmingNew ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="compact"
                    onClick={handleNewClick}
                    className="rounded-full"
                  >
                    <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                    New Analysis
                  </Button>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5 rounded-full bg-[#2B1F06]/85 px-3 py-1">
                    <span className="text-xs text-[#FFE2A3]">
                      Discard unsaved edits?
                    </span>
                    <button
                      type="button"
                      onClick={handleConfirmNew}
                      className="cursor-pointer rounded-full bg-[#F5B942] px-2.5 py-0.5 text-xs font-semibold text-[#1F1400]"
                    >
                      Yes, Start New
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingNew(false)}
                      className="cursor-pointer rounded-full px-2 py-0.5 text-xs text-[#9AA69F] hover:text-[#F1F5F2]"
                    >
                      Keep Editing
                    </button>
                  </div>
                ))}
            </div>
          )}
        </div>

        <AnimatePresence>
          {hasSession && showWorkbookPreview && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="rounded-[24px] bg-[#070B09]/92 p-4 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                  <div>
                    <span className="font-mono text-[10.5px] font-semibold tracking-[0.06em] text-[#D5C6A1]">
                      5-SHEET .XLSX WORKBOOK PREVIEW
                    </span>
                    <p className="mt-0.5 text-xs text-[#9AA69F]">
                      {activeSheet.detail}
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="outline-emerald"
                    size="compact"
                    onClick={onExportExcel}
                    isLoading={isExporting}
                    loadingText="Preparing..."
                    className="rounded-full"
                  >
                    <Download
                      className="h-3.5 w-3.5 text-[#36E6A0]"
                      aria-hidden="true"
                    />
                    Download .XLSX
                  </Button>
                </div>

                <div className="overflow-x-auto rounded-2xl bg-[#0B100E]">
                  <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/[0.07] bg-[#101714]">
                        {activeSheet.columns.map((col) => (
                          <th
                            key={col}
                            className="px-3.5 py-2 font-mono text-[10.5px] font-semibold text-[#9AA69F]"
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {activeSheet.rows.map((row, rIdx) => (
                        <tr key={`${activeSheet.id}-${rIdx}`}>
                          {row.map((cell, cIdx) => (
                            <td
                              key={`${activeSheet.id}-${rIdx}-${cIdx}`}
                              className={cn(
                                "px-3.5 py-2",
                                cIdx === activeSheet.highlightYellowCol
                                  ? "bg-[#3A2E07]/55 font-medium text-[#FFE2A3]"
                                  : cIdx === 0
                                    ? "font-mono text-[11px] text-[#36E6A0]"
                                    : "text-[#D7E2DC]"
                              )}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div
                  role="tablist"
                  aria-label="Workbook sheets preview"
                  className="mt-3 flex flex-wrap items-center gap-1.5"
                >
                  {WORKBOOK_SHEETS_PREVIEW.map((sheet) => {
                    const active = sheet.id === activeSheet.id;
                    return (
                      <button
                        key={sheet.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveSheetId(sheet.id)}
                        className={cn(
                          "cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors",
                          active
                            ? "bg-[#10221A] text-[#36E6A0] shadow-[inset_0_0_0_1px_rgba(54,230,160,0.45)]"
                            : "bg-white/[0.04] text-[#8E9B94] hover:text-[#F1F5F2]"
                        )}
                      >
                        <span className="mr-1.5 font-mono text-[10px] opacity-80">
                          {sheet.code}
                        </span>
                        {sheet.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {exportStatusMessage && !exportErrorMessage && (
          <Alert variant="success" className="rounded-2xl break-all">
            {exportStatusMessage}
          </Alert>
        )}

        {exportErrorMessage && (
          <Alert variant="error" className="rounded-2xl">
            {exportErrorMessage}
          </Alert>
        )}

        {saveErrorMessage && (
          <Alert variant="error" className="rounded-2xl">
            {saveErrorMessage}
          </Alert>
        )}
      </div>

      <Dialog
        open={showGuestSavePrompt}
        onClose={() => setShowGuestSavePrompt(false)}
        ariaLabel="Sign in required to save project"
        title="Sign in required to save projects"
        description="Guest analyses stay in this browser tab only. Signing in opens a new page and clears unsaved guest work, so copy your output first if you want to keep it."
      >
        <div className="flex flex-col gap-2">
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={onCopyAll}
            className="w-full rounded-full"
          >
            {isCopiedAll ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#36E6A0]" aria-hidden="true" />
                Copied Output
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Output Before Leaving
              </>
            )}
          </Button>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <Link
              href="/login?next=/workspace/new"
              className={buttonVariants({
                variant: "primary",
                size: "md",
                className: "rounded-full",
              })}
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className={buttonVariants({
                variant: "outline",
                size: "md",
                className: "rounded-full",
              })}
            >
              Create Account
            </Link>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={showGuestSharePrompt}
        onClose={() => setShowGuestSharePrompt(false)}
        ariaLabel="Sign in required to share with client"
        title="Sign in required to share clarification links"
        description="Client Q&A links persist securely to your project in Supabase with expiration and revocation controls. Copy your output first if you want to keep this guest session."
      >
        <div className="flex flex-col gap-2">
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={onCopyAll}
            className="w-full rounded-full"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy Output Before Leaving
          </Button>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <Link
              href="/login?next=/workspace/new"
              className={buttonVariants({
                variant: "primary",
                size: "md",
                className: "rounded-full",
              })}
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className={buttonVariants({
                variant: "outline",
                size: "md",
                className: "rounded-full",
              })}
            >
              Create Account
            </Link>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={showSaveToSharePrompt}
        onClose={() => setShowSaveToSharePrompt(false)}
        ariaLabel="Save project to generate client clarification link"
        title="Save project to share with your client"
        description="Clarification links snapshot your questions inside a saved project workspace so client replies can be tracked and approved safely."
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setShowSaveToSharePrompt(false)}
            className="rounded-full"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              setShowSaveToSharePrompt(false);
              onSaveProject();
            }}
            className="rounded-full"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            Save Project to Share
          </Button>
        </div>
      </Dialog>

      <Dialog
        open={showNoQuestionsPrompt}
        onClose={() => setShowNoQuestionsPrompt(false)}
        ariaLabel="Add clarification questions before sharing"
        title="No open clarification questions yet"
        description="Client Q&A links share the questions queued in the Client Questions tab. Add at least one question before generating a link (or review existing session history)."
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setShowNoQuestionsPrompt(false)}
            className="rounded-full"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              setShowNoQuestionsPrompt(false);
              (onAddQuestionsShortcut ?? onShareWithClient)?.();
            }}
            className="rounded-full"
          >
            Go to Client Questions
          </Button>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(clipboardFallback)}
        onClose={onCloseFallback}
        ariaLabel="Manual copy fallback"
        title={
          clipboardFallback ? `Copy ${clipboardFallback.label} Manually` : ""
        }
        description={clipboardFallback?.error}
        maxWidthClassName="max-w-xl"
      >
        {clipboardFallback && (
          <>
            <Textarea
              readOnly
              rows={10}
              value={clipboardFallback.text}
              onFocus={(e) => e.currentTarget.select()}
              className="rounded-2xl font-mono text-xs"
            />
            <div className="mt-4 flex justify-end">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={onCloseFallback}
                className="rounded-full"
              >
                Done
              </Button>
            </div>
          </>
        )}
      </Dialog>
    </MotionConfig>
  );
}

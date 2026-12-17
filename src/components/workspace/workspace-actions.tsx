"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  FilePlus2,
  Info,
  Link2,
  Save,
} from "lucide-react";
import { MotionConfig } from "motion/react";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { ExportMenu } from "@/components/workspace/export-menu";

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
  activeExportKind?: "pdf" | "markdown" | "excel" | null;
  exportStatusMessage: string | null;
  exportErrorMessage: string | null;
  copiedKey: string | null;
  clipboardFallback: { label: string; text: string; error: string } | null;
  onCopyAll: () => void;
  onExportPdf: () => void;
  onExportMarkdown: () => void;
  onCopyMarkdown: () => void;
  onExportExcel: () => void;
  onOpenExportPreview: () => void;
  onNewAnalysis: () => void;
  onSaveProject: () => void;
  onShareWithClient?: () => void;
  onAddQuestionsShortcut?: () => void;
  onCloseFallback: () => void;
}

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
  activeExportKind = null,
  exportStatusMessage,
  exportErrorMessage,
  copiedKey,
  clipboardFallback,
  onCopyAll,
  onExportPdf,
  onExportMarkdown,
  onCopyMarkdown,
  onExportExcel,
  onOpenExportPreview,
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

  const isCopiedAll = copiedKey === "all";
  const isCopiedMarkdown = copiedKey === "markdown";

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
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[24px] bg-[#1B263B]/75 px-4 py-2.5 backdrop-blur-xl xl:rounded-full">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#C4CAD4]">
            {isAuthenticated ? (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B263B] px-3 py-1 font-medium text-[#D4C4A8]">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[#778D7A]"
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
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D4C4A8]/12 px-3 py-1 font-medium text-[#D4C4A8]">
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
                variant="outline-accent"
                size="compact"
                onClick={handleSaveClick}
                isLoading={isSaving}
                loadingText="Saving..."
                className="rounded-full"
              >
                <Save className="h-3.5 w-3.5 text-[#D4C4A8]" aria-hidden="true" />
                {mode === "saved" ? "Save Changes" : "Save Project"}
              </Button>

              {onShareWithClient && (
                <Button
                  type="button"
                  variant="secondary"
                  size="compact"
                  onClick={handleShareClick}
                  data-testid="share-with-client-button"
                  title={
                    !isAuthenticated
                      ? "Sign in and save this project to generate shareable client clarification links"
                      : !isSavedProject
                        ? "Save this project first so a persistent shareable client clarification link can be created"
                        : "Open client clarification link builder and response inbox"
                  }
                  className="rounded-full border border-[#D4C4A8]/38 bg-[#23324D]/90 text-[#F4F1DE] hover:border-[#D4C4A8]/65 hover:bg-[#1B263B]"
                >
                  <Link2
                    className="h-3.5 w-3.5 text-[#D4C4A8]"
                    aria-hidden="true"
                  />
                  <span>
                    {!isAuthenticated
                      ? "Sign In to Share"
                      : !isSavedProject
                        ? "Save to Share"
                        : pendingSubmittedSessionsCount > 0
                          ? `Client Link / Inbox (${pendingSubmittedSessionsCount})`
                          : "Generate Client Link"}
                  </span>
                </Button>
              )}

              <ExportMenu
                isExporting={isExporting}
                activeExportKind={activeExportKind}
                copiedMarkdown={isCopiedMarkdown}
                onDownloadPdf={onExportPdf}
                onDownloadMarkdown={onExportMarkdown}
                onCopyMarkdown={onCopyMarkdown}
                onDownloadExcel={onExportExcel}
                onOpenPreview={onOpenExportPreview}
              />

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
                  <div className="flex flex-wrap items-center gap-1.5 rounded-full bg-[#282520]/85 px-3 py-1">
                    <span className="text-xs text-[#F4ECD8]">
                      Discard unsaved edits?
                    </span>
                    <button
                      type="button"
                      onClick={handleConfirmNew}
                      className="cursor-pointer rounded-full bg-[#D4B483] px-2.5 py-0.5 text-xs font-semibold text-[#0D1B2A]"
                    >
                      Yes, Start New
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingNew(false)}
                      className="cursor-pointer rounded-full px-2 py-0.5 text-xs text-[#C4CAD4] hover:text-[#F4F1DE]"
                    >
                      Keep Editing
                    </button>
                  </div>
                ))}
            </div>
          )}
        </div>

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
                <Check className="h-3.5 w-3.5 text-[#D4C4A8]" aria-hidden="true" />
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

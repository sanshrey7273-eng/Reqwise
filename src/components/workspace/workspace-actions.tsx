"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  Copy,
  FilePlus2,
  FileSpreadsheet,
  Info,
  Loader2,
  Save,
  X,
} from "lucide-react";

interface WorkspaceActionsProps {
  mode: "new" | "saved";
  isAuthenticated: boolean;
  hasSession: boolean;
  hasUnsavedEdits: boolean;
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
  onCloseFallback: () => void;
}

export function WorkspaceActions({
  mode,
  isAuthenticated,
  hasSession,
  hasUnsavedEdits,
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
  onCloseFallback,
}: WorkspaceActionsProps) {
  const [confirmingNew, setConfirmingNew] = useState(false);
  const [showGuestSavePrompt, setShowGuestSavePrompt] = useState(false);

  const isCopiedAll = copiedKey === "all";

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

  return (
    <>
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#272B29] bg-[#0E1010] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA]">
            {isAuthenticated ? (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#16D364]/30 bg-[#075C32]/30 px-2 py-0.5 font-medium text-[#16D364]">
                  <Info className="h-3.5 w-3.5" aria-hidden="true" />
                  {mode === "saved" ? "Saved Project" : "Authenticated Workspace"}
                </span>
                <span>
                  {hasUnsavedEdits
                    ? "Unsaved changes in workspace."
                    : saveStatusMessage || "Changes are saved explicitly when you click Save."}
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#16D364]/30 bg-[#075C32]/30 px-2 py-0.5 font-medium text-[#16D364]">
                  <Info className="h-3.5 w-3.5" aria-hidden="true" />
                  Guest Workspace
                </span>
                <span>
                  Stored in temporary browser memory only. Refreshing clears
                  unsaved work.
                </span>
              </>
            )}
          </div>

          {hasSession && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveClick}
                disabled={isSaving}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#16D364]/60 bg-[#075C32]/40 px-3.5 py-1.5 text-xs font-semibold text-[#F4F4F5] transition-colors hover:bg-[#075C32]/70 disabled:opacity-60"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#16D364]" aria-hidden="true" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5 text-[#16D364]" aria-hidden="true" />
                    {mode === "saved" ? "Save Changes" : "Save Project"}
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onExportExcel}
                disabled={isExporting}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#16D364]/60 bg-[#075C32]/40 px-3.5 py-1.5 text-xs font-semibold text-[#F4F4F5] transition-colors hover:bg-[#075C32]/70 disabled:opacity-60"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#16D364]" aria-hidden="true" />
                    Exporting...
                  </>
                ) : (
                  <>
                    <FileSpreadsheet className="h-3.5 w-3.5 text-[#16D364]" aria-hidden="true" />
                    Export Excel
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onCopyAll}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#16D364] px-3.5 py-1.5 text-xs font-semibold text-[#080909] transition-colors hover:bg-[#12B956]"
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
              </button>

              {mode === "new" &&
                (!confirmingNew ? (
                  <button
                    type="button"
                    onClick={handleNewClick}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#272B29] bg-[#141616] px-3.5 py-1.5 text-xs font-medium text-[#F4F4F5] transition-colors hover:border-[#71717A]"
                  >
                    <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                    New Analysis
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#F5B942]/40 bg-[#F5B942]/10 px-2.5 py-1">
                    <span className="text-xs text-[#F5B942]">
                      Discard unsaved edits?
                    </span>
                    <button
                      type="button"
                      onClick={handleConfirmNew}
                      className="rounded bg-[#F5B942] px-2 py-0.5 text-xs font-semibold text-[#080909]"
                    >
                      Yes, Start New
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingNew(false)}
                      className="rounded px-2 py-0.5 text-xs text-[#A1A1AA] hover:text-[#F4F4F5]"
                    >
                      Keep Editing
                    </button>
                  </div>
                ))}
            </div>
          )}
        </div>

        {exportStatusMessage && !exportErrorMessage && (
          <div
            role="status"
            aria-live="polite"
            className="flex min-w-0 items-center gap-2 rounded-lg border border-[#16D364]/40 bg-[#075C32]/25 px-3.5 py-2 text-xs text-[#16D364]"
          >
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-all">{exportStatusMessage}</span>
          </div>
        )}

        {exportErrorMessage && (
          <div
            role="alert"
            className="flex min-w-0 items-center gap-2 rounded-lg border border-[#EF6464]/40 bg-[#EF6464]/10 px-3.5 py-2.5 text-xs text-[#F4F4F5]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-[#EF6464]" aria-hidden="true" />
            <span className="min-w-0 break-words">{exportErrorMessage}</span>
          </div>
        )}

        {saveErrorMessage && (
          <div
            role="alert"
            className="flex min-w-0 items-center gap-2 rounded-lg border border-[#EF6464]/40 bg-[#EF6464]/10 px-3.5 py-2.5 text-xs text-[#F4F4F5]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-[#EF6464]" aria-hidden="true" />
            <span className="min-w-0 break-words">{saveErrorMessage}</span>
          </div>
        )}
      </div>

      {showGuestSavePrompt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Sign in required to save project"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-[#272B29] bg-[#0E1010] p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-sm font-semibold text-[#F4F4F5]">
                Sign in required to save projects
              </h3>
              <button
                type="button"
                onClick={() => setShowGuestSavePrompt(false)}
                aria-label="Close save prompt"
                className="rounded-md p-1 text-[#A1A1AA] hover:bg-[#1B1E1C] hover:text-[#F4F4F5]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
              Guest analyses are kept in temporary browser memory only and are
              never stored in a database. Navigating to Sign In or Sign Up will
              discard your current unsaved analysis, so copy your output first
              if you want to keep it.
            </p>

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={onCopyAll}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#272B29] bg-[#141616] px-4 py-2 text-xs font-medium text-[#F4F4F5] hover:border-[#16D364]/60"
              >
                {isCopiedAll ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#16D364]" aria-hidden="true" />
                    Copied Output
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy Output Before Leaving
                  </>
                )}
              </button>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  href="/login?next=/workspace/new"
                  className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-[#16D364] px-4 py-2 text-xs font-semibold text-[#080909] hover:bg-[#12B956]"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#272B29] bg-[#141616] px-4 py-2 text-xs font-medium text-[#F4F4F5] hover:border-[#16D364]/50"
                >
                  Create Account
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {clipboardFallback && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Manual copy fallback"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-xl rounded-xl border border-[#272B29] bg-[#0E1010] p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#F4F4F5]">
                  Copy {clipboardFallback.label} Manually
                </h3>
                <p className="mt-1 text-xs text-[#F5B942]">
                  {clipboardFallback.error}
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseFallback}
                aria-label="Close manual copy dialog"
                className="rounded-md p-1 text-[#A1A1AA] hover:bg-[#1B1E1C] hover:text-[#F4F4F5]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <textarea
              readOnly
              rows={10}
              value={clipboardFallback.text}
              onFocus={(e) => e.currentTarget.select()}
              className="mt-3 w-full rounded-lg border border-[#272B29] bg-[#141616] p-3 font-mono text-xs text-[#F4F4F5] focus:border-[#16D364] focus:outline-none"
            />

            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={onCloseFallback}
                className="rounded-lg bg-[#16D364] px-4 py-1.5 text-xs font-semibold text-[#080909]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

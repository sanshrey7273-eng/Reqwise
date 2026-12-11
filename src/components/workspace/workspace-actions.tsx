"use client";

import { useState } from "react";
import { Check, Copy, FilePlus2, Info, X } from "lucide-react";

interface WorkspaceActionsProps {
  hasSession: boolean;
  hasUnsavedEdits: boolean;
  copiedKey: string | null;
  clipboardFallback: { label: string; text: string; error: string } | null;
  onCopyAll: () => void;
  onNewAnalysis: () => void;
  onCloseFallback: () => void;
}

export function WorkspaceActions({
  hasSession,
  hasUnsavedEdits,
  copiedKey,
  clipboardFallback,
  onCopyAll,
  onNewAnalysis,
  onCloseFallback,
}: WorkspaceActionsProps) {
  const [confirmingNew, setConfirmingNew] = useState(false);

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

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#272B29] bg-[#0E1010] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA]">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#16D364]/30 bg-[#075C32]/30 px-2 py-0.5 font-medium text-[#16D364]">
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
            Guest Workspace
          </span>
          <span>
            Stored in temporary browser memory only. Refreshing clears unsaved
            work.
          </span>
        </div>

        {hasSession && (
          <div className="flex flex-wrap items-center gap-2">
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

            {!confirmingNew ? (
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
            )}
          </div>
        )}
      </div>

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

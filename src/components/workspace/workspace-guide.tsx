"use client";

import { BookOpen, X } from "lucide-react";

interface WorkspaceGuideProps {
  isOpen: boolean;
  onDismiss: () => void;
  onReopen: () => void;
}

const GUIDE_STEPS = [
  "Paste a client chat/email request or select one of the built-in examples.",
  "Click Analyse Request to extract structured items and source evidence offsets.",
  "Review Confirmed, Unclear, and Missing requirements alongside analysis warnings.",
  "Click any evidence quote to highlight the exact phrase in the original text.",
  "Edit the Project Brief, Deliverables Checklist, and Client Questions as needed.",
  "Click Export Excel, fill yellow answer cells & Status on Client Clarifications, and return before scope lock.",
];

export function WorkspaceGuide({
  isOpen,
  onDismiss,
  onReopen,
}: WorkspaceGuideProps) {
  if (!isOpen) {
    return (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onReopen}
          className="inline-flex items-center gap-2 rounded-lg border border-[#272B29] bg-[#141616] px-3 py-1.5 text-xs font-medium text-[#A1A1AA] transition-colors hover:border-[#16D364]/50 hover:text-[#F4F4F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16D364]"
        >
          <BookOpen className="h-3.5 w-3.5 text-[#16D364]" aria-hidden="true" />
          Show How to Use Guide
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="Workspace quick guide"
      className="rounded-xl border border-[#272B29] bg-[#0E1010] p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 shrink-0 text-[#16D364]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[#F4F4F5]">
            How to Use This Workspace
          </h2>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss How to Use guide"
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-[#A1A1AA] transition-colors hover:bg-[#1B1E1C] hover:text-[#F4F4F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16D364]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          Dismiss
        </button>
      </div>

      <ol className="mt-3 grid gap-2 text-xs text-[#A1A1AA] sm:grid-cols-2 lg:grid-cols-3">
        {GUIDE_STEPS.map((step, idx) => (
          <li
            key={step}
            className="flex items-start gap-2.5 rounded-lg border border-[#272B29]/70 bg-[#141616] p-2.5"
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#075C32] text-[11px] font-semibold text-[#16D364]">
              {idx + 1}
            </span>
            <span className="leading-relaxed">{step}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

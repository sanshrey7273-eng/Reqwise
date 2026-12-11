"use client";

import { useState } from "react";
import { Check, Copy, RotateCcw } from "lucide-react";
import type { ProjectBrief } from "@/types/analysis";
import type { BriefFieldKey } from "@/types/workspace";

interface BriefFieldConfig {
  key: BriefFieldKey;
  label: string;
  isList: boolean;
  hint: string;
}

const BRIEF_FIELDS: BriefFieldConfig[] = [
  {
    key: "projectOverview",
    label: "Project Overview",
    isList: false,
    hint: "High-level summary of confirmed scope and open items.",
  },
  {
    key: "objective",
    label: "Objective",
    isList: false,
    hint: "Primary business or product goal stated by the client.",
  },
  {
    key: "confirmedScope",
    label: "Confirmed Scope",
    isList: true,
    hint: "One item per line. Unresolved scope stays 'To be confirmed'.",
  },
  {
    key: "functionalRequirements",
    label: "Functional Requirements",
    isList: true,
    hint: "One confirmed capability or feature per line.",
  },
  {
    key: "designRequirements",
    label: "Design Requirements",
    isList: true,
    hint: "Explicitly stated visual/UX constraints.",
  },
  {
    key: "constraintsAndExclusions",
    label: "Constraints & Exclusions",
    isList: true,
    hint: "Explicit exclusions (e.g., No payment gateway) and constraints.",
  },
  {
    key: "timeline",
    label: "Timeline",
    isList: false,
    hint: "Confirmed target date or 'To be confirmed'.",
  },
  {
    key: "responsibilities",
    label: "Responsibilities",
    isList: false,
    hint: "Who builds, hosts, tests, or maintains the deliverable.",
  },
  {
    key: "contentOwnership",
    label: "Content Ownership",
    isList: false,
    hint: "Who supplies text copy, photos, and branding assets.",
  },
  {
    key: "acceptanceCriteria",
    label: "Acceptance Criteria",
    isList: false,
    hint: "Definition of done and client sign-off criteria.",
  },
  {
    key: "openDecisions",
    label: "Open Decisions",
    isList: true,
    hint: "Unclear and missing items pending client confirmation.",
  },
];

interface BriefEditorProps {
  draft: ProjectBrief;
  editedFields: BriefFieldKey[];
  copiedKey: string | null;
  onUpdateField: (key: BriefFieldKey, value: string | string[]) => void;
  onResetBrief: () => void;
  onCopyBrief: () => void;
}

export function BriefEditor({
  draft,
  editedFields,
  copiedKey,
  onUpdateField,
  onResetBrief,
  onCopyBrief,
}: BriefEditorProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);

  const editedSet = new Set(editedFields);
  const hasEdits = editedFields.length > 0;
  const isCopied = copiedKey === "brief";

  function handleConfirmReset() {
    onResetBrief();
    setConfirmingReset(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#272B29] bg-[#141616] px-3.5 py-2.5">
        <p className="text-xs text-[#A1A1AA]">
          Edits update your draft brief only and do not alter AI requirement
          classifications.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {hasEdits && !confirmingReset && (
            <button
              type="button"
              onClick={() => setConfirmingReset(true)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#272B29] bg-[#0E1010] px-3 py-1.5 text-xs font-medium text-[#A1A1AA] transition-colors hover:text-[#F4F4F5]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Brief to Original
            </button>
          )}

          {confirmingReset && (
            <div className="flex items-center gap-2 rounded-lg border border-[#F5B942]/40 bg-[#F5B942]/10 px-2.5 py-1">
              <span className="text-xs text-[#F5B942]">
                Discard brief edits?
              </span>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="rounded bg-[#F5B942] px-2 py-0.5 text-xs font-semibold text-[#080909]"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="rounded px-2 py-0.5 text-xs text-[#A1A1AA] hover:text-[#F4F4F5]"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onCopyBrief}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#16D364] px-3 py-1.5 text-xs font-semibold text-[#080909] transition-colors hover:bg-[#12B956]"
          >
            {isCopied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Copied Brief
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Project Brief
              </>
            )}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {BRIEF_FIELDS.map((field) => {
          const rawValue = draft[field.key];
          const textValue = Array.isArray(rawValue)
            ? rawValue.join("\n")
            : rawValue;
          const isEdited = editedSet.has(field.key);
          const isUnresolved =
            !isEdited &&
            (textValue.trim() === "To be confirmed" ||
              textValue.trim() === "");

          return (
            <div
              key={field.key}
              className="rounded-xl border border-[#272B29] bg-[#141616] p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor={`brief-${field.key}`}
                  className="text-xs font-semibold text-[#F4F4F5]"
                >
                  {field.label}
                </label>

                <span
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                    isEdited
                      ? "border-[#16D364]/40 bg-[#16D364]/15 text-[#16D364]"
                      : isUnresolved
                        ? "border-[#F5B942]/40 bg-[#F5B942]/10 text-[#F5B942]"
                        : "border-[#272B29] bg-[#0E1010] text-[#A1A1AA]"
                  }`}
                >
                  {isEdited
                    ? "Edited by you"
                    : isUnresolved
                      ? "To be confirmed"
                      : "Extracted from request"}
                </span>
              </div>

              <p className="mt-0.5 text-[11px] text-[#71717A]">{field.hint}</p>

              <textarea
                id={`brief-${field.key}`}
                rows={field.isList ? Math.max(2, (rawValue as string[]).length) : 2}
                value={textValue}
                onChange={(e) => {
                  const next = e.target.value;
                  if (field.isList) {
                    const lines = next
                      .split("\n")
                      .map((line) => line.replace(/^\s*[-*]\s*/, ""));
                    onUpdateField(field.key, lines);
                  } else {
                    onUpdateField(field.key, next);
                  }
                }}
                onBlur={() => {
                  if (field.isList) {
                    const cleaned = (draft[field.key] as string[])
                      .map((l) => l.trim())
                      .filter((l) => l.length > 0);
                    onUpdateField(
                      field.key,
                      cleaned.length > 0 ? cleaned : ["To be confirmed"]
                    );
                  } else if (!(draft[field.key] as string).trim()) {
                    onUpdateField(field.key, "To be confirmed");
                  }
                }}
                className="mt-2 w-full resize-y rounded-lg border border-[#272B29] bg-[#0E1010] px-3 py-2 text-xs leading-relaxed text-[#F4F4F5] focus:border-[#16D364] focus:outline-none"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

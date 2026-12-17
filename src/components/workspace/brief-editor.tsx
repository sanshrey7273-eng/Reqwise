"use client";

import { useState } from "react";
import { Check, Copy, FileText, RotateCcw } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { ProjectBrief } from "@/types/analysis";
import type { BriefFieldKey } from "@/types/workspace";

interface BriefFieldConfig {
  key: BriefFieldKey;
  label: string;
  isList: boolean;
  hint: string;
  wide?: boolean;
}

const BRIEF_FIELDS: BriefFieldConfig[] = [
  {
    key: "projectOverview",
    label: "Project Overview",
    isList: false,
    hint: "Short summary of what is agreed and what is still open.",
    wide: true,
  },
  {
    key: "objective",
    label: "Objective",
    isList: false,
    hint: "Main business goal the client shared.",
  },
  {
    key: "timeline",
    label: "Timeline",
    isList: false,
    hint: "Confirmed target date or 'To be confirmed'.",
  },
  {
    key: "confirmedScope",
    label: "Confirmed Scope",
    isList: true,
    hint: "One item per line. Unclear scope stays 'To be confirmed'.",
  },
  {
    key: "functionalRequirements",
    label: "Functional Requirements",
    isList: true,
    hint: "One confirmed feature or action per line.",
  },
  {
    key: "designRequirements",
    label: "Design Requirements",
    isList: true,
    hint: "Look-and-feel preferences clearly stated by the client.",
  },
  {
    key: "constraintsAndExclusions",
    label: "Constraints & Exclusions",
    isList: true,
    hint: "Things ruled out (e.g., No payment gateway).",
  },
  {
    key: "responsibilities",
    label: "Responsibilities",
    isList: false,
    hint: "Who builds, hosts, tests, and maintains the project.",
  },
  {
    key: "contentOwnership",
    label: "Content Ownership",
    isList: false,
    hint: "Who provides copy, images, and brand assets.",
  },
  {
    key: "acceptanceCriteria",
    label: "Acceptance Criteria",
    isList: false,
    hint: "How final work will be checked and signed off.",
  },
  {
    key: "openDecisions",
    label: "Open Decisions",
    isList: true,
    hint: "Unclear or missing details waiting on a client reply.",
    wide: true,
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
  const [focusedKey, setFocusedKey] = useState<BriefFieldKey | null>(null);

  const editedSet = new Set(editedFields);
  const hasEdits = editedFields.length > 0;
  const isCopied = copiedKey === "brief";
  const customisedPct = Math.round(
    (editedFields.length / BRIEF_FIELDS.length) * 100
  );

  function handleConfirmReset() {
    onResetBrief();
    setConfirmingReset(false);
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-3.5">
        <div className="rounded-[24px] bg-[#1B263B]/90 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1B263B] text-[#D4C4A8]">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-editorial text-sm font-bold text-[#F4F1DE]">
                    11-Section Project Brief Document
                  </p>
                  <span className="rounded-full bg-[#282520] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#D4C4A8]">
                    {editedFields.length} / {BRIEF_FIELDS.length} CUSTOMISED
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#8FA2B6]">
                  Draft edits flow directly into Copy &amp; Excel exports.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hasEdits && !confirmingReset && (
                <Button
                  type="button"
                  variant="secondary"
                  size="compact"
                  onClick={() => setConfirmingReset(true)}
                  className="rounded-full"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset Brief to Original
                </Button>
              )}

              {confirmingReset && (
                <div className="flex items-center gap-2 rounded-full bg-[#282520]/85 px-3 py-1">
                  <span className="text-xs text-[#F4ECD8]">
                    Discard brief edits?
                  </span>
                  <button
                    type="button"
                    onClick={handleConfirmReset}
                    className="cursor-pointer rounded-full bg-[#D4B483] px-2.5 py-0.5 text-xs font-semibold text-[#0D1B2A]"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="cursor-pointer rounded-full px-2 py-0.5 text-xs text-[#C4CAD4] hover:text-[#F4F1DE]"
                  >
                    Cancel
                  </button>
                </div>
              )}

              <Button
                type="button"
                variant="primary"
                size="compact"
                onClick={onCopyBrief}
                className="rounded-full"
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
              </Button>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="mt-3 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]"
          >
            <motion.div
              initial={false}
              animate={{ width: `${customisedPct}%` }}
              transition={{ duration: 0.25 }}
              className="h-full rounded-full bg-gradient-to-r from-[#D4C4A8] to-[#D4C4A8]"
            />
          </div>

          {/* 11-Section Pill Jump Index */}
          <div
            aria-label="Project brief sections index"
            className="mt-3 flex flex-wrap gap-1.5"
          >
            {BRIEF_FIELDS.map((f, idx) => {
              const edited = editedSet.has(f.key);
              const isFocused = focusedKey === f.key;
              return (
                <a
                  key={f.key}
                  href={`#brief-section-${f.key}`}
                  onClick={() => setFocusedKey(f.key)}
                  className={cn(
                    "rounded-full px-2.5 py-0.5 font-mono text-[10px] transition-colors",
                    isFocused || edited
                      ? "bg-[#1B263B] text-[#D4C4A8]"
                      : "bg-white/[0.04] text-[#8FA2B6] hover:bg-white/[0.09] hover:text-[#F4F1DE]"
                  )}
                >
                  {String(idx + 1).padStart(2, "0")} · {f.label}
                </a>
              );
            })}
          </div>
        </div>

        {/* Compact 2-Column Editorial Grid */}
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {BRIEF_FIELDS.map((field, idx) => {
            const rawValue = draft[field.key];
            const textValue = Array.isArray(rawValue)
              ? rawValue.join("\n")
              : rawValue;
            const isEdited = editedSet.has(field.key);
            const isFocused = focusedKey === field.key;
            const isUnresolved =
              !isEdited &&
              (textValue.trim() === "To be confirmed" ||
                textValue.trim() === "");

            return (
              <div
                key={field.key}
                id={`brief-section-${field.key}`}
                className={cn(
                  "scroll-mt-24 rounded-[22px] bg-[#1B263B]/92 p-4 transition-all duration-150",
                  field.wide && "xl:col-span-2",
                  isFocused
                    ? "ring-1 ring-[#D4C4A8]/60 shadow-[0_0_24px_-12px_rgba(212, 196, 168,0.35)]"
                    : isEdited
                      ? "ring-1 ring-[#D4C4A8]/35"
                      : "hover:ring-1 hover:ring-white/[0.12]"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10.5px] font-semibold text-[#D4C4A8]">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <label
                      htmlFor={`brief-${field.key}`}
                      className="font-editorial text-sm font-bold text-[#F4F1DE]"
                    >
                      {field.label}
                    </label>
                  </div>

                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[10.5px] font-medium",
                      isEdited
                        ? "bg-[#162829] text-[#D4C4A8]"
                        : isUnresolved
                          ? "bg-[#282520] text-[#D4B483]"
                          : "bg-white/[0.05] text-[#D4C4A8]"
                    )}
                  >
                    {isEdited
                      ? "Edited by you"
                      : isUnresolved
                        ? "To be confirmed"
                        : "Extracted from request"}
                  </span>
                </div>

                <p className="mt-0.5 text-[11px] text-[#8FA2B6]">{field.hint}</p>

                <Textarea
                  id={`brief-${field.key}`}
                  surface="surface"
                  rows={
                    field.isList
                      ? Math.max(2, Math.min(4, (rawValue as string[]).length))
                      : 2
                  }
                  value={textValue}
                  onFocus={() => setFocusedKey(field.key)}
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
                    setFocusedKey((prev) =>
                      prev === field.key ? null : prev
                    );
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
                  className="mt-2 rounded-2xl border-[#415A77]/36 bg-[#091420]/95 px-3.5 py-2 text-xs leading-relaxed"
                />
              </div>
            );
          })}
        </div>
      </div>
    </MotionConfig>
  );
}

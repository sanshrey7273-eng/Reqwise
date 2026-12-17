"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  MessageCircleQuestion,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { ClientClarificationsPanel } from "@/components/workspace/client-clarifications-panel";
import {
  CustomDropdown,
  type DropdownOption,
} from "@/components/workspace/custom-dropdown";
import { cn } from "@/lib/utils";
import type { ClarificationPriority, Requirement } from "@/types/analysis";
import type { RequirementChangeProposalRecord } from "@/types/clarification";
import type { WorkspaceQuestion } from "@/types/workspace";

interface ClientQuestionsProps {
  questions: WorkspaceQuestion[];
  requirements: Requirement[];
  copiedKey: string | null;
  isAuthenticated?: boolean;
  projectId?: string;
  hasUnsavedEdits?: boolean;
  onEditQuestion: (id: string, nextQuestion: string) => void;
  onAddManualQuestion: (
    question: string,
    priority: ClarificationPriority
  ) => void;
  onRemoveQuestion: (id: string) => void;
  onCopyQuestion: (q: WorkspaceQuestion) => void;
  onCopyAllQuestions: () => void;
  onCopyShareUrl?: (shareUrl: string) => void;
  onProposalsApplied?: (
    appliedProposals: RequirementChangeProposalRecord[]
  ) => Promise<void>;
}

const PRIORITY_STYLES: Record<
  ClarificationPriority,
  {
    heading: string;
    badge: string;
    shell: string;
    dot: string;
  }
> = {
  HIGH: {
    heading: "High Priority — Needed Before Scope Lock",
    badge: "bg-[#2A1C24] text-[#F6DDDD]",
    shell: "bg-gradient-to-br from-[#2A1C24]/90 to-[#0D1B2A]/92",
    dot: "bg-[#C97B7B]",
  },
  MEDIUM: {
    heading: "Medium Priority — Helps Plan Implementation",
    badge: "bg-[#282520] text-[#F4ECD8]",
    shell: "bg-gradient-to-br from-[#282520]/90 to-[#0D1B2A]/92",
    dot: "bg-[#D4B483]",
  },
  LOW: {
    heading: "Low Priority — Helpful Preferences",
    badge: "bg-[#162829] text-[#E3ECE4]",
    shell: "bg-gradient-to-br from-[#1B263B]/90 to-[#0D1B2A]/92",
    dot: "bg-[#778D7A]",
  },
};

const PRIORITY_OPTIONS: DropdownOption<ClarificationPriority>[] = [
  { value: "HIGH", label: "HIGH", description: "Blocks scope or deadline" },
  { value: "MEDIUM", label: "MEDIUM", description: "Helps plan implementation" },
  { value: "LOW", label: "LOW", description: "Optional detail" },
];

export function ClientQuestions({
  questions,
  requirements,
  copiedKey,
  isAuthenticated = false,
  projectId,
  hasUnsavedEdits = false,
  onEditQuestion,
  onAddManualQuestion,
  onRemoveQuestion,
  onCopyQuestion,
  onCopyAllQuestions,
  onCopyShareUrl,
  onProposalsApplied,
}: ClientQuestionsProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [manualQuestion, setManualQuestion] = useState("");
  const [manualPriority, setManualPriority] =
    useState<ClarificationPriority>("MEDIUM");

  const reqMap = new Map(requirements.map((r) => [r.id, r]));
  const isAllCopied = copiedKey === "questions-all";

  function handleAddSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = manualQuestion.trim();
    if (!trimmed) return;
    onAddManualQuestion(trimmed, manualPriority);
    setManualQuestion("");
  }

  function startEdit(q: WorkspaceQuestion) {
    setEditingId(q.id);
    setEditingText(q.question);
  }

  function saveEdit(id: string) {
    const trimmed = editingText.trim();
    if (!trimmed) return;
    onEditQuestion(id, trimmed);
    setEditingId(null);
    setEditingText("");
  }

  const priorities: ClarificationPriority[] = ["HIGH", "MEDIUM", "LOW"];

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bg-[#1B263B]/90 p-4 sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#282520] text-[#D4B483]">
            <MessageCircleQuestion className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="font-editorial text-sm font-bold text-[#F4F1DE]">
              Client Clarification Queue ({questions.length})
            </p>
            <p className="mt-0.5 text-xs text-[#8FA2B6]">
              Copy or refine questions to send directly to your client.
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="primary"
          size="compact"
          onClick={onCopyAllQuestions}
          disabled={questions.length === 0}
          className="rounded-full"
        >
          {isAllCopied ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Copied All Questions
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy All Questions
            </>
          )}
        </Button>
      </div>

      <div id="client-clarifications-section" className="scroll-mt-24">
        <ClientClarificationsPanel
          isAuthenticated={isAuthenticated}
          projectId={projectId}
          questions={questions}
          hasUnsavedEdits={hasUnsavedEdits}
          copiedKey={copiedKey}
          onCopyShareUrl={(url) => onCopyShareUrl?.(url)}
          onProposalsApplied={onProposalsApplied}
        />
      </div>

      {/* Inline Pill Question Composer + Custom Synced Priority Dropdown */}
      <form
        onSubmit={handleAddSubmit}
        className="flex flex-col gap-2 sm:flex-row sm:items-center"
      >
        <label htmlFor="manual-question-input" className="sr-only">
          Add manual client question
        </label>
        <Input
          id="manual-question-input"
          type="text"
          value={manualQuestion}
          maxLength={320}
          onChange={(e) => setManualQuestion(e.target.value)}
          placeholder="Write a custom question for your client..."
          className="min-w-0 flex-1 rounded-full border-[#415A77]/36 bg-[#0D1B2A] px-4 py-2 text-xs"
        />
        <div className="flex items-center gap-2">
          <div className="w-28 shrink-0">
            <CustomDropdown<ClarificationPriority>
              options={PRIORITY_OPTIONS}
              value={manualPriority}
              onChange={(val) => setManualPriority(val)}
              nativeSelectLabel="Priority for manual question"
              align="right"
              size="sm"
              menuClassName="min-w-[210px]"
            />
          </div>
          <Button
            type="submit"
            variant="outline-accent"
            size="sm"
            disabled={!manualQuestion.trim()}
            className="shrink-0 rounded-full"
          >
            <Plus className="h-3.5 w-3.5 text-[#D4C4A8]" aria-hidden="true" />
            Add Question
          </Button>
        </div>
      </form>

      {questions.length === 0 ? (
        <p className="rounded-[22px] bg-[#1B263B]/85 p-4 text-xs text-[#C4CAD4]">
          No clarification questions needed right now.
        </p>
      ) : (
        <div className="space-y-3">
          {priorities.map((priority) => {
            const group = questions.filter((q) => q.priority === priority);
            if (group.length === 0) return null;
            const style = PRIORITY_STYLES[priority];

            return (
              <section
                key={priority}
                className={cn(
                  "overflow-hidden rounded-[24px] p-4",
                  style.shell
                )}
              >
                <div className="flex items-center justify-between gap-2 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={cn("h-2 w-2 rounded-full", style.dot)}
                    />
                    <h3 className="font-editorial text-xs font-bold tracking-normal text-[#F4F1DE]">
                      {style.heading}
                    </h3>
                  </div>
                  <span className="rounded-full bg-[#091420] px-2.5 py-0.5 font-mono text-[10px] text-[#C4CAD4]">
                    {group.length}
                  </span>
                </div>

                <ul className="divide-y divide-[#415A77]/30 rounded-[18px] bg-[#0D1B2A]/75">
                  {group.map((q, idx) => {
                    const relatedReq = reqMap.get(q.requirementId);
                    const isEditing = editingId === q.id;
                    const isSingleCopied = copiedKey === `question-${q.id}`;
                    const qCode = `Q-${String(idx + 1).padStart(2, "0")}`;

                    return (
                      <li key={q.id} className="p-3.5 transition-colors hover:bg-white/[0.02]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[10px] font-semibold text-[#D4C4A8]">
                              {qCode}
                            </span>
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[10.5px] font-semibold",
                                style.badge
                              )}
                            >
                              {q.priority}
                            </span>
                            {q.source === "manual" ? (
                              <span className="rounded-full bg-[#282520] px-2 py-0.5 text-[10.5px] text-[#F4ECD8]">
                                Manual question
                              </span>
                            ) : (
                              relatedReq && (
                                <span className="rounded-full bg-white/[0.05] px-2 py-0.5 text-[10.5px] text-[#C4CAD4]">
                                  For: {relatedReq.title}
                                </span>
                              )
                            )}
                            {q.isEdited && q.source === "ai" && (
                              <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10.5px] text-[#D4C4A8]">
                                Edited
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant={
                                isSingleCopied
                                  ? "outline-accent"
                                  : "secondary"
                              }
                              size="compact"
                              onClick={() => onCopyQuestion(q)}
                              className="rounded-full"
                            >
                              {isSingleCopied ? (
                                <>
                                  <Check
                                    className="h-3 w-3 text-[#D4C4A8]"
                                    aria-hidden="true"
                                  />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" aria-hidden="true" />
                                  Copy
                                </>
                              )}
                            </Button>
                            <button
                              type="button"
                              onClick={() => startEdit(q)}
                              aria-label={`Edit question: ${q.question}`}
                              className="cursor-pointer rounded-full p-1.5 text-[#C4CAD4] transition-colors hover:bg-white/[0.08] hover:text-[#F4F1DE]"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            {q.source === "manual" && (
                              <button
                                type="button"
                                onClick={() => onRemoveQuestion(q.id)}
                                aria-label={`Remove manual question: ${q.question}`}
                                className="cursor-pointer rounded-full p-1.5 text-[#C4CAD4] transition-colors hover:bg-[#2A1C24] hover:text-[#C97B7B]"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>

                        {isEditing ? (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <Textarea
                              rows={2}
                              surface="surface"
                              value={editingText}
                              maxLength={320}
                              onChange={(e) => setEditingText(e.target.value)}
                              aria-label="Edit client question text"
                              className="min-w-0 flex-1 rounded-2xl py-2 text-xs"
                            />
                            <Button
                              type="button"
                              variant="primary"
                              size="compact"
                              onClick={() => saveEdit(q.id)}
                              className="rounded-full"
                            >
                              Save
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="compact"
                              onClick={() => setEditingId(null)}
                              aria-label="Cancel question edit"
                              className="rounded-full"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </div>
                        ) : (
                          <p className="mt-2 text-[13.5px] font-medium text-[#F4F1DE]">
                            {q.question}
                          </p>
                        )}

                        <p className="mt-1 text-xs text-[#8FA2B6]">
                          <strong className="font-medium text-[#C4CAD4]">
                            Why this matters:
                          </strong>{" "}
                          {q.reason}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

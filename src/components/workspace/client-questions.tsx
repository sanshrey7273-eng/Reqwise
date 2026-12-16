"use client";

import { useState } from "react";
import { Check, Copy, Pencil, Plus, Trash2, X } from "lucide-react";
import { ClientClarificationsPanel } from "@/components/workspace/client-clarifications-panel";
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
  { heading: string; badge: string }
> = {
  HIGH: {
    heading: "High Priority — Blocks Scope, Deadlines or Acceptance",
    badge: "border-[#EF6464]/40 bg-[#EF6464]/15 text-[#EF6464]",
  },
  MEDIUM: {
    heading: "Medium Priority — Needed for Implementation Planning",
    badge: "border-[#F5B942]/40 bg-[#F5B942]/15 text-[#F5B942]",
  },
  LOW: {
    heading: "Low Priority — Useful Preferences",
    badge: "border-[#16D364]/40 bg-[#16D364]/15 text-[#16D364]",
  },
};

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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#272B29] bg-[#141616] px-3.5 py-2.5">
        <p className="text-xs text-[#A1A1AA]">
          Review, edit, and copy clarification questions to send to your client.
        </p>

        <button
          type="button"
          onClick={onCopyAllQuestions}
          disabled={questions.length === 0}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#16D364] px-3 py-1.5 text-xs font-semibold text-[#080909] transition-colors hover:bg-[#12B956] disabled:opacity-40"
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
        </button>
      </div>

      <ClientClarificationsPanel
        isAuthenticated={isAuthenticated}
        projectId={projectId}
        questions={questions}
        hasUnsavedEdits={hasUnsavedEdits}
        copiedKey={copiedKey}
        onCopyShareUrl={(url) => onCopyShareUrl?.(url)}
        onProposalsApplied={onProposalsApplied}
      />

      <form
        onSubmit={handleAddSubmit}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <label htmlFor="manual-question-input" className="sr-only">
          Add manual client question
        </label>
        <input
          id="manual-question-input"
          type="text"
          value={manualQuestion}
          maxLength={320}
          onChange={(e) => setManualQuestion(e.target.value)}
          placeholder="Add a custom question for the client..."
          className="min-w-0 flex-1 rounded-lg border border-[#272B29] bg-[#141616] px-3 py-2 text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#16D364] focus:outline-none"
        />
        <div className="flex gap-2">
          <select
            aria-label="Priority for manual question"
            value={manualPriority}
            onChange={(e) =>
              setManualPriority(e.target.value as ClarificationPriority)
            }
            className="min-h-[36px] rounded-lg border border-[#272B29] bg-[#141616] px-2.5 py-1.5 text-xs text-[#F4F4F5] focus:border-[#16D364] focus:outline-none"
          >
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
          </select>
          <button
            type="submit"
            disabled={!manualQuestion.trim()}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-[#16D364]/50 bg-[#075C32]/40 px-3.5 py-2 text-xs font-medium text-[#F4F4F5] transition-colors hover:bg-[#075C32]/70 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5 text-[#16D364]" aria-hidden="true" />
            Add Question
          </button>
        </div>
      </form>

      {questions.length === 0 ? (
        <p className="rounded-lg border border-[#272B29] bg-[#141616] p-4 text-xs text-[#A1A1AA]">
          No clarification questions generated.
        </p>
      ) : (
        <div className="space-y-4">
          {priorities.map((priority) => {
            const group = questions.filter((q) => q.priority === priority);
            if (group.length === 0) return null;
            const style = PRIORITY_STYLES[priority];

            return (
              <div key={priority} className="space-y-2">
                <h3 className="text-xs font-semibold text-[#A1A1AA]">
                  {style.heading} ({group.length})
                </h3>

                <ul className="space-y-2.5">
                  {group.map((q) => {
                    const relatedReq = reqMap.get(q.requirementId);
                    const isEditing = editingId === q.id;
                    const isSingleCopied = copiedKey === `question-${q.id}`;

                    return (
                      <li
                        key={q.id}
                        className="rounded-xl border border-[#272B29] bg-[#141616] p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${style.badge}`}
                            >
                              {q.priority}
                            </span>
                            {q.source === "manual" ? (
                              <span className="rounded border border-[#F5B942]/40 bg-[#F5B942]/10 px-1.5 py-0.5 text-[11px] text-[#F5B942]">
                                Manual question
                              </span>
                            ) : (
                              relatedReq && (
                                <span className="text-[11px] text-[#71717A]">
                                  Related:{" "}
                                  <span className="text-[#A1A1AA]">
                                    {relatedReq.title}
                                  </span>
                                </span>
                              )
                            )}
                            {q.isEdited && q.source === "ai" && (
                              <span className="rounded border border-[#272B29] bg-[#0E1010] px-1.5 py-0.5 text-[11px] text-[#A1A1AA]">
                                Edited
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onCopyQuestion(q)}
                              className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#272B29] bg-[#0E1010] px-2.5 py-1 text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5]"
                            >
                              {isSingleCopied ? (
                                <>
                                  <Check
                                    className="h-3 w-3 text-[#16D364]"
                                    aria-hidden="true"
                                  />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  Copy
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => startEdit(q)}
                              aria-label={`Edit question: ${q.question}`}
                              className="rounded-md p-1.5 text-[#A1A1AA] hover:bg-[#1B1E1C] hover:text-[#F4F4F5]"
                            >
                              <Pencil
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </button>
                            {q.source === "manual" && (
                              <button
                                type="button"
                                onClick={() => onRemoveQuestion(q.id)}
                                aria-label={`Remove manual question: ${q.question}`}
                                className="rounded-md p-1.5 text-[#A1A1AA] hover:bg-[#EF6464]/15 hover:text-[#EF6464]"
                              >
                                <Trash2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </button>
                            )}
                          </div>
                        </div>

                        {isEditing ? (
                          <div className="mt-2.5 flex flex-wrap items-center gap-2">
                            <textarea
                              rows={2}
                              value={editingText}
                              maxLength={320}
                              onChange={(e) => setEditingText(e.target.value)}
                              aria-label="Edit client question text"
                              className="min-w-0 flex-1 rounded-lg border border-[#16D364] bg-[#0E1010] px-3 py-2 text-xs text-[#F4F4F5] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => saveEdit(q.id)}
                              className="rounded-md bg-[#16D364] px-3 py-1.5 text-xs font-semibold text-[#080909]"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              aria-label="Cancel question edit"
                              className="rounded-md border border-[#272B29] p-1.5 text-[#A1A1AA] hover:text-[#F4F4F5]"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <p className="mt-2 text-sm font-medium text-[#F4F4F5]">
                            {q.question}
                          </p>
                        )}

                        <p className="mt-1.5 text-xs text-[#71717A]">
                          <strong className="font-medium text-[#A1A1AA]">
                            Reason:
                          </strong>{" "}
                          {q.reason}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { Check, Copy, Pencil, Plus, Trash2, X } from "lucide-react";
import type { Requirement } from "@/types/analysis";
import type { WorkspaceDeliverable } from "@/types/workspace";

interface DeliverablesChecklistProps {
  deliverables: WorkspaceDeliverable[];
  requirements: Requirement[];
  copiedKey: string | null;
  onToggleItem: (id: string) => void;
  onAddItem: (title: string) => void;
  onEditItem: (id: string, title: string) => void;
  onRemoveItem: (id: string) => void;
  onSelectRequirement: (requirementId: string) => void;
  onCopyChecklist: () => void;
}

export function DeliverablesChecklist({
  deliverables,
  requirements,
  copiedKey,
  onToggleItem,
  onAddItem,
  onEditItem,
  onRemoveItem,
  onSelectRequirement,
  onCopyChecklist,
}: DeliverablesChecklistProps) {
  const [newItemTitle, setNewItemTitle] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  const completedCount = deliverables.filter((d) => d.isCompleted).length;
  const isCopied = copiedKey === "checklist";

  const reqMap = new Map(requirements.map((r) => [r.id, r]));

  function handleAddSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newItemTitle.trim();
    if (!trimmed) return;
    onAddItem(trimmed);
    setNewItemTitle("");
  }

  function startEdit(item: WorkspaceDeliverable) {
    setEditingId(item.id);
    setEditingTitle(item.title);
  }

  function saveEdit(id: string) {
    const trimmed = editingTitle.trim();
    if (!trimmed) return;
    onEditItem(id, trimmed);
    setEditingId(null);
    setEditingTitle("");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#272B29] bg-[#141616] px-3.5 py-2.5">
        <div>
          <p className="text-xs font-semibold text-[#F4F4F5]">
            {completedCount} of {deliverables.length} deliverables completed
          </p>
          <p className="text-[11px] text-[#71717A]">
            Checklist completion tracks work progress independently from
            requirement confirmation.
          </p>
        </div>

        <button
          type="button"
          onClick={onCopyChecklist}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#16D364] px-3 py-1.5 text-xs font-semibold text-[#080909] transition-colors hover:bg-[#12B956]"
        >
          {isCopied ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Copied Checklist
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy Checklist
            </>
          )}
        </button>
      </div>

      <form onSubmit={handleAddSubmit} className="flex gap-2">
        <label htmlFor="new-deliverable-input" className="sr-only">
          Add manual deliverable item
        </label>
        <input
          id="new-deliverable-input"
          type="text"
          value={newItemTitle}
          maxLength={200}
          onChange={(e) => setNewItemTitle(e.target.value)}
          placeholder="Add a manual deliverable item..."
          className="min-w-0 flex-1 rounded-lg border border-[#272B29] bg-[#141616] px-3 py-2 text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#16D364] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!newItemTitle.trim()}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-[#16D364]/50 bg-[#075C32]/40 px-3.5 py-2 text-xs font-medium text-[#F4F4F5] transition-colors hover:bg-[#075C32]/70 disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5 text-[#16D364]" aria-hidden="true" />
          Add Item
        </button>
      </form>

      {deliverables.length === 0 ? (
        <p className="rounded-lg border border-[#272B29] bg-[#141616] p-4 text-xs text-[#A1A1AA]">
          No confirmed deliverables were generated from this request. You can
          add manual checklist items above.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {deliverables.map((item) => {
            const sourceReq =
              item.source === "ai" ? reqMap.get(item.requirementId) : undefined;
            const isEditing = editingId === item.id;

            return (
              <li
                key={item.id}
                className="rounded-xl border border-[#272B29] bg-[#141616] p-3"
              >
                {isEditing ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={editingTitle}
                      maxLength={200}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      aria-label="Edit deliverable title"
                      className="min-w-0 flex-1 rounded-lg border border-[#16D364] bg-[#0E1010] px-2.5 py-1.5 text-xs text-[#F4F4F5] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => saveEdit(item.id)}
                      className="inline-flex items-center gap-1 rounded-md bg-[#16D364] px-2.5 py-1 text-xs font-semibold text-[#080909]"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label="Cancel edit"
                      className="inline-flex items-center rounded-md border border-[#272B29] px-2 py-1 text-xs text-[#A1A1AA] hover:text-[#F4F4F5]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <input
                        id={`deliv-check-${item.id}`}
                        type="checkbox"
                        checked={item.isCompleted}
                        onChange={() => onToggleItem(item.id)}
                        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-[#272B29] accent-[#16D364]"
                      />
                      <div className="min-w-0 space-y-1">
                        <label
                          htmlFor={`deliv-check-${item.id}`}
                          className={`block cursor-pointer text-xs font-medium break-words ${
                            item.isCompleted
                              ? "text-[#71717A] line-through"
                              : "text-[#F4F4F5]"
                          }`}
                        >
                          {item.title}
                        </label>
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          {item.source === "manual" ? (
                            <span className="rounded border border-[#F5B942]/40 bg-[#F5B942]/10 px-1.5 py-0.5 text-[#F5B942]">
                              Manual item (no source evidence)
                            </span>
                          ) : (
                            <>
                              <span className="rounded border border-[#16D364]/40 bg-[#16D364]/10 px-1.5 py-0.5 text-[#16D364]">
                                Source-backed
                              </span>
                              {item.isEdited && (
                                <span className="rounded border border-[#272B29] bg-[#0E1010] px-1.5 py-0.5 text-[#A1A1AA]">
                                  Edited
                                </span>
                              )}
                              {sourceReq && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSelectRequirement(sourceReq.id)
                                  }
                                  className="text-[#A1A1AA] underline decoration-[#272B29] underline-offset-2 hover:text-[#16D364]"
                                >
                                  Source: {sourceReq.title}
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        aria-label={`Edit ${item.title}`}
                        className="rounded-md p-1.5 text-[#A1A1AA] transition-colors hover:bg-[#1B1E1C] hover:text-[#F4F4F5]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={`Remove ${item.title}`}
                        className="rounded-md p-1.5 text-[#A1A1AA] transition-colors hover:bg-[#EF6464]/15 hover:text-[#EF6464]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

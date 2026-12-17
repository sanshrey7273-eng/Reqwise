"use client";

import { useState } from "react";
import {
  Check,
  CheckSquare,
  Copy,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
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
  const pct =
    deliverables.length > 0
      ? Math.round((completedCount / deliverables.length) * 100)
      : 0;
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
    <MotionConfig reducedMotion="user">
      <div className="space-y-3.5">
        <div className="rounded-[24px] bg-[#0B120F]/90 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#10221A] text-[#36E6A0]">
                <CheckSquare className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-editorial text-sm font-bold text-[#F1F5F2]">
                    {completedCount} of {deliverables.length} deliverables
                    completed
                  </p>
                  <span className="rounded-full bg-[#10221A] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#36E6A0]">
                    {pct}% DONE
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#8E9B94]">
                  Check off tasks cleanly without changing requirement status.
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="primary"
              size="compact"
              onClick={onCopyChecklist}
              className="rounded-full"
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
            </Button>
          </div>

          <div
            aria-hidden="true"
            className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#060908]"
          >
            <motion.div
              initial={false}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.25 }}
              className="h-full rounded-full bg-gradient-to-r from-[#36E6A0] to-[#D5C6A1]"
            />
          </div>
        </div>

        {/* Inline Pill Task Bar */}
        <form onSubmit={handleAddSubmit} className="flex gap-2">
          <label htmlFor="new-deliverable-input" className="sr-only">
            Add manual deliverable item
          </label>
          <Input
            id="new-deliverable-input"
            type="text"
            value={newItemTitle}
            maxLength={200}
            onChange={(e) => setNewItemTitle(e.target.value)}
            placeholder="Add a custom deliverable task..."
            className="min-w-0 flex-1 rounded-full border-white/[0.08] bg-[#080C0A] px-4 py-2 text-xs"
          />
          <Button
            type="submit"
            variant="outline-emerald"
            size="sm"
            disabled={!newItemTitle.trim()}
            className="shrink-0 rounded-full"
          >
            <Plus className="h-3.5 w-3.5 text-[#36E6A0]" aria-hidden="true" />
            Add Item
          </Button>
        </form>

        {deliverables.length === 0 ? (
          <p className="rounded-[22px] bg-[#0B100E]/85 p-4 text-xs text-[#9AA69F]">
            No confirmed deliverables came from this message. Add custom items
            above whenever needed.
          </p>
        ) : (
          /* Clean Single Frosted List with Hairline Dividers (No individual rectangular card clutter) */
          <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-[24px] bg-[#0B100E]/90">
            {deliverables.map((item, idx) => {
              const sourceReq =
                item.source === "ai"
                  ? reqMap.get(item.requirementId)
                  : undefined;
              const isEditing = editingId === item.id;
              const code = `DEL-${String(idx + 1).padStart(2, "0")}`;

              return (
                <li
                  key={item.id}
                  className={cn(
                    "px-4 py-3.5 transition-colors duration-150",
                    item.isCompleted
                      ? "bg-[#091410]/70"
                      : "hover:bg-white/[0.025]"
                  )}
                >
                  {isEditing ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        type="text"
                        surface="surface"
                        value={editingTitle}
                        maxLength={200}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        aria-label="Edit deliverable title"
                        className="min-w-0 flex-1 rounded-full py-1.5 text-xs"
                      />
                      <Button
                        type="button"
                        variant="primary"
                        size="compact"
                        onClick={() => saveEdit(item.id)}
                        className="rounded-full"
                      >
                        Save
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="compact"
                        onClick={() => setEditingId(null)}
                        aria-label="Cancel edit"
                        className="rounded-full"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <input
                          id={`deliv-check-${item.id}`}
                          type="checkbox"
                          checked={item.isCompleted}
                          onChange={() => onToggleItem(item.id)}
                          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-white/25 accent-[#36E6A0]"
                        />
                        <div className="min-w-0 space-y-1">
                          <label
                            htmlFor={`deliv-check-${item.id}`}
                            className={cn(
                              "block cursor-pointer text-[13.5px] font-medium break-words transition-colors",
                              item.isCompleted
                                ? "text-[#6E7B74] line-through"
                                : "text-[#F1F5F2]"
                            )}
                          >
                            {item.title}
                          </label>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="font-mono text-[10px] text-[#8E9B94]">
                              {code}
                            </span>
                            {item.source === "manual" ? (
                              <span className="rounded-full bg-[#2B1F06] px-2 py-0.5 text-[#FFE2A3]">
                                Manual item (no source evidence)
                              </span>
                            ) : (
                              <>
                                <span className="rounded-full bg-[#0A291C] px-2 py-0.5 text-[#C9FFE6]">
                                  Source-backed
                                </span>
                                {item.isEdited && (
                                  <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[#D5C6A1]">
                                    Edited
                                  </span>
                                )}
                                {sourceReq && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onSelectRequirement(sourceReq.id)
                                    }
                                    className="cursor-pointer text-[#9AA69F] underline decoration-white/20 underline-offset-2 transition-colors hover:text-[#36E6A0]"
                                  >
                                    From: {sourceReq.title}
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
                          className="cursor-pointer rounded-full p-1.5 text-[#9AA69F] transition-colors hover:bg-white/[0.08] hover:text-[#F1F5F2]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.id)}
                          aria-label={`Remove ${item.title}`}
                          className="cursor-pointer rounded-full p-1.5 text-[#9AA69F] transition-colors hover:bg-[#311010] hover:text-[#EF6464]"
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
    </MotionConfig>
  );
}

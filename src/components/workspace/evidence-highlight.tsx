"use client";

import type { EvidenceSegment } from "@/lib/workspace/evidence-segments";
import { cn } from "@/lib/utils";

interface EvidenceHighlightProps {
  segment: EvidenceSegment;
  onSelectRequirement: (requirementId: string) => void;
  onSelectConflict?: (conflictId: string) => void;
  registerSegmentRef: (
    requirementId: string,
    node: HTMLButtonElement | null
  ) => void;
  registerConflictSegmentRef?: (
    conflictKey: string,
    node: HTMLButtonElement | null
  ) => void;
}

export function EvidenceHighlight({
  segment,
  onSelectRequirement,
  onSelectConflict,
  registerSegmentRef,
  registerConflictSegmentRef,
}: EvidenceHighlightProps) {
  const hasReq = Boolean(segment.primaryStatus && segment.requirementIds.length > 0);
  const conflictIds = segment.conflictIds ?? [];
  const hasConflict = conflictIds.length > 0;

  if (!hasReq && !hasConflict) {
    return <span>{segment.text}</span>;
  }

  const targetReqId = segment.requirementIds[0];
  const targetConflictId = conflictIds[0];
  const isConfirmed = segment.primaryStatus === "confirmed";
  const conflictRole = segment.primaryConflictRole;

  let styleClass = "";
  if (
    hasConflict &&
    (segment.isSelectedConflict ||
      !hasReq ||
      conflictRole === "earlier" ||
      conflictRole === "later")
  ) {
    if (segment.isSelectedConflict) {
      styleClass =
        conflictRole === "later"
          ? "bg-[#C97B7B]/36 text-[#F4F1DE] border-b-2 border-[#C97B7B] ring-1 ring-[#C97B7B]/70 font-semibold rounded-[3px]"
          : "bg-[#D4B483]/36 text-[#F4F1DE] border-b-2 border-[#D4B483] ring-1 ring-[#D4B483]/70 font-semibold rounded-[3px]";
    } else if (hasReq) {
      styleClass = isConfirmed
        ? "bg-[#778D7A]/22 text-[#F4F1DE] border-b-2 border-dashed border-[#C97B7B] hover:bg-[#C97B7B]/25 rounded-[2px]"
        : "bg-[#D4C4A8]/20 text-[#F4F1DE] border-b-2 border-dashed border-[#C97B7B] hover:bg-[#C97B7B]/25 rounded-[2px]";
    } else {
      styleClass =
        conflictRole === "later"
          ? "bg-[#C97B7B]/22 text-[#F4F1DE] border-b-2 border-[#C97B7B] hover:bg-[#C97B7B]/32 rounded-[2px]"
          : "bg-[#D4B483]/22 text-[#F4F1DE] border-b-2 border-[#D4B483] hover:bg-[#D4B483]/32 rounded-[2px]";
    }
  } else {
    styleClass = isConfirmed
      ? segment.isSelected
        ? "bg-[#778D7A]/38 text-[#F4F1DE] border-b-2 border-[#F4F1DE] font-semibold ring-1 ring-[#778D7A]/70 rounded-[3px]"
        : "bg-[#778D7A]/22 text-[#F4F1DE] border-b-2 border-[#9DB3A0] hover:bg-[#778D7A]/32 rounded-[2px]"
      : segment.isSelected
        ? "bg-[#D4C4A8]/34 text-[#F4F1DE] border-b-2 border-[#F4F1DE] font-semibold ring-1 ring-[#D4C4A8]/65 rounded-[3px]"
        : "bg-[#D4C4A8]/18 text-[#F4F1DE] border-b-2 border-[#D4B483] hover:bg-[#D4C4A8]/28 rounded-[2px]";
  }

  const handleClick = () => {
    if (
      hasConflict &&
      onSelectConflict &&
      targetConflictId &&
      (segment.isSelectedConflict || !hasReq)
    ) {
      onSelectConflict(targetConflictId);
      return;
    }
    if (targetReqId) {
      onSelectRequirement(targetReqId);
      return;
    }
    if (targetConflictId && onSelectConflict) {
      onSelectConflict(targetConflictId);
    }
  };

  const conflictSideLabel =
    conflictRole === "later"
      ? "Conflict Statement B"
      : conflictRole === "earlier"
        ? "Conflict Statement A"
        : "Conflict Evidence";

  const tooltip = hasConflict
    ? `${conflictSideLabel}${hasReq ? ` • ${isConfirmed ? "Confirmed" : "Unclear"} evidence` : ""} — click to inspect`
    : `${isConfirmed ? "Confirmed" : "Unclear"} source evidence — click to inspect requirement`;

  return (
    <button
      type="button"
      ref={(node) => {
        for (const reqId of segment.requirementIds) {
          registerSegmentRef(reqId, node);
        }
        if (registerConflictSegmentRef && conflictIds.length > 0 && conflictRole) {
          for (const cId of conflictIds) {
            registerConflictSegmentRef(`${cId}:${conflictRole}`, node);
            registerConflictSegmentRef(cId, node);
          }
        }
      }}
      onClick={handleClick}
      data-evidence-status={segment.primaryStatus ?? undefined}
      data-conflict-id={targetConflictId ?? undefined}
      data-conflict-role={conflictRole ?? undefined}
      data-selected={
        segment.isSelected || segment.isSelectedConflict ? "true" : "false"
      }
      title={tooltip}
      className={cn(
        "evidence-mark inline cursor-pointer px-0.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4C4A8]",
        styleClass
      )}
    >
      {segment.text}
    </button>
  );
}

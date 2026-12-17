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
          ? "bg-[#FB7185]/35 text-[#F1F5F2] border-b-2 border-[#FB7185] ring-1 ring-[#FB7185]/70 font-semibold rounded-[3px]"
          : "bg-[#F59E0B]/35 text-[#F1F5F2] border-b-2 border-[#F59E0B] ring-1 ring-[#F59E0B]/70 font-semibold rounded-[3px]";
    } else if (hasReq) {
      styleClass = isConfirmed
        ? "bg-[#36E6A0]/18 text-[#F1F5F2] border-b-2 border-dashed border-[#EF6464] hover:bg-[#EF6464]/25 rounded-[2px]"
        : "bg-[#F5B942]/18 text-[#F1F5F2] border-b-2 border-dashed border-[#EF6464] hover:bg-[#EF6464]/25 rounded-[2px]";
    } else {
      styleClass =
        conflictRole === "later"
          ? "bg-[#FB7185]/20 text-[#F1F5F2] border-b-2 border-[#FB7185] hover:bg-[#FB7185]/30 rounded-[2px]"
          : "bg-[#F59E0B]/20 text-[#F1F5F2] border-b-2 border-[#F59E0B] hover:bg-[#F59E0B]/30 rounded-[2px]";
    }
  } else {
    styleClass = isConfirmed
      ? segment.isSelected
        ? "bg-[#36E6A0]/32 text-[#F1F5F2] border-b-2 border-[#F1F5F2] font-semibold ring-1 ring-[#36E6A0]/60 rounded-[3px]"
        : "bg-[#36E6A0]/16 text-[#F1F5F2] border-b-2 border-[#36E6A0] hover:bg-[#36E6A0]/26 rounded-[2px]"
      : segment.isSelected
        ? "bg-[#F5B942]/36 text-[#F1F5F2] border-b-2 border-[#F1F5F2] font-semibold ring-1 ring-[#F5B942]/60 rounded-[3px]"
        : "bg-[#F5B942]/18 text-[#F1F5F2] border-b-2 border-[#F5B942] hover:bg-[#F5B942]/28 rounded-[2px]";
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
        "evidence-mark inline cursor-pointer px-0.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#36E6A0]",
        styleClass
      )}
    >
      {segment.text}
    </button>
  );
}

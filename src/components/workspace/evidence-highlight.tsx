"use client";

import type { EvidenceSegment } from "@/lib/workspace/evidence-segments";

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
  if (hasConflict && (segment.isSelectedConflict || !hasReq || conflictRole === "earlier" || conflictRole === "later")) {
    if (segment.isSelectedConflict) {
      styleClass =
        conflictRole === "later"
          ? "bg-[#FB7185]/35 text-white border-b-2 border-[#FB7185] ring-1 ring-[#FB7185]/70 font-semibold"
          : "bg-[#F59E0B]/35 text-white border-b-2 border-[#F59E0B] ring-1 ring-[#F59E0B]/70 font-semibold";
    } else if (hasReq) {
      styleClass = isConfirmed
        ? "bg-[#16D364]/20 text-[#F4F4F5] border-b-2 border-dashed border-[#EF6464] hover:bg-[#EF6464]/25"
        : "bg-[#F5B942]/20 text-[#F4F4F5] border-b-2 border-dashed border-[#EF6464] hover:bg-[#EF6464]/25";
    } else {
      styleClass =
        conflictRole === "later"
          ? "bg-[#FB7185]/20 text-[#F4F4F5] border-b-2 border-[#FB7185] hover:bg-[#FB7185]/30"
          : "bg-[#F59E0B]/20 text-[#F4F4F5] border-b-2 border-[#F59E0B] hover:bg-[#F59E0B]/30";
    }
  } else {
    styleClass = isConfirmed
      ? segment.isSelected
        ? "bg-[#16D364]/45 text-white border-b-2 border-[#F4F4F5] font-semibold"
        : "bg-[#16D364]/20 text-[#F4F4F5] border-b-2 border-[#16D364] hover:bg-[#16D364]/30"
      : segment.isSelected
        ? "bg-[#F5B942]/45 text-white border-b-2 border-[#F4F4F5] font-semibold"
        : "bg-[#F5B942]/20 text-[#F4F4F5] border-b-2 border-[#F5B942] hover:bg-[#F5B942]/30";
  }

  const handleClick = () => {
    if (hasConflict && onSelectConflict && targetConflictId && (segment.isSelectedConflict || !hasReq)) {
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
      className={`inline cursor-pointer rounded-xs px-0.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16D364] ${styleClass}`}
    >
      {segment.text}
    </button>
  );
}

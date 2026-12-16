"use client";

import type { EvidenceSegment } from "@/lib/workspace/evidence-segments";
import { cn } from "@/lib/utils";

interface EvidenceHighlightProps {
  segment: EvidenceSegment;
  onSelectRequirement: (requirementId: string) => void;
  registerSegmentRef: (
    requirementId: string,
    node: HTMLButtonElement | null
  ) => void;
}

export function EvidenceHighlight({
  segment,
  onSelectRequirement,
  registerSegmentRef,
}: EvidenceHighlightProps) {
  if (!segment.primaryStatus || segment.requirementIds.length === 0) {
    return <span>{segment.text}</span>;
  }

  const targetId = segment.requirementIds[0]!;
  const isConfirmed = segment.primaryStatus === "confirmed";

  const baseColor = isConfirmed
    ? segment.isSelected
      ? "bg-[#36E6A0]/32 text-[#F1F5F2] border-b-2 border-[#F1F5F2] font-semibold ring-1 ring-[#36E6A0]/60 rounded-[3px]"
      : "bg-[#36E6A0]/16 text-[#F1F5F2] border-b-2 border-[#36E6A0] hover:bg-[#36E6A0]/26 rounded-[2px]"
    : segment.isSelected
      ? "bg-[#F5B942]/36 text-[#F1F5F2] border-b-2 border-[#F1F5F2] font-semibold ring-1 ring-[#F5B942]/60 rounded-[3px]"
      : "bg-[#F5B942]/18 text-[#F1F5F2] border-b-2 border-[#F5B942] hover:bg-[#F5B942]/28 rounded-[2px]";

  return (
    <button
      type="button"
      ref={(node) => {
        for (const reqId of segment.requirementIds) {
          registerSegmentRef(reqId, node);
        }
      }}
      onClick={() => onSelectRequirement(targetId)}
      data-evidence-status={segment.primaryStatus}
      data-selected={segment.isSelected ? "true" : "false"}
      title={`${
        isConfirmed ? "Confirmed" : "Unclear"
      } source evidence — click to inspect requirement`}
      className={cn(
        "evidence-mark inline cursor-pointer px-0.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#36E6A0]",
        baseColor
      )}
    >
      {segment.text}
    </button>
  );
}

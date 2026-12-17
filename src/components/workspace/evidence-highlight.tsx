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
      ? "bg-[#778D7A]/38 text-[#F4F1DE] border-b-2 border-[#F4F1DE] font-semibold ring-1 ring-[#778D7A]/70 rounded-[3px]"
      : "bg-[#778D7A]/22 text-[#F4F1DE] border-b-2 border-[#9DB3A0] hover:bg-[#778D7A]/32 rounded-[2px]"
    : segment.isSelected
      ? "bg-[#D4C4A8]/34 text-[#F4F1DE] border-b-2 border-[#F4F1DE] font-semibold ring-1 ring-[#D4C4A8]/65 rounded-[3px]"
      : "bg-[#D4C4A8]/18 text-[#F4F1DE] border-b-2 border-[#D4B483] hover:bg-[#D4C4A8]/28 rounded-[2px]";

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
        "evidence-mark inline cursor-pointer px-0.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4C4A8]",
        baseColor
      )}
    >
      {segment.text}
    </button>
  );
}

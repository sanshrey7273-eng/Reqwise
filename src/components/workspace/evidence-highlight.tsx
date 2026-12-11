"use client";

import type { EvidenceSegment } from "@/lib/workspace/evidence-segments";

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
      ? "bg-[#16D364]/45 text-white border-b-2 border-[#F4F4F5] font-semibold"
      : "bg-[#16D364]/20 text-[#F4F4F5] border-b-2 border-[#16D364] hover:bg-[#16D364]/30"
    : segment.isSelected
      ? "bg-[#F5B942]/45 text-white border-b-2 border-[#F4F4F5] font-semibold"
      : "bg-[#F5B942]/20 text-[#F4F4F5] border-b-2 border-[#F5B942] hover:bg-[#F5B942]/30";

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
      className={`inline cursor-pointer px-0.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16D364] ${baseColor}`}
    >
      {segment.text}
    </button>
  );
}

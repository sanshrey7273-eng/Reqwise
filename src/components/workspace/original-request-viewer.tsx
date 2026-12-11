"use client";

import { useEffect, useMemo, useRef } from "react";
import { Check, Copy } from "lucide-react";
import { EvidenceHighlight } from "@/components/workspace/evidence-highlight";
import { buildEvidenceSegments } from "@/lib/workspace/evidence-segments";
import type { Requirement } from "@/types/analysis";

interface OriginalRequestViewerProps {
  originalRequest: string;
  requirements: Requirement[];
  selectedRequirementId: string | null;
  copiedKey: string | null;
  onSelectRequirement: (requirementId: string) => void;
  onCopyOriginal: () => void;
}

export function OriginalRequestViewer({
  originalRequest,
  requirements,
  selectedRequirementId,
  copiedKey,
  onSelectRequirement,
  onCopyOriginal,
}: OriginalRequestViewerProps) {
  const segmentRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const segments = useMemo(
    () =>
      buildEvidenceSegments(
        originalRequest,
        requirements,
        selectedRequirementId
      ),
    [originalRequest, requirements, selectedRequirementId]
  );

  useEffect(() => {
    if (!selectedRequirementId) return;
    const node = segmentRefs.current.get(selectedRequirementId);
    if (node && typeof node.scrollIntoView === "function") {
      node.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [selectedRequirementId]);

  function registerSegmentRef(
    requirementId: string,
    node: HTMLButtonElement | null
  ) {
    if (node) {
      segmentRefs.current.set(requirementId, node);
    } else {
      segmentRefs.current.delete(requirementId);
    }
  }

  const selectedRequirement = selectedRequirementId
    ? requirements.find((r) => r.id === selectedRequirementId)
    : undefined;

  const isCopied = copiedKey === "original";

  return (
    <section
      aria-label="Untouched original client request"
      className="flex flex-col rounded-xl border border-[#272B29] bg-[#0E1010] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#272B29] pb-3">
        <div>
          <h2 className="text-sm font-semibold text-[#F4F4F5] sm:text-base">
            Original Client Request
          </h2>
          <p className="text-xs text-[#71717A]">
            Untouched source wording with verified character offsets
          </p>
        </div>

        <button
          type="button"
          onClick={onCopyOriginal}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#272B29] bg-[#141616] px-3 py-1.5 text-xs font-medium text-[#F4F4F5] transition-colors hover:border-[#16D364]/60 hover:bg-[#1B1E1C]"
        >
          {isCopied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#16D364]" aria-hidden="true" />
              Copied Request
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-[#A1A1AA]" aria-hidden="true" />
              Copy Original Request
            </>
          )}
        </button>
      </div>

      {/* Evidence Legend */}
      <div
        aria-label="Evidence highlight legend"
        className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[#A1A1AA]"
      >
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-xs border-b-2 border-[#16D364] bg-[#16D364]/30"
          />
          Confirmed evidence
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-xs border-b-2 border-[#F5B942] bg-[#F5B942]/30"
          />
          Unclear phrase
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-xs border-b-2 border-[#F4F4F5] bg-[#16D364]/50"
          />
          Selected phrase
        </span>
      </div>

      {/* Untouched source text */}
      <div className="mt-3 max-h-[420px] overflow-y-auto rounded-lg border border-[#272B29] bg-[#141616] p-4 font-sans text-sm leading-7 break-words whitespace-pre-wrap text-[#F4F4F5]">
        {segments.map((segment) => (
          <EvidenceHighlight
            key={`${segment.start}-${segment.end}`}
            segment={segment}
            onSelectRequirement={onSelectRequirement}
            registerSegmentRef={registerSegmentRef}
          />
        ))}
      </div>

      {selectedRequirement && (
        <div
          aria-live="polite"
          className="mt-3 rounded-lg border border-[#272B29] bg-[#141616] px-3 py-2 text-xs text-[#A1A1AA]"
        >
          <span className="font-medium text-[#F4F4F5]">Selected:</span>{" "}
          {selectedRequirement.title}
          {selectedRequirement.evidenceStart !== null &&
          selectedRequirement.evidenceEnd !== null ? (
            <span className="ml-2 font-mono text-[#71717A]">
              [chars {selectedRequirement.evidenceStart}–
              {selectedRequirement.evidenceEnd}]
            </span>
          ) : (
            <span className="ml-2 text-[#EF6464]">
              (Not specified in the original request)
            </span>
          )}
        </div>
      )}
    </section>
  );
}

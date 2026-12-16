"use client";

import { useEffect, useMemo, useRef } from "react";
import { Check, Copy, FileSearch, Sparkles } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { Button } from "@/components/ui/button";
import { EvidenceHighlight } from "@/components/workspace/evidence-highlight";
import { cn } from "@/lib/utils";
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
  const citedCount = requirements.filter((r) => Boolean(r.evidenceQuote)).length;

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-label="Untouched original client request"
        className="relative flex flex-col rounded-[26px] bg-[#090E0C]/88 p-5 shadow-[0_20px_50px_-26px_rgba(0,0,0,0.88)] backdrop-blur-xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#10221A] text-[#36E6A0]">
              <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-editorial text-base font-bold text-[#F1F5F2]">
                Original Client Request
              </h2>
              <p className="text-[11px] text-[#84928B]">
                {citedCount} cited quotes · {originalRequest.length} chars
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant={isCopied ? "outline-emerald" : "secondary"}
            size="compact"
            onClick={onCopyOriginal}
            className="rounded-full"
          >
            {isCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#36E6A0]" aria-hidden="true" />
                Copied Request
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#9AA69F]" aria-hidden="true" />
                Copy Original Request
              </>
            )}
          </Button>
        </div>

        {/* Inline Legend Pills (No outer box) */}
        <div
          aria-label="Evidence highlight legend"
          className="flex flex-wrap items-center gap-1.5 pb-3 text-[11px] text-[#9AA69F]"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10221A]/85 px-2.5 py-0.5 text-[#C9FFE6]">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 rounded-full bg-[#36E6A0]"
            />
            Confirmed evidence
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#241B07]/85 px-2.5 py-0.5 text-[#FFE2A3]">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 rounded-full bg-[#F5B942]"
            />
            Unclear phrase
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] px-2.5 py-0.5 text-[#F1F5F2]">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 rounded-full bg-[#F1F5F2]"
            />
            Selected phrase
          </span>
        </div>

        {/* Clean Source Vessel */}
        <div className="max-h-[340px] overflow-y-auto rounded-[20px] bg-[#050807]/95 p-4 font-sans text-[14.5px] leading-[1.85] break-words whitespace-pre-wrap text-[#F1F5F2]">
          {segments.map((segment) => (
            <EvidenceHighlight
              key={`${segment.start}-${segment.end}`}
              segment={segment}
              onSelectRequirement={onSelectRequirement}
              registerSegmentRef={registerSegmentRef}
            />
          ))}
        </div>

        {/* Rich Live Traceability Inspector Footer (Fills Left Column Purposefully) */}
        {selectedRequirement ? (
          <motion.div
            key={selectedRequirement.id}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
            aria-live="polite"
            className={cn(
              "mt-3.5 rounded-[20px] p-3.5 text-xs",
              selectedRequirement.status === "confirmed"
                ? "bg-[#0D1E16]/95"
                : selectedRequirement.status === "unclear"
                  ? "bg-[#1C1609]/95"
                  : "bg-[#1C0E0F]/95"
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-medium text-[#F1F5F2]">
                Selected: <span>{selectedRequirement.title}</span>
              </div>
              {selectedRequirement.evidenceStart !== null &&
              selectedRequirement.evidenceEnd !== null ? (
                <span className="rounded-full bg-[#060908] px-2.5 py-0.5 font-mono text-[10.5px] text-[#D5C6A1]">
                  [chars {selectedRequirement.evidenceStart}–
                  {selectedRequirement.evidenceEnd}]
                </span>
              ) : (
                <span className="font-mono text-[10.5px] text-[#EF6464]">
                  (Not specified in the original request)
                </span>
              )}
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#A4B2AB]">
              {selectedRequirement.explanation}
            </p>
          </motion.div>
        ) : (
          <div className="mt-3.5 flex items-center gap-2 rounded-full bg-white/[0.03] px-3.5 py-2 text-[11.5px] text-[#7D8C84]">
            <Sparkles
              className="h-3.5 w-3.5 shrink-0 text-[#36E6A0]"
              aria-hidden="true"
            />
            <span>
              Click any highlighted phrase above or a requirement quote to
              inspect its exact span.
            </span>
          </div>
        )}
      </section>
    </MotionConfig>
  );
}

import type { Requirement, RequirementStatus } from "@/types/analysis";

export interface EvidenceSegment {
  start: number;
  end: number;
  text: string;
  requirementIds: string[];
  primaryStatus: Exclude<RequirementStatus, "missing"> | null;
  isSelected: boolean;
}

interface ValidSpan {
  id: string;
  start: number;
  end: number;
  status: Exclude<RequirementStatus, "missing">;
}

/**
 * Splits originalRequest into safe, contiguous text segments for React rendering.
 * Handles repeated phrases, overlapping spans, Unicode, and safely ignores invalid offsets.
 */
export function buildEvidenceSegments(
  originalRequest: string,
  requirements: Requirement[],
  selectedRequirementId: string | null
): EvidenceSegment[] {
  if (!originalRequest) return [];

  const validSpans: ValidSpan[] = [];
  for (const req of requirements) {
    if (req.status === "missing") continue;
    if (
      req.evidenceStart === null ||
      req.evidenceEnd === null ||
      req.evidenceQuote === null
    ) {
      continue;
    }
    if (
      !Number.isInteger(req.evidenceStart) ||
      !Number.isInteger(req.evidenceEnd) ||
      req.evidenceStart < 0 ||
      req.evidenceEnd <= req.evidenceStart ||
      req.evidenceEnd > originalRequest.length
    ) {
      continue;
    }

    const slice = originalRequest.slice(req.evidenceStart, req.evidenceEnd);
    if (slice !== req.evidenceQuote) {
      continue;
    }

    validSpans.push({
      id: req.id,
      start: req.evidenceStart,
      end: req.evidenceEnd,
      status: req.status,
    });
  }

  if (validSpans.length === 0) {
    return [
      {
        start: 0,
        end: originalRequest.length,
        text: originalRequest,
        requirementIds: [],
        primaryStatus: null,
        isSelected: false,
      },
    ];
  }

  const boundarySet = new Set<number>([0, originalRequest.length]);
  for (const span of validSpans) {
    boundarySet.add(span.start);
    boundarySet.add(span.end);
  }
  const boundaries = Array.from(boundarySet).sort((a, b) => a - b);

  const segments: EvidenceSegment[] = [];
  for (let i = 0; i < boundaries.length - 1; i += 1) {
    const start = boundaries[i]!;
    const end = boundaries[i + 1]!;
    if (end <= start) continue;

    const covering = validSpans.filter(
      (s) => s.start <= start && s.end >= end
    );
    const requirementIds = covering.map((s) => s.id);
    const selectedMatch = selectedRequirementId
      ? covering.find((s) => s.id === selectedRequirementId)
      : undefined;

    let primaryStatus: Exclude<RequirementStatus, "missing"> | null = null;
    if (selectedMatch) {
      primaryStatus = selectedMatch.status;
    } else if (covering.length > 0) {
      const hasUnclear = covering.some((s) => s.status === "unclear");
      primaryStatus = hasUnclear ? "unclear" : "confirmed";
    }

    segments.push({
      start,
      end,
      text: originalRequest.slice(start, end),
      requirementIds,
      primaryStatus,
      isSelected: Boolean(selectedMatch),
    });
  }

  return segments;
}

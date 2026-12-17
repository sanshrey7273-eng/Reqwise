import type { Requirement, RequirementStatus } from "@/types/analysis";
import type { ContradictionEvidenceRole } from "@/types/contradiction";

export interface ConflictHighlightSpan {
  conflictId: string;
  role: ContradictionEvidenceRole;
  start: number;
  end: number;
  quote: string;
}

export interface EvidenceSegment {
  start: number;
  end: number;
  text: string;
  requirementIds: string[];
  primaryStatus: Exclude<RequirementStatus, "missing"> | null;
  isSelected: boolean;
  conflictIds?: string[];
  primaryConflictRole?: ContradictionEvidenceRole | null;
  isSelectedConflict?: boolean;
}

interface ValidSpan {
  kind: "requirement";
  id: string;
  start: number;
  end: number;
  status: Exclude<RequirementStatus, "missing">;
}

interface ValidConflictSpan {
  kind: "conflict";
  id: string;
  role: ContradictionEvidenceRole;
  start: number;
  end: number;
}

/**
 * Splits message text into safe, contiguous UTF-16 text segments for React rendering.
 * Handles repeated phrases, overlapping spans, Unicode/emojis, requirement highlights,
 * and Phase 13 conflict statement highlights simultaneously without dangerouslySetInnerHTML.
 */
export function buildEvidenceSegments(
  originalRequest: string,
  requirements: Requirement[],
  selectedRequirementId: string | null,
  conflictSpans: ConflictHighlightSpan[] = [],
  selectedConflictTarget?: { conflictId: string; role?: ContradictionEvidenceRole } | null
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
      kind: "requirement",
      id: req.id,
      start: req.evidenceStart,
      end: req.evidenceEnd,
      status: req.status,
    });
  }

  const validConflicts: ValidConflictSpan[] = [];
  for (const cs of conflictSpans) {
    if (
      !Number.isInteger(cs.start) ||
      !Number.isInteger(cs.end) ||
      cs.start < 0 ||
      cs.end <= cs.start ||
      cs.end > originalRequest.length
    ) {
      continue;
    }
    if (originalRequest.slice(cs.start, cs.end) !== cs.quote) {
      continue;
    }
    validConflicts.push({
      kind: "conflict",
      id: cs.conflictId,
      role: cs.role,
      start: cs.start,
      end: cs.end,
    });
  }

  if (validSpans.length === 0 && validConflicts.length === 0) {
    return [
      {
        start: 0,
        end: originalRequest.length,
        text: originalRequest,
        requirementIds: [],
        primaryStatus: null,
        isSelected: false,
        conflictIds: [],
        primaryConflictRole: null,
        isSelectedConflict: false,
      },
    ];
  }

  const boundarySet = new Set<number>([0, originalRequest.length]);
  for (const span of validSpans) {
    boundarySet.add(span.start);
    boundarySet.add(span.end);
  }
  for (const cSpan of validConflicts) {
    boundarySet.add(cSpan.start);
    boundarySet.add(cSpan.end);
  }
  const boundaries = Array.from(boundarySet).sort((a, b) => a - b);

  const segments: EvidenceSegment[] = [];
  for (let i = 0; i < boundaries.length - 1; i += 1) {
    const start = boundaries[i]!;
    const end = boundaries[i + 1]!;
    if (end <= start) continue;

    const coveringReqs = validSpans.filter(
      (s) => s.start <= start && s.end >= end
    );
    const requirementIds = coveringReqs.map((s) => s.id);
    const selectedReqMatch = selectedRequirementId
      ? coveringReqs.find((s) => s.id === selectedRequirementId)
      : undefined;

    let primaryStatus: Exclude<RequirementStatus, "missing"> | null = null;
    if (selectedReqMatch) {
      primaryStatus = selectedReqMatch.status;
    } else if (coveringReqs.length > 0) {
      const hasUnclear = coveringReqs.some((s) => s.status === "unclear");
      primaryStatus = hasUnclear ? "unclear" : "confirmed";
    }

    const coveringConflicts = validConflicts.filter(
      (c) => c.start <= start && c.end >= end
    );
    const conflictIds = Array.from(new Set(coveringConflicts.map((c) => c.id)));
    const selectedConflictMatch = selectedConflictTarget
      ? coveringConflicts.find(
          (c) =>
            c.id === selectedConflictTarget.conflictId &&
            (!selectedConflictTarget.role || c.role === selectedConflictTarget.role)
        ) ??
        coveringConflicts.find((c) => c.id === selectedConflictTarget.conflictId)
      : undefined;

    const primaryConflictRole =
      selectedConflictMatch?.role ?? coveringConflicts[0]?.role ?? null;

    segments.push({
      start,
      end,
      text: originalRequest.slice(start, end),
      requirementIds,
      primaryStatus,
      isSelected: Boolean(selectedReqMatch),
      conflictIds,
      primaryConflictRole,
      isSelectedConflict: Boolean(selectedConflictMatch),
    });
  }

  return segments;
}

import { describe, expect, it } from "vitest";
import { buildEvidenceSegments } from "@/lib/workspace/evidence-segments";
import type { Requirement } from "@/types/analysis";

describe("Phase 13.3 Multi-Phrase Conflict Evidence Segments", () => {
  it("builds contiguous segments for overlapping requirement and conflict spans with UTF-16 emojis", () => {
    const body = "🎂 Budget is ₹50,000 and budget is ₹50,000 fixed.";
    const quote = "budget is ₹50,000 fixed";
    const start = body.indexOf(quote);
    const end = start + quote.length;

    const reqs: Requirement[] = [
      {
        id: "req-budget",
        category: "budget",
        title: "Fixed budget",
        description: "Client stated ₹50,000 fixed.",
        status: "confirmed",
        evidenceQuote: quote,
        evidenceStart: start,
        evidenceEnd: end,
        verificationStatus: "verified",
        explanation: "Stated verbatim.",
      },
    ];

    const conflictQuote = "₹50,000 fixed";
    const cStart = body.indexOf(conflictQuote);
    const cEnd = cStart + conflictQuote.length;

    const segments = buildEvidenceSegments(
      body,
      reqs,
      null,
      [
        {
          conflictId: "c-budget-1",
          role: "earlier",
          start: cStart,
          end: cEnd,
          quote: conflictQuote,
        },
      ],
      { conflictId: "c-budget-1", role: "earlier" }
    );

    // Must reconstruct the exact original string cleanly with zero dropped or duplicated characters
    expect(segments.map((s) => s.text).join("")).toBe(body);

    const activeConflictSegment = segments.find((s) => s.isSelectedConflict);
    expect(activeConflictSegment).toBeDefined();
    expect(activeConflictSegment?.text).toBe(conflictQuote);
    expect(activeConflictSegment?.conflictIds).toEqual(["c-budget-1"]);
    expect(activeConflictSegment?.primaryConflictRole).toBe("earlier");
    expect(activeConflictSegment?.requirementIds).toEqual(["req-budget"]);
  });
});

import { describe, expect, it } from "vitest";
import { SAMPLE_PROJECT_REQUESTS } from "@/components/workspace/sample-requests";
import {
  formatBriefForCopy,
  formatChecklistForCopy,
  formatCompleteAnalysisForCopy,
  formatQuestionsForCopy,
} from "@/lib/formatters/export-text";
import { buildEvidenceSegments } from "@/lib/workspace/evidence-segments";
import {
  ILLUSTRATIVE_EXAMPLE_REQUEST,
  ILLUSTRATIVE_SAMPLE_ANALYSIS,
} from "@/lib/workspace/illustrative-sample";
import type { AnalysisResult, Requirement } from "@/types/analysis";

describe("evidence-segments", () => {
  it("highlights repeated phrases at distinct offsets and tracks selection", () => {
    const text = "Need login for customers and login for admins.";
    const reqs: Requirement[] = [
      {
        id: "r1",
        category: "features",
        title: "Customer login",
        description: "Login for customers",
        status: "confirmed",
        evidenceQuote: "login",
        evidenceStart: 5,
        evidenceEnd: 10,
        verificationStatus: "verified",
        explanation: "First occurrence",
      },
      {
        id: "r2",
        category: "features",
        title: "Admin login",
        description: "Login for admins",
        status: "confirmed",
        evidenceQuote: "login",
        evidenceStart: 29,
        evidenceEnd: 34,
        verificationStatus: "verified",
        explanation: "Second occurrence",
      },
    ];

    const segs = buildEvidenceSegments(text, reqs, "r2");
    const selected = segs.filter((s) => s.isSelected);
    expect(selected).toHaveLength(1);
    expect(selected[0]?.start).toBe(29);
    expect(selected[0]?.end).toBe(34);
    expect(segs.map((s) => s.text).join("")).toBe(text);
  });

  it("handles Unicode emojis and overlapping spans safely", () => {
    const text = "🚀 Build a modern website with login.";
    const reqs: Requirement[] = [
      {
        id: "r1",
        category: "design",
        title: "Modern design",
        description: "Modern look",
        status: "unclear",
        evidenceQuote: "modern website",
        evidenceStart: 11,
        evidenceEnd: 25,
        verificationStatus: "flagged",
        explanation: "Vague term",
      },
      {
        id: "r2",
        category: "project_type",
        title: "Website",
        description: "Website",
        status: "confirmed",
        evidenceQuote: "website",
        evidenceStart: 18,
        evidenceEnd: 25,
        verificationStatus: "verified",
        explanation: "Concrete project type",
      },
    ];

    const segs = buildEvidenceSegments(text, reqs, "r2");
    expect(segs.map((s) => s.text).join("")).toBe(text);
    const websiteSeg = segs.find((s) => s.text === "website");
    expect(websiteSeg?.isSelected).toBe(true);
    expect(websiteSeg?.requirementIds).toEqual(["r1", "r2"]);
  });

  it("ignores invalid or mismatched evidence spans without crashing", () => {
    const text = "Build a portfolio.";
    const reqs: Requirement[] = [
      {
        id: "bad-1",
        category: "features",
        title: "Bad bounds",
        description: "Out of range",
        status: "confirmed",
        evidenceQuote: "portfolio",
        evidenceStart: 100,
        evidenceEnd: 500,
        verificationStatus: "verified",
        explanation: "Invalid",
      },
      {
        id: "bad-2",
        category: "features",
        title: "Mismatched slice",
        description: "Wrong slice",
        status: "confirmed",
        evidenceQuote: "nonexistent",
        evidenceStart: 0,
        evidenceEnd: 5,
        verificationStatus: "verified",
        explanation: "Invalid",
      },
    ];

    const segs = buildEvidenceSegments(text, reqs, "bad-1");
    expect(segs).toHaveLength(1);
    expect(segs[0]?.primaryStatus).toBeNull();
    expect(segs[0]?.text).toBe(text);
  });
});

describe("export-text formatters & sample requests", () => {
  it("reflects manual edits, unresolved fields, and origin labels in copied output", () => {
    const result: AnalysisResult = {
      projectTitle: "Test Site",
      projectSummary: "Summary",
      originalRequest: "Build a website.",
      requirements: [],
      brief: {
        projectOverview: "Custom overview",
        objective: "To be confirmed",
        confirmedScope: ["Website"],
        functionalRequirements: ["To be confirmed"],
        designRequirements: ["To be confirmed"],
        constraintsAndExclusions: ["To be confirmed"],
        timeline: "To be confirmed",
        responsibilities: "To be confirmed",
        contentOwnership: "To be confirmed",
        acceptanceCriteria: "To be confirmed",
        openDecisions: ["Need timeline"],
      },
      deliverables: [],
      clarificationQuestions: [],
      analysisWarnings: ["Warning sample"],
      summaryCounts: { confirmed: 1, unclear: 0, missing: 1, total: 2 },
    };

    const briefText = formatBriefForCopy("Test Site", result.brief, [
      "projectOverview",
    ]);
    expect(briefText).toContain("Project Overview [Edited by user]:");
    expect(briefText).toContain("To be confirmed");

    const checklistText = formatChecklistForCopy("Test Site", [
      {
        id: "d1",
        requirementId: "r1",
        title: "Build core site",
        isCompleted: true,
        source: "ai",
      },
      {
        id: "d2",
        requirementId: "manual",
        title: "Client kickoff call",
        isCompleted: false,
        source: "manual",
      },
    ]);
    expect(checklistText).toContain("[x] Build core site [Source-backed]");
    expect(checklistText).toContain("[ ] Client kickoff call [Manual item]");

    const questionsText = formatQuestionsForCopy("Test Site", [
      {
        id: "q1",
        requirementId: "r2",
        question: "When is launch?",
        priority: "HIGH",
        reason: "Schedule",
        source: "ai",
        isEdited: true,
      },
    ]);
    expect(questionsText).toContain("HIGH PRIORITY:");
    expect(questionsText).toContain("When is launch? [Edited]");

    const allText = formatCompleteAnalysisForCopy({
      result,
      brief: result.brief,
      editedBriefFields: ["projectOverview"],
      deliverables: [],
      questions: [],
    });
    expect(allText).toContain("ORIGINAL CLIENT REQUEST (UNTOUCHED):");
    expect(allText).toContain("VERIFICATION WARNINGS:");
  });

  it("includes 6 non-empty sample project requests", () => {
    expect(SAMPLE_PROJECT_REQUESTS).toHaveLength(6);
    for (const sample of SAMPLE_PROJECT_REQUESTS) {
      expect(sample.request.trim().length).toBeGreaterThan(10);
      expect(sample.request.length).toBeLessThanOrEqual(8000);
    }
  });

  it("maintains exact source offsets and exclusion invariants in ILLUSTRATIVE_SAMPLE_ANALYSIS", () => {
    expect(ILLUSTRATIVE_SAMPLE_ANALYSIS.originalRequest).toBe(
      ILLUSTRATIVE_EXAMPLE_REQUEST
    );

    const { requirements, deliverables, clarificationQuestions, summaryCounts } =
      ILLUSTRATIVE_SAMPLE_ANALYSIS;

    expect(summaryCounts.confirmed).toBe(
      requirements.filter((r) => r.status === "confirmed").length
    );
    expect(summaryCounts.unclear).toBe(
      requirements.filter((r) => r.status === "unclear").length
    );
    expect(summaryCounts.missing).toBe(
      requirements.filter((r) => r.status === "missing").length
    );

    const reqIds = new Set(requirements.map((r) => r.id));

    for (const req of requirements) {
      if (req.status === "missing") {
        expect(req.evidenceQuote).toBeNull();
        expect(req.evidenceStart).toBeNull();
        expect(req.evidenceEnd).toBeNull();
      } else {
        expect(req.evidenceQuote).not.toBeNull();
        expect(req.evidenceStart).not.toBeNull();
        expect(req.evidenceEnd).not.toBeNull();
        const slice = ILLUSTRATIVE_EXAMPLE_REQUEST.slice(
          req.evidenceStart!,
          req.evidenceEnd!
        );
        expect(slice).toBe(req.evidenceQuote);
      }
    }

    for (const item of deliverables) {
      expect(reqIds.has(item.requirementId)).toBe(true);
      expect(item.title.toLowerCase()).not.toContain("implement payment gateway");
      expect(item.isCompleted).toBe(false);
    }

    for (const q of clarificationQuestions) {
      expect(reqIds.has(q.requirementId)).toBe(true);
    }
  });
});

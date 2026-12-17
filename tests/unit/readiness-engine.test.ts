import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import ExcelJS from "exceljs";
import { calculateProjectReadiness } from "@/lib/readiness/readiness-calculator";
import {
  READINESS_DISCLAIMER,
  READINESS_RULES_VERSION,
} from "@/types/readiness";
import { parseReadinessCalculationInput } from "@/lib/validation/readiness-schema";
import { buildClarificationWorkbook } from "@/lib/export/excel-workbook";
import { formatCompleteAnalysisForCopy } from "@/lib/formatters/export-text";
import type {
  AnalysisResult,
  ProjectBrief,
  Requirement,
  RequirementCategory,
  RequirementStatus,
} from "@/types/analysis";
import type {
  ContradictionResolutionStatus,
  ContradictionSeverity,
  WorkspaceContradictionItem,
} from "@/types/contradiction";
import type { WorkspaceQuestion } from "@/types/workspace";

function makeReq(
  id: string,
  status: RequirementStatus,
  category: RequirementCategory = "features",
  title = `Requirement ${id}`,
  extras: Partial<Requirement> = {}
): Requirement {
  return {
    id,
    category,
    title,
    description: `${title} description`,
    status,
    evidenceQuote: status === "missing" ? null : `Quote for ${id}`,
    evidenceStart: status === "missing" ? null : 0,
    evidenceEnd: status === "missing" ? null : 12,
    verificationStatus: status === "missing" ? "not_applicable" : "verified",
    explanation: `Explanation for ${title}`,
    ...extras,
  };
}

function makeConflict(
  id: string,
  severity: ContradictionSeverity,
  resolutionStatus: ContradictionResolutionStatus = "open",
  affectedReqId: string | null = null,
  extras: Partial<WorkspaceContradictionItem> = {}
): WorkspaceContradictionItem {
  return {
    id,
    dedupeKey: `dedupe-${id}`,
    affectedSourceRequirementId: affectedReqId,
    affectedRequirementId: affectedReqId,
    category: "timeline",
    subtype: "deadline",
    title: `Conflict ${id}`,
    explanation: `Conflicting requirement evidence for ${id}`,
    impactSummary: `Impacts ${id}`,
    severity,
    severityReason: `${severity} impact`,
    suggestedQuestion: `Can you clarify ${id}?`,
    detectionMethod: "rule",
    resolutionStatus,
    resolutionAction: null,
    resolutionExplanation: null,
    resolutionValue: null,
    resolvedAt: null,
    evidence: [
      {
        role: "earlier",
        sourceType: "client_message",
        messageId: "msg-1",
        answerId: null,
        relevantSourceRequirementId: affectedReqId,
        sourceSequence: 1,
        sourceLabel: "Original Request",
        evidenceQuote: "Earlier requirement text",
        evidenceStart: 0,
        evidenceEnd: 24,
      },
      {
        role: "later",
        sourceType: "client_message",
        messageId: "msg-2",
        answerId: null,
        relevantSourceRequirementId: affectedReqId,
        sourceSequence: 2,
        sourceLabel: "Follow-up 1",
        evidenceQuote: "Later conflicting text",
        evidenceStart: 0,
        evidenceEnd: 22,
      },
    ],
    ...extras,
  };
}

function makeQuestion(
  id: string,
  requirementId: string,
  priority: "HIGH" | "MEDIUM" | "LOW" = "MEDIUM"
): WorkspaceQuestion {
  return {
    id,
    requirementId,
    question: `Clarify ${requirementId}?`,
    priority,
    reason: `Needed to finalize ${requirementId}`,
    source: "ai",
  };
}

const SAMPLE_BRIEF: ProjectBrief = {
  projectOverview: "Sample project overview",
  objective: "Deliver clearly defined project",
  confirmedScope: ["Core scope"],
  functionalRequirements: ["Primary features"],
  designRequirements: ["Clean layout"],
  constraintsAndExclusions: ["None"],
  timeline: "4 weeks",
  responsibilities: "Engineer builds; client reviews",
  contentOwnership: "Client provides copy and photos",
  acceptanceCriteria: "Passes smoke and responsive checks",
  openDecisions: [],
};

describe("Phase 14 — Explainable Project Readiness Score Engine (30 Scenarios)", () => {
  it("TEST 01: Fully specified project scores 100 and Ready for Development Review", () => {
    const reqs = [
      makeReq("req-1", "confirmed", "objective"),
      makeReq("req-2", "confirmed", "scope"),
      makeReq("req-3", "confirmed", "features"),
      makeReq("req-4", "confirmed", "timeline"),
      makeReq("req-5", "confirmed", "content_ownership"),
      makeReq("req-6", "confirmed", "acceptance_criteria"),
    ];
    const report = calculateProjectReadiness({ requirements: reqs });
    expect(report.rulesVersion).toBe(READINESS_RULES_VERSION);
    expect(report.score).toBe(100);
    expect(report.status).toBe("Ready for Development Review");
    expect(report.criticalBlockerCount).toBe(0);
    expect(report.openConflictCount).toBe(0);
  });

  it("TEST 02: High readiness (85-100) with minor non-critical unclear item remains Ready for Development Review", () => {
    const reqs = [
      ...Array.from({ length: 9 }, (_, i) =>
        makeReq(`req-${i + 1}`, "confirmed", "features")
      ),
      makeReq("req-10", "unclear", "design", "Accent preference"),
    ];
    const report = calculateProjectReadiness({
      requirements: reqs,
      questions: [makeQuestion("q-10", "req-10", "LOW")],
    });
    expect(report.score).toBe(94);
    expect(report.status).toBe("Ready for Development Review");
    expect(report.criticalBlockerCount).toBe(0);
  });

  it("TEST 03: Clean simple static brochure website avoids irrelevant login/payment/database blockers", () => {
    const reqs = [
      makeReq("req-1", "confirmed", "project_type", "Static 5-page informational website"),
      makeReq("req-2", "confirmed", "pages", "Home, About, Menu, Gallery, Contact pages"),
      makeReq("req-3", "confirmed", "content_ownership", "Client provides copy and photos"),
      makeReq("req-4", "confirmed", "timeline", "Launch by Friday"),
      makeReq("req-5", "confirmed", "constraints", "Hosted on Vercel"),
    ];
    const report = calculateProjectReadiness({
      projectTitle: "Sunrise Bakery Static Website",
      originalRequest:
        "Build a clean static 5-page informational website for Sunrise Bakery with Home, About, Menu, Gallery, and Contact form. Client provides copy and photos by Friday. Host on Vercel.",
      requirements: reqs,
    });
    expect(report.score).toBeGreaterThanOrEqual(85);
    expect(report.status).toBe("Ready for Development Review");
    const blockerText = report.blockers.map((b) => b.title.toLowerCase()).join(" ");
    expect(blockerText).not.toContain("payment");
    expect(blockerText).not.toContain("login");
    expect(blockerText).not.toContain("database");
  });

  it("TEST 04: Ambiguous requirements produce lower clarity score and surfaced blockers", () => {
    const reqs = [
      makeReq("req-1", "confirmed", "objective"),
      makeReq("req-2", "unclear", "scope", "Broad portal behavior"),
      makeReq("req-3", "unclear", "timeline", "Launch soon"),
      makeReq("req-4", "missing", "features", "Core workflow actions"),
    ];
    const report = calculateProjectReadiness({
      requirements: reqs,
      questions: [makeQuestion("q-1", "req-4", "HIGH")],
    });
    expect(report.score).toBe(45);
    expect(report.status).toBe("Needs Clarification");
    expect(report.blockers.length).toBe(3);
    expect(report.criticalBlockerCount).toBeGreaterThanOrEqual(1);
  });

  it("TEST 05: High-severity open contradiction caps score at <= 59 and exposes evidence links", () => {
    const reqs = Array.from({ length: 10 }, (_, i) =>
      makeReq(`req-${i + 1}`, "confirmed", "timeline")
    );
    const conflict = makeConflict("c-1", "high", "open", "req-1");
    const report = calculateProjectReadiness({
      requirements: reqs,
      contradictions: [conflict],
    });
    expect(report.baseScore).toBe(90);
    expect(report.score).toBe(59);
    expect(report.appliedCap?.maxScore).toBe(59);
    expect(report.blockers[0]?.actions.some((a) => a.type === "review_conflict")).toBe(
      true
    );
    expect(report.blockers[0]?.actions.some((a) => a.type === "view_evidence")).toBe(
      true
    );
  });

  it("TEST 06: Medium-severity open contradiction caps score at <= 79", () => {
    const reqs = Array.from({ length: 10 }, (_, i) =>
      makeReq(`req-${i + 1}`, "confirmed", "design")
    );
    const conflict = makeConflict("c-med", "medium", "open", "req-2");
    const report = calculateProjectReadiness({
      requirements: reqs,
      contradictions: [conflict],
    });
    expect(report.baseScore).toBe(90);
    expect(report.score).toBe(79);
    expect(report.appliedCap?.maxScore).toBe(79);
  });

  it("TEST 07: Low-severity open contradiction caps score at <= 89", () => {
    const reqs = Array.from({ length: 10 }, (_, i) =>
      makeReq(`req-${i + 1}`, "confirmed", "design")
    );
    const conflict = makeConflict("c-low", "low", "open", "req-3");
    const report = calculateProjectReadiness({
      requirements: reqs,
      contradictions: [conflict],
    });
    expect(report.baseScore).toBe(90);
    expect(report.score).toBe(89);
    expect(report.appliedCap?.maxScore).toBe(89);
  });

  it("TEST 08: Multiple open conflicts affecting the same requirement count it ONCE in D", () => {
    const reqs = [
      makeReq("req-1", "confirmed", "timeline"),
      makeReq("req-2", "confirmed", "scope"),
      makeReq("req-3", "confirmed", "features"),
      makeReq("req-4", "confirmed", "objective"),
    ];
    const report = calculateProjectReadiness({
      requirements: reqs,
      contradictions: [
        makeConflict("c-1", "medium", "open", "req-1"),
        makeConflict("c-2", "medium", "open", "req-1"),
      ],
    });
    expect(report.counts.disputed).toBe(1);
    expect(report.counts.confirmed).toBe(3);
    expect(report.counts.total).toBe(4);
    expect(report.baseScore).toBe(75);
    expect(report.score).toBe(75);
  });

  it("TEST 09: High base readiness with unresolved low conflict reports Review Required, never Ready", () => {
    const reqs = Array.from({ length: 10 }, (_, i) =>
      makeReq(`req-${i + 1}`, "confirmed", "features")
    );
    const report = calculateProjectReadiness({
      requirements: reqs,
      contradictions: [makeConflict("c-low", "low", "open", "req-1")],
    });
    expect(report.score).toBe(89);
    expect(report.status).toBe("Review Required");
  });

  it("TEST 10: Partial conflict analysis caps score at <= 69 and sets Analysis Incomplete", () => {
    const reqs = Array.from({ length: 10 }, (_, i) =>
      makeReq(`req-${i + 1}`, "confirmed", "features")
    );
    const report = calculateProjectReadiness({
      requirements: reqs,
      conflictDetectionStatus: "partial",
    });
    expect(report.score).toBe(69);
    expect(report.status).toBe("Analysis Incomplete");
    expect(report.analysisCompleteness).toBe("partial");
  });

  it("TEST 11: Stale follow-up message sets Analysis Incomplete and caps score at <= 69", () => {
    const reqs = Array.from({ length: 8 }, (_, i) =>
      makeReq(`req-${i + 1}`, "confirmed", "features")
    );
    const report = calculateProjectReadiness({
      requirements: reqs,
      messages: [
        { id: "msg-1", analysisStatus: "analyzed" },
        { id: "msg-2", analysisStatus: "pending_analysis" },
      ],
    });
    expect(report.score).toBe(69);
    expect(report.status).toBe("Analysis Incomplete");
    expect(report.analysisCompleteness).toBe("stale");
    expect(
      report.recommendations.some((r) => r.action.type === "reanalyze_thread")
    ).toBe(true);
  });

  it("TEST 12: Brief 'To be confirmed' placeholders on clean projects do not create false critical blockers", () => {
    const reqs = [
      makeReq("req-1", "confirmed", "project_type"),
      makeReq("req-2", "confirmed", "scope"),
      makeReq("req-3", "confirmed", "features"),
      makeReq("req-4", "confirmed", "timeline"),
    ];
    const report = calculateProjectReadiness({
      requirements: reqs,
      brief: {
        ...SAMPLE_BRIEF,
        responsibilities: "To be confirmed",
        acceptanceCriteria: "To be confirmed",
      },
    });
    expect(report.score).toBe(100);
    expect(report.criticalBlockerCount).toBe(0);
    expect(report.status).toBe("Ready for Development Review");
  });

  it("TEST 13: Arbitrary brief text edits alone do not artificially change readiness score", () => {
    const reqs = [
      makeReq("req-1", "confirmed", "scope"),
      makeReq("req-2", "unclear", "timeline"),
      makeReq("req-3", "missing", "features"),
    ];
    const baseline = calculateProjectReadiness({
      requirements: reqs,
      brief: SAMPLE_BRIEF,
    });
    const afterBriefEdit = calculateProjectReadiness({
      requirements: reqs,
      brief: {
        ...SAMPLE_BRIEF,
        projectOverview: "Completely rewritten executive prose",
        timeline: "Maybe next quarter",
      },
    });
    expect(afterBriefEdit.score).toBe(baseline.score);
    expect(afterBriefEdit.baseScore).toBe(baseline.baseScore);
  });

  it("TEST 14: Empty requirements list (T = 0) yields score 0 and Insufficient Information", () => {
    const report = calculateProjectReadiness({ requirements: [] });
    expect(report.score).toBe(0);
    expect(report.counts.total).toBe(0);
    expect(report.status).toBe("Insufficient Information");
  });

  it("TEST 15: All missing requirements yields score 0 and Not Ready", () => {
    const reqs = [
      makeReq("req-1", "missing", "objective"),
      makeReq("req-2", "missing", "scope"),
      makeReq("req-3", "missing", "features"),
    ];
    const report = calculateProjectReadiness({ requirements: reqs });
    expect(report.score).toBe(0);
    expect(report.status).toBe("Not Ready");
  });

  it("TEST 16: Mixed C, U, M, D verifies exact weighted formula and mutual exclusion", () => {
    // 2 Confirmed (2.0) + 2 Unclear (0.8) + 1 Missing (0) + 1 Disputed (0) = 2.8 / 6 = 46.67 -> 47
    const reqs = [
      makeReq("req-1", "confirmed", "objective"),
      makeReq("req-2", "confirmed", "scope"),
      makeReq("req-3", "unclear", "design"),
      makeReq("req-4", "unclear", "timeline"),
      makeReq("req-5", "missing", "budget"),
      makeReq("req-6", "confirmed", "constraints"),
    ];
    const report = calculateProjectReadiness({
      requirements: reqs,
      contradictions: [makeConflict("c-1", "high", "open", "req-6")],
    });
    expect(report.counts).toEqual({
      confirmed: 2,
      unclear: 2,
      missing: 1,
      disputed: 1,
      total: 6,
    });
    expect(report.baseScore).toBeCloseTo(46.67, 1);
    expect(report.score).toBe(47);
  });

  it("TEST 17: Disputed requirement is excluded from Confirmed 1.0 weight while conflict is open", () => {
    const reqs = [
      makeReq("req-1", "confirmed", "timeline"),
      makeReq("req-2", "confirmed", "scope"),
    ];
    const report = calculateProjectReadiness({
      requirements: reqs,
      contradictions: [makeConflict("c-1", "medium", "open", "req-1")],
    });
    expect(report.counts.confirmed).toBe(1);
    expect(report.counts.disputed).toBe(1);
    expect(report.score).toBe(50);
  });

  it("TEST 18: Resolving an open contradiction restores requirement weight and lifts cap", () => {
    const reqs = [
      makeReq("req-1", "confirmed", "timeline"),
      makeReq("req-2", "confirmed", "scope"),
      makeReq("req-3", "confirmed", "features"),
      makeReq("req-4", "confirmed", "objective"),
    ];
    const openReport = calculateProjectReadiness({
      requirements: reqs,
      contradictions: [makeConflict("c-1", "high", "open", "req-1")],
    });
    const resolvedReport = calculateProjectReadiness({
      requirements: reqs,
      contradictions: [makeConflict("c-1", "high", "resolved", "req-1")],
    });
    expect(openReport.score).toBe(59);
    expect(resolvedReport.score).toBe(100);
    expect(resolvedReport.counts.disputed).toBe(0);
    expect(resolvedReport.status).toBe("Ready for Development Review");
  });

  it("TEST 19: Superseded contradictions are excluded from open conflict count, D count, and caps", () => {
    const reqs = [
      makeReq("req-1", "confirmed", "timeline"),
      makeReq("req-2", "confirmed", "scope"),
    ];
    const report = calculateProjectReadiness({
      requirements: reqs,
      contradictions: [makeConflict("c-sup", "critical", "superseded", "req-1")],
    });
    expect(report.openConflictCount).toBe(0);
    expect(report.counts.disputed).toBe(0);
    expect(report.score).toBe(100);
    expect(report.status).toBe("Ready for Development Review");
  });

  it("TEST 20: Dismissed conflict with no remaining blockers allows Ready for Development Review", () => {
    const reqs = [
      makeReq("req-1", "confirmed", "features"),
      makeReq("req-2", "confirmed", "scope"),
    ];
    const report = calculateProjectReadiness({
      requirements: reqs,
      contradictions: [makeConflict("c-dis", "medium", "dismissed", "req-1")],
    });
    expect(report.score).toBe(100);
    expect(report.status).toBe("Ready for Development Review");
  });

  it("TEST 21: Static informational site omits irrelevant missing auth/payment requirements from critical blockers", () => {
    const reqs = [
      makeReq("req-1", "confirmed", "project_type", "Static brochure site"),
      makeReq("req-2", "confirmed", "pages", "5 informational pages"),
      makeReq("req-3", "confirmed", "content_ownership", "Client supplies copy"),
      makeReq("req-4", "missing", "features", "User login and role permissions"),
    ];
    const report = calculateProjectReadiness({
      originalRequest:
        "Create a static brochure website with 5 informational pages. Client supplies copy.",
      requirements: reqs,
    });
    expect(
      report.blockers.some((b) => b.title.toLowerCase().includes("login"))
    ).toBe(false);
  });

  it("TEST 22: Minimal vague request ('Build me a good app.') scores <= 39 (Not Ready) with clarification actions", () => {
    const reqs = [
      makeReq("req-1", "unclear", "objective", "Build a good app"),
      makeReq("req-2", "missing", "scope", "Target users and core workflows"),
      makeReq("req-3", "missing", "features", "Specific application capabilities"),
      makeReq("req-4", "missing", "timeline", "Launch deadline"),
    ];
    const report = calculateProjectReadiness({
      originalRequest: "Build me a good app.",
      requirements: reqs,
      questions: [makeQuestion("q-1", "req-2", "HIGH")],
    });
    expect(report.score).toBe(10);
    expect(report.status).toBe("Not Ready");
    expect(report.recommendations.length).toBeGreaterThanOrEqual(3);
  });

  it("TEST 23: Coffee roastery regression scenario (C=6, U=2, M=3) produces exact 62 score and ecommerce context blockers", () => {
    const reqs = [
      makeReq("r1", "confirmed", "project_type", "Specialty coffee roastery online store"),
      makeReq("r2", "confirmed", "features", "Product catalog"),
      makeReq("r3", "confirmed", "features", "Roast filter"),
      makeReq("r4", "confirmed", "features", "Shopping cart"),
      makeReq("r5", "confirmed", "features", "Customer accounts"),
      makeReq("r6", "confirmed", "features", "Stripe checkout"),
      makeReq("r7", "unclear", "design", "Feel sleek"),
      makeReq("r8", "unclear", "timeline", "Launch next month"),
      makeReq("r9", "missing", "content_ownership", "Product data and content ownership"),
      makeReq("r10", "missing", "pages", "Specific store pages"),
      makeReq("r11", "missing", "acceptance_criteria", "Acceptance criteria"),
    ];
    const report = calculateProjectReadiness({
      originalRequest:
        "Build an online store for our specialty coffee roastery with a product catalog, roast filter, shopping cart, customer accounts, and Stripe checkout. Needs to feel sleek and launch next month.",
      requirements: reqs,
    });
    expect(report.counts).toEqual({
      confirmed: 6,
      unclear: 2,
      missing: 3,
      disputed: 0,
      total: 11,
    });
    expect(report.score).toBe(62);
    expect(report.status).toBe("Needs Clarification");
    expect(report.criticalBlockerCount).toBeGreaterThanOrEqual(2);
  });

  it("TEST 24: Multi-message thread with resolved conflicts reflects current resolved state cleanly", () => {
    const reqs = [
      makeReq("r1", "confirmed", "timeline", "June 15 launch confirmed in follow-up"),
      makeReq("r2", "confirmed", "features", "Stripe and catalog confirmed"),
    ];
    const report = calculateProjectReadiness({
      requirements: reqs,
      messages: [
        { id: "msg-1", analysisStatus: "analyzed" },
        { id: "msg-2", analysisStatus: "analyzed" },
      ],
      contradictions: [makeConflict("c-1", "high", "resolved", "r1")],
    });
    expect(report.score).toBe(100);
    expect(report.status).toBe("Ready for Development Review");
  });

  it("TEST 25: Pending client clarification answers awaiting approval do NOT boost score before approval", () => {
    const reqs = [
      makeReq("r1", "confirmed", "objective"),
      makeReq("r2", "missing", "timeline"),
    ];
    const report = calculateProjectReadiness({
      requirements: reqs,
      pendingSubmittedSessionsCount: 1,
    });
    expect(report.score).toBe(50);
    expect(report.pendingClientResponsesCount).toBe(1);
    expect(
      report.blockers.some((b) => b.code === "PENDING_CLIENT_RESPONSES")
    ).toBe(true);
    expect(
      report.recommendations.some((r) => r.action.type === "review_client_response")
    ).toBe(true);
  });

  it("TEST 26: Approved client clarification updates requirement status and provenance, raising readiness cleanly", () => {
    const beforeReqs = [
      makeReq("r1", "confirmed", "objective"),
      makeReq("r2", "missing", "timeline"),
    ];
    const afterReqs = [
      makeReq("r1", "confirmed", "objective"),
      makeReq("r2", "confirmed", "timeline", "Launch timeline", {
        provenanceType: "clarification_answer",
        sourceAnswerId: "ans-1",
      }),
    ];
    const before = calculateProjectReadiness({ requirements: beforeReqs });
    const after = calculateProjectReadiness({ requirements: afterReqs });
    expect(before.score).toBe(50);
    expect(after.score).toBe(100);
    expect(after.status).toBe("Ready for Development Review");
  });

  it("TEST 27: Empty categories are marked Not Applicable with null score instead of 100%", () => {
    const reqs = [makeReq("r1", "confirmed", "objective")];
    const report = calculateProjectReadiness({ requirements: reqs });
    const budgetCat = report.categories.find((c) => c.key === "budget");
    const objectiveCat = report.categories.find((c) => c.key === "objective");
    expect(budgetCat?.isApplicable).toBe(false);
    expect(budgetCat?.score).toBeNull();
    expect(budgetCat?.statusLabel).toBe("Not Applicable");
    expect(objectiveCat?.isApplicable).toBe(true);
    expect(objectiveCat?.score).toBe(100);
  });

  it("TEST 28: Identical readiness state produces identical report metrics across dashboard & workspace", () => {
    const reqs = [
      makeReq("r1", "confirmed", "objective"),
      makeReq("r2", "unclear", "timeline"),
      makeReq("r3", "missing", "acceptance_criteria"),
    ];
    const contradictions = [makeConflict("c-1", "medium", "open", "r2")];
    const a = calculateProjectReadiness({
      requirements: reqs,
      contradictions,
      pendingSubmittedSessionsCount: 1,
    });
    const b = calculateProjectReadiness({
      requirements: reqs,
      contradictions,
      pendingSubmittedSessionsCount: 1,
    });
    expect(a.score).toBe(b.score);
    expect(a.status).toBe(b.status);
    expect(a.criticalBlockerCount).toBe(b.criticalBlockerCount);
    expect(a.openConflictCount).toBe(b.openConflictCount);
  });

  it("TEST 29: Invalid / malformed external inputs are rejected by Zod parser and do not crash runtime calculator", () => {
    const invalid = parseReadinessCalculationInput({ requirements: "bad-value" });
    expect(invalid.ok).toBe(false);

    // Defensive runtime fallback check
    const safeReport = calculateProjectReadiness({
      requirements: undefined as unknown as Requirement[],
    });
    expect(safeReport.score).toBe(0);
    expect(safeReport.status).toBe("Insufficient Information");
  });

  it("TEST 30: Disclaimer is verbatim in ReadinessReport, Copy Output text, and Sheet 2 of Excel workbook", async () => {
    const reqs = [
      makeReq("r1", "confirmed", "objective"),
      makeReq("r2", "unclear", "timeline"),
    ];
    const report = calculateProjectReadiness({ requirements: reqs });
    expect(report.disclaimer).toBe(READINESS_DISCLAIMER);

    const analysisResult: AnalysisResult = {
      projectTitle: "Test Bakery",
      projectSummary: "Summary",
      originalRequest: "Build bakery website.",
      requirements: reqs,
      brief: SAMPLE_BRIEF,
      deliverables: [],
      clarificationQuestions: [],
      analysisWarnings: [],
      summaryCounts: { confirmed: 1, unclear: 1, missing: 0, total: 2 },
    };

    const copyText = formatCompleteAnalysisForCopy({
      result: analysisResult,
      brief: SAMPLE_BRIEF,
      editedBriefFields: [],
      deliverables: [],
      questions: [],
    });
    expect(copyText).toContain("PROJECT READINESS:");
    expect(copyText).toContain(`${report.score} / 100`);
    expect(copyText).toContain(READINESS_DISCLAIMER);

    const workbookBytes = await buildClarificationWorkbook({
      projectTitle: "Test Bakery",
      projectSummary: "Summary",
      originalRequest: "Build bakery website.",
      summaryCounts: { confirmed: 1, unclear: 1, missing: 0, total: 2 },
      requirements: reqs,
      brief: SAMPLE_BRIEF,
      editedBriefFields: [],
      deliverables: [],
      questions: [],
    });
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(Buffer.from(workbookBytes) as unknown as ArrayBuffer);
    const overview = workbook.getWorksheet("Project Overview");
    expect(overview).toBeDefined();
    let foundScoreRow = false;
    let foundDisclaimer = false;
    overview?.eachRow((row) => {
      const rowStr = row.values.toString();
      if (rowStr.includes("70 / 100")) foundScoreRow = true;
      if (rowStr.includes(READINESS_DISCLAIMER)) foundDisclaimer = true;
    });
    expect(foundScoreRow).toBe(true);
    expect(foundDisclaimer).toBe(true);
  });

  it("Recommendation score improvement preview reflects active safety caps instead of misleading jumps", () => {
    const reqs = [
      ...Array.from({ length: 8 }, (_, i) =>
        makeReq(`r-${i + 1}`, "confirmed", "features")
      ),
      makeReq("r-9", "confirmed", "timeline"),
      makeReq("r-10", "unclear", "design"),
    ];
    const report = calculateProjectReadiness({
      requirements: reqs,
      contradictions: [makeConflict("c-high", "high", "open", "r-9")],
    });
    const unclearRec = report.recommendations.find((r) =>
      r.id.includes("blocker-req-r-10")
    );
    expect(report.score).toBe(59);
    expect(unclearRec?.scoreImprovementPreview).toContain("capped at 59");
  });
});

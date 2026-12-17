import { describe, expect, it } from "vitest";
import { buildExportDocument } from "@/lib/export/build-export-document";
import {
  buildDocumentExportFilename,
  buildExportBaseSlug,
} from "@/lib/export/export-file-name";
import {
  escapeMarkdownInline,
  escapeMarkdownTableCell,
  sanitizeExportText,
  sanitizeMarkdownUrl,
} from "@/lib/export/export-privacy";
import { DocumentExportPayloadSchema } from "@/lib/export/export-document-schema";
import type { ExportSourceSnapshot } from "@/types/export-document";

function makeBaseSnapshot(
  overrides: Partial<ExportSourceSnapshot> = {}
): ExportSourceSnapshot {
  return {
    projectTitle: "Specialty Coffee Roastery Store",
    projectSummary:
      "Build an online store with catalog, roast filter, cart, and Stripe checkout.",
    originalRequest:
      "Build an online store for our specialty coffee roastery with Stripe checkout.",
    requirements: [
      {
        id: "req-1",
        title: "Stripe Checkout Integration",
        description: "Customers can pay using Stripe checkout.",
        category: "features",
        status: "confirmed",
        verificationStatus: "verified",
        evidenceQuote: "Stripe checkout",
        evidenceStart: 62,
        evidenceEnd: 77,
        explanation: "Explicitly requested in original prompt.",
        provenanceType: "original_request",
      },
      {
        id: "req-2",
        title: "Sleek Visual Design Direction",
        description: "Store should feel sleek and modern.",
        category: "design",
        status: "unclear",
        verificationStatus: "flagged",
        evidenceQuote: "feel sleek",
        evidenceStart: 10,
        evidenceEnd: 20,
        explanation: "Needs typography, palette, and reference examples.",
        provenanceType: "original_request",
      },
      {
        id: "req-3",
        title: "Launch Deadline Clarification",
        description: "Exact target launch date needs confirmation.",
        category: "timeline",
        status: "missing",
        verificationStatus: "not_applicable",
        evidenceQuote: null,
        evidenceStart: null,
        evidenceEnd: null,
        explanation: "No specific calendar date provided.",
        provenanceType: "client_message",
      },
    ],
    brief: {
      projectOverview:
        "Specialty coffee e-commerce platform with catalog and Stripe checkout.",
      objective:
        "Launch a reliable online storefront for specialty coffee buyers.",
      confirmedScope: ["Product catalog", "Roast filter", "Stripe checkout"],
      functionalRequirements: [
        "Product catalog",
        "Roast filter",
        "Stripe checkout",
      ],
      designRequirements: ["Sleek responsive layout"],
      constraintsAndExclusions: ["Native iOS app excluded", "Budget ₹4,50,000"],
      timeline: "6 weeks",
      responsibilities:
        "Client provides product photos and roast descriptions; Engineering implements checkout",
      contentOwnership: "Client owns all product photography and copy",
      acceptanceCriteria: "Checkout flow tested end-to-end before launch.",
      openDecisions: ["Exact launch date to be confirmed"],
    },
    editedBriefFields: ["objective", "timeline"],
    deliverables: [
      {
        id: "del-1",
        requirementId: "req-1",
        title: "Storefront web application",
        isCompleted: true,
        source: "ai",
        isEdited: false,
      },
      {
        id: "del-2",
        requirementId: "manual",
        title: "GST Invoice PDF Receipts",
        isCompleted: false,
        source: "manual",
        isEdited: true,
      },
    ],
    questions: [
      {
        id: "q-1",
        requirementId: "req-3",
        question: "What is your exact target launch date?",
        reason: "Required to lock sprint milestones.",
        priority: "HIGH",
        source: "ai",
        isEdited: false,
      },
      {
        id: "q-2",
        requirementId: "manual",
        question: "Who owns coffee photography assets?",
        reason: "Prevent catalog launch delay.",
        priority: "MEDIUM",
        source: "manual",
        isEdited: false,
      },
    ],
    exportedAtIso: "2026-12-17T08:00:00.000Z",
    ...overrides,
  };
}

describe("Phase 15.1 — Export Architecture & Normalization", () => {
  it("normalizes canonical ExportDocument cleanly with edited flags, source labels, and Phase 14 readiness", () => {
    const doc = buildExportDocument(makeBaseSnapshot());

    expect(doc.documentType).toBe("Project Brief");
    expect(doc.exportDateDisplay).toBe("Dec 17, 2026");
    expect(doc.projectObjectiveEdited).toBe(true);
    expect(doc.timelineAndBudget.timelineEdited).toBe(true);
    expect(doc.confirmedRequirements).toHaveLength(1);
    expect(doc.confirmedRequirements[0].sourceLabel).toBe("Original Request");
    expect(doc.unclearRequirements).toHaveLength(1);
    expect(doc.missingRequirements).toHaveLength(1);
    expect(doc.missingRequirements[0].sourceLabel).toBe("Client Follow-Up");
    expect(doc.deliverables[0]).toMatchObject({
      title: "Storefront web application",
      isCompleted: true,
      sourceLabel: "Original Request",
    });
    expect(doc.deliverables[1]).toMatchObject({
      title: "GST Invoice PDF Receipts",
      isCompleted: false,
      sourceLabel: "Manual Addition",
    });
    expect(doc.clientQuestions[0].priorityLabel).toBe("High");
    expect(doc.clientQuestions[1].sourceLabel).toBe("Manual Addition");
    expect(doc.readiness.score).toBeGreaterThanOrEqual(0);
    expect(doc.readiness.score).toBeLessThanOrEqual(100);
    expect(doc.readinessSummaryText).toContain("/100");
    expect(doc.disclaimers.length).toBeGreaterThanOrEqual(2);
  });

  it("moves conflicted confirmed requirements into disputedRequirements and separates active vs reviewed conflicts", () => {
    const snapshot = makeBaseSnapshot({
      contradictions: [
        {
          id: "c-open",
          dedupeKey: "timeline:launch-date",
          affectedRequirementId: "req-1",
          affectedSourceRequirementId: "req-1",
          category: "timeline",
          subtype: "deadline",
          title: "Launch Date Conflict",
          explanation:
            "Original message said January 10, follow-up said February 1.",
          impactSummary:
            "Contradictory target dates affect milestone scheduling.",
          severity: "high",
          severityReason: "Impacts sprint plan.",
          suggestedQuestion: "Confirm which launch date is binding.",
          detectionMethod: "hybrid",
          resolutionStatus: "open",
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
              sourceSequence: 1,
              sourceLabel: "Original Request",
              evidenceQuote: "Launch January 10",
              evidenceStart: 0,
              evidenceEnd: 17,
            },
            {
              role: "later",
              sourceType: "client_message",
              messageId: "msg-2",
              answerId: null,
              sourceSequence: 2,
              sourceLabel: "Follow-up #1",
              evidenceQuote: "Launch February 1",
              evidenceStart: 0,
              evidenceEnd: 17,
            },
          ],
        },
        {
          id: "c-resolved",
          dedupeKey: "payment:stripe-razorpay",
          affectedRequirementId: null,
          affectedSourceRequirementId: null,
          category: "budget",
          subtype: "budget",
          title: "Payment Provider Choice",
          explanation: "Stripe vs Razorpay discussion resolved by client.",
          impactSummary: "Stripe selected.",
          severity: "medium",
          severityReason: "Gateway SDK effort differs.",
          suggestedQuestion: "Confirm payment processor.",
          detectionMethod: "ai",
          resolutionStatus: "resolved",
          resolutionAction: "accept_revised",
          resolutionExplanation: "Stripe checkout confirmed for launch.",
          resolutionValue: null,
          resolvedAt: "2026-12-16T10:00:00.000Z",
          evidence: [
            {
              role: "earlier",
              sourceType: "client_message",
              messageId: "msg-1",
              answerId: null,
              sourceSequence: 1,
              sourceLabel: "Original Request",
              evidenceQuote: "Razorpay only",
              evidenceStart: 0,
              evidenceEnd: 13,
            },
            {
              role: "later",
              sourceType: "clarification_answer",
              messageId: null,
              answerId: "ans-1",
              sourceSequence: null,
              sourceLabel: "Approved Client Answer",
              evidenceQuote: "Stripe checkout",
              evidenceStart: null,
              evidenceEnd: null,
            },
          ],
        },
      ],
    });

    const doc = buildExportDocument(snapshot);

    expect(doc.confirmedRequirements).toHaveLength(0);
    expect(doc.disputedRequirements).toHaveLength(1);
    expect(doc.disputedRequirements[0].status).toBe("disputed");
    expect(doc.activeConflicts).toHaveLength(1);
    expect(doc.activeConflicts[0].subject).toBe("Launch Date Conflict");
    expect(doc.reviewedConflictDecisions).toHaveLength(1);
    expect(doc.reviewedConflictDecisions[0].actionLabel).toBe(
      "Applied Approved Client Answer"
    );
    expect(doc.timelineAndBudget.timelineHasConflict).toBe(true);
    expect(doc.isDraft).toBe(true);
  });

  it("detects brief-vs-exclusion contradiction and warns in discrepancyWarnings", () => {
    const doc = buildExportDocument(
      makeBaseSnapshot({
        brief: {
          ...makeBaseSnapshot().brief,
          functionalRequirements: ["Native iOS app"],
          constraintsAndExclusions: ["Native iOS app excluded"],
        },
      })
    );

    expect(
      doc.discrepancyWarnings.some((w) => w.toLowerCase().includes("ios"))
    ).toBe(true);
  });

  it("formats filenames safely across accents, Devanagari, punctuation, and missing titles", () => {
    expect(
      buildDocumentExportFilename(
        "Café & Chai — Order App! (Phase 1)",
        "pdf",
        "2026-12-17T08:00:00.000Z"
      )
    ).toBe("Reqwise_Cafe_Chai_Order_App_Phase_1_Project_Brief_2026-12-17.pdf");

    expect(
      buildDocumentExportFilename(
        "हिंदी पोर्टल",
        "md",
        "2026-12-17T08:00:00.000Z"
      )
    ).toBe("Reqwise_Untitled_Project_Project_Brief_2026-12-17.md");

    expect(buildExportBaseSlug("   ")).toBe("Untitled_Project");
  });

  it("sanitizes leaked secret tokens, clarification links, XSS, and unsafe markdown constructs", () => {
    const raw =
      "Check https://reqwise-analyser.vercel.app/clarify/secretToken1234567890 and AIzaSyDummyKey12345678901234567890123 and sb_secret_abcd123456789012";
    const sanitized = sanitizeExportText(raw);

    expect(sanitized).not.toContain("secretToken1234567890");
    expect(sanitized).not.toContain("AIzaSy");
    expect(sanitized).not.toContain("sb_secret_");
    expect(sanitized).toContain("[REDACTED]");

    const inlined = escapeMarkdownInline(
      "Click ![bad](javascript:alert(1)) <script>alert(1)</script>"
    );
    expect(inlined).not.toContain("<script>");
    expect(inlined).toContain("[blocked-url]");
    expect(
      escapeMarkdownInline("![bad](https://evil.test/x.png)")
    ).not.toContain("![bad]");
    expect(escapeMarkdownTableCell("# Heading | Col `code`\nNext line")).toBe(
      "\\# Heading \\| Col \\`code\\` / Next line"
    );
    expect(sanitizeMarkdownUrl("javascript:alert(1)")).toBe("[blocked-url]");
    expect(sanitizeMarkdownUrl("https://example.com/brief")).toBe(
      "https://example.com/brief"
    );
  });

  it("accepts strictly valid DocumentExportPayloadSchema payloads and rejects arbitrary extra fields", () => {
    const base = makeBaseSnapshot();
    const valid = {
      projectTitle: base.projectTitle,
      projectSummary: base.projectSummary,
      originalRequest: base.originalRequest,
      summaryCounts: { confirmed: 1, unclear: 1, missing: 1, total: 3 },
      requirements: base.requirements,
      brief: base.brief,
      editedBriefFields: base.editedBriefFields,
      deliverables: base.deliverables,
      questions: base.questions,
      messages: [],
      contradictions: [],
      approvedClarifications: [],
    };
    const parsed = DocumentExportPayloadSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
    expect(
      DocumentExportPayloadSchema.safeParse({
        ...valid,
        maliciousAdminFlag: true,
      }).success
    ).toBe(false);
  });
});

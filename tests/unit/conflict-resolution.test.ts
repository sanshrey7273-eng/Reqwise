import { describe, expect, it } from "vitest";
import {
  applyConflictResolutionToSession,
  buildConflictResolutionPreview,
  buildContextualConflictQuestion,
  doesResolutionContradictClarification,
  findApprovedClarificationsForConflict,
} from "@/lib/workspace/conflict-resolution";
import type { WorkspaceContradictionItem } from "@/types/contradiction";
import type { WorkspaceAnalysisSession } from "@/types/workspace";

const BASE_SESSION: WorkspaceAnalysisSession = {
  originalResult: {
    projectTitle: "Apparel Shop",
    projectSummary: "Initial summary",
    originalRequest:
      "Integrate Stripe payments and launch by 20 December 2026.",
    messages: [
      {
        id: "msg-1",
        sequenceNumber: 1,
        label: "Original Request",
        sourceType: "original_request",
        body: "Integrate Stripe payments and launch by 20 December 2026.",
      },
      {
        id: "msg-2",
        sequenceNumber: 2,
        label: "Follow-up Email",
        sourceType: "follow_up_email",
        body: "Do not include online payment functionality.",
      },
    ],
    requirements: [
      {
        id: "req-payments",
        category: "features",
        title: "Stripe payments",
        description: "Stripe integration",
        status: "confirmed",
        evidenceQuote: "Integrate Stripe payments",
        evidenceStart: 0,
        evidenceEnd: 25,
        verificationStatus: "verified",
        explanation: "Requested.",
      },
      {
        id: "req-date",
        category: "timeline",
        title: "Launch date",
        description: "20 Dec launch",
        status: "confirmed",
        evidenceQuote: "launch by 20 December 2026",
        evidenceStart: 30,
        evidenceEnd: 56,
        verificationStatus: "verified",
        explanation: "Requested.",
      },
    ],
    brief: {
      projectOverview: "Custom store brief edited by user.",
      objective: "Sell apparel online.",
      confirmedScope: ["Stripe payments", "Launch by 20 December 2026"],
      functionalRequirements: ["Stripe payments"],
      designRequirements: ["To be confirmed"],
      constraintsAndExclusions: [],
      timeline: "20 December 2026",
      responsibilities: "To be confirmed",
      contentOwnership: "To be confirmed",
      acceptanceCriteria: "To be confirmed",
      openDecisions: ["Confirm online payments inclusion vs exclusion"],
    },
    deliverables: [
      {
        id: "del-pay",
        requirementId: "req-payments",
        title: "Stripe payments setup",
        isCompleted: false,
      },
      {
        id: "del-completed",
        requirementId: "req-date",
        title: "Completed kickoff checklist",
        isCompleted: true,
      },
    ],
    clarificationQuestions: [
      {
        id: "q-pay",
        requirementId: "req-payments",
        question: "Should online payments be included or excluded?",
        priority: "HIGH",
        reason: "Conflicting instruction.",
      },
    ],
    analysisWarnings: [],
    summaryCounts: { confirmed: 2, unclear: 0, missing: 0, total: 2 },
    conflictDetectionStatus: "complete",
    contradictions: [
      {
        id: "c-payments",
        dedupeKey: "c-payments",
        affectedSourceRequirementId: "req-payments",
        category: "project_scope",
        subtype: "inclusion_exclusion",
        title: "Conflicting online payments scope",
        explanation: "Stripe requested then excluded.",
        impactSummary: "Checkout build.",
        severity: "high",
        severityReason: "Core scope.",
        suggestedQuestion:
          "Should the website include Stripe payment processing, or should online payments be excluded?",
        detectionMethod: "rule",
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
            relevantSourceRequirementId: "req-payments",
            sourceSequence: 1,
            sourceLabel: "Original Request",
            evidenceQuote: "Integrate Stripe payments",
            evidenceStart: 0,
            evidenceEnd: 25,
          },
          {
            role: "later",
            sourceType: "client_message",
            messageId: "msg-2",
            answerId: null,
            relevantSourceRequirementId: "req-payments",
            sourceSequence: 2,
            sourceLabel: "Follow-up Email",
            evidenceQuote: "Do not include online payment functionality",
            evidenceStart: 0,
            evidenceEnd: 43,
          },
        ],
      },
    ],
  },
  briefState: {
    draft: {
      projectOverview: "Custom store brief edited by user.",
      objective: "Sell apparel online.",
      confirmedScope: ["Stripe payments", "Launch by 20 December 2026"],
      functionalRequirements: ["Stripe payments"],
      designRequirements: ["To be confirmed"],
      constraintsAndExclusions: [],
      timeline: "20 December 2026",
      responsibilities: "To be confirmed",
      contentOwnership: "To be confirmed",
      acceptanceCriteria: "To be confirmed",
      openDecisions: ["Confirm online payments inclusion vs exclusion"],
    },
    editedFields: ["projectOverview"],
  },
  deliverables: [
    {
      id: "del-pay",
      requirementId: "req-payments",
      title: "Stripe payments setup",
      isCompleted: false,
      source: "ai",
      isEdited: false,
    },
    {
      id: "del-completed",
      requirementId: "req-date",
      title: "Completed kickoff checklist",
      isCompleted: true,
      source: "manual",
      isEdited: true,
    },
  ],
  questions: [
    {
      id: "q-pay",
      requirementId: "req-payments",
      question: "Should online payments be included or excluded?",
      priority: "HIGH",
      reason: "Conflicting instruction.",
      source: "ai",
      isEdited: false,
    },
  ],
};

describe("Phase 13.4 Human Conflict Resolution Workflow", () => {
  const conflict: WorkspaceContradictionItem =
    BASE_SESSION.originalResult.contradictions![0]!;

  it("handles accepting updated exclusion (Statement B), removing AI payment deliverable while keeping unrelated edits and completed deliverables", () => {
    const preview = buildConflictResolutionPreview({
      conflict,
      action: "accept_later",
      resolutionExplanation: "Client confirmed catalog-only site.",
      session: BASE_SESSION,
    });

    expect(preview.proposedIsExclusion).toBe(true);
    expect(preview.deliverableChanges.some((d) => d.action === "remove")).toBe(true);
    expect(preview.briefChanges.some((b) => b.field === "constraintsAndExclusions")).toBe(
      true
    );

    const updated = applyConflictResolutionToSession(BASE_SESSION, preview);
    expect(updated.originalResult.originalRequest).toBe(
      BASE_SESSION.originalResult.originalRequest
    );
    expect(updated.briefState.draft.projectOverview).toBe(
      "Custom store brief edited by user."
    );
    expect(
      updated.deliverables.some(
        (d) => d.id === "del-completed" && d.isCompleted === true
      )
    ).toBe(true);
    expect(updated.deliverables.some((d) => d.id === "del-pay")).toBe(false);
    expect(updated.originalResult.contradictions?.[0]?.resolutionStatus).toBe(
      "resolved"
    );
  });

  it("marks custom engineer resolutions distinctly as human_edit provenance without fabricating client quotes", () => {
    const preview = buildConflictResolutionPreview({
      conflict,
      action: "manual_clarified",
      customRequirementText: "Allow invoice checkout now and add Stripe in Phase 2.",
      session: BASE_SESSION,
    });

    expect(preview.proposedIsHumanProvided).toBe(true);
    const updatedReq = preview.nextRequirements.find(
      (r) => r.id === "req-payments"
    );
    expect(updatedReq?.provenanceType).toBe("human_edit");
    expect(updatedReq?.evidenceStart).toBeNull();
    expect(updatedReq?.evidenceEnd).toBeNull();
  });

  it("supports dismissal without modifying requirements or deliverables and builds contextual client questions", () => {
    const dismissPreview = buildConflictResolutionPreview({
      conflict,
      action: "dismiss_false_positive",
      resolutionExplanation: "Draft note was out of date.",
      session: BASE_SESSION,
    });
    expect(dismissPreview.targetStatus).toBe("dismissed");
    expect(dismissPreview.briefChanges).toHaveLength(0);
    expect(dismissPreview.nextRequirements).toEqual(
      BASE_SESSION.originalResult.requirements
    );

    const contextualQ = buildContextualConflictQuestion(conflict);
    expect(contextualQ.priority).toBe("HIGH");
    expect(contextualQ.question).toContain("Stripe");
  });

  it("surfaces approved client clarification answers, warns on contradicting choices, and applies accept_revised without retyping", () => {
    const answerUuid = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const sessionWithClarification: WorkspaceAnalysisSession = {
      ...BASE_SESSION,
      questions: [
        {
          id: "q-linked-login",
          stableQuestionId: "q-linked-login",
          requirementId: "req-payments",
          question: "Should online payments be included or excluded?",
          priority: "HIGH",
          reason: "Conflict resolution",
          source: "manual",
          isEdited: true,
        },
      ],
      approvedClarifications: [
        {
          answerId: answerUuid,
          stableQuestionId: "q-linked-login",
          targetSourceRequirementId: "req-payments",
          questionText: "Should online payments be included or excluded?",
          answerText: "Exclude online payment processing for MVP catalog.",
        },
      ],
      originalResult: {
        ...BASE_SESSION.originalResult,
        contradictions: [
          {
            ...conflict,
            linkedQuestionId: "q-linked-login",
          },
        ],
      },
    };

    const linkedConflict = sessionWithClarification.originalResult.contradictions![0]!;
    const matches = findApprovedClarificationsForConflict(
      linkedConflict,
      sessionWithClarification
    );
    expect(matches).toHaveLength(1);
    expect(matches[0]?.answerText).toContain("Exclude online payment processing");

    // Choosing Statement A ("Integrate Stripe payments") contradicts the approved client exclusion answer
    const warning = doesResolutionContradictClarification(
      "Integrate Stripe payments",
      matches[0]!.answerText,
      linkedConflict
    );
    expect(warning).toBeTruthy();

    // Choosing accept_revised applies the approved client answer verbatim without retyping
    // and cleanly removes the resolved linked Ask-Client question
    const preview = buildConflictResolutionPreview({
      conflict: linkedConflict,
      action: "accept_revised",
      session: sessionWithClarification,
    });
    expect(preview.proposedFinalRequirementText).toBe(
      "Exclude online payment processing for MVP catalog."
    );
    expect(preview.proposedIsExclusion).toBe(true);
    expect(preview.questionChanges.some((q) => q.action === "remove")).toBe(true);
    expect(
      preview.nextQuestions.some((q) => q.id === "q-linked-login")
    ).toBe(false);
    const updatedReq = preview.nextRequirements.find(
      (r) => r.id === "req-payments"
    );
    expect(updatedReq?.provenanceType).toBe("clarification_answer");
    expect(updatedReq?.sourceAnswerId).toBe(answerUuid);
  });
});

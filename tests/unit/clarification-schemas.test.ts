import { describe, expect, it } from "vitest";
import { RequirementSchema } from "@/lib/validation/analysis-schema";
import {
  ClarificationAnswerSubmissionItemSchema,
  CreateClarificationSessionInputSchema,
  RequirementChangeProposalInputSchema,
  TokenHashSchema,
} from "@/lib/validation/clarification-schema";
import { WorkspaceQuestionInputSchema } from "@/lib/validation/project-schema";

const SAMPLE_UUID_1 = "11111111-1111-4111-8111-111111111111";
const SAMPLE_UUID_2 = "22222222-2222-4222-8222-222222222222";
const SAMPLE_UUID_3 = "33333333-3333-4333-8333-333333333333";
const VALID_HASH = "a".repeat(64);

describe("Phase 11.1 Clarification Schemas & Provenance Compatibility", () => {
  it("keeps Round 2 original_request requirements without provenanceType valid", () => {
    const parsed = RequirementSchema.safeParse({
      id: "req-001",
      category: "features",
      title: "User login",
      description: "Customers can log into accounts.",
      status: "confirmed",
      evidenceQuote: "with login",
      evidenceStart: 42,
      evidenceEnd: 52,
      verificationStatus: "verified",
      explanation: "Explicitly mentioned in request.",
    });

    expect(parsed.success).toBe(true);
  });

  it("validates answer-derived requirements with null original-request offsets", () => {
    const parsed = RequirementSchema.safeParse({
      id: "req-002",
      category: "timeline",
      title: "Target launch in 6 weeks",
      description: "Client confirmed launch in six weeks.",
      status: "confirmed",
      evidenceQuote: "We need to go live in 6 weeks.",
      evidenceStart: null,
      evidenceEnd: null,
      verificationStatus: "verified",
      explanation: "Clarified via client answer.",
      provenanceType: "clarification_answer",
      sourceAnswerId: SAMPLE_UUID_1,
      approvedAt: "2026-12-16T00:00:00.000Z",
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects answer-derived requirements with invented original_request character offsets", () => {
    const parsed = RequirementSchema.safeParse({
      id: "req-002",
      category: "timeline",
      title: "Target launch in 6 weeks",
      description: "Client confirmed launch in six weeks.",
      status: "confirmed",
      evidenceQuote: "We need to go live in 6 weeks.",
      evidenceStart: 10,
      evidenceEnd: 30,
      verificationStatus: "verified",
      explanation: "Clarified via client answer.",
      provenanceType: "clarification_answer",
      sourceAnswerId: SAMPLE_UUID_1,
    });

    expect(parsed.success).toBe(false);
  });

  it("rejects answer-derived requirements missing sourceAnswerId or staying missing", () => {
    const noAnswerId = RequirementSchema.safeParse({
      id: "req-003",
      category: "budget",
      title: "Budget limit",
      description: "Budget is fixed.",
      status: "confirmed",
      evidenceQuote: "Fixed $5,000 budget",
      evidenceStart: null,
      evidenceEnd: null,
      verificationStatus: "verified",
      explanation: "Provided via answer.",
      provenanceType: "clarification_answer",
      sourceAnswerId: null,
    });
    expect(noAnswerId.success).toBe(false);

    const stillMissing = RequirementSchema.safeParse({
      id: "req-003",
      category: "budget",
      title: "Budget limit",
      description: "Budget is missing.",
      status: "missing",
      evidenceQuote: "Fixed $5,000 budget",
      evidenceStart: null,
      evidenceEnd: null,
      verificationStatus: "verified",
      explanation: "Provided via answer.",
      provenanceType: "clarification_answer",
      sourceAnswerId: SAMPLE_UUID_1,
    });
    expect(stillMissing.success).toBe(false);
  });

  it("validates 64-character lowercase SHA-256 token hashes and session creation input", () => {
    expect(TokenHashSchema.safeParse(VALID_HASH).success).toBe(true);
    expect(TokenHashSchema.safeParse("raw-plaintext-token").success).toBe(false);
    expect(TokenHashSchema.safeParse("A".repeat(64)).success).toBe(false);

    const session = CreateClarificationSessionInputSchema.safeParse({
      projectId: SAMPLE_UUID_1,
      tokenHash: VALID_HASH,
      expiresAt: "2026-12-30T12:00:00.000Z",
      clientLabel: "Coffee Roastery Founder",
      questions: [
        {
          stableQuestionId: "q-001",
          targetSourceRequirementId: "req-002",
          questionText: "What shipping regions must be supported at launch?",
          priority: "HIGH",
          reason: "Shipping zones affect checkout tax and carrier integrations.",
          isRequired: true,
        },
      ],
    });

    expect(session.success).toBe(true);
  });

  it("enforces status-specific text validation on clarification answers", () => {
    expect(
      ClarificationAnswerSubmissionItemSchema.safeParse({
        sessionQuestionId: SAMPLE_UUID_1,
        answerStatus: "answered",
        answerText: "   ",
      }).success
    ).toBe(false);

    expect(
      ClarificationAnswerSubmissionItemSchema.safeParse({
        sessionQuestionId: SAMPLE_UUID_1,
        answerStatus: "answered",
        answerText: "Domestic US shipping only.",
      }).success
    ).toBe(true);

    expect(
      ClarificationAnswerSubmissionItemSchema.safeParse({
        sessionQuestionId: SAMPLE_UUID_1,
        answerStatus: "needs_discussion",
        answerText: null,
      }).success
    ).toBe(true);

    expect(
      ClarificationAnswerSubmissionItemSchema.safeParse({
        sessionQuestionId: SAMPLE_UUID_1,
        answerStatus: "not_applicable",
        answerText: "No offline mode needed.",
      }).success
    ).toBe(true);
  });

  it("enforces proposal structure for requirement vs brief_field targets", () => {
    const validReqProposal = RequirementChangeProposalInputSchema.safeParse({
      sourceAnswerId: SAMPLE_UUID_1,
      targetType: "requirement",
      targetIdentifier: "req-002",
      previousValue: { status: "missing" },
      proposedValue: { status: "confirmed", title: "US domestic shipping" },
      proposedStatus: "confirmed",
      evidenceProvenance: {
        provenanceType: "clarification_answer",
        sourceAnswerId: SAMPLE_UUID_1,
        sessionId: SAMPLE_UUID_2,
        sessionQuestionId: SAMPLE_UUID_3,
        evidenceQuote: "Domestic US shipping only.",
      },
      explanation: "Client explicitly confirmed shipping geography.",
      baseScopeRevision: 1,
    });
    expect(validReqProposal.success).toBe(true);

    const invalidBriefStatus = RequirementChangeProposalInputSchema.safeParse({
      sourceAnswerId: SAMPLE_UUID_1,
      targetType: "brief_field",
      targetIdentifier: "timeline",
      previousValue: { value: "To be confirmed" },
      proposedValue: { value: "Launch in 6 weeks" },
      proposedStatus: "confirmed",
      evidenceProvenance: {
        provenanceType: "clarification_answer",
        sourceAnswerId: SAMPLE_UUID_1,
        sessionId: SAMPLE_UUID_2,
        evidenceQuote: "Launch in 6 weeks",
      },
      explanation: "Client specified launch timeline.",
    });
    expect(invalidBriefStatus.success).toBe(false);
  });

  it("preserves Round 2 WorkspaceQuestion compatibility alongside optional stableQuestionId", () => {
    expect(
      WorkspaceQuestionInputSchema.safeParse({
        id: "q-001",
        requirementId: "req-001",
        question: "Which payment currencies must be supported?",
        priority: "HIGH",
        reason: "Needed for Stripe configuration.",
        source: "ai",
        isEdited: false,
      }).success
    ).toBe(true);

    expect(
      WorkspaceQuestionInputSchema.safeParse({
        id: "q-001",
        stableQuestionId: "q-001",
        requirementId: "req-001",
        question: "Which payment currencies must be supported?",
        priority: "HIGH",
        reason: "Needed for Stripe configuration.",
        source: "ai",
        isEdited: true,
      }).success
    ).toBe(true);
  });
});

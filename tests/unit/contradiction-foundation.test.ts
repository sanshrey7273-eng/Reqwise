import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import type { SupabaseClient } from "@supabase/supabase-js";
import { buildVerifiedProjectSummary } from "@/lib/formatters/brief-generator";
import { listProjectContradictions } from "@/lib/supabase/contradictions";
import {
  canTransitionContradictionStatus,
  ContradictionCategorySchema,
  ContradictionResolutionStatusSchema,
  ContradictionSeveritySchema,
  ResolveContradictionRequestSchema,
  StageRequirementContradictionsBatchSchema,
  validateContradictionEvidenceAgainstMessages,
} from "@/lib/validation/contradiction-schema";
import type { Requirement } from "@/types/analysis";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const CONTRA_ID = "22222222-2222-4222-8222-222222222222";
const MSG_1_ID = "33333333-3333-4333-8333-333333333333";
const MSG_2_ID = "44444444-4444-4444-8444-444444444444";
const ANSWER_ID = "55555555-5555-4555-8555-555555555555";
const OTHER_MSG_ID = "66666666-6666-4666-8666-666666666666";

describe("Phase 13.1 Contradiction Foundation & Summary Sync", () => {
  it("validates all supported contradiction categories, severities, and lifecycle statuses", () => {
    for (const cat of [
      "timeline",
      "budget",
      "project_scope",
      "functional_requirements",
      "technical_requirements",
      "deliverables",
      "content_ownership",
      "acceptance_criteria",
      "other",
    ]) {
      expect(ContradictionCategorySchema.safeParse(cat).success).toBe(true);
    }
    expect(ContradictionCategorySchema.safeParse("unsupported").success).toBe(false);

    for (const sev of ["critical", "high", "medium", "low"]) {
      expect(ContradictionSeveritySchema.safeParse(sev).success).toBe(true);
    }
    expect(ContradictionSeveritySchema.safeParse("blocker").success).toBe(false);

    for (const status of ["open", "resolved", "dismissed", "superseded"]) {
      expect(ContradictionResolutionStatusSchema.safeParse(status).success).toBe(true);
    }
    expect(ContradictionResolutionStatusSchema.safeParse("reopened").success).toBe(false);
  });

  it("enforces resolution status/action compatibility and rejects invalid lifecycle transitions", () => {
    expect(
      ResolveContradictionRequestSchema.safeParse({
        contradictionId: CONTRA_ID,
        expectedScopeRevision: 2,
        resolutionStatus: "resolved",
        resolutionAction: "accept_later",
        resolutionExplanation: "Client confirmed July target replaces March target.",
      }).success
    ).toBe(true);

    expect(
      ResolveContradictionRequestSchema.safeParse({
        contradictionId: CONTRA_ID,
        expectedScopeRevision: 2,
        resolutionStatus: "dismissed",
        resolutionAction: "accept_earlier",
      }).success
    ).toBe(false);

    expect(
      ResolveContradictionRequestSchema.safeParse({
        contradictionId: CONTRA_ID,
        expectedScopeRevision: 2,
        resolutionStatus: "resolved",
        resolutionAction: "dismiss_false_positive",
      }).success
    ).toBe(false);

    expect(canTransitionContradictionStatus("open", "resolved")).toBe(true);
    expect(canTransitionContradictionStatus("open", "dismissed")).toBe(true);
    expect(canTransitionContradictionStatus("open", "superseded")).toBe(true);
    expect(canTransitionContradictionStatus("resolved", "open")).toBe(false);
    expect(canTransitionContradictionStatus("dismissed", "resolved")).toBe(false);
    expect(canTransitionContradictionStatus("superseded", "open")).toBe(false);
  });

  it("rejects duplicate contradiction dedupeKeys and enforces UTF-16 message & answer evidence integrity", () => {
    const msg1Body = "🍰 Launch target is March 1 2027 cleanly.";
    const msg2Body = "Move launch to July 15 2027 instead.";
    const quote1 = "March 1 2027 cleanly";
    const start1 = msg1Body.indexOf(quote1);
    const end1 = start1 + quote1.length;
    const quote2 = "July 15 2027";
    const start2 = msg2Body.indexOf(quote2);
    const end2 = start2 + quote2.length;

    const validBatch = StageRequirementContradictionsBatchSchema.safeParse({
      projectId: PROJECT_ID,
      expectedScopeRevision: 1,
      contradictions: [
        {
          dedupeKey: "timeline:msg1-vs-msg2",
          affectedSourceRequirementId: "req-timeline",
          category: "timeline",
          title: "Launch date shifted from March to July",
          explanation: "Message 1 specifies March 1 2027 while Message 2 specifies July 15 2027.",
          severity: "high",
          detectionMethod: "hybrid",
          evidence: [
            {
              role: "earlier",
              sourceType: "client_message",
              messageId: MSG_1_ID,
              sourceSequence: 1,
              sourceLabel: "Original Request",
              evidenceQuote: quote1,
              evidenceStart: start1,
              evidenceEnd: end1,
            },
            {
              role: "later",
              sourceType: "client_message",
              messageId: MSG_2_ID,
              sourceSequence: 2,
              sourceLabel: "Follow-up Email",
              evidenceQuote: quote2,
              evidenceStart: start2,
              evidenceEnd: end2,
            },
            {
              role: "supporting",
              sourceType: "clarification_answer",
              answerId: ANSWER_ID,
              sourceLabel: "Client Answer",
              evidenceQuote: "We prefer July after spring campaign.",
            },
          ],
        },
      ],
    });
    expect(validBatch.success).toBe(true);
    if (validBatch.success) {
      const check = validateContradictionEvidenceAgainstMessages(
        validBatch.data.contradictions,
        [
          { id: MSG_1_ID, sequenceNumber: 1, body: msg1Body },
          { id: MSG_2_ID, sequenceNumber: 2, body: msg2Body },
        ]
      );
      expect(check.valid).toBe(true);

      // Cross-project or unknown message reference fails cleanly
      const unknownCheck = validateContradictionEvidenceAgainstMessages(
        [
          {
            ...validBatch.data.contradictions[0]!,
            evidence: [
              {
                ...validBatch.data.contradictions[0]!.evidence[0]!,
                messageId: OTHER_MSG_ID,
              },
              validBatch.data.contradictions[0]!.evidence[1]!,
            ],
          },
        ],
        [
          { id: MSG_1_ID, sequenceNumber: 1, body: msg1Body },
          { id: MSG_2_ID, sequenceNumber: 2, body: msg2Body },
        ]
      );
      expect(unknownCheck.valid).toBe(false);
    }

    // Reject duplicate dedupeKey in batch
    const duplicateBatch = StageRequirementContradictionsBatchSchema.safeParse({
      projectId: PROJECT_ID,
      expectedScopeRevision: 1,
      contradictions: [
        {
          dedupeKey: "same-key",
          category: "budget",
          title: "Budget 1",
          explanation: "Budget mismatch",
          severity: "critical",
          detectionMethod: "rule",
          evidence: [
            {
              role: "earlier",
              sourceType: "client_message",
              messageId: MSG_1_ID,
              sourceSequence: 1,
              sourceLabel: "Msg 1",
              evidenceQuote: quote1,
              evidenceStart: start1,
              evidenceEnd: end1,
            },
            {
              role: "later",
              sourceType: "client_message",
              messageId: MSG_2_ID,
              sourceSequence: 2,
              sourceLabel: "Msg 2",
              evidenceQuote: quote2,
              evidenceStart: start2,
              evidenceEnd: end2,
            },
          ],
        },
        {
          dedupeKey: "same-key",
          category: "budget",
          title: "Budget 2 duplicate",
          explanation: "Duplicate",
          severity: "critical",
          detectionMethod: "rule",
          evidence: [
            {
              role: "earlier",
              sourceType: "client_message",
              messageId: MSG_1_ID,
              sourceSequence: 1,
              sourceLabel: "Msg 1",
              evidenceQuote: quote1,
              evidenceStart: start1,
              evidenceEnd: end1,
            },
            {
              role: "later",
              sourceType: "client_message",
              messageId: MSG_2_ID,
              sourceSequence: 2,
              sourceLabel: "Msg 2",
              evidenceQuote: quote2,
              evidenceStart: start2,
              evidenceEnd: end2,
            },
          ],
        },
      ],
    });
    expect(duplicateBatch.success).toBe(false);

    // Reject clarification answer evidence with invented message offsets
    const badAnswerEvidence = StageRequirementContradictionsBatchSchema.safeParse({
      projectId: PROJECT_ID,
      expectedScopeRevision: 1,
      contradictions: [
        {
          dedupeKey: "ans-offset-bad",
          category: "timeline",
          title: "Invalid answer offsets",
          explanation: "Answer evidence should not carry message offsets.",
          severity: "low",
          detectionMethod: "ai",
          evidence: [
            {
              role: "earlier",
              sourceType: "client_message",
              messageId: MSG_1_ID,
              sourceSequence: 1,
              sourceLabel: "Msg 1",
              evidenceQuote: quote1,
              evidenceStart: start1,
              evidenceEnd: end1,
            },
            {
              role: "later",
              sourceType: "clarification_answer",
              answerId: ANSWER_ID,
              sourceLabel: "Answer",
              evidenceQuote: "Next week",
              evidenceStart: 0,
              evidenceEnd: 9,
            },
          ],
        },
      ],
    });
    expect(badAnswerEvidence.success).toBe(false);
  });

  it("handles legacy Round 2 / Phase 11 projects gracefully with zero contradictions and syncs summary counts cleanly", async () => {
    const emptyOrderMock = vi.fn().mockResolvedValue({ data: [], error: null });
    const emptyEqMock = vi.fn(() => ({ order: emptyOrderMock }));
    const emptySelectMock = vi.fn(() => ({ eq: emptyEqMock }));
    const mockSupabase = {
      from: vi.fn(() => ({ select: emptySelectMock })),
    } as unknown as SupabaseClient;

    const legacyList = await listProjectContradictions(mockSupabase, PROJECT_ID);
    expect(legacyList).toEqual([]);

    // Also gracefully returns [] if table is absent in an older pre-migration mock
    const missingTableOrderMock = vi
      .fn()
      .mockResolvedValue({ data: null, error: { code: "42P01", message: "missing" } });
    const missingTableSupabase = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({ eq: vi.fn(() => ({ order: missingTableOrderMock })) })),
      })),
    } as unknown as SupabaseClient;
    expect(await listProjectContradictions(missingTableSupabase, PROJECT_ID)).toEqual([]);

    // Verify summary count synchronization helper rebuilds text matching updated requirements
    const updatedRequirements: Requirement[] = [
      {
        id: "req-1",
        category: "features",
        title: "Stripe Checkout",
        description: "Checkout",
        status: "confirmed",
        evidenceQuote: "Stripe",
        evidenceStart: 0,
        evidenceEnd: 6,
        verificationStatus: "verified",
        explanation: "Confirmed",
      },
      {
        id: "req-2",
        category: "timeline",
        title: "March 2027 Launch",
        description: "Timeline clarified",
        status: "confirmed",
        evidenceQuote: "March 2027",
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "verified",
        explanation: "Clarified",
        provenanceType: "clarification_answer",
        sourceAnswerId: ANSWER_ID,
      },
    ];
    const summary = buildVerifiedProjectSummary("Coffee Shop", updatedRequirements);
    expect(summary).toContain("2 confirmed");
    expect(summary).toContain("0 unclear");
    expect(summary).toContain("0 missing");
  });
});

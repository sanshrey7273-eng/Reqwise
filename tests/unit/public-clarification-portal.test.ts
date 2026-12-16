import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import { generateClarificationToken } from "@/lib/security/clarification-tokens";
import {
  buildPublicClarifyReadRateLimitRules,
  enforceRateLimitRules,
  type RateLimitStore,
} from "@/lib/security/rate-limiter";
import { lookupPublicClarificationSession } from "@/lib/supabase/public-clarifications";
import {
  MAX_CLARIFICATION_ANSWER_CHARS,
  toPublicClarificationQuestionnaireDto,
  validatePublicClarificationDraft,
} from "@/lib/validation/clarification-schema";

const Q_UUID_1 = "11111111-1111-4111-8111-111111111111";
const Q_UUID_2 = "22222222-2222-4222-8222-222222222222";
const SESS_UUID = "33333333-3333-4333-8333-333333333333";
const PROJ_UUID = "44444444-4444-4444-8444-444444444444";

function createMockSupabaseLookupClient(config: {
  sessionRow: Record<string, unknown> | null;
  projectRow?: { title: string } | null;
  questionRows?: Array<Record<string, unknown>>;
  sessionError?: boolean;
}): SupabaseClient {
  return {
    from(table: string) {
      if (table === "clarification_sessions") {
        return {
          select() {
            return {
              eq() {
                return {
                  async maybeSingle() {
                    if (config.sessionError) {
                      return { data: null, error: { message: "db error" } };
                    }
                    return { data: config.sessionRow, error: null };
                  },
                };
              },
            };
          },
        };
      }
      if (table === "projects") {
        return {
          select() {
            return {
              eq() {
                return {
                  async maybeSingle() {
                    return { data: config.projectRow ?? null, error: null };
                  },
                };
              },
            };
          },
        };
      }
      if (table === "clarification_session_questions") {
        return {
          select() {
            return {
              eq() {
                return {
                  eq() {
                    return {
                      async order() {
                        return { data: config.questionRows ?? [], error: null };
                      },
                    };
                  },
                };
              },
            };
          },
        };
      }
      throw new Error(`Unexpected table query: ${table}`);
    },
  } as unknown as SupabaseClient;
}

describe("Phase 11.3 Public Clarification Retrieval & DTO Validation", () => {
  it("returns consistent generic 404 for malformed and unknown tokens", async () => {
    const mockClient = createMockSupabaseLookupClient({ sessionRow: null });
    const malformed = await lookupPublicClarificationSession("bad-token", {
      client: mockClient,
    });
    const unknown = await lookupPublicClarificationSession(
      generateClarificationToken(),
      { client: mockClient }
    );

    expect(malformed.httpStatus).toBe(404);
    expect(unknown.httpStatus).toBe(404);
    expect(malformed.body).toEqual(unknown.body);
    if (malformed.body.status !== "active") {
      expect(malformed.body.code).toBe("INVALID_CLARIFICATION_LINK");
    }
  });

  it("returns active allowlisted questionnaire in sort order without leaking internal fields", async () => {
    const token = generateClarificationToken();
    const client = createMockSupabaseLookupClient({
      sessionRow: {
        id: SESS_UUID,
        project_id: PROJ_UUID,
        status: "active",
        client_label: "Founder Coffee Co",
        expires_at: "2026-12-25T00:00:00.000Z",
        token_hash: "secret-hash",
      },
      projectRow: { title: "Specialty Coffee Store" },
      questionRows: [
        {
          id: Q_UUID_2,
          question_text: "Second question?",
          priority: "MEDIUM",
          is_required: false,
          sort_order: 1,
          reason: "Internal hidden reasoning",
          target_source_requirement_id: "req-2",
        },
        {
          id: Q_UUID_1,
          question_text: "First question?",
          priority: "HIGH",
          is_required: true,
          sort_order: 0,
          reason: "Internal hidden reasoning",
          target_source_requirement_id: "req-1",
        },
      ],
    });

    const result = await lookupPublicClarificationSession(token, {
      nowMs: Date.parse("2026-12-20T00:00:00.000Z"),
      client,
    });

    expect(result.httpStatus).toBe(200);
    expect(result.body).toMatchObject({
      status: "active",
      questionnaireReady: true,
      submissionReady: true,
      projectTitle: "Specialty Coffee Store",
      clientLabel: "Founder Coffee Co",
    });

    if (result.body.status === "active") {
      expect(result.body.questions.map((q) => q.id)).toEqual([Q_UUID_1, Q_UUID_2]);
      expect(Object.keys(result.body.questions[0])).toEqual([
        "id",
        "questionText",
        "priority",
        "isRequired",
        "sortOrder",
      ]);
      const serialized = JSON.stringify(result.body);
      expect(serialized).not.toContain(PROJ_UUID);
      expect(serialized).not.toContain(SESS_UUID);
      expect(serialized).not.toContain("Internal hidden reasoning");
      expect(serialized).not.toContain("secret-hash");
    }

    const dto = toPublicClarificationQuestionnaireDto({
      projectTitle: "Test",
      clientLabel: null,
      expiresAt: "2026-12-25T00:00:00.000Z",
      questions: [
        {
          id: Q_UUID_1,
          question_text: "Ordered Q?",
          priority: "LOW",
          is_required: true,
          sort_order: 3,
        },
      ],
    });
    expect(dto.submissionReady).toBe(true);
    expect(dto.questions).toHaveLength(1);
  });

  it("handles expired, revoked, submitted, and failing DB states without leaking private project data", async () => {
    const token = generateClarificationToken();
    const nowMs = Date.parse("2026-12-20T00:00:00.000Z");

    const expired = await lookupPublicClarificationSession(token, {
      nowMs,
      client: createMockSupabaseLookupClient({
        sessionRow: {
          id: SESS_UUID,
          project_id: PROJ_UUID,
          status: "active",
          client_label: "Private Client",
          expires_at: "2026-12-19T23:59:59.000Z",
        },
      }),
    });
    expect(expired.httpStatus).toBe(410);
    if (expired.body.status !== "active") {
      expect(expired.body.code).toBe("SESSION_EXPIRED");
    }
    expect("projectTitle" in expired.body).toBe(false);
    expect("questions" in expired.body).toBe(false);

    const revoked = await lookupPublicClarificationSession(token, {
      nowMs,
      client: createMockSupabaseLookupClient({
        sessionRow: {
          id: SESS_UUID,
          project_id: PROJ_UUID,
          status: "revoked",
          client_label: "Private Client",
          expires_at: "2026-12-25T00:00:00.000Z",
        },
      }),
    });
    expect(revoked.httpStatus).toBe(410);
    if (revoked.body.status !== "active") {
      expect(revoked.body.code).toBe("SESSION_REVOKED");
    }

    const submitted = await lookupPublicClarificationSession(token, {
      nowMs,
      client: createMockSupabaseLookupClient({
        sessionRow: {
          id: SESS_UUID,
          project_id: PROJ_UUID,
          status: "submitted",
          client_label: "Private Client",
          expires_at: "2026-12-25T00:00:00.000Z",
        },
      }),
    });
    expect(submitted.httpStatus).toBe(409);
    if (submitted.body.status !== "active") {
      expect(submitted.body.code).toBe("SESSION_ALREADY_SUBMITTED");
    }

    const dbFail = await lookupPublicClarificationSession(token, {
      nowMs,
      client: createMockSupabaseLookupClient({
        sessionRow: null,
        sessionError: true,
      }),
    });
    expect(dbFail.httpStatus).toBe(503);
    if (dbFail.body.status !== "active") {
      expect(dbFail.body.code).toBe("SERVICE_UNAVAILABLE");
    }
  });

  it("validates required/optional answers, statuses, 2000-char limit, duplicates, and progress", () => {
    const questions = [
      { id: Q_UUID_1, isRequired: true, sortOrder: 0 },
      { id: Q_UUID_2, isRequired: false, sortOrder: 1 },
    ];

    // Empty required fails, optional untouched allowed
    const missingRequired = validatePublicClarificationDraft(questions, {
      [Q_UUID_1]: { answerStatus: "answered", answerText: "   " },
    });
    expect(missingRequired.valid).toBe(false);
    expect(missingRequired.errorsByQuestionId[Q_UUID_1]).toBeDefined();
    expect(missingRequired.errorsByQuestionId[Q_UUID_2]).toBeUndefined();
    expect(missingRequired.progress).toEqual({
      totalCount: 2,
      requiredCount: 1,
      addressedCount: 0,
      addressedRequiredCount: 0,
    });

    // Exceeding 2000 chars rejected
    const tooLong = validatePublicClarificationDraft(questions, {
      [Q_UUID_1]: {
        answerStatus: "answered",
        answerText: "a".repeat(MAX_CLARIFICATION_ANSWER_CHARS + 1),
      },
    });
    expect(tooLong.valid).toBe(false);
    expect(tooLong.errorsByQuestionId[Q_UUID_1]).toContain("2,000");

    // Exact 2000 chars + needs_discussion / not_applicable allowed while preserving wording
    const verbatim = "  Launch on Jan 15, 2027 without modifying wording.  ";
    const validMixed = validatePublicClarificationDraft(questions, {
      [Q_UUID_1]: { answerStatus: "answered", answerText: verbatim },
      [Q_UUID_2]: { answerStatus: "needs_discussion", answerText: "" },
    });
    expect(validMixed.valid).toBe(true);
    expect(validMixed.payloadAnswers).toEqual([
      {
        sessionQuestionId: Q_UUID_1,
        answerStatus: "answered",
        answerText: verbatim,
      },
      {
        sessionQuestionId: Q_UUID_2,
        answerStatus: "needs_discussion",
        answerText: null,
      },
    ]);
    expect(validMixed.progress).toEqual({
      totalCount: 2,
      requiredCount: 1,
      addressedCount: 2,
      addressedRequiredCount: 1,
    });

    // Duplicate question IDs rejected
    const duplicateCheck = validatePublicClarificationDraft(
      [
        { id: Q_UUID_1, isRequired: true },
        { id: Q_UUID_1, isRequired: false },
      ],
      {}
    );
    expect(duplicateCheck.valid).toBe(false);
    expect(duplicateCheck.formError).toContain("Duplicate");
  });

  it("fails closed when public clarification rate-limit store is unavailable", async () => {
    const brokenStore: RateLimitStore = {
      async consume() {
        throw new Error("Supabase unavailable");
      },
    };
    const rules = buildPublicClarifyReadRateLimitRules("guest:abc123");
    const decision = await enforceRateLimitRules(rules, {
      store: brokenStore,
      failClosed: true,
    });

    expect(decision.allowed).toBe(false);
    expect(decision.unavailable).toBe(true);
    expect(decision.errorCode).toBe("RATE_LIMITER_UNAVAILABLE");
  });
});

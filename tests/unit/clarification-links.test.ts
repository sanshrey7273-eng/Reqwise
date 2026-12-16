import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import {
  buildClarificationShareUrl,
  CLARIFICATION_TOKEN_EXPECTED_CHARS,
  computeExpirationIso,
  generateClarificationToken,
  hashClarificationToken,
  isLocalhostShareOrigin,
  resolveTrustedShareBaseUrl,
  validateClarificationToken,
} from "@/lib/security/clarification-tokens";
import {
  buildClarificationSessionRateLimitRules,
  createInMemoryRateLimitStore,
  enforceRateLimitRules,
} from "@/lib/security/rate-limiter";
import {
  computeEffectiveSessionStatus,
  CreateProjectClarificationSessionRequestSchema,
  DEFAULT_CLARIFICATION_EXPIRY_DAYS,
  RevokeClarificationSessionRequestSchema,
  toSafeClarificationSessionDto,
  type RawClarificationSessionRow,
} from "@/lib/validation/clarification-schema";

const ORIGINAL_APP_URL = process.env.NEXT_PUBLIC_APP_URL;

afterEach(() => {
  if (ORIGINAL_APP_URL === undefined) {
    delete process.env.NEXT_PUBLIC_APP_URL;
  } else {
    process.env.NEXT_PUBLIC_APP_URL = ORIGINAL_APP_URL;
  }
});

describe("Phase 11.2 Secure Token & Link Generation", () => {
  it("generates unique 43-character URL-safe base64 tokens with 256-bit entropy", () => {
    const sampleSize = 1000;
    const seen = new Set<string>();

    for (let i = 0; i < sampleSize; i += 1) {
      const token = generateClarificationToken();
      expect(token).toHaveLength(CLARIFICATION_TOKEN_EXPECTED_CHARS);
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(validateClarificationToken(token).valid).toBe(true);
      seen.add(token);
    }

    expect(seen.size).toBe(sampleSize);
  });

  it("hashes valid tokens deterministically with SHA-256 and rejects malformed/oversized inputs", () => {
    const token = generateClarificationToken();
    const digest1 = hashClarificationToken(token);
    const digest2 = hashClarificationToken(token);

    expect(digest1).toMatch(/^[0-9a-f]{64}$/);
    expect(digest1).toBe(digest2);
    expect(digest1).not.toBe(token);

    const invalidCandidates: unknown[] = [
      "",
      null,
      undefined,
      12345,
      "short",
      " ".repeat(43),
      `${token.slice(0, 42)}=`,
      `${token.slice(0, 42)}+`,
      `${token.slice(0, 42)}/`,
      `${token}extra`,
      "a".repeat(256),
      "../secret-path-traversal-attempt-000000000000",
    ];

    for (const candidate of invalidCandidates) {
      expect(validateClarificationToken(candidate).valid).toBe(false);
    }

    expect(() => hashClarificationToken("malformed-token")).toThrow();
  });

  it("builds share URLs strictly from validated NEXT_PUBLIC_APP_URL and distinguishes localhost vs production", () => {
    const token = generateClarificationToken();

    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000/";
    const devResult = buildClarificationShareUrl(token);
    expect(devResult.shareUrl).toBe(`http://localhost:3000/clarify/${token}`);
    expect(devResult.isLocalOnly).toBe(true);
    expect(isLocalhostShareOrigin("http://127.0.0.1:3000")).toBe(true);

    process.env.NEXT_PUBLIC_APP_URL = "https://reqwise-analyser.vercel.app/workspace/new";
    const prodResult = buildClarificationShareUrl(token);
    expect(prodResult.shareUrl).toBe(
      `https://reqwise-analyser.vercel.app/clarify/${token}`
    );
    expect(prodResult.isLocalOnly).toBe(false);

    process.env.NEXT_PUBLIC_APP_URL = "javascript:alert(1)";
    expect(() => resolveTrustedShareBaseUrl()).toThrow();

    process.env.NEXT_PUBLIC_APP_URL = "https://user:pass@evil.example";
    expect(() => resolveTrustedShareBaseUrl()).toThrow();
  });

  it("validates bounded expiration windows and computes accurate ISO expirations", () => {
    expect(DEFAULT_CLARIFICATION_EXPIRY_DAYS).toBe(7);
    const fixedNow = Date.parse("2026-12-16T00:00:00.000Z");
    expect(computeExpirationIso(7, fixedNow)).toBe("2026-12-23T00:00:00.000Z");

    for (const badDays of [0, -1, 2, 7.5, 31, 90]) {
      const parsed = CreateProjectClarificationSessionRequestSchema.safeParse({
        expiryDays: badDays,
        questions: [
          {
            stableQuestionId: "q-001",
            questionText: "What is the launch timeline?",
            isRequired: true,
          },
        ],
      });
      expect(parsed.success).toBe(false);
    }
  });

  it("rejects empty and duplicate question selections while defaulting expiry to 7 days", () => {
    expect(
      CreateProjectClarificationSessionRequestSchema.safeParse({
        questions: [],
      }).success
    ).toBe(false);

    expect(
      CreateProjectClarificationSessionRequestSchema.safeParse({
        questions: [
          { stableQuestionId: "q-001", questionText: "Question A?", isRequired: true },
          { stableQuestionId: "q-001", questionText: "Question B?", isRequired: false },
        ],
      }).success
    ).toBe(false);

    const validParsed = CreateProjectClarificationSessionRequestSchema.safeParse({
      clientLabel: "  Roastery Owner  ",
      questions: [
        { stableQuestionId: "q-001", questionText: "Shipping zones?", isRequired: true },
      ],
    });
    expect(validParsed.success).toBe(true);
    if (validParsed.success) {
      expect(validParsed.data.expiryDays).toBe(7);
      expect(validParsed.data.clientLabel).toBe("Roastery Owner");
    }

    expect(
      RevokeClarificationSessionRequestSchema.safeParse({
        action: "revoke",
        extra: "not-allowed",
      }).success
    ).toBe(false);
  });

  it("computes effective session status and serializes DTOs without exposing token fields", () => {
    const nowMs = Date.parse("2026-12-20T12:00:00.000Z");

    expect(
      computeEffectiveSessionStatus("active", "2026-12-21T00:00:00.000Z", nowMs)
    ).toBe("active");
    expect(
      computeEffectiveSessionStatus("active", "2026-12-19T23:59:59.000Z", nowMs)
    ).toBe("expired");
    expect(
      computeEffectiveSessionStatus("submitted", "2026-12-19T00:00:00.000Z", nowMs)
    ).toBe("submitted");
    expect(
      computeEffectiveSessionStatus("revoked", "2026-12-25T00:00:00.000Z", nowMs)
    ).toBe("revoked");

    const rowWithPotentialSensitiveExtras = {
      id: "11111111-1111-4111-8111-111111111111",
      project_id: "22222222-2222-4222-8222-222222222222",
      status: "active" as const,
      client_label: "Founder",
      expires_at: "2026-12-19T00:00:00.000Z",
      created_at: "2026-12-16T00:00:00.000Z",
      updated_at: "2026-12-16T00:00:00.000Z",
      submitted_at: null,
      revoked_at: null,
      token_hash: "deadbeef".repeat(8),
      token: "should-never-appear",
    } as RawClarificationSessionRow & { token_hash: string; token: string };

    const dto = toSafeClarificationSessionDto(
      rowWithPotentialSensitiveExtras,
      4,
      nowMs
    );
    expect(dto.status).toBe("expired");
    expect(dto.questionCount).toBe(4);
    expect("token_hash" in dto).toBe(false);
    expect("tokenHash" in dto).toBe(false);
    expect("token" in dto).toBe(false);
  });

  it("enforces clarification session mutation rate limits", async () => {
    const store = createInMemoryRateLimitStore();
    const rules = buildClarificationSessionRateLimitRules("user-123");

    for (let i = 0; i < 10; i += 1) {
      const ok = await enforceRateLimitRules(rules, { store, failClosed: true });
      expect(ok.allowed).toBe(true);
    }

    const blocked = await enforceRateLimitRules(rules, { store, failClosed: true });
    expect(blocked.allowed).toBe(false);
    expect(blocked.errorCode).toBe("RATE_LIMIT_EXCEEDED");
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
});

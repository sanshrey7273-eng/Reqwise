import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import { POST as exportExcelPost } from "@/app/api/export/excel/route";
import { sanitizeSpreadsheetText } from "@/lib/export/excel-workbook";
import {
  buildActorKey,
  buildAnalyzeRateLimitRules,
  buildExportRateLimitRules,
  buildGlobalGeminiAttemptRules,
  buildPseudonymousGuestKey,
  consumeGeminiTokenBudget,
  createInMemoryRateLimitStore,
  enforceRateLimitRules,
  estimateGeminiAttemptTokens,
  getRateLimitConfig,
  resetGeminiConcurrencyForTests,
  resetGeminiTokenBudgetForTests,
  tryAcquireGeminiConcurrencySlot,
  type RateLimitStore,
} from "@/lib/security/rate-limiter";
import {
  resolveTrustedAppOrigin,
  sanitizeRedirectPath,
} from "@/lib/security/redirects";
import {
  readBoundedJsonBody,
  verifyJsonContentType,
  verifySameOriginRequest,
} from "@/lib/security/request-guards";
import { AnalyzeRequestSchema } from "@/lib/validation/analysis-schema";
import {
  RenameProjectRequestSchema,
  UpdateProfileRequestSchema,
} from "@/lib/validation/project-schema";

describe("Phase 5 Security — Redirects & Trusted Origin", () => {
  it("rejects encoded, protocol-relative, backslash, and script-scheme redirects", () => {
    expect(sanitizeRedirectPath("/%2f/evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/%5cevil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/javascript:alert(1)")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/%ZZinvalid")).toBe("/dashboard");
    expect(sanitizeRedirectPath("https://evil.com/phish")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/dashboard?tab=brief")).toBe(
      "/dashboard?tab=brief"
    );
  });

  it("prefers explicitly configured NEXT_PUBLIC_APP_URL over arbitrary Host headers", () => {
    const prev = process.env.NEXT_PUBLIC_APP_URL;
    process.env.NEXT_PUBLIC_APP_URL = "https://reqwise.example.com";
    try {
      const req = new NextRequest("https://spoofed-host.evil/auth/callback", {
        headers: { host: "spoofed-host.evil" },
      });
      expect(resolveTrustedAppOrigin(req)).toBe("https://reqwise.example.com");
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
      else process.env.NEXT_PUBLIC_APP_URL = prev;
    }
  });

  it("supports trusted Vercel Preview branch origins while rejecting spoofed Preview hosts", () => {
    const prevEnv = process.env.VERCEL_ENV;
    const prevBranch = process.env.VERCEL_BRANCH_URL;
    const prevApp = process.env.NEXT_PUBLIC_APP_URL;
    process.env.VERCEL_ENV = "preview";
    process.env.VERCEL_BRANCH_URL = "reqwise-git-develop-team.vercel.app";
    process.env.NEXT_PUBLIC_APP_URL = "https://reqwise.vercel.app";
    try {
      const previewReq = new NextRequest(
        "https://reqwise-git-develop-team.vercel.app/auth/callback"
      );
      expect(resolveTrustedAppOrigin(previewReq)).toBe(
        "https://reqwise-git-develop-team.vercel.app"
      );

      const spoofedReq = new NextRequest(
        "https://evil-phish.example/auth/callback"
      );
      expect(resolveTrustedAppOrigin(spoofedReq)).toBe(
        "https://reqwise.vercel.app"
      );
    } finally {
      if (prevEnv === undefined) delete process.env.VERCEL_ENV;
      else process.env.VERCEL_ENV = prevEnv;
      if (prevBranch === undefined) delete process.env.VERCEL_BRANCH_URL;
      else process.env.VERCEL_BRANCH_URL = prevBranch;
      if (prevApp === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
      else process.env.NEXT_PUBLIC_APP_URL = prevApp;
    }
  });
});

describe("Phase 5 Security — Distributed Rate Limiting & Budgets", () => {
  beforeEach(() => {
    resetGeminiConcurrencyForTests();
    resetGeminiTokenBudgetForTests();
  });

  it("enforces guest & authenticated limits persistently across separate simulated server instances and resets after expiry", async () => {
    let fakeNow = 1_700_000_000_000;
    // Shared store simulating Supabase PostgreSQL reached by two separate instances
    const sharedStore = createInMemoryRateLimitStore(() => fakeNow);

    // Instance A consumes 2 guest requests, Instance B consumes 1 more -> 4th from Instance A must be 429
    const req = new NextRequest("http://localhost:3000/api/analyze", {
      headers: { "x-vercel-forwarded-for": "203.0.113.42" },
    });
    const { actorKey, isAuthenticated } = buildActorKey(req, null);
    expect(isAuthenticated).toBe(false);
    // Must hash raw IP (never leak raw IP in storage key)
    expect(actorKey).toMatch(/^guest:[a-f0-9]{24}$/);
    expect(actorKey).not.toContain("203.0.113.42");

    const rules = buildAnalyzeRateLimitRules(actorKey, false);

    // Instance A: 1 & 2
    expect(
      (await enforceRateLimitRules(rules, { store: sharedStore, failClosed: true }))
        .allowed
    ).toBe(true);
    expect(
      (await enforceRateLimitRules(rules, { store: sharedStore, failClosed: true }))
        .allowed
    ).toBe(true);
    // Instance B: 3 (hits 3 RPM guest cap)
    expect(
      (await enforceRateLimitRules(rules, { store: sharedStore, failClosed: true }))
        .allowed
    ).toBe(true);
    // Instance A: 4 -> denied with Retry-After > 0
    const blocked = await enforceRateLimitRules(rules, {
      store: sharedStore,
      failClosed: true,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.errorCode).toBe("RATE_LIMIT_EXCEEDED");
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Advance 61 seconds -> minute window expires cleanly
    fakeNow += 61_000;
    const afterExpiry = await enforceRateLimitRules(rules, {
      store: sharedStore,
      failClosed: true,
    });
    expect(afterExpiry.allowed).toBe(true);

    // Authenticated limit allows higher burst (5 RPM)
    const userActor = buildActorKey(req, "550e8400-e29b-41d4-a716-446655440000");
    expect(userActor.isAuthenticated).toBe(true);
    const userRules = buildAnalyzeRateLimitRules(userActor.actorKey, true);
    for (let i = 0; i < 5; i += 1) {
      expect(
        (
          await enforceRateLimitRules(userRules, {
            store: sharedStore,
            failClosed: true,
          })
        ).allowed
      ).toBe(true);
    }
    expect(
      (
        await enforceRateLimitRules(userRules, {
          store: sharedStore,
          failClosed: true,
        })
      ).allowed
    ).toBe(false);
  });

  it("enforces Excel export limits, global Gemini budget, concurrency slots, and fails closed when store fails", async () => {
    const sharedStore = createInMemoryRateLimitStore();
    const guestKey = buildPseudonymousGuestKey(
      new NextRequest("http://localhost:3000/api/export/excel", {
        headers: { "x-vercel-forwarded-for": "198.51.100.7" },
      })
    );
    const exportRules = buildExportRateLimitRules(guestKey);
    for (let i = 0; i < 5; i += 1) {
      expect(
        (
          await enforceRateLimitRules(exportRules, {
            store: sharedStore,
            failClosed: true,
          })
        ).allowed
      ).toBe(true);
    }
    expect(
      (
        await enforceRateLimitRules(exportRules, {
          store: sharedStore,
          failClosed: true,
        })
      ).allowed
    ).toBe(false);

    // Global Gemini RPM exhaustion across different users
    const globalRules = buildGlobalGeminiAttemptRules();
    for (let i = 0; i < 12; i += 1) {
      expect(
        (
          await enforceRateLimitRules(globalRules, {
            store: sharedStore,
            failClosed: true,
          })
        ).allowed
      ).toBe(true);
    }
    const globalBlocked = await enforceRateLimitRules(globalRules, {
      store: sharedStore,
      failClosed: true,
    });
    expect(globalBlocked.allowed).toBe(false);
    expect(globalBlocked.errorCode).toBe("GEMINI_BUDGET_EXCEEDED");

    // Concurrency cap (4 default)
    const slots: Array<() => void> = [];
    for (let i = 0; i < 4; i += 1) {
      const release = tryAcquireGeminiConcurrencySlot();
      expect(release).not.toBeNull();
      if (release) slots.push(release);
    }
    expect(tryAcquireGeminiConcurrencySlot()).toBeNull();
    slots.forEach((rel) => rel());
    const afterRelease = tryAcquireGeminiConcurrencySlot();
    expect(afterRelease).not.toBeNull();
    afterRelease?.();

    // Fail-closed behaviour when distributed store throws
    const brokenStore: RateLimitStore = {
      async consume() {
        throw new Error("DB unreachable");
      },
    };
    const unavailable = await enforceRateLimitRules(exportRules, {
      store: brokenStore,
      failClosed: true,
    });
    expect(unavailable.allowed).toBe(false);
    expect(unavailable.unavailable).toBe(true);
    expect(unavailable.errorCode).toBe("RATE_LIMITER_UNAVAILABLE");

    // Conservative quota defaults for Free-tier gemini-3.5-flash-lite protection
    const cfg = getRateLimitConfig();
    expect(cfg.geminiGlobalRpm).toBe(12);
    expect(cfg.geminiGlobalRpd).toBe(400);
    expect(cfg.geminiGlobalTpm).toBe(200_000);
    expect(cfg.geminiMaxConcurrent).toBe(4);

    // Token-budget guard counts estimated tokens (system+prompt+input+maxOutputTokens)
    // and enforces the 200,000 TPM minute target, resetting after 60s.
    const perCallTokens = estimateGeminiAttemptTokens("x".repeat(8000));
    expect(perCallTokens).toBe(1200 + 2000 + 4096); // 7,296 tokens
    const now = 1_700_000_000_000;
    const tpmAllowedCount = Math.floor(200_000 / perCallTokens); // 27 calls
    for (let i = 0; i < tpmAllowedCount; i += 1) {
      expect(consumeGeminiTokenBudget(perCallTokens, now).allowed).toBe(true);
    }
    const tpmBlocked = consumeGeminiTokenBudget(perCallTokens, now);
    expect(tpmBlocked.allowed).toBe(false);
    expect(tpmBlocked.errorCode).toBe("GEMINI_BUDGET_EXCEEDED");
    expect(tpmBlocked.retryAfterSeconds).toBeGreaterThan(0);

    // Next minute window resets token budget cleanly
    expect(consumeGeminiTokenBudget(perCallTokens, now + 60_001).allowed).toBe(true);
  });
});

describe("Phase 5 Security — Origin, Content-Type, Bounded Body & Strict Schemas", () => {
  it("blocks cross-origin and unsupported media type requests", () => {
    const badOriginReq = new NextRequest("http://localhost:3000/api/projects", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    expect(verifySameOriginRequest(badOriginReq)?.status).toBe(403);

    const nullOriginReq = new NextRequest("http://localhost:3000/api/projects", {
      method: "POST",
      headers: { origin: "null" },
    });
    expect(verifySameOriginRequest(nullOriginReq)?.status).toBe(403);

    const crossSiteReq = new NextRequest("http://localhost:3000/api/analyze", {
      method: "POST",
      headers: { "sec-fetch-site": "cross-site" },
    });
    expect(verifySameOriginRequest(crossSiteReq)?.status).toBe(403);

    const sameOriginReq = new NextRequest("http://localhost:3000/api/projects", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        "sec-fetch-site": "same-origin",
        "content-type": "application/json",
      },
    });
    expect(verifySameOriginRequest(sameOriginReq)).toBeNull();
    expect(verifyJsonContentType(sameOriginReq)).toBeNull();

    const textReq = new NextRequest("http://localhost:3000/api/analyze", {
      method: "POST",
      headers: { "content-type": "text/plain" },
    });
    expect(verifyJsonContentType(textReq)?.status).toBe(415);
  });

  it("enforces streaming byte limits even with missing/spoofed Content-Length and rejects extra keys", async () => {
    const oversizedBody = JSON.stringify({ request: "a".repeat(256) });
    const req = new NextRequest("http://localhost:3000/api/analyze", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        // Spoofed small length:
        "content-length": "12",
      },
      body: oversizedBody,
    });
    const res = await readBoundedJsonBody(req, 100);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.status).toBe(413);

    expect(
      AnalyzeRequestSchema.safeParse({
        request: "Build a website",
        role: "system_override",
      }).success
    ).toBe(false);
    expect(
      RenameProjectRequestSchema.safeParse({ title: "Site", userId: "spoof" })
        .success
    ).toBe(false);
    expect(
      UpdateProfileRequestSchema.safeParse({ fullName: "Test", admin: true })
        .success
    ).toBe(false);
  });

  it("rejects invalid requirement references on POST /api/export/excel and sanitizes control/formula text", async () => {
    expect(sanitizeSpreadsheetText("\t=cmd|' /C calc'!A0")).toMatch(/^'\t=cmd/);
    expect(sanitizeSpreadsheetText("\r+1+1")).toMatch(/^'\r\+1/);

    const req = new NextRequest("http://localhost:3000/api/export/excel", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
      },
      body: JSON.stringify({
        projectTitle: "Test Project",
        projectSummary: "Summary",
        originalRequest: "Build a website",
        summaryCounts: { confirmed: 1, unclear: 0, missing: 0, total: 1 },
        requirements: [
          {
            id: "REQ-001",
            category: "project_type",
            title: "Website",
            description: "Build a website.",
            status: "confirmed",
            evidenceQuote: "website",
            evidenceStart: 8,
            evidenceEnd: 15,
            verificationStatus: "verified",
            explanation: "Explicitly stated.",
          },
        ],
        brief: {
          projectOverview: "Overview",
          objective: "Website",
          confirmedScope: ["Website"],
          functionalRequirements: ["To be confirmed"],
          designRequirements: ["To be confirmed"],
          constraintsAndExclusions: ["To be confirmed"],
          timeline: "To be confirmed",
          responsibilities: "To be confirmed",
          contentOwnership: "To be confirmed",
          acceptanceCriteria: "To be confirmed",
          openDecisions: ["None"],
        },
        editedBriefFields: [],
        deliverables: [
          {
            id: "DEL-1",
            requirementId: "NON-EXISTENT-REQ",
            title: "Fake link",
            isCompleted: false,
            source: "ai",
          },
        ],
        questions: [],
      }),
    });

    const response = await exportExcelPost(req);
    expect(response.status).toBe(400);
    const json = (await response.json()) as { error?: { code?: string } };
    expect(json.error?.code).toBe("INVALID_REQUIREMENT_REFERENCE");
  });
});

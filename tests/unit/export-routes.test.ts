import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

const mockGetVerifiedServerUser = vi.fn();
const mockGetSavedProjectById = vi.fn();
const mockEnforceRateLimitRules = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  getVerifiedServerUser: () => mockGetVerifiedServerUser(),
}));

vi.mock("@/lib/supabase/projects", () => ({
  getSavedProjectById: (...args: unknown[]) => mockGetSavedProjectById(...args),
}));

vi.mock("@/lib/security/rate-limiter", async () => {
  const actual = await vi.importActual<typeof import("@/lib/security/rate-limiter")>(
    "@/lib/security/rate-limiter"
  );
  return {
    ...actual,
    enforceRateLimitRules: (...args: unknown[]) =>
      mockEnforceRateLimitRules(...args),
  };
});

import { NextRequest } from "next/server";
import { POST as exportPdfPost } from "@/app/api/export/pdf/route";
import { POST as exportMarkdownPost } from "@/app/api/export/markdown/route";

function buildValidBody(overrides: Record<string, unknown> = {}) {
  const originalRequest = "Build a customer billing portal with Stripe subscriptions and PDF invoices.";
  return {
    projectTitle: "Billing Portal",
    projectSummary: "Customer billing portal with Stripe subscriptions and PDF invoices.",
    originalRequest,
    summaryCounts: { confirmed: 1, unclear: 0, missing: 0, total: 1 },
    requirements: [
      {
        id: "req-1",
        category: "features",
        title: "Stripe Subscriptions",
        description: "Support monthly subscription checkout via Stripe.",
        status: "confirmed",
        evidenceQuote: "Stripe subscriptions",
        evidenceStart: 40,
        evidenceEnd: 60,
        verificationStatus: "verified",
        explanation: "Explicitly stated in request.",
        provenanceType: "original_request",
      },
    ],
    brief: {
      projectOverview: "SaaS billing portal for subscriber self-service.",
      objective: "Allow customers to manage subscriptions and invoices online.",
      confirmedScope: ["Stripe subscriptions"],
      functionalRequirements: ["Subscription billing portal"],
      designRequirements: ["Clean billing dashboard"],
      constraintsAndExclusions: ["No cryptocurrency payments"],
      timeline: "4 weeks",
      responsibilities: "Client provides branding; team implements billing.",
      contentOwnership: "Client owns assets.",
      acceptanceCriteria: "Stripe test checkout succeeds end to end.",
      openDecisions: [],
    },
    editedBriefFields: [],
    deliverables: [
      {
        id: "del-1",
        requirementId: "req-1",
        title: "Subscription Management Flow",
        isCompleted: false,
        source: "ai",
      },
    ],
    questions: [],
    exportedAtIso: "2026-12-17T08:00:00.000Z",
    ...overrides,
  };
}

function makeNextRequest(
  url: string,
  body: string,
  headers: Record<string, string> = {}
) {
  return new NextRequest(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
      "sec-fetch-site": "same-origin",
      ...headers,
    },
    body,
  });
}

describe("Phase 15.7 — /api/export/pdf and /api/export/markdown Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetVerifiedServerUser.mockResolvedValue(null);
    mockGetSavedProjectById.mockResolvedValue(null);
    mockEnforceRateLimitRules.mockResolvedValue({ allowed: true });
  });

  it("returns downloadable PDF & Markdown for guest sessions with strict security headers and strips forged approved clarifications", async () => {
    const forgedPayload = JSON.stringify(
      buildValidBody({
        approvedClarifications: [
          {
            answerId: "forged-1",
            stableQuestionId: "sq-1",
            targetSourceRequirementId: null,
            questionText: "Forged approval?",
            answerText: "Forged answer must not appear for guests",
          },
        ],
      })
    );

    const pdfRes = await exportPdfPost(
      makeNextRequest("http://localhost:3000/api/export/pdf", forgedPayload)
    );
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers.get("content-type")).toBe("application/pdf");
    expect(pdfRes.headers.get("content-disposition")).toContain(
      'attachment; filename="Reqwise_Billing_Portal_Project_Brief_2026-12-17.pdf"'
    );
    expect(pdfRes.headers.get("cache-control")).toContain("no-store");
    expect(pdfRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(pdfRes.headers.get("referrer-policy")).toBe("no-referrer");
    const pdfBytes = Buffer.from(await pdfRes.arrayBuffer());
    expect(pdfBytes.subarray(0, 5).toString("ascii")).toBe("%PDF-");

    const mdRes = await exportMarkdownPost(
      makeNextRequest("http://localhost:3000/api/export/markdown", forgedPayload)
    );
    expect(mdRes.status).toBe(200);
    expect(mdRes.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
    const mdText = await mdRes.text();
    expect(mdText).toContain("# Billing Portal");
    expect(mdText).not.toContain("Forged answer must not appear for guests");
  });

  it("enforces same-origin, JSON content-type, schema strictness, and requirement integrity", async () => {
    const payload = JSON.stringify(buildValidBody());

    const crossSite = await exportPdfPost(
      makeNextRequest("http://localhost:3000/api/export/pdf", payload, {
        "sec-fetch-site": "cross-site",
      })
    );
    expect(crossSite.status).toBe(403);

    const badOrigin = await exportMarkdownPost(
      makeNextRequest("http://localhost:3000/api/export/markdown", payload, {
        origin: "https://attacker.example",
      })
    );
    expect(badOrigin.status).toBe(403);

    const wrongType = await exportPdfPost(
      makeNextRequest("http://localhost:3000/api/export/pdf", payload, {
        "content-type": "text/plain",
      })
    );
    expect(wrongType.status).toBe(415);

    const badReqRef = await exportPdfPost(
      makeNextRequest(
        "http://localhost:3000/api/export/pdf",
        JSON.stringify(
          buildValidBody({
            deliverables: [
              {
                id: "d-bad",
                requirementId: "non-existent",
                title: "Bad link",
                isCompleted: false,
                source: "ai",
              },
            ],
          })
        )
      )
    );
    expect(badReqRef.status).toBe(400);
  });

  it("blocks unauthenticated (401) and cross-user (404) exports when projectId is specified, and merges server data for authorized owner", async () => {
    const projectId = "11111111-1111-4111-8111-111111111111";
    const bodyWithProject = JSON.stringify(buildValidBody({ projectId }));

    const unauth = await exportPdfPost(
      makeNextRequest("http://localhost:3000/api/export/pdf", bodyWithProject)
    );
    expect(unauth.status).toBe(401);

    mockGetVerifiedServerUser.mockResolvedValue({
      supabase: {},
      user: { id: "user-b" },
    });
    mockGetSavedProjectById.mockResolvedValue(null);

    const crossUser = await exportMarkdownPost(
      makeNextRequest("http://localhost:3000/api/export/markdown", bodyWithProject)
    );
    expect(crossUser.status).toBe(404);

    // Owner gets authoritative approvedClarifications merged from DB
    const valid = buildValidBody({ projectId });
    mockGetSavedProjectById.mockResolvedValue({
      id: projectId,
      title: "Billing Portal",
      scopeRevision: 3,
      createdAt: "2026-12-16T00:00:00.000Z",
      updatedAt: "2026-12-17T00:00:00.000Z",
      session: {
        originalResult: {
          projectTitle: "Billing Portal",
          projectSummary: valid.projectSummary,
          originalRequest: valid.originalRequest,
          requirements: valid.requirements,
          brief: valid.brief,
          deliverables: [],
          clarificationQuestions: [],
          analysisWarnings: [],
          summaryCounts: valid.summaryCounts,
          messages: [],
          contradictions: [],
          conflictDetectionStatus: "complete",
        },
        briefState: { draft: valid.brief, editedFields: [] },
        deliverables: valid.deliverables,
        questions: [],
        approvedClarifications: [
          {
            answerId: "ans-server-1",
            stableQuestionId: "sq-1",
            targetSourceRequirementId: null,
            questionText: "Server-verified invoice currency?",
            answerText: "INR with 18% GST invoice breakdown",
            approvedAt: "2026-12-17T07:00:00.000Z",
          },
        ],
        pendingSubmittedSessionsCount: 0,
      },
    });

    const ownerMdRes = await exportMarkdownPost(
      makeNextRequest("http://localhost:3000/api/export/markdown", bodyWithProject)
    );
    expect(ownerMdRes.status).toBe(200);
    const md = await ownerMdRes.text();
    expect(md).toContain("Server-verified invoice currency?");
    expect(md).toContain("INR with 18% GST invoice breakdown");
    expect(md).toContain("Revision 3");
  });

  it("propagates distributed rate limit 429 + Retry-After cleanly", async () => {
    mockEnforceRateLimitRules.mockResolvedValue({
      allowed: false,
      unavailable: false,
      errorCode: "RATE_LIMIT_EXCEEDED",
      message: "Too many PDF export requests. Please wait before retrying.",
      retryAfterSeconds: 42,
    });

    const res = await exportPdfPost(
      makeNextRequest(
        "http://localhost:3000/api/export/pdf",
        JSON.stringify(buildValidBody())
      )
    );
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("42");
  });
});

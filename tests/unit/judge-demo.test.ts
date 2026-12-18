import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getUserAppRole,
  getUserPermissions,
  isJudgeDemoUser,
} from "@/lib/auth/permissions";

const {
  mockSignInWithPassword,
  mockSignOut,
  mockEnforceRateLimitRules,
  mockGetVerifiedServerUser,
  mockIsSupabaseConfigured,
} = vi.hoisted(() => ({
  mockSignInWithPassword: vi.fn(),
  mockSignOut: vi.fn(),
  mockEnforceRateLimitRules: vi.fn(),
  mockGetVerifiedServerUser: vi.fn(),
  mockIsSupabaseConfigured: vi.fn(),
}));

vi.mock("server-only", () => ({}));

vi.mock("@/lib/supabase/config", () => ({
  isSupabaseConfigured: () => mockIsSupabaseConfigured(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    auth: {
      signInWithPassword: mockSignInWithPassword,
      signOut: mockSignOut,
    },
  }),
  getVerifiedServerUser: () => mockGetVerifiedServerUser(),
}));

vi.mock("@/lib/security/rate-limiter", async () => {
  const actual = await vi.importActual<
    typeof import("@/lib/security/rate-limiter")
  >("@/lib/security/rate-limiter");
  return {
    ...actual,
    enforceRateLimitRules: (...args: unknown[]) =>
      mockEnforceRateLimitRules(...args),
  };
});

import { buildJudgeDemoLoginRateLimitRules } from "@/lib/security/rate-limiter";

describe("Judge demo role & permissions", () => {
  it("grants judge permissions strictly from app_metadata.role and blocks admin/credential mutation", () => {
    const judgeUser = {
      app_metadata: { role: "judge", is_demo_judge: true },
      user_metadata: { full_name: "Reqwise Judge Demo" },
    };

    expect(getUserAppRole(judgeUser)).toBe("judge");
    expect(isJudgeDemoUser(judgeUser)).toBe(true);
    expect(getUserPermissions(judgeUser)).toEqual({
      role: "judge",
      isJudgeDemo: true,
      canExploreAllCoreFeatures: true,
      canMutateOwnProjects: true,
      canMutateSharedCredentials: false,
      canAccessAdminPrivileges: false,
    });
  });

  it("ignores writable user_metadata escalation attempts", () => {
    const forgedUser = {
      app_metadata: { role: "user" },
      user_metadata: { role: "judge" },
    } as { app_metadata: Record<string, unknown>; user_metadata: Record<string, unknown> };

    expect(getUserAppRole(forgedUser)).toBe("user");
    expect(isJudgeDemoUser(forgedUser)).toBe(false);
    expect(getUserPermissions(forgedUser).canMutateSharedCredentials).toBe(true);
  });

  it("configures strict judge login rate limit rules", () => {
    const rules = buildJudgeDemoLoginRateLimitRules("actor-hash");
    expect(rules).toHaveLength(2);
    expect(rules[0]?.maxRequests).toBeGreaterThanOrEqual(1);
    expect(rules[0]?.windowSeconds).toBe(60);
    expect(rules[1]?.windowSeconds).toBe(3600);
  });
});

describe("POST /api/auth/judge-demo", () => {
  const originalEmail = process.env.REQWISE_JUDGE_DEMO_EMAIL;
  const originalPassword = process.env.REQWISE_JUDGE_DEMO_PASSWORD;

  beforeEach(() => {
    process.env.REQWISE_JUDGE_DEMO_EMAIL = "judge@reqwise.app";
    process.env.REQWISE_JUDGE_DEMO_PASSWORD = "Test-Judge-Password-1234";
    mockIsSupabaseConfigured.mockReturnValue(true);
    mockEnforceRateLimitRules.mockResolvedValue({ allowed: true });
    mockSignOut.mockResolvedValue({ error: null });
    mockSignInWithPassword.mockResolvedValue({
      data: {
        session: { access_token: "judge-session-token" },
        user: {
          id: "judge-user-1",
          email: "judge@reqwise.app",
          app_metadata: { role: "judge", is_demo_judge: true },
        },
      },
      error: null,
    });
  });

  afterEach(() => {
    process.env.REQWISE_JUDGE_DEMO_EMAIL = originalEmail;
    process.env.REQWISE_JUDGE_DEMO_PASSWORD = originalPassword;
    vi.clearAllMocks();
  });

  function buildRequest(
    body: unknown,
    headers: Record<string, string> = {}
  ): NextRequest {
    return new NextRequest("http://localhost:3000/api/auth/judge-demo", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        "content-type": "application/json",
        ...headers,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  }

  it("rejects cross-origin requests", async () => {
    const { POST } = await import("@/app/api/auth/judge-demo/route");
    const res = await POST(buildRequest({}, { origin: "https://evil.example" }));
    expect(res.status).toBe(403);
  });

  it("rejects non-JSON content type", async () => {
    const { POST } = await import("@/app/api/auth/judge-demo/route");
    const res = await POST(
      buildRequest("{}", { "content-type": "text/plain" })
    );
    expect(res.status).toBe(415);
  });

  it("returns 503 when demo credentials are not configured", async () => {
    delete process.env.REQWISE_JUDGE_DEMO_PASSWORD;
    const { POST } = await import("@/app/api/auth/judge-demo/route");
    const res = await POST(buildRequest({}));
    expect(res.status).toBe(503);
    const json = (await res.json()) as { code: string };
    expect(json.code).toBe("JUDGE_DEMO_UNCONFIGURED");
  });

  it("enforces rate limiting and sets Retry-After", async () => {
    mockEnforceRateLimitRules.mockResolvedValue({
      allowed: false,
      retryAfterSeconds: 42,
      errorCode: "RATE_LIMIT_EXCEEDED",
      message: "Too many attempts",
    });

    const { POST } = await import("@/app/api/auth/judge-demo/route");
    const res = await POST(buildRequest({}));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("42");
  });

  it("rejects sign-in when the account lacks judge role in app_metadata", async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: {
        session: { access_token: "regular-session-token" },
        user: {
          id: "regular-user-1",
          email: "judge@reqwise.app",
          app_metadata: { role: "user" },
        },
      },
      error: null,
    });

    const { POST } = await import("@/app/api/auth/judge-demo/route");
    const res = await POST(buildRequest({}));
    expect(res.status).toBe(403);
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    const json = (await res.json()) as { code: string };
    expect(json.code).toBe("FORBIDDEN_ROLE");
  });

  it("authenticates the judge user server-side and sanitizes redirect target", async () => {
    const { POST } = await import("@/app/api/auth/judge-demo/route");
    const res = await POST(buildRequest({ next: "https://evil.example/phish" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toContain("no-store");
    expect(mockSignInWithPassword).toHaveBeenCalledWith({
      email: "judge@reqwise.app",
      password: "Test-Judge-Password-1234",
    });
    const json = (await res.json()) as {
      ok: boolean;
      role: string;
      redirectTo: string;
    };
    expect(json).toEqual({
      ok: true,
      role: "judge",
      redirectTo: "/dashboard",
    });
  });

  it("preserves safe in-app redirect destinations", async () => {
    const { POST } = await import("@/app/api/auth/judge-demo/route");
    const res = await POST(buildRequest({ next: "/workspace/new" }));
    expect(res.status).toBe(200);
    const json = (await res.json()) as { redirectTo: string };
    expect(json.redirectTo).toBe("/workspace/new");
  });
});

describe("Judge profile protection", () => {
  beforeEach(() => {
    mockEnforceRateLimitRules.mockResolvedValue({ allowed: true });
    mockGetVerifiedServerUser.mockResolvedValue({
      user: {
        id: "judge-user-1",
        email: "judge@reqwise.app",
        created_at: "2026-01-01T00:00:00.000Z",
        app_metadata: { role: "judge", is_demo_judge: true },
        user_metadata: { full_name: "Reqwise Judge Demo" },
      },
      supabase: {
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: "judge-user-1",
                  full_name: "Reqwise Judge Demo",
                  created_at: "2026-01-01T00:00:00.000Z",
                },
                error: null,
              }),
            }),
          }),
        }),
      },
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("allows GET /api/profile for judge demo account", async () => {
    const { GET } = await import("@/app/api/profile/route");
    const res = await GET();
    expect(res.status).toBe(200);
    const json = (await res.json()) as { profile: { email: string } };
    expect(json.profile.email).toBe("judge@reqwise.app");
  });

  it("blocks PATCH /api/profile with 403 DEMO_ACCOUNT_PROTECTED for judge role", async () => {
    const { PATCH } = await import("@/app/api/profile/route");
    const req = new NextRequest("http://localhost:3000/api/profile", {
      method: "PATCH",
      headers: {
        origin: "http://localhost:3000",
        "content-type": "application/json",
      },
      body: JSON.stringify({ fullName: "Hijacked Name" }),
    });
    const res = await PATCH(req);
    expect(res.status).toBe(403);
    const json = (await res.json()) as { code: string };
    expect(json.code).toBe("DEMO_ACCOUNT_PROTECTED");
  });
});

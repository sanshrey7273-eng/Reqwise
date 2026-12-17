import { describe, expect, it } from "vitest";
import {
  BACKEND_MAX_WAIT_MS,
  CLIENT_ANALYSIS_TIMEOUT_MS,
} from "@/lib/ai/timeouts";
import { formatUtcDateLabel } from "@/lib/formatters/date";
import {
  isProtectedPathname,
  sanitizeRedirectPath,
} from "@/lib/security/redirects";
import {
  ALLOWED_OTP_TYPES,
  parseConfirmLinkParams,
} from "@/lib/supabase/confirm-auth";
import {
  mapPasswordUpdateError,
  mapRecoveryError,
  mapSignInError,
  mapSignupOrResendError,
} from "@/lib/supabase/auth-errors";
import {
  RenameProjectRequestSchema,
  SaveProjectRequestSchema,
  UpdateProfileRequestSchema,
} from "@/lib/validation/project-schema";

describe("Phase 2->3 timeout coordination regression", () => {
  it("ensures client API timeout exceeds backend timeout plus retry budget", () => {
    expect(CLIENT_ANALYSIS_TIMEOUT_MS).toBeGreaterThan(BACKEND_MAX_WAIT_MS);
  });
});

describe("redirect & route protection helpers", () => {
  it("sanitizes open redirect attempts safely", () => {
    expect(sanitizeRedirectPath("/dashboard")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/workspace/123?tab=brief")).toBe(
      "/workspace/123?tab=brief"
    );
    expect(sanitizeRedirectPath("//evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("https://evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/\\evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("dashboard")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/dashboard\r\nSet-Cookie: a=b")).toBe(
      "/dashboard"
    );
  });

  it("protects private routes while keeping /workspace/new public", () => {
    expect(isProtectedPathname("/dashboard")).toBe(true);
    expect(isProtectedPathname("/settings")).toBe(true);
    expect(
      isProtectedPathname("/workspace/550e8400-e29b-41d4-a716-446655440000")
    ).toBe(true);
    expect(isProtectedPathname("/workspace/new")).toBe(false);
    expect(isProtectedPathname("/")).toBe(false);
    expect(isProtectedPathname("/login")).toBe(false);
  });
});

describe("project & profile validation schemas", () => {
  it("validates rename & profile payloads", () => {
    expect(RenameProjectRequestSchema.safeParse({ title: "  My Project  " }).success).toBe(
      true
    );
    expect(RenameProjectRequestSchema.safeParse({ title: "   " }).success).toBe(
      false
    );
    expect(UpdateProfileRequestSchema.safeParse({ fullName: "Sanshrey" }).success).toBe(
      true
    );
    expect(UpdateProfileRequestSchema.safeParse({ fullName: "" }).success).toBe(
      false
    );
  });

  it("rejects non-UUID projectId on SaveProjectRequestSchema", () => {
    const res = SaveProjectRequestSchema.safeParse({
      projectId: "not-a-uuid",
      title: "Test",
      originalRequest: "Build a website",
      originalAnalysis: {
        projectTitle: "Test",
        projectSummary: "Summary",
        originalRequest: "Build a website",
        requirements: [],
        brief: {
          projectOverview: "Overview",
          objective: "To be confirmed",
          confirmedScope: ["Website"],
          functionalRequirements: ["To be confirmed"],
          designRequirements: ["To be confirmed"],
          constraintsAndExclusions: ["To be confirmed"],
          timeline: "To be confirmed",
          responsibilities: "To be confirmed",
          contentOwnership: "To be confirmed",
          acceptanceCriteria: "To be confirmed",
          openDecisions: ["Timeline"],
        },
        deliverables: [],
        clarificationQuestions: [],
        analysisWarnings: [],
        summaryCounts: { confirmed: 0, unclear: 0, missing: 0, total: 0 },
      },
      brief: {
        projectOverview: "Overview",
        objective: "To be confirmed",
        confirmedScope: ["Website"],
        functionalRequirements: ["To be confirmed"],
        designRequirements: ["To be confirmed"],
        constraintsAndExclusions: ["To be confirmed"],
        timeline: "To be confirmed",
        responsibilities: "To be confirmed",
        contentOwnership: "To be confirmed",
        acceptanceCriteria: "To be confirmed",
        openDecisions: ["Timeline"],
      },
      deliverables: [],
      questions: [],
    });
    expect(res.success).toBe(false);
  });
});

describe("Phase 7 auth error mapping and deterministic UTC date formatting", () => {
  it("formats timestamps deterministically in UTC across midnight timezone boundaries", () => {
    // 19:30Z is Dec 13 in UTC, Dec 14 01:00 in Asia/Kolkata (+05:30).
    // SSR and client hydration must render the exact same UTC date label.
    expect(formatUtcDateLabel("2026-12-13T19:30:00.000Z")).toBe("Dec 13, 2026");
    expect(formatUtcDateLabel("2026-12-13T23:59:59.999Z")).toBe("Dec 13, 2026");
    expect(formatUtcDateLabel("2026-12-14T00:00:00.000Z")).toBe("Dec 14, 2026");
    expect(formatUtcDateLabel("not-a-date")).toBe("Unknown date");
  });

  it("maps unconfirmed email, rate limit, and credential errors safely without exposing internals", () => {
    expect(
      mapSignInError({ code: "email_not_confirmed", message: "Email not confirmed" })
    ).toEqual({
      message:
        "Your email address is not confirmed yet. Open the latest verification link in your inbox, or request a fresh confirmation email below.",
      needsVerification: true,
    });

    expect(
      mapSignInError({ status: 429, message: "Request rate limit reached" })
    ).toEqual({
      message:
        "Too many sign-in attempts right now. Please wait a minute and try again.",
      needsVerification: false,
    });

    expect(
      mapSignInError({ code: "invalid_credentials", message: "Invalid login credentials" })
    ).toEqual({
      message: "Invalid email or password. Please try again.",
      needsVerification: false,
    });

    expect(
      mapSignupOrResendError({
        status: 429,
        code: "over_email_send_rate_limit",
        message: "For security purposes, you can only request this after 45 seconds.",
      })
    ).toContain("rate limit reached");

    expect(
      mapRecoveryError({ status: 429, message: "Rate limit exceeded" })
    ).toContain("Too many password reset requests");

    expect(
      mapSignInError({ code: "user_banned", message: "User is banned" })
    ).toEqual({
      message: "This account is currently restricted. Please contact support.",
      needsVerification: false,
    });

    expect(
      mapSignupOrResendError({ code: "email_address_invalid" })
    ).toBe("Please enter a valid email address.");

    expect(
      mapSignupOrResendError({ code: "signup_disabled" })
    ).toBe("New account registrations are currently disabled.");

    expect(
      mapPasswordUpdateError({ code: "same_password" })
    ).toContain("different from your current one");
  });

  it("validates /auth/confirm link parameters and rejects unsafe redirects or invalid types", () => {
    expect(ALLOWED_OTP_TYPES.has("email")).toBe(true);
    expect(ALLOWED_OTP_TYPES.has("recovery")).toBe(true);

    expect(
      parseConfirmLinkParams("pkce_abc123.def", "email", "/dashboard")
    ).toEqual({
      valid: true,
      tokenHash: "pkce_abc123.def",
      type: "email",
      nextPath: "/dashboard",
    });

    expect(
      parseConfirmLinkParams("tok_rec_123", "recovery", "//evil.example")
    ).toEqual({
      valid: true,
      tokenHash: "tok_rec_123",
      type: "recovery",
      nextPath: "/reset-password",
    });

    expect(parseConfirmLinkParams("", "email", "/dashboard")).toEqual({
      valid: false,
      reason: "invalid_auth_link",
    });
    expect(parseConfirmLinkParams("tok", "magic_unknown", "/dashboard")).toEqual({
      valid: false,
      reason: "invalid_auth_link",
    });
    expect(parseConfirmLinkParams("<script>", "email", "/dashboard")).toEqual({
      valid: false,
      reason: "invalid_auth_link",
    });
  });
});

import { describe, expect, it } from "vitest";
import {
  BACKEND_MAX_WAIT_MS,
  CLIENT_ANALYSIS_TIMEOUT_MS,
} from "@/lib/ai/timeouts";
import {
  isProtectedPathname,
  sanitizeRedirectPath,
} from "@/lib/security/redirects";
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

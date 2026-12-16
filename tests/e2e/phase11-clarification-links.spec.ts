import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import type { AnalysisResult } from "../../src/types/analysis";

function loadEnvLocal(): Record<string, string> {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return {};
  const raw = fs.readFileSync(envPath, "utf8");
  const env: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

const SAMPLE_UUID = "550e8400-e29b-41d4-a716-446655440000";

function buildMockAnalysisResult(): AnalysisResult {
  const originalRequest =
    "Build a web portal for our dental clinic with appointment booking. Need it fast.";
  const bookingStart = originalRequest.indexOf("appointment booking");
  const fastStart = originalRequest.indexOf("fast");

  return {
    projectTitle: "Dental Clinic Portal",
    projectSummary: "Web portal with appointment booking.",
    originalRequest,
    requirements: [
      {
        id: "req-1",
        category: "features",
        title: "Appointment booking",
        description: "Online booking for clinic patients.",
        status: "confirmed",
        evidenceQuote: "appointment booking",
        evidenceStart: bookingStart,
        evidenceEnd: bookingStart + "appointment booking".length,
        verificationStatus: "verified",
        explanation: "Explicitly stated.",
      },
      {
        id: "req-2",
        category: "timeline",
        title: "Target delivery speed",
        description: "Timeline phrasing 'fast' is subjective.",
        status: "unclear",
        evidenceQuote: "fast",
        evidenceStart: fastStart,
        evidenceEnd: fastStart + 4,
        verificationStatus: "verified",
        explanation: "No specific launch date provided.",
      },
      {
        id: "req-3",
        category: "content_ownership",
        title: "Clinic copy and branding assets",
        description: "Asset ownership not stated.",
        status: "missing",
        evidenceQuote: null,
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "not_applicable",
        explanation: "No ownership details provided.",
      },
    ],
    brief: {
      projectOverview: "Web portal for dental clinic.",
      objective: "Enable online appointment booking.",
      confirmedScope: ["Appointment booking"],
      functionalRequirements: ["Appointment booking"],
      designRequirements: ["To be confirmed"],
      constraintsAndExclusions: ["None explicitly stated"],
      timeline: "To be confirmed (requested: fast)",
      responsibilities: "To be confirmed",
      contentOwnership: "To be confirmed",
      acceptanceCriteria: "To be confirmed",
      openDecisions: ["Target delivery date", "Content ownership"],
    },
    deliverables: [
      {
        id: "deliv-1",
        requirementId: "req-1",
        title: "Implement online appointment booking",
        isCompleted: false,
      },
    ],
    clarificationQuestions: [
      {
        id: "q-1",
        requirementId: "req-2",
        question: "What is your exact target launch date?",
        priority: "HIGH",
        reason: "Clarifies timeline.",
      },
      {
        id: "q-2",
        requirementId: "req-3",
        question: "Who will provide clinic copy, photos, and branding?",
        priority: "MEDIUM",
        reason: "Defines content responsibility.",
      },
    ],
    analysisWarnings: [],
    summaryCounts: { confirmed: 1, unclear: 1, missing: 1, total: 3 },
  };
}

test.describe("Phase 11.2 Client Clarification Link Generation", () => {
  test("blocks unauthenticated session API calls and prevents guest link generation", async ({
    page,
    request,
  }) => {
    const listRes = await request.get(
      `/api/projects/${SAMPLE_UUID}/clarifications/sessions`
    );
    expect(listRes.status()).toBe(401);
    expect(listRes.headers()["cache-control"]).toContain("no-store");

    const createRes = await request.post(
      `/api/projects/${SAMPLE_UUID}/clarifications/sessions`,
      {
        headers: { "content-type": "application/json" },
        data: JSON.stringify({
          expiryDays: 7,
          questions: [
            {
              stableQuestionId: "q-1",
              questionText: "Test?",
              isRequired: true,
            },
          ],
        }),
      }
    );
    expect(createRes.status()).toBe(401);

    const revokeRes = await request.patch(
      `/api/projects/${SAMPLE_UUID}/clarifications/sessions/${SAMPLE_UUID}`,
      {
        headers: { "content-type": "application/json" },
        data: JSON.stringify({ action: "revoke" }),
      }
    );
    expect(revokeRes.status()).toBe(401);

    const mocked = buildMockAnalysisResult();
    await page.route("**/api/analyze", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mocked),
      });
    });

    await page.goto("/workspace/new");
    await page
      .getByLabel(/Original Client Request/)
      .fill(mocked.originalRequest);
    await page.getByRole("button", { name: "Analyse Request" }).click();

    await page.getByRole("tab", { name: /Client Questions/ }).click();
    await expect(
      page.getByText(
        "Sign in and save this project to generate shareable client links"
      )
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Generate Client Link" })
    ).toHaveCount(0);
  });

  test("authenticated saved project supports link creation, copy, history, revocation, and reload persistence", async ({
    page,
  }) => {
    const env = loadEnvLocal();
    const url = env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const serviceKey = env.SUPABASE_SECRET_KEY;

    test.skip(
      !url || !anonKey || !serviceKey || !url.includes("fjafzenwowdlofkzqiiu"),
      "Requires isolated dev Supabase configuration (fjafzenwowdlofkzqiiu)."
    );

    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const runId = crypto.randomBytes(4).toString("hex");
    const email = `e2e-p112-${runId}@example.com`;
    const password = `P112!E2e_${crypto.randomBytes(8).toString("hex")}`;
    let userId: string | null = null;
    let projectId: string | null = null;

    try {
      const userRes = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      expect(userRes.error).toBeNull();
      userId = userRes.data.user!.id;

      const userClient = createClient(url, anonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const signInRes = await userClient.auth.signInWithPassword({
        email,
        password,
      });
      expect(signInRes.error).toBeNull();

      const analysis = buildMockAnalysisResult();
      const saveRes = await userClient.rpc("save_project_analysis", {
        p_project_id: null,
        p_title: analysis.projectTitle,
        p_original_request: analysis.originalRequest,
        p_original_analysis: analysis,
        p_brief_json: analysis.brief,
        p_requirements: analysis.requirements,
        p_deliverables: analysis.deliverables.map((d) => ({
          ...d,
          source: "ai",
          isEdited: false,
        })),
        p_questions: analysis.clarificationQuestions.map((q) => ({
          ...q,
          source: "ai",
          isEdited: false,
        })),
      });
      expect(saveRes.error).toBeNull();
      projectId = saveRes.data as string;

      // Sign in via real UI and open the saved workspace
      await page.goto("/login");
      await page.getByLabel("Email Address").fill(email);
      await page.getByLabel("Password", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Sign In" }).click();
      await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

      await page.goto(`/workspace/${projectId}`);
      await expect(page.getByText("Saved Project", { exact: true })).toBeVisible();

      await page.getByRole("tab", { name: /Client Questions/ }).click();
      await expect(
        page.getByText("No client clarification links generated for this project yet.")
      ).toBeVisible();

      await page.getByRole("button", { name: "Generate Client Link" }).click();
      await page.getByRole("button", { name: "Deselect All" }).click();
      await expect(
        page.getByRole("button", { name: "Create Share Link" })
      ).toBeDisabled();

      await page.getByRole("button", { name: "Select All", exact: true }).click();
      await page.getByLabel("Client Label (Optional)").fill("Dental Founder QA");
      await page.getByLabel("Link Expiration").selectOption("14");

      await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
      await page.getByRole("button", { name: "Create Share Link" }).click();

      const shareInput = page.getByLabel(
        "Generated client clarification share URL"
      );
      await expect(shareInput).toBeVisible();
      const shareUrl = await shareInput.inputValue();
      expect(shareUrl).toMatch(/^http:\/\/localhost:3000\/clarify\/[A-Za-z0-9_-]{43}$/);
      await expect(
        page.getByText(/submission is active/i).first()
      ).toBeVisible();

      await page.getByRole("button", { name: "Copy Link" }).click();
      await expect(page.getByRole("button", { name: "Copied Link" })).toBeVisible();

      await expect(page.getByText("Dental Founder QA")).toBeVisible();
      await expect(page.getByText("Active", { exact: true })).toBeVisible();

      // Revoke with confirmation dialog
      await page.getByRole("button", { name: "Revoke Link" }).click();
      await expect(
        page.getByRole("dialog")
      ).toBeVisible();
      await page.getByRole("button", { name: "Confirm Revoke" }).click();

      await expect(page.getByText("Revoked", { exact: true })).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Revoke Link" })
      ).toHaveCount(0);

      // Reload and confirm persisted Revoked status and absence of raw URL replay
      await page.reload();
      await page.getByRole("tab", { name: /Client Questions/ }).click();
      await expect(page.getByText("Dental Founder QA")).toBeVisible();
      await expect(page.getByText("Revoked", { exact: true })).toBeVisible();
      await expect(
        page.getByLabel("Generated client clarification share URL")
      ).toHaveCount(0);
    } finally {
      if (projectId) {
        await admin.from("projects").delete().eq("id", projectId);
      }
      if (userId) {
        await admin.from("api_rate_limits").delete().like("scope_key", `%${userId}%`);
        await admin.auth.admin.deleteUser(userId);
      }
    }
  });
});

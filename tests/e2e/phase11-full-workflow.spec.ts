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

function buildMockAnalysisResult(): AnalysisResult {
  const originalRequest =
    "Build a web portal for our dental clinic with appointment booking. Need it fast.";
  const bookingStart = originalRequest.indexOf("appointment booking");
  const fastStart = originalRequest.indexOf("fast");

  return {
    projectTitle: "Dental Clinic Clarification Flow",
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

test.describe("Phase 11.4–11.6 End-to-End Clarification Reclassification & Approval Workflow", () => {
  test("executes real client submission, proposal review, selective rejection + batch approval, persistence, immutability, and cross-user isolation", async ({
    browser,
    page,
    baseURL,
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
    const emailA = `e2e-p11full-a-${runId}@example.com`;
    const emailB = `e2e-p11full-b-${runId}@example.com`;
    const password = `P11Full!_${crypto.randomBytes(8).toString("hex")}`;
    let userAId: string | null = null;
    let userBId: string | null = null;
    let projectId: string | null = null;

    try {
      const [userARes, userBRes] = await Promise.all([
        admin.auth.admin.createUser({
          email: emailA,
          password,
          email_confirm: true,
        }),
        admin.auth.admin.createUser({
          email: emailB,
          password,
          email_confirm: true,
        }),
      ]);
      expect(userARes.error).toBeNull();
      expect(userBRes.error).toBeNull();
      userAId = userARes.data.user!.id;
      userBId = userBRes.data.user!.id;

      const userAClient = createClient(url, anonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      await userAClient.auth.signInWithPassword({ email: emailA, password });

      const analysis = buildMockAnalysisResult();
      const saveRes = await userAClient.rpc("save_project_analysis", {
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

      // 1. Developer signs in & opens project workspace
      await page.goto("/login");
      await page.getByLabel("Email Address").fill(emailA);
      await page.getByLabel("Password", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Sign In" }).click();
      await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

      await page.goto(`/workspace/${projectId}`);
      await expect(page.getByText("Saved Project", { exact: true })).toBeVisible();

      // 2. Generate live client clarification link
      await page.getByRole("tab", { name: /Client Questions/ }).click();
      await page.getByRole("button", { name: "Generate Client Link" }).click();
      await page.getByLabel("Client Label (Optional)").fill("Clinic Founder");
      await page.getByRole("button", { name: "Create Share Link" }).click();

      const shareInput = page.getByLabel(
        "Generated client clarification share URL"
      );
      await expect(shareInput).toBeVisible();
      const shareUrl = await shareInput.inputValue();
      const sharePath = new URL(shareUrl).pathname;

      // 3. Unauthenticated incognito client opens the link and submits real answers
      const clientContext = await browser.newContext();
      const clientPage = await clientContext.newPage();
      await clientPage.goto(sharePath);
      await expect(
        clientPage.getByRole("heading", { name: "Dental Clinic Clarification Flow" })
      ).toBeVisible();

      const answerFields = clientPage.locator("textarea");
      await expect(answerFields).toHaveCount(2);
      const exactAnswerText = "Target launch date is 20 January 2027.";
      await answerFields.nth(0).fill(exactAnswerText);
      // Mark Q2 as Needs Discussion (should never be promoted to confirmed)
      await clientPage
        .locator('input[type="radio"][value="needs_discussion"]')
        .nth(1)
        .check();

      await clientPage.getByRole("button", { name: "Submit Answers" }).click();
      await expect(
        clientPage.getByRole("heading", {
          name: "Clarification Responses Submitted",
        })
      ).toBeVisible({ timeout: 15_000 });

      // Reloading the same submitted link rejects duplicate submission honestly
      await clientPage.reload();
      await expect(
        clientPage.getByRole("heading", {
          name: "Clarification Responses Already Submitted",
        })
      ).toBeVisible();
      await clientContext.close();

      // 4. Developer refreshes session history & opens Clarification Inbox
      await page.getByRole("button", { name: "Refresh" }).click();
      await expect(page.getByText("Submitted", { exact: true })).toBeVisible({
        timeout: 10_000,
      });
      await page
        .getByRole("button", { name: "Review Responses & Proposals" })
        .click();

      const inbox = page.getByTestId("clarification-session-inbox");
      await expect(inbox).toBeVisible();
      await expect(inbox.getByText(exactAnswerText)).toBeVisible();
      await expect(inbox.getByText("Needs Discussion")).toBeVisible();

      // Intercept POST .../proposals to stage REAL DB proposals without consuming live Gemini quota
      await page.route(
        `**/api/projects/${projectId}/clarifications/sessions/*/proposals`,
        async (route) => {
          const match = route
            .request()
            .url()
            .match(/\/sessions\/([^/]+)\/proposals$/);
          const sid = match?.[1] ?? "";

          const { data: answers } = await admin
            .from("clarification_answers")
            .select("id, answer_status, answer_text")
            .eq("session_id", sid)
            .eq("project_id", projectId!);

          const answeredRow = (answers ?? []).find(
            (a) => a.answer_status === "answered"
          );
          expect(answeredRow).toBeTruthy();

          const { error: stageErr } = await userAClient.rpc(
            "create_requirement_change_proposals",
            {
              p_project_id: projectId!,
              p_session_id: sid,
              p_proposals: [
                {
                  sourceAnswerId: answeredRow!.id,
                  targetType: "requirement",
                  targetIdentifier: "req-2",
                  previousValue: {
                    status: "unclear",
                    title: "Target delivery speed",
                    description: "Timeline phrasing 'fast' is subjective.",
                  },
                  proposedValue: {
                    status: "confirmed",
                    title: "Launch deadline: 20 January 2027",
                    description: "Client confirmed exact launch target date.",
                  },
                  proposedStatus: "confirmed",
                  evidenceProvenance: {
                    provenanceType: "clarification_answer",
                    sourceAnswerId: answeredRow!.id,
                    sessionId: sid,
                    sessionQuestionId: "00000000-0000-4000-8000-000000000001",
                    stableQuestionId: "q-1",
                    evidenceQuote: exactAnswerText,
                  },
                  explanation: "Exact go-live date confirmed by clinic founder.",
                  baseScopeRevision: 1,
                },
                {
                  sourceAnswerId: answeredRow!.id,
                  targetType: "brief_field",
                  targetIdentifier: "timeline",
                  previousValue: { value: "To be confirmed (requested: fast)" },
                  proposedValue: { value: "20 January 2027" },
                  proposedStatus: null,
                  evidenceProvenance: {
                    provenanceType: "clarification_answer",
                    sourceAnswerId: answeredRow!.id,
                    sessionId: sid,
                    sessionQuestionId: "00000000-0000-4000-8000-000000000001",
                    stableQuestionId: "q-1",
                    evidenceQuote: exactAnswerText,
                  },
                  explanation: "Updates timeline field in brief.",
                  baseScopeRevision: 1,
                },
                {
                  sourceAnswerId: answeredRow!.id,
                  targetType: "deliverable",
                  targetIdentifier: "Complete pre-launch cutover checklist",
                  previousValue: { exists: false },
                  proposedValue: {
                    action: "add",
                    title: "Complete pre-launch cutover checklist",
                    requirementId: "req-2",
                  },
                  proposedStatus: null,
                  evidenceProvenance: {
                    provenanceType: "clarification_answer",
                    sourceAnswerId: answeredRow!.id,
                    sessionId: sid,
                    sessionQuestionId: "00000000-0000-4000-8000-000000000001",
                    stableQuestionId: "q-1",
                    evidenceQuote: exactAnswerText,
                  },
                  explanation: "Optional launch cutover deliverable.",
                  baseScopeRevision: 1,
                },
              ],
              p_replace_pending: false,
            }
          );
          expect(stageErr).toBeNull();

          const detailRes = await page.request.get(
            `/api/projects/${projectId}/clarifications/sessions/${sid}`
          );
          const detailBody = (await detailRes.json()) as {
            proposals: unknown[];
          };

          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              createdCount: detailBody.proposals.length,
              proposals: detailBody.proposals,
              warnings: [
                "1 item(s) marked Needs Discussion were preserved without promoting to Confirmed.",
              ],
            }),
          });
        }
      );

      // 5. Developer generates proposals & reviews them selectively
      await inbox
        .getByRole("button", { name: "Analyze Answers & Propose Updates" })
        .click();

      await expect(
        inbox.getByText("Pending Review (3)")
      ).toBeVisible({ timeout: 10_000 });

      // Reject the deliverable proposal individually; approve Requirement + Brief in batch
      const delivCard = inbox.getByTestId("pending-proposal-deliverable");
      await delivCard.getByRole("button", { name: "Reject" }).click();
      await expect(inbox.getByText("Pending Review (2)")).toBeVisible({
        timeout: 10_000,
      });

      // Approve Selected (2) runs the REAL review_requirement_change_proposals_batch RPC
      await inbox.getByRole("button", { name: /Approve Selected \(2\)/ }).click();
      await expect(
        inbox.getByText(/Applied 2 approved update\(s\) to project scope/i)
      ).toBeVisible({ timeout: 10_000 });

      // 6. Verify immediate UI state updates across tabs without any reload
      await page.getByRole("tab", { name: /Requirements/ }).click();
      await expect(page.getByText("Clarified via Answer")).toBeVisible();
      await expect(
        page.getByText("Launch deadline: 20 January 2027")
      ).toBeVisible();

      await page.getByRole("tab", { name: /Project Brief/ }).click();
      await expect(page.getByText("20 January 2027").first()).toBeVisible();

      // 7. Reload full page and confirm DB persistence & originalRequest immutability
      await page.reload();
      await expect(page.getByText("Clarified via Answer")).toBeVisible();
      await expect(
        page.getByText("Launch deadline: 20 January 2027")
      ).toBeVisible();
      await expect(
        page.getByText(
          "Build a web portal for our dental clinic with appointment booking. Need it fast."
        )
      ).toBeVisible();

      // 8. Verify cross-user isolation: User B cannot access session details or proposals
      const bContext = await browser.newContext();
      const bPage = await bContext.newPage();
      await bPage.goto(`${baseURL ?? "http://localhost:3000"}/login`);
      await bPage.getByLabel("Email Address").fill(emailB);
      await bPage.getByLabel("Password", { exact: true }).fill(password);
      await bPage.getByRole("button", { name: "Sign In" }).click();
      await expect(bPage).toHaveURL(/\/dashboard/, { timeout: 15_000 });

      const { data: sessRows } = await admin
        .from("clarification_sessions")
        .select("id")
        .eq("project_id", projectId!);
      const sessionId = sessRows?.[0]?.id as string;

      const crossDetail = await bPage.request.get(
        `/api/projects/${projectId}/clarifications/sessions/${sessionId}`
      );
      expect(crossDetail.status()).toBe(404);

      const crossReview = await bPage.request.post(
        `/api/projects/${projectId}/clarifications/sessions/${sessionId}/proposals/review`,
        {
          headers: { "content-type": "application/json" },
          data: JSON.stringify({
            proposalIds: ["00000000-0000-4000-8000-000000000001"],
            decision: "approved",
          }),
        }
      );
      expect([403, 404]).toContain(crossReview.status());
      await bContext.close();
    } finally {
      if (projectId) {
        await admin.from("projects").delete().eq("id", projectId);
      }
      if (userAId) {
        await admin.from("api_rate_limits").delete().like("scope_key", `%${userAId}%`);
        await admin.auth.admin.deleteUser(userAId);
      }
      if (userBId) {
        await admin.from("api_rate_limits").delete().like("scope_key", `%${userBId}%`);
        await admin.auth.admin.deleteUser(userBId);
      }
    }
  });
});

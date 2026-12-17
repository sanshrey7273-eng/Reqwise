import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import ExcelJS from "exceljs";
import { expect, test } from "@playwright/test";
import type { AnalysisResult, ClientMessageItem } from "../../src/types/analysis";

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

function buildMockMultiMessageResult(
  messages: ClientMessageItem[],
  includeApprovedTimeline = false
): AnalysisResult {
  const msg1 = messages[0]!;
  const msg2 = messages[1];
  const msg3 = messages[2];
  const msg4 = messages[3];

  const stripeStart = msg1.body.indexOf("Stripe checkout");
  const giftWrapStart = msg2 ? msg2.body.indexOf("gift wrapping") : -1;
  const launchStart = msg3 ? msg3.body.indexOf("10 February 2027") : -1;
  const corporateStart = msg4 ? msg4.body.indexOf("gift cards for corporate") : -1;

  const requirements: AnalysisResult["requirements"] = [
    {
      id: "req-stripe",
      category: "features",
      title: "Stripe checkout",
      description: "Customers pay via Stripe checkout.",
      status: "confirmed",
      evidenceQuote: "Stripe checkout",
      evidenceStart: stripeStart,
      evidenceEnd: stripeStart + "Stripe checkout".length,
      verificationStatus: "verified",
      explanation: "Stated in Message 1.",
      provenanceType: "original_request",
      sourceMessageId: msg1.id,
      evidenceReferences: [
        {
          messageId: msg1.id,
          messageSequence: 1,
          messageLabel: msg1.label,
          evidenceQuote: "Stripe checkout",
          evidenceStart: stripeStart,
          evidenceEnd: stripeStart + "Stripe checkout".length,
        },
      ],
    },
  ];

  if (msg2 && giftWrapStart >= 0) {
    requirements.push({
      id: "req-gift-wrap",
      category: "features",
      title: "Gift wrapping option",
      description: "Add gift wrapping during checkout.",
      status: "confirmed",
      evidenceQuote: "gift wrapping",
      evidenceStart: giftWrapStart,
      evidenceEnd: giftWrapStart + "gift wrapping".length,
      verificationStatus: "verified",
      explanation: "Added in Message 2 follow-up email.",
      provenanceType: "client_message",
      sourceMessageId: msg2.id,
      evidenceReferences: [
        {
          messageId: msg2.id,
          messageSequence: 2,
          messageLabel: msg2.label,
          evidenceQuote: "gift wrapping",
          evidenceStart: giftWrapStart,
          evidenceEnd: giftWrapStart + "gift wrapping".length,
        },
      ],
    });
  }

  if (includeApprovedTimeline) {
    requirements.push({
      id: "req-approved-copy",
      category: "content_ownership",
      title: "Roastery supplies product copy",
      description: "Approved via client clarification answer.",
      status: "confirmed",
      evidenceQuote: "Roastery internal team supplies all coffee copy",
      evidenceStart: null,
      evidenceEnd: null,
      verificationStatus: "verified",
      explanation: "Verified via Phase 11 answer approval.",
      provenanceType: "clarification_answer",
      sourceAnswerId: "00000000-0000-4000-8000-000000000001",
      approvedAt: "2026-12-16T08:00:00.000Z",
    });
  }

  if (msg3 && launchStart >= 0) {
    requirements.push({
      id: "req-launch",
      category: "timeline",
      title: "Target launch date: 10 February 2027",
      description: "Launch date provided in Message 3 client chat.",
      status: "confirmed",
      evidenceQuote: "10 February 2027",
      evidenceStart: launchStart,
      evidenceEnd: launchStart + "10 February 2027".length,
      verificationStatus: "verified",
      explanation: "Stated in Message 3.",
      provenanceType: "client_message",
      sourceMessageId: msg3.id,
      evidenceReferences: [
        {
          messageId: msg3.id,
          messageSequence: 3,
          messageLabel: msg3.label,
          evidenceQuote: "10 February 2027",
          evidenceStart: launchStart,
          evidenceEnd: launchStart + "10 February 2027".length,
        },
      ],
    });
  }

  if (msg4 && corporateStart >= 0) {
    requirements.push({
      id: "req-gift-cards",
      category: "features",
      title: "Corporate gift cards",
      description: "Support corporate gift cards requested in Message 4.",
      status: "confirmed",
      evidenceQuote: "gift cards for corporate",
      evidenceStart: corporateStart,
      evidenceEnd: corporateStart + "gift cards for corporate".length,
      verificationStatus: "verified",
      explanation: "Extracted from follow-up Message 4.",
      provenanceType: "client_message",
      sourceMessageId: msg4.id,
      evidenceReferences: [
        {
          messageId: msg4.id,
          messageSequence: 4,
          messageLabel: msg4.label,
          evidenceQuote: "gift cards for corporate",
          evidenceStart: corporateStart,
          evidenceEnd: corporateStart + "gift cards for corporate".length,
        },
      ],
    });
  }

  return {
    projectTitle: "Specialty Coffee Multi-Message Store",
    projectSummary: "Coffee store with Stripe checkout and follow-up updates.",
    originalRequest: msg1.body,
    messages,
    requirements,
    brief: {
      projectOverview: "Coffee store storefront.",
      objective: "Sell coffee online.",
      confirmedScope: requirements.map((r) => r.title),
      functionalRequirements: requirements
        .filter((r) => r.category === "features")
        .map((r) => r.title),
      designRequirements: ["To be confirmed"],
      constraintsAndExclusions: ["None stated"],
      timeline: msg3 ? "10 February 2027" : "To be confirmed",
      responsibilities: "To be confirmed",
      contentOwnership: includeApprovedTimeline
        ? "Roastery internal team supplies all coffee copy"
        : "To be confirmed",
      acceptanceCriteria: "To be confirmed",
      openDecisions: ["Acceptance criteria"],
    },
    deliverables: [
      {
        id: "deliv-1",
        requirementId: "req-stripe",
        title: "Integrate Stripe checkout",
        isCompleted: false,
      },
    ],
    clarificationQuestions: [],
    analysisWarnings: [],
    summaryCounts: {
      confirmed: requirements.length,
      unclear: 0,
      missing: 0,
      total: requirements.length,
    },
  };
}

test.describe("Phase 12 Multi-Message Client Thread Workflow", () => {
  test("guest multi-message analysis, expand-on-select highlighting across messages 2 and 3, and mobile 375px overflow check", async ({
    page,
  }) => {
    await page.route("**/api/analyze", async (route) => {
      const payload = route.request().postDataJSON() as {
        messages?: ClientMessageItem[];
      };
      const result = buildMockMultiMessageResult(payload.messages ?? []);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(result),
      });
    });

    await page.goto("/workspace/new");

    await page
      .getByLabel(/Original Client Request/)
      .fill("Build a specialty coffee store with Stripe checkout.");

    await page.getByRole("button", { name: "Add Follow-Up Message" }).click();
    await page
      .getByLabel("Follow-up Message 2 Body")
      .fill("Follow-up email: Please also add gift wrapping at checkout.");

    await page.getByRole("button", { name: "Add Follow-Up Message" }).click();
    await page
      .getByLabel("Follow-up Message 3 Body")
      .fill("Quick chat update: Our target go-live is 10 February 2027.");

    await page.getByRole("button", { name: "Analyse Request" }).click();

    await expect(
      page.getByText("Client Conversation Thread (3)")
    ).toBeVisible();
    await expect(page.getByText("From Follow-Up").first()).toBeVisible();

    // Collapse Message 2 and Message 3 manually, then click Message 3 evidence inside Requirements
    const msg2Accordion = page.getByTestId("thread-message-2");
    const msg3Accordion = page.getByTestId("thread-message-3");
    await msg2Accordion.locator("button[aria-expanded]").click();
    await msg3Accordion.locator("button[aria-expanded]").click();

    // Clicking requirement quote targeting Message 3 auto-expands Message 3 & highlights exact phrase
    await page
      .locator("#tabpanel-requirements")
      .getByRole("button", { name: /#3 Follow-up Message 2/ })
      .click();
    await expect(
      msg3Accordion.locator("button[aria-expanded]")
    ).toHaveAttribute("aria-expanded", "true");
    await expect(
      msg3Accordion.locator('button[data-selected="true"]')
    ).toContainText("10 February 2027");

    // Clicking Message 2 evidence auto-expands Message 2 & highlights gift wrapping
    await page
      .locator("#tabpanel-requirements")
      .getByRole("button", { name: /#2 Follow-up Message 1/ })
      .click();
    await expect(
      msg2Accordion.locator("button[aria-expanded]")
    ).toHaveAttribute("aria-expanded", "true");
    await expect(
      msg2Accordion.locator('button[data-selected="true"]')
    ).toContainText("gift wrapping");

    // Check 375px responsive viewport has zero horizontal overflow
    await page.setViewportSize({ width: 375, height: 812 });
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow).toBe(false);
  });

  test("authenticated multi-message save, reload persistence, follow-up append + reanalysis preserving approved scope, and Excel export", async ({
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
    const email = `e2e-p12-${runId}@example.com`;
    const password = `P12!E2e_${crypto.randomBytes(8).toString("hex")}`;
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

      // Sign in first via real UI
      await page.goto("/login");
      await page.getByLabel("Email Address").fill(email);
      await page.getByLabel("Password", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Sign In" }).click();
      await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

      // Mock initial /api/analyze for fast deterministic 3-message thread
      await page.route("**/api/analyze", async (route) => {
        const payload = route.request().postDataJSON() as {
          messages?: ClientMessageItem[];
        };
        const result = buildMockMultiMessageResult(payload.messages ?? []);
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(result),
        });
      });

      await page.goto("/workspace/new");
      await page
        .getByLabel(/Original Client Request/)
        .fill("Build a specialty coffee store with Stripe checkout.");
      await page.getByRole("button", { name: "Add Follow-Up Message" }).click();
      await page
        .getByLabel("Follow-up Message 2 Body")
        .fill("Follow-up email: Please also add gift wrapping at checkout.");
      await page.getByRole("button", { name: "Add Follow-Up Message" }).click();
      await page
        .getByLabel("Follow-up Message 3 Body")
        .fill("Quick chat update: Our target go-live is 10 February 2027.");
      await page.getByRole("button", { name: "Analyse Request" }).click();

      // Save complete 3-message workspace to real dev DB
      await page.getByRole("button", { name: "Save Project" }).click();
      await expect(page).toHaveURL(/\/workspace\/[0-9a-f-]{36}$/, {
        timeout: 15_000,
      });
      projectId = page.url().split("/workspace/")[1]!;

      // Reload & verify complete conversation + multi-message evidence persisted (0 AI calls)
      await page.reload();
      await expect(
        page.getByText("Client Conversation Thread (3)")
      ).toBeVisible();
      await expect(page.getByText("Gift wrapping option")).toBeVisible();

      const userClient = createClient(url, anonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      await userClient.auth.signInWithPassword({ email, password });

      // Simulate an existing approved Phase 11 clarification requirement via DB RPCs to prove Phase 12 preserves it
      const tokenHash = crypto
        .createHash("sha256")
        .update(`p12-${runId}`)
        .digest("hex");

      const { data: sessRow, error: sessErr } = await admin
        .from("clarification_sessions")
        .insert({
          project_id: projectId,
          token_hash: tokenHash,
          status: "active",
          expires_at: "2027-01-30T00:00:00.000Z",
        })
        .select("id")
        .single();
      expect(sessErr).toBeNull();

      const { data: sqRow, error: sqErr } = await admin
        .from("clarification_session_questions")
        .insert({
          session_id: sessRow!.id,
          project_id: projectId,
          stable_question_id: "q-copy",
          question_text: "Who supplies copy?",
          priority: "MEDIUM",
          reason: "Ownership.",
          sort_order: 0,
        })
        .select("id")
        .single();
      expect(sqErr).toBeNull();

      const submitRes = await admin.rpc("submit_clarification_answers", {
        p_token_hash: tokenHash,
        p_answers: [
          {
            sessionQuestionId: sqRow!.id,
            answerStatus: "answered",
            answerText: "Roastery internal team supplies all coffee copy.",
          },
        ],
      });
      expect(submitRes.error).toBeNull();

      const { data: ansRow } = await admin
        .from("clarification_answers")
        .select("id")
        .eq("session_id", sessRow!.id)
        .single();

      // Reload & verify complete 3-message conversation + seed approved requirement via service_role
      await admin
        .from("requirements")
        .insert({
          project_id: projectId,
          source_requirement_id: "req-approved-copy",
          category: "content_ownership",
          title: "Roastery supplies product copy",
          description: "Approved via client clarification answer.",
          status: "confirmed",
          evidence_quote: "Roastery internal team supplies all coffee copy",
          evidence_start: null,
          evidence_end: null,
          verification_status: "verified",
          explanation: "Verified via Phase 11 answer approval.",
          sort_order: 9,
          provenance_type: "clarification_answer",
          source_answer_id: ansRow!.id,
          approved_at: "2026-12-16T08:00:00.000Z",
        })
        .throwOnError();

      // Intercept ONLY Gemini-bound /messages/analyze to run the REAL apply_thread_reanalysis RPC deterministically
      await page.route(
        `**/api/projects/${projectId}/messages/analyze`,
        async (route) => {
          const { data: dbMsgs } = await admin
            .from("client_messages")
            .select(
              "id, sequence_number, label, source_type, body, client_sent_at, analysis_status, created_at"
            )
            .eq("project_id", projectId!)
            .order("sequence_number", { ascending: true });

          const mappedMsgs: ClientMessageItem[] = (dbMsgs ?? []).map((m) => ({
            id: m.id as string,
            sequenceNumber: Number(m.sequence_number),
            label: m.label as string,
            sourceType: m.source_type as ClientMessageItem["sourceType"],
            body: m.body as string,
            clientSentAt: (m.client_sent_at as string | null) ?? null,
            analysisStatus: "analyzed",
            createdAt: m.created_at as string,
          }));

          const nextResult = buildMockMultiMessageResult(mappedMsgs, true);
          const { data: projRevRow } = await admin
            .from("projects")
            .select("scope_revision")
            .eq("id", projectId!)
            .single();

          const { error: applyErr } = await userClient.rpc(
            "apply_thread_reanalysis",
            {
              p_project_id: projectId!,
              p_expected_scope_revision: projRevRow!.scope_revision,
              p_brief_json: nextResult.brief,
              p_requirements: nextResult.requirements,
              p_deliverables: nextResult.deliverables.map((d) => ({
                ...d,
                source: "ai",
                isEdited: false,
              })),
              p_questions: [],
              p_mark_message_ids: null,
            }
          );
          expect(applyErr).toBeNull();

          const projectRes = await page.request.get(`/api/projects/${projectId}`);
          const projectJson = (await projectRes.json()) as { project: unknown };

          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              project: projectJson.project,
              warnings: [],
            }),
          });
        }
      );

      // Append 4th follow-up message in saved workspace UI (hits REAL POST /api/projects/[id]/messages)
      await page
        .getByRole("button", { name: "Add Follow-Up Message to Saved Project" })
        .click();
      await page
        .getByLabel("Follow-Up Message Text")
        .fill("One more email: please also include gift cards for corporate clients.");
      await page
        .getByRole("button", { name: /Save & Re-analyse Thread/ })
        .click();

      await expect(
        page.getByText("Client Conversation Thread (4)")
      ).toBeVisible({ timeout: 15_000 });
      await expect(
        page.getByRole("heading", { name: "Corporate gift cards" })
      ).toBeVisible();
      await expect(page.getByText("Clarified via Answer")).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Roastery supplies product copy" })
      ).toBeVisible();

      // Reload & confirm all 4 messages, follow-up evidence, and preserved clarification survived in Postgres
      await page.reload();
      await expect(
        page.getByText("Client Conversation Thread (4)")
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Corporate gift cards" })
      ).toBeVisible();
      await expect(page.getByText("Clarified via Answer")).toBeVisible();

      // Export Excel via Export menu & confirm multi-message + clarification provenance are present in Confirmed Requirements
      await page.getByTestId("workspace-export-menu-button").click();
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.getByRole("menuitem", { name: /Download Excel/i }).click(),
      ]);
      const downloadPath = await download.path();
      expect(downloadPath).toBeTruthy();

      const wb = new ExcelJS.Workbook();
      await wb.xlsx.readFile(downloadPath!);
      expect(wb.worksheets).toHaveLength(5);
      const confirmedSheet = wb.getWorksheet("Confirmed Requirements");
      let sheetDump = "";
      confirmedSheet?.eachRow((row) => {
        row.eachCell((cell) => {
          sheetDump += ` ${String(cell.value ?? "")}`;
        });
      });
      expect(sheetDump).toContain("Corporate gift cards");
      expect(sheetDump).toContain("[Clarification Answer]");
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

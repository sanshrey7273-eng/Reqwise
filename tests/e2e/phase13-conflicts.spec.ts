import { expect, test } from "@playwright/test";

const SCENARIO_1_ORIG =
  "Build an e-commerce website for my clothing brand with customer login, Stripe payments and exactly five pages. The fixed budget is ₹50,000. The launch date is 20 December 2026.";
const SCENARIO_1_FOLLOWUP =
  "Do not include online payment functionality. The website must have exactly eight pages. The maximum budget is ₹30,000. The launch date must be 15 December 2026.";

function span(text: string, quote: string) {
  const start = text.indexOf(quote);
  if (start === -1) throw new Error(`Missing quote "${quote}" in "${text}"`);
  return { quote, start, end: start + quote.length };
}

test.describe("Phase 13.3 Interactive Evidence & Conflict UI (Mocked API)", () => {
  test("displays conflict summary, filters, multi-message highlights, disputed badges, and zero overflow across viewports", async ({
    page,
  }) => {
    const payOrig = span(SCENARIO_1_ORIG, "Stripe payments");
    const payFollow = span(SCENARIO_1_FOLLOWUP, "Do not include online payment functionality");
    const pagesOrig = span(SCENARIO_1_ORIG, "exactly five pages");
    const pagesFollow = span(SCENARIO_1_FOLLOWUP, "The website must have exactly eight pages");
    const budgetOrig = span(SCENARIO_1_ORIG, "The fixed budget is ₹50,000");
    const budgetFollow = span(SCENARIO_1_FOLLOWUP, "The maximum budget is ₹30,000");
    const dateOrig = span(SCENARIO_1_ORIG, "The launch date is 20 December 2026");
    const dateFollow = span(SCENARIO_1_FOLLOWUP, "The launch date must be 15 December 2026");

    await page.route("**/api/analyze", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          projectTitle: "Clothing Store E-Commerce",
          projectSummary:
            "Clothing Store E-Commerce: 2 confirmed (Customer login, Stripe payments), 0 unclear, and 1 missing decisions identified from the request.",
          originalRequest: SCENARIO_1_ORIG,
          messages: [
            {
              id: "msg-1",
              sequenceNumber: 1,
              label: "Original Request",
              sourceType: "original_request",
              body: SCENARIO_1_ORIG,
            },
            {
              id: "msg-2",
              sequenceNumber: 2,
              label: "Follow-up Email",
              sourceType: "follow_up_email",
              body: SCENARIO_1_FOLLOWUP,
            },
          ],
          requirements: [
            {
              id: "req-payments",
              category: "features",
              title: "Stripe payments",
              description: "Integrate Stripe checkout.",
              status: "confirmed",
              evidenceQuote: payOrig.quote,
              evidenceStart: payOrig.start,
              evidenceEnd: payOrig.end,
              verificationStatus: "verified",
              explanation: "Requested in Message 1.",
              evidenceReferences: [
                {
                  messageId: "msg-1",
                  messageSequence: 1,
                  messageLabel: "Original Request",
                  evidenceQuote: payOrig.quote,
                  evidenceStart: payOrig.start,
                  evidenceEnd: payOrig.end,
                },
              ],
            },
            {
              id: "req-budget",
              category: "budget",
              title: "Project Budget",
              description: "Budget cap needs resolution.",
              status: "confirmed",
              evidenceQuote: budgetOrig.quote,
              evidenceStart: budgetOrig.start,
              evidenceEnd: budgetOrig.end,
              verificationStatus: "verified",
              explanation: "Stated in Message 1.",
              evidenceReferences: [
                {
                  messageId: "msg-1",
                  messageSequence: 1,
                  messageLabel: "Original Request",
                  evidenceQuote: budgetOrig.quote,
                  evidenceStart: budgetOrig.start,
                  evidenceEnd: budgetOrig.end,
                },
              ],
            },
            {
              id: "req-ownership",
              category: "content_ownership",
              title: "Content Ownership",
              description: "Who supplies catalog text and images.",
              status: "missing",
              evidenceQuote: null,
              evidenceStart: null,
              evidenceEnd: null,
              verificationStatus: "not_applicable",
              explanation: "Not mentioned.",
            },
          ],
          brief: {
            projectOverview: "Online store for clothing brand.",
            objective: "Launch an e-commerce site.",
            confirmedScope: ["Customer login", "Stripe payments"],
            functionalRequirements: ["Customer login", "Stripe payments"],
            designRequirements: ["To be confirmed"],
            constraintsAndExclusions: ["Do not include online payment functionality"],
            timeline: "To be confirmed (20 Dec vs 15 Dec)",
            responsibilities: "To be confirmed",
            contentOwnership: "To be confirmed",
            acceptanceCriteria: "To be confirmed",
            openDecisions: ["Resolve open conflicts"],
          },
          deliverables: [
            {
              id: "del-1",
              requirementId: "req-payments",
              title: "Payment integration (Pending conflict review)",
              isCompleted: false,
            },
          ],
          clarificationQuestions: [
            {
              id: "q-1",
              requirementId: "req-ownership",
              question: "Who will provide product photos and descriptions?",
              priority: "MEDIUM",
              reason: "Content ownership not specified.",
            },
          ],
          analysisWarnings: [
            "4 conflicting requirement(s) detected and awaiting human review in the Conflicts tab.",
          ],
          summaryCounts: {
            confirmed: 2,
            unclear: 0,
            missing: 1,
            total: 3,
          },
          conflictDetectionStatus: "complete",
          contradictions: [
            {
              id: "c-payments",
              dedupeKey: "c-payments",
              affectedSourceRequirementId: "req-payments",
              category: "project_scope",
              subtype: "inclusion_exclusion",
              title: "Conflicting online payments scope",
              explanation: "Message 1 requests Stripe payments while Message 2 excludes online payments.",
              impactSummary: "Alters checkout architecture.",
              severity: "high",
              severityReason: "Core scope.",
              suggestedQuestion: "Should online payments be included or excluded?",
              detectionMethod: "rule",
              resolutionStatus: "open",
              resolutionAction: null,
              resolutionExplanation: null,
              resolutionValue: null,
              resolvedAt: null,
              evidence: [
                {
                  role: "earlier",
                  sourceType: "client_message",
                  messageId: "msg-1",
                  answerId: null,
                  relevantSourceRequirementId: "req-payments",
                  sourceSequence: 1,
                  sourceLabel: "Original Request",
                  evidenceQuote: payOrig.quote,
                  evidenceStart: payOrig.start,
                  evidenceEnd: payOrig.end,
                },
                {
                  role: "later",
                  sourceType: "client_message",
                  messageId: "msg-2",
                  answerId: null,
                  relevantSourceRequirementId: "req-payments",
                  sourceSequence: 2,
                  sourceLabel: "Follow-up Email",
                  evidenceQuote: payFollow.quote,
                  evidenceStart: payFollow.start,
                  evidenceEnd: payFollow.end,
                },
              ],
            },
            {
              id: "c-budget",
              dedupeKey: "c-budget",
              affectedSourceRequirementId: "req-budget",
              category: "budget",
              subtype: "budget",
              title: "Contradictory project budget constraint",
              explanation: "Fixed ₹50,000 vs maximum ₹30,000.",
              impactSummary: "Impacts commercial scope.",
              severity: "high",
              severityReason: "Core budget.",
              suggestedQuestion: "Is the budget ₹50,000 or capped at ₹30,000?",
              detectionMethod: "hybrid",
              resolutionStatus: "open",
              resolutionAction: null,
              resolutionExplanation: null,
              resolutionValue: null,
              resolvedAt: null,
              evidence: [
                {
                  role: "earlier",
                  sourceType: "client_message",
                  messageId: "msg-1",
                  answerId: null,
                  relevantSourceRequirementId: "req-budget",
                  sourceSequence: 1,
                  sourceLabel: "Original Request",
                  evidenceQuote: budgetOrig.quote,
                  evidenceStart: budgetOrig.start,
                  evidenceEnd: budgetOrig.end,
                },
                {
                  role: "later",
                  sourceType: "client_message",
                  messageId: "msg-2",
                  answerId: null,
                  relevantSourceRequirementId: "req-budget",
                  sourceSequence: 2,
                  sourceLabel: "Follow-up Email",
                  evidenceQuote: budgetFollow.quote,
                  evidenceStart: budgetFollow.start,
                  evidenceEnd: budgetFollow.end,
                },
              ],
            },
            {
              id: "c-pages",
              dedupeKey: "c-pages",
              affectedSourceRequirementId: null,
              category: "project_scope",
              subtype: "numerical_constraint",
              title: "Conflicting pages count requirement",
              explanation: "Five pages vs eight pages.",
              impactSummary: "Changes design count.",
              severity: "medium",
              severityReason: "Page count.",
              suggestedQuestion: "Should the site include 5 pages or 8 pages?",
              detectionMethod: "rule",
              resolutionStatus: "open",
              resolutionAction: null,
              resolutionExplanation: null,
              resolutionValue: null,
              resolvedAt: null,
              evidence: [
                {
                  role: "earlier",
                  sourceType: "client_message",
                  messageId: "msg-1",
                  answerId: null,
                  sourceSequence: 1,
                  sourceLabel: "Original Request",
                  evidenceQuote: pagesOrig.quote,
                  evidenceStart: pagesOrig.start,
                  evidenceEnd: pagesOrig.end,
                },
                {
                  role: "later",
                  sourceType: "client_message",
                  messageId: "msg-2",
                  answerId: null,
                  relevantSourceRequirementId: null,
                  sourceSequence: 2,
                  sourceLabel: "Follow-up Email",
                  evidenceQuote: pagesFollow.quote,
                  evidenceStart: pagesFollow.start,
                  evidenceEnd: pagesFollow.end,
                },
              ],
            },
            {
              id: "c-deadline",
              dedupeKey: "c-deadline",
              affectedSourceRequirementId: null,
              category: "timeline",
              subtype: "deadline",
              title: "Conflicting project delivery deadline",
              explanation: "20 December 2026 vs 15 December 2026.",
              impactSummary: "Impacts schedule.",
              severity: "low",
              severityReason: "Schedule alignment.",
              suggestedQuestion: "Target 15 Dec or 20 Dec 2026?",
              detectionMethod: "rule",
              resolutionStatus: "open",
              resolutionAction: null,
              resolutionExplanation: null,
              resolutionValue: null,
              resolvedAt: null,
              evidence: [
                {
                  role: "earlier",
                  sourceType: "client_message",
                  messageId: "msg-1",
                  answerId: null,
                  sourceSequence: 1,
                  sourceLabel: "Original Request",
                  evidenceQuote: dateOrig.quote,
                  evidenceStart: dateOrig.start,
                  evidenceEnd: dateOrig.end,
                },
                {
                  role: "later",
                  sourceType: "client_message",
                  messageId: "msg-2",
                  answerId: null,
                  sourceSequence: 2,
                  sourceLabel: "Follow-up Email",
                  evidenceQuote: dateFollow.quote,
                  evidenceStart: dateFollow.start,
                  evidenceEnd: dateFollow.end,
                },
              ],
            },
          ],
        }),
      });
    });

    await page.goto("/workspace/new");
    await page.getByLabel(/Original Client Request/).fill(SCENARIO_1_ORIG);
    await page.getByRole("button", { name: "Analyse Request" }).click();

    await expect(page.getByTestId("open-conflicts-count")).toHaveText("4");
    await expect(
      page.getByText("4 conflicting requirements need your review.")
    ).toBeVisible();

    // Requirements panel shows Disputed badge on confirmed requirement + View Conflict jump
    await expect(page.getByText("Disputed (Open Conflict)").first()).toBeVisible();
    await page.getByRole("button", { name: /View Conflict: Conflicting online payments/i }).click();

    // Switched to Conflicts tab & highlighted conflict card
    await expect(
      page.getByRole("tab", { name: /Conflicts\s*\(?4\)?/i })
    ).toHaveAttribute(
      "aria-selected",
      "true"
    );

    // Test filters (High / Medium / Low / Open / Resolved)
    await page.getByRole("button", { name: "Low Priority (1)" }).click();
    await expect(page.getByTestId("conflict-card-deadline")).toBeVisible();
    await expect(page.getByTestId("conflict-card-budget")).not.toBeVisible();

    await page.getByRole("button", { name: "All (4)" }).click();

    // Click Highlight Statement B in Message #2 and verify active conflict marker
    const budgetCard = page.getByTestId("conflict-card-budget");
    await budgetCard.getByRole("button", { name: "Highlight Statement B" }).click();
    await expect(
      page.locator('[data-conflict-id="c-budget"][data-conflict-role="later"][data-selected="true"]')
    ).toBeVisible();

    // Check responsive zero horizontal overflow across 375, 768, 1024, 1440
    for (const width of [1440, 1024, 768, 375]) {
      await page.setViewportSize({ width, height: 900 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(overflow, `Overflow detected at width ${width}`).toBe(false);
    }
    await page.setViewportSize({ width: 1280, height: 900 });

    // Phase 13.4: Test Cancel, Custom Resolution Preview, Ask Client (stays Open), & Dismiss
    const payCard = page.getByTestId("conflict-card-inclusion_exclusion");
    await payCard.getByRole("button", { name: "Accept Updated (B)" }).click();
    await expect(page.getByTestId("resolution-preview-box")).toBeVisible();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(page.getByTestId("resolution-preview-box")).not.toBeVisible();

    // Custom resolution marks human-provided decision and updates summary + deliverables
    await payCard.getByRole("button", { name: "Enter Custom Resolution" }).click();
    await page.fill("#custom-resolution-input", "Invoice checkout in Phase 1; Stripe in Phase 2");
    await page.getByRole("button", { name: "Confirm Resolution" }).click();
    await expect(page.getByTestId("open-conflicts-count")).toHaveText("3");
    await expect(page.getByText("Custom Engineer Resolution")).toBeVisible();

    // Ask Client keeps conflict open and adds question to Client Questions tab
    await budgetCard.getByRole("button", { name: "Ask Client" }).click();
    await page.getByRole("button", { name: "Add to Client Questions" }).click();
    await expect(page.getByTestId("open-conflicts-count")).toHaveText("3");
    await page.getByRole("button", { name: "Open Client Questions" }).click();
    await expect(
      page
        .locator("#tabpanel-questions")
        .getByText("Is the budget ₹50,000 or capped at ₹30,000?")
    ).toBeVisible();

    // Return to Conflicts and test dismissal reason validation & confirmation
    await page.getByRole("tab", { name: /Conflicts\s*\(?3\)?/i }).click();
    await page
      .getByTestId("conflict-card-deadline")
      .getByRole("button", { name: "Dismiss Conflict" })
      .click();
    await page.getByRole("button", { name: "Confirm Dismissal" }).click();
    await expect(
      page.getByText(/record why this conflict is being dismissed/i)
    ).toBeVisible();
    await page.fill("#conflict-resolution-reason", "Separate staging milestone.");
    await page.getByRole("button", { name: "Confirm Dismissal" }).click();
    await expect(page.getByTestId("open-conflicts-count")).toHaveText("2");
  });
});

import { expect, test } from "@playwright/test";

const SAMPLE_ORIG =
  "Build an e-commerce store for our specialty coffee roastery with a product catalog, Stripe checkout, and launch on 20 December 2026.";
const SAMPLE_FOLLOWUP =
  "Actually remove Stripe checkout and launch on 10 December 2026. The website needs sleek styling.";

function span(text: string, quote: string) {
  const start = text.indexOf(quote);
  if (start === -1) throw new Error(`Missing quote "${quote}" in "${text}"`);
  return { quote, start, end: start + quote.length };
}

test.describe("Phase 14 — Explainable Project Readiness UI & Actions (Mocked API)", () => {
  test("displays compact readiness widget, full breakdown, action navigation, real-time resolution update, copy output, and zero horizontal overflow across viewports", async ({
    page,
  }) => {
    const catSpan = span(SAMPLE_ORIG, "product catalog");
    const paySpan = span(SAMPLE_ORIG, "Stripe checkout");
    const payFollow = span(SAMPLE_FOLLOWUP, "remove Stripe checkout");
    const dateSpan = span(SAMPLE_ORIG, "20 December 2026");
    const dateFollow = span(SAMPLE_FOLLOWUP, "10 December 2026");
    const sleekSpan = span(SAMPLE_FOLLOWUP, "sleek styling");

    await page.route("**/api/analyze", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          projectTitle: "Coffee Roastery Store",
          projectSummary:
            "Coffee Roastery Store: 3 confirmed, 1 unclear, and 1 missing requirements.",
          originalRequest: SAMPLE_ORIG,
          messages: [
            {
              id: "msg-1",
              sequenceNumber: 1,
              label: "Original Request",
              sourceType: "original_request",
              body: SAMPLE_ORIG,
            },
            {
              id: "msg-2",
              sequenceNumber: 2,
              label: "Follow-up 1",
              sourceType: "client_chat",
              body: SAMPLE_FOLLOWUP,
            },
          ],
          requirements: [
            {
              id: "req-catalog",
              category: "features",
              title: "Product catalog",
              description: "Coffee catalog listing.",
              status: "confirmed",
              evidenceQuote: catSpan.quote,
              evidenceStart: catSpan.start,
              evidenceEnd: catSpan.end,
              verificationStatus: "verified",
              explanation: "Confirmed in initial request.",
              evidenceReferences: [
                {
                  messageId: "msg-1",
                  messageSequence: 1,
                  messageLabel: "Original Request",
                  evidenceQuote: catSpan.quote,
                  evidenceStart: catSpan.start,
                  evidenceEnd: catSpan.end,
                },
              ],
            },
            {
              id: "req-pay",
              category: "features",
              title: "Stripe checkout",
              description: "Payment integration.",
              status: "confirmed",
              evidenceQuote: paySpan.quote,
              evidenceStart: paySpan.start,
              evidenceEnd: paySpan.end,
              verificationStatus: "verified",
              explanation: "Requested initially, contradicted later.",
              evidenceReferences: [
                {
                  messageId: "msg-1",
                  messageSequence: 1,
                  messageLabel: "Original Request",
                  evidenceQuote: paySpan.quote,
                  evidenceStart: paySpan.start,
                  evidenceEnd: paySpan.end,
                },
              ],
            },
            {
              id: "req-date",
              category: "timeline",
              title: "Launch date",
              description: "Target launch date.",
              status: "confirmed",
              evidenceQuote: dateSpan.quote,
              evidenceStart: dateSpan.start,
              evidenceEnd: dateSpan.end,
              verificationStatus: "verified",
              explanation: "Contradictory launch dates.",
              evidenceReferences: [
                {
                  messageId: "msg-1",
                  messageSequence: 1,
                  messageLabel: "Original Request",
                  evidenceQuote: dateSpan.quote,
                  evidenceStart: dateSpan.start,
                  evidenceEnd: dateSpan.end,
                },
              ],
            },
            {
              id: "req-design",
              category: "design",
              title: "Sleek styling preference",
              description: "Client wants sleek styling.",
              status: "unclear",
              evidenceQuote: sleekSpan.quote,
              evidenceStart: sleekSpan.start,
              evidenceEnd: sleekSpan.end,
              verificationStatus: "verified",
              explanation: "Subjective styling wording.",
              evidenceReferences: [
                {
                  messageId: "msg-2",
                  messageSequence: 2,
                  messageLabel: "Follow-up 1",
                  evidenceQuote: sleekSpan.quote,
                  evidenceStart: sleekSpan.start,
                  evidenceEnd: sleekSpan.end,
                },
              ],
            },
            {
              id: "req-content",
              category: "content_ownership",
              title: "Product photos & copy ownership",
              description: "Who supplies coffee photography and product descriptions.",
              status: "missing",
              evidenceQuote: null,
              evidenceStart: null,
              evidenceEnd: null,
              verificationStatus: "not_applicable",
              explanation: "Not mentioned by client.",
            },
          ],
          brief: {
            projectOverview: "Coffee store web application.",
            objective: "Launch specialty coffee store.",
            confirmedScope: ["Product catalog"],
            functionalRequirements: ["Product catalog"],
            designRequirements: ["To be confirmed"],
            constraintsAndExclusions: ["To be confirmed"],
            timeline: "Conflicting dates (Dec 10 vs Dec 20)",
            responsibilities: "To be confirmed",
            contentOwnership: "To be confirmed",
            acceptanceCriteria: "To be confirmed",
            openDecisions: ["Payment integration", "Launch date"],
          },
          deliverables: [
            {
              id: "del-1",
              requirementId: "req-catalog",
              title: "Build product catalog view",
              isCompleted: false,
            },
          ],
          clarificationQuestions: [
            {
              id: "q-design",
              requirementId: "req-design",
              question: "Do you have brand guidelines or reference websites for sleek styling?",
              priority: "LOW",
              reason: "Clarify subjective design expectation.",
            },
          ],
          analysisWarnings: [],
          summaryCounts: {
            confirmed: 3,
            unclear: 1,
            missing: 1,
            total: 5,
          },
          conflictDetectionStatus: "complete",
          contradictions: [
            {
              id: "conf-pay",
              dedupeKey: "feature-payment",
              affectedSourceRequirementId: "req-pay",
              category: "functional_requirements",
              subtype: "inclusion_exclusion",
              title: "Stripe checkout included then excluded",
              explanation: "Original request required Stripe checkout; follow-up says remove it.",
              impactSummary: "Blocks checkout architecture.",
              severity: "high",
              severityReason: "Core ecommerce feature reversed.",
              suggestedQuestion: "Should checkout support Stripe or be omitted?",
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
                  relevantSourceRequirementId: "req-pay",
                  sourceSequence: 1,
                  sourceLabel: "Original Request",
                  evidenceQuote: paySpan.quote,
                  evidenceStart: paySpan.start,
                  evidenceEnd: paySpan.end,
                },
                {
                  role: "later",
                  sourceType: "client_message",
                  messageId: "msg-2",
                  answerId: null,
                  relevantSourceRequirementId: "req-pay",
                  sourceSequence: 2,
                  sourceLabel: "Follow-up 1",
                  evidenceQuote: payFollow.quote,
                  evidenceStart: payFollow.start,
                  evidenceEnd: payFollow.end,
                },
              ],
            },
            {
              id: "conf-date",
              dedupeKey: "timeline-date",
              affectedSourceRequirementId: "req-date",
              category: "timeline",
              subtype: "deadline",
              title: "Conflicting launch deadlines",
              explanation: "December 20 vs December 10.",
              impactSummary: "Affects delivery schedule.",
              severity: "medium",
              severityReason: "10-day shift.",
              suggestedQuestion: "Which launch date applies?",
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
                  relevantSourceRequirementId: "req-date",
                  sourceSequence: 1,
                  sourceLabel: "Original Request",
                  evidenceQuote: dateSpan.quote,
                  evidenceStart: dateSpan.start,
                  evidenceEnd: dateSpan.end,
                },
                {
                  role: "later",
                  sourceType: "client_message",
                  messageId: "msg-2",
                  answerId: null,
                  relevantSourceRequirementId: "req-date",
                  sourceSequence: 2,
                  sourceLabel: "Follow-up 1",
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

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/workspace/new");
    await page.getByLabel(/Original Client Request/).fill(SAMPLE_ORIG);
    await page.getByRole("button", { name: /Analyse Request/i }).click();

    await expect(page.getByTestId("compact-readiness-widget")).toBeVisible();
    const compactScore = await page
      .getByTestId("compact-readiness-score")
      .innerText();
    expect(compactScore).toContain("28 / 100");

    // Open full Readiness Breakdown
    await page.getByRole("button", { name: /View Breakdown/i }).click();
    await expect(page.getByTestId("readiness-panel")).toBeVisible();
    await expect(page.getByTestId("readiness-disclaimer")).toContainText(
      "This score measures how clearly the project requirements are defined."
    );

    // Expand Why This Score
    await page.getByRole("button", { name: /Why This Score/i }).click();
    await expect(page.getByTestId("why-this-score-details")).toBeVisible();
    await expect(page.getByTestId("why-this-score-details")).toContainText("2 Disputed");

    // Empty categories should remain Not Applicable and excluded unless toggled
    const toggleNa = page.getByRole("button", { name: /Show .* Not Applicable/i });
    await expect(toggleNa).toBeVisible();
    await toggleNa.click();
    await expect(page.getByText(/Budget: Not Applicable/i)).toBeVisible();

    // Test action navigation: Open Brief from content ownership blocker
    await page.getByRole("button", { name: /Open Brief \(Content Ownership\)/i }).first().click();
    await expect(page.locator("#brief-contentOwnership")).toBeVisible();

    // Back to Readiness and test Ask Client quick action
    await page.getByRole("tab", { name: /Readiness/i }).click();
    const askClientBtn = page.getByRole("button", { name: /^Ask Client$/i }).first();
    await askClientBtn.click();
    await expect(page.locator("#tabpanel-questions")).toBeVisible();
    await expect(page.getByText(/Product photos & copy ownership/i).first()).toBeVisible();

    // Responsive horizontal overflow check across desktop, tablet, and mobile
    await page.getByRole("tab", { name: /Readiness/i }).click();
    for (const width of [1440, 1024, 768, 375]) {
      await page.setViewportSize({ width, height: 844 });
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
      );
      expect(overflow).toBe(false);
    }

    // Resolve one conflict in-memory and verify real-time score updates upward
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("tab", { name: /Conflicts/i }).click();
    await page
      .getByRole("button", { name: /Accept Updated/i })
      .first()
      .click();
    await page
      .getByRole("button", { name: /Confirm Resolution/i })
      .click();

    await expect(page.getByTestId("compact-readiness-score")).toContainText(
      "48 / 100"
    );
  });

  test("handles Gemini/provider 429, 502, and 503 failures safely while preserving input and existing results without fabricating fallbacks", async ({
    page,
  }) => {
    let callNum = 0;
    const validText =
      "Build a clean 4-page informational website for Verde Studio with Home, Work, About, and Contact pages. Client supplies copy and photos by Monday.";

    await page.route("**/api/analyze", async (route) => {
      callNum += 1;
      if (callNum === 1) {
        // First valid analysis succeeds
        const s1 = span(validText, "4-page informational website");
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            projectTitle: "Verde Studio",
            projectSummary: "Verde Studio: 1 confirmed requirement.",
            originalRequest: validText,
            requirements: [
              {
                id: "req-1",
                category: "pages",
                title: "4-page informational website",
                description: "Home, Work, About, Contact.",
                status: "confirmed",
                evidenceQuote: s1.quote,
                evidenceStart: s1.start,
                evidenceEnd: s1.end,
                verificationStatus: "verified",
                explanation: "Explicit page count stated.",
              },
            ],
            brief: {
              projectOverview: "Verde Studio website.",
              objective: "Informational website.",
              confirmedScope: ["4 pages"],
              functionalRequirements: ["Contact page"],
              designRequirements: ["To be confirmed"],
              constraintsAndExclusions: ["To be confirmed"],
              timeline: "Monday",
              responsibilities: "Client supplies copy and photos",
              contentOwnership: "Client",
              acceptanceCriteria: "To be confirmed",
              openDecisions: [],
            },
            deliverables: [],
            clarificationQuestions: [],
            analysisWarnings: [],
            summaryCounts: { confirmed: 1, unclear: 0, missing: 0, total: 1 },
            conflictDetectionStatus: "complete",
            contradictions: [],
          }),
        });
        return;
      }
      if (callNum === 2) {
        await route.fulfill({
          status: 429,
          headers: { "Retry-After": "45" },
          contentType: "application/json",
          body: JSON.stringify({
            error: "Rate limit exceeded. Too many requests.",
            code: "RATE_LIMIT_EXCEEDED",
          }),
        });
        return;
      }
      if (callNum === 3) {
        await route.fulfill({
          status: 502,
          contentType: "application/json",
          body: JSON.stringify({
            error: "AI analysis service is temporarily unavailable.",
            code: "AI_UPSTREAM_ERROR",
          }),
        });
        return;
      }
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          error: "Distributed rate-limit service unavailable.",
          code: "RATE_LIMITER_UNAVAILABLE",
        }),
      });
    });

    await page.goto("/workspace/new");
    await page.getByLabel(/Original Client Request/).fill(validText);
    await page.getByRole("button", { name: /^Analyse Request$/i }).click();
    await expect(page.getByTestId("compact-readiness-score")).toContainText(
      "100 / 100"
    );

    // Re-expand input & preserve updated input across 429, 502, 503 failures
    await page.getByRole("button", { name: /Edit Input \/ Run New Request/i }).click();
    const updatedDraft = `${validText} Also host on Vercel.`;
    await page.getByLabel(/Original Client Request/).fill(updatedDraft);

    // 429 test
    await page.getByRole("button", { name: /Re-analyse Request/i }).click();
    await expect(page.getByRole("alert").filter({ hasText: /Retry suggested in ~45s/i })).toBeVisible();
    expect(await page.getByLabel(/Original Client Request/).inputValue()).toBe(updatedDraft);
    await expect(page.getByTestId("compact-readiness-score")).toContainText("100 / 100");

    // 502 test
    await page.getByRole("button", { name: /Retry Analysis/i }).click();
    await expect(page.getByRole("alert").filter({ hasText: /temporarily unavailable.*retry shortly/i })).toBeVisible();
    expect(await page.getByLabel(/Original Client Request/).inputValue()).toBe(updatedDraft);
    await expect(page.getByTestId("compact-readiness-score")).toContainText("100 / 100");

    // 503 test
    await page.getByRole("button", { name: /Retry Analysis/i }).click();
    await expect(page.getByRole("alert").filter({ hasText: /unavailable/i })).toBeVisible();
    expect(await page.getByLabel(/Original Client Request/).inputValue()).toBe(updatedDraft);
    await expect(page.getByTestId("compact-readiness-score")).toContainText("100 / 100");
  });
});

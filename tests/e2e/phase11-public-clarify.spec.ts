import { expect, test } from "@playwright/test";

const MOCK_ACTIVE_TOKEN = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-AbCdE";
const MOCK_Q1 = "11111111-1111-4111-8111-111111111111";
const MOCK_Q2 = "22222222-2222-4222-8222-222222222222";
const MOCK_Q3 = "33333333-3333-4333-8333-333333333333";

test.describe("Phase 11.3 & 11.4 Public Client Clarification Q&A Portal (Mocked API)", () => {
  test("renders active questionnaire without login, preserves entered answers on recoverable error, and transitions to submitted state on retry", async ({
    browser,
  }) => {
    // Separate unauthenticated browser context (no cookies/session)
    const context = await browser.newContext();
    const page = await context.newPage();

    await page.route(`**/api/clarify/${MOCK_ACTIVE_TOKEN}`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "active",
          questionnaireReady: true,
          submissionReady: true,
          projectTitle: "Specialty Coffee Roastery",
          clientLabel: "Founder Review",
          expiresAt: "2026-12-30T12:00:00.000Z",
          questions: [
            {
              id: MOCK_Q1,
              questionText: "Which shipping regions must be supported at launch?",
              priority: "HIGH",
              isRequired: true,
              sortOrder: 0,
            },
            {
              id: MOCK_Q2,
              questionText: "Do you need automated inventory stock tracking?",
              priority: "MEDIUM",
              isRequired: true,
              sortOrder: 1,
            },
            {
              id: MOCK_Q3,
              questionText: "Any preferred typography or photography guidelines?",
              priority: "LOW",
              isRequired: false,
              sortOrder: 2,
            },
          ],
        }),
      });
    });

    let submitAttempt = 0;
    await page.route(
      `**/api/clarify/${MOCK_ACTIVE_TOKEN}/submit`,
      async (route) => {
        submitAttempt += 1;
        if (submitAttempt === 1) {
          await route.fulfill({
            status: 503,
            contentType: "application/json",
            body: JSON.stringify({
              error: "Temporary database outage. Please retry.",
              code: "SERVICE_UNAVAILABLE",
            }),
          });
          return;
        }
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            submitted: true,
            status: "submitted",
            answerCount: 3,
            submittedAt: "2026-12-16T11:00:00.000Z",
          }),
        });
      }
    );

    await page.goto(`/clarify/${MOCK_ACTIVE_TOKEN}`);
    await expect(page).toHaveURL(new RegExp(`/clarify/${MOCK_ACTIVE_TOKEN}`));

    await expect(
      page.getByRole("heading", { name: "Specialty Coffee Roastery" })
    ).toBeVisible();
    await expect(
      page.getByText("Progress: 0 of 3 questions addressed")
    ).toBeVisible();
    await expect(page.getByText("Required", { exact: true })).toHaveCount(2);
    await expect(page.getByText("Optional", { exact: true })).toHaveCount(1);

    const submitBtn = page.getByRole("button", { name: "Submit Answers" });
    await expect(submitBtn).toBeEnabled();

    // Clicking submit before answering required items shows inline validation errors
    await submitBtn.click();
    await expect(
      page.getByText(/This required question needs a selected status/).first()
    ).toBeVisible();

    // Answer Q1, mark Q2 Needs Discussion, mark Q3 Not Applicable
    const q1Textarea = page.locator(`#question-answer-${MOCK_Q1}`);
    await q1Textarea.fill("Domestic shipping across India and US only.");

    await page
      .locator(`input[name="status-${MOCK_Q2}"][value="needs_discussion"]`)
      .check();
    await page
      .locator(`input[name="status-${MOCK_Q3}"][value="not_applicable"]`)
      .check();

    await expect(
      page.getByText("Progress: 3 of 3 questions addressed")
    ).toBeVisible();
    await expect(page.getByText("Required completed: 2/2")).toBeVisible();

    // Enforce 2000 character bound visually
    await q1Textarea.fill("x".repeat(2001));
    await page.getByRole("button", { name: "Validate Responses" }).click();
    await expect(page.getByText(/2,000 character limit/)).toBeVisible();

    // Restore valid text
    await q1Textarea.fill("Domestic shipping across India and US only.");

    // Verify 375px mobile viewport has zero horizontal overflow while active
    await page.setViewportSize({ width: 375, height: 812 });
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow).toBe(false);

    // First submit attempt fails with 503; entered answer MUST stay intact
    await submitBtn.click();
    await expect(
      page.getByText("Temporary database outage. Please retry.")
    ).toBeVisible();
    await expect(q1Textarea).toHaveValue(
      "Domestic shipping across India and US only."
    );

    // Second submit attempt succeeds and transitions to honest confirmation screen
    await submitBtn.click();
    await expect(
      page.getByRole("heading", { name: "Clarification Responses Submitted" })
    ).toBeVisible();
    await expect(page.getByText(/3 response\(s\)/)).toBeVisible();

    await context.close();
  });

  test("renders honest non-leaking states for invalid, expired, revoked, and submitted links", async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();

    await page.route("**/api/clarify/invalid-token-sample", async (route) => {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({
          code: "INVALID_CLARIFICATION_LINK",
          error: "This clarification link is invalid or unavailable.",
          questionnaireReady: false,
          submissionReady: false,
        }),
      });
    });
    await page.goto("/clarify/invalid-token-sample");
    await expect(
      page.getByRole("heading", { name: "Invalid or Unavailable Clarification Link" })
    ).toBeVisible();

    await page.route("**/api/clarify/expired-token-sample", async (route) => {
      await route.fulfill({
        status: 410,
        contentType: "application/json",
        body: JSON.stringify({
          status: "expired",
          code: "SESSION_EXPIRED",
          error: "This clarification link has expired.",
          expiresAt: "2026-12-10T00:00:00.000Z",
          questionnaireReady: false,
          submissionReady: false,
        }),
      });
    });
    await page.goto("/clarify/expired-token-sample");
    await expect(
      page.getByRole("heading", { name: "Clarification Link Expired" })
    ).toBeVisible();

    await page.route("**/api/clarify/revoked-token-sample", async (route) => {
      await route.fulfill({
        status: 410,
        contentType: "application/json",
        body: JSON.stringify({
          status: "revoked",
          code: "SESSION_REVOKED",
          error: "This clarification link has been revoked and is no longer available.",
          questionnaireReady: false,
          submissionReady: false,
        }),
      });
    });
    await page.goto("/clarify/revoked-token-sample");
    await expect(
      page.getByRole("heading", { name: "Clarification Link Unavailable" })
    ).toBeVisible();

    await page.route("**/api/clarify/submitted-token-sample", async (route) => {
      await route.fulfill({
        status: 409,
        contentType: "application/json",
        body: JSON.stringify({
          status: "submitted",
          code: "SESSION_ALREADY_SUBMITTED",
          error: "Responses for this clarification link have already been submitted.",
          questionnaireReady: false,
          submissionReady: false,
        }),
      });
    });
    await page.goto("/clarify/submitted-token-sample");
    await expect(
      page.getByRole("heading", { name: "Clarification Responses Already Submitted" })
    ).toBeVisible();

    await context.close();
  });
});

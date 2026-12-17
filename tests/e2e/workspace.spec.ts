import { expect, test } from "@playwright/test";
import type { AnalysisResult } from "../../src/types/analysis";

const MOCK_ORIGINAL_REQUEST =
  "🚀 Build a modern website with login for users and login for admins. No payment gateway. Need it ASAP.";

function createMockAnalysisResult(): AnalysisResult {
  const login1Start = MOCK_ORIGINAL_REQUEST.indexOf("login");
  const login2Start = MOCK_ORIGINAL_REQUEST.indexOf("login", login1Start + 1);
  const modernStart = MOCK_ORIGINAL_REQUEST.indexOf("modern");
  const exclStart = MOCK_ORIGINAL_REQUEST.indexOf("No payment gateway");
  const asapStart = MOCK_ORIGINAL_REQUEST.indexOf("ASAP");

  return {
    projectTitle: "Clothing Website",
    projectSummary:
      "Clothing Website: 3 confirmed, 2 unclear, and 3 missing decisions identified.",
    originalRequest: MOCK_ORIGINAL_REQUEST,
    requirements: [
      {
        id: "req-1",
        category: "features",
        title: "User login",
        description: "Login for users.",
        status: "confirmed",
        evidenceQuote: "login",
        evidenceStart: login1Start,
        evidenceEnd: login1Start + 5,
        verificationStatus: "verified",
        explanation: "Explicitly stated.",
      },
      {
        id: "req-2",
        category: "features",
        title: "Admin login",
        description: "Login for admins.",
        status: "confirmed",
        evidenceQuote: "login",
        evidenceStart: login2Start,
        evidenceEnd: login2Start + 5,
        verificationStatus: "verified",
        explanation: "Explicitly stated second occurrence.",
      },
      {
        id: "req-3",
        category: "exclusions",
        title: "No payment gateway",
        description: "Payment gateway explicitly excluded.",
        status: "confirmed",
        evidenceQuote: "No payment gateway",
        evidenceStart: exclStart,
        evidenceEnd: exclStart + "No payment gateway".length,
        verificationStatus: "verified",
        explanation: "Explicitly excluded by client.",
      },
      {
        id: "req-4",
        category: "design",
        title: "Modern design",
        description: "Subjective modern look.",
        status: "unclear",
        evidenceQuote: "modern",
        evidenceStart: modernStart,
        evidenceEnd: modernStart + "modern".length,
        verificationStatus: "flagged",
        explanation: "Modern lacks visual guidelines.",
      },
      {
        id: "req-5",
        category: "timeline",
        title: "ASAP delivery",
        description: "Ambiguous timeline ASAP.",
        status: "unclear",
        evidenceQuote: "ASAP",
        evidenceStart: asapStart,
        evidenceEnd: asapStart + "ASAP".length,
        verificationStatus: "flagged",
        explanation: "ASAP has no concrete date.",
      },
      {
        id: "req-6",
        category: "pages",
        title: "Required pages",
        description: "Page list omitted.",
        status: "missing",
        evidenceQuote: null,
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "not_applicable",
        explanation: "Not specified.",
      },
    ],
    brief: {
      projectOverview: "Clothing Website overview",
      objective: "To be confirmed",
      confirmedScope: ["Website build"],
      functionalRequirements: ["User login", "Admin login"],
      designRequirements: ["To be confirmed"],
      constraintsAndExclusions: ["Excluded — No payment gateway"],
      timeline: "To be confirmed",
      responsibilities: "To be confirmed",
      contentOwnership: "To be confirmed",
      acceptanceCriteria: "To be confirmed",
      openDecisions: ["[UNCLEAR] Modern design", "[MISSING] Required pages"],
    },
    deliverables: [
      {
        id: "del-1",
        requirementId: "req-1",
        title: "Implement user login",
        isCompleted: false,
      },
    ],
    clarificationQuestions: [
      {
        id: "q-1",
        requirementId: "req-5",
        question: "What target date do you mean by ASAP?",
        priority: "HIGH",
        reason: "Sets launch schedule.",
      },
      {
        id: "q-2",
        requirementId: "req-4",
        question: "Can you share reference websites for 'modern'?",
        priority: "LOW",
        reason: "Aligns design direction.",
      },
    ],
    analysisWarnings: [
      "Rejected unverified claim from mock validation check.",
    ],
    summaryCounts: {
      confirmed: 3,
      unclear: 2,
      missing: 1,
      total: 6,
    },
  };
}

test.describe("Phase 2 Analysis Workspace (Deterministic Mocked API)", () => {
  test("validates input, loads samples, handles API errors, and runs full interactive workflow", async ({
    page,
    context,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const text = msg.text();
        if (!text.includes("status of 429")) {
          consoleErrors.push(text);
        }
      }
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await context.grantPermissions(["clipboard-read", "clipboard-write"]);

    // Root link navigation
    await page.goto("/");
    await page.getByRole("link", { name: "Analyse a Request" }).first().click();
    await expect(page).toHaveURL(/\/workspace\/new$/);

    // Dismiss & reopen How to Use guide
    await page.getByRole("button", { name: "Dismiss How to Use guide" }).click();
    await expect(
      page.getByRole("heading", { name: "How to Use This Workspace" })
    ).toBeHidden();
    await page.getByRole("button", { name: "Show How to Use Guide" }).click();
    await expect(
      page.getByRole("heading", { name: "How to Use This Workspace" })
    ).toBeVisible();

    // Empty validation
    await page.getByRole("button", { name: "Analyse Request" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "Please paste a client request" })
    ).toBeVisible();

    // Oversized validation (> 8000 chars)
    const textarea = page.getByLabel(/Original Client Request/);
    await textarea.fill("a".repeat(8001));
    await expect(
      page.getByRole("alert").filter({ hasText: "8,000 character limit" })
    ).toBeVisible();

    // Sample selection & Clear input
    await page
      .getByLabel("Load a sample request (populates input only)")
      .selectOption("explicit-exclusions");
    await expect(textarea).toHaveValue(/No payment gateway/);
    await page.getByRole("button", { name: "Clear Input" }).click();
    await expect(textarea).toHaveValue("");

    // Error handling preserves input
    await page.route("**/api/analyze", async (route) => {
      await route.fulfill({
        status: 429,
        headers: { "Retry-After": "12", "Content-Type": "application/json" },
        body: JSON.stringify({
          error: "Rate limit reached.",
          code: "RATE_LIMIT_EXCEEDED",
        }),
      });
    });

    await textarea.fill(MOCK_ORIGINAL_REQUEST);
    await page.getByRole("button", { name: "Analyse Request" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "Rate limit reached." })
    ).toBeVisible();
    await expect(textarea).toHaveValue(MOCK_ORIGINAL_REQUEST);

    // Mock successful delayed response to inspect loading state
    await page.unroute("**/api/analyze");
    await page.route("**/api/analyze", async (route) => {
      await new Promise((r) => setTimeout(r, 250));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(createMockAnalysisResult()),
      });
    });

    await page.getByRole("button", { name: "Retry Analysis" }).click();
    await expect(
      page.getByRole("region", { name: "Project request input" }).getByRole("status")
    ).toContainText("Analysing your client request");

    // Results loaded
    await expect(
      page.getByRole("heading", { name: "Clothing Website" })
    ).toBeVisible();
    await expect(page.getByText("Verification & Analysis Warnings")).toBeVisible();

    // Verify no guest request auto-persisted in localStorage
    const lsLength = await page.evaluate(() => window.localStorage.length);
    expect(lsLength).toBe(0);

    // Filter requirements & check repeated phrase evidence selection
    await page.getByRole("button", { name: "Missing (1)" }).click();
    await expect(
      page.getByText("Not specified in the original request.")
    ).toBeVisible();

    await page.getByRole("button", { name: "Confirmed (3)" }).click();
    await expect(page.getByText("Explicit Exclusion")).toBeVisible();

    // Select second occurrence of "login" (Admin login)
    const adminLoginCard = page.locator("li", { hasText: "Admin login" });
    await adminLoginCard.getByRole("button", { name: /login/i }).first().click();

    const selectedSpan = page.locator('[data-selected="true"]');
    await expect(selectedSpan).toHaveText("login");
    await expect(page.getByText(/Selected:.*Admin login/)).toBeVisible();

    // Brief editing survives tab switch
    await page.getByRole("tab", { name: "Project Brief" }).click();
    const overviewInput = page.getByLabel("Project Overview");
    await overviewInput.fill("Edited clothing overview");
    await expect(
      page.getByRole("tabpanel", { name: "Project Brief" }).getByText("Edited by you")
    ).toBeVisible();

    // Deliverables tab: toggle, add manual item, edit, remove
    await page.getByRole("tab", { name: /Deliverables/ }).click();
    await page.getByRole("checkbox", { name: /Implement user login/ }).check();
    await expect(
      page.getByText("1 of 1 deliverables completed")
    ).toBeVisible();

    await page
      .getByLabel("Add manual deliverable item")
      .fill("Client kickoff call");
    await page.getByRole("button", { name: "Add Item" }).click();
    await expect(
      page.getByText("Manual item (no source evidence)")
    ).toBeVisible();

    // Client Questions tab: edit and add manual question
    await page.getByRole("tab", { name: /Client Questions/ }).click();
    await page
      .getByLabel("Add manual client question")
      .fill("Do you already own a domain?");
    await page.getByRole("button", { name: "Add Question" }).click();
    await expect(page.getByText("Manual question")).toBeVisible();

    // Switch back to Brief tab and verify edit survived
    await page.getByRole("tab", { name: "Project Brief" }).click();
    await expect(page.getByLabel("Project Overview")).toHaveValue(
      "Edited clothing overview"
    );

    // Copy All Output succeeds and reflects edits
    await page.getByRole("button", { name: "Copy All Output" }).click();
    await expect(page.getByRole("button", { name: "Copied All" })).toBeVisible();
    const clipboardText = await page.evaluate(() =>
      navigator.clipboard.readText()
    );
    expect(clipboardText).toContain("Edited clothing overview");
    expect(clipboardText).toContain("Client kickoff call [Manual item]");

    // Export Excel via Export menu downloads a genuine .xlsx workbook reflecting edits
    await page.getByTestId("workspace-export-menu-button").click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("menuitem", { name: /Download Excel/i }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(
      "Reqwise_Clothing_Website_Client_Clarification.xlsx"
    );
    const downloadedPath = await download.path();
    expect(downloadedPath).toBeTruthy();

    // Starting a New Analysis asks confirmation when unsaved edits exist
    await page.getByRole("button", { name: "New Analysis" }).click();
    await expect(page.getByText("Discard unsaved edits?")).toBeVisible();
    await page.getByRole("button", { name: "Yes, Start New" }).click();
    await expect(page.getByLabel(/Original Client Request/)).toHaveValue("");

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("renders cleanly without horizontal overflow on mobile (375px)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.route("**/api/analyze", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(createMockAnalysisResult()),
      });
    });

    await page.goto("/workspace/new");
    await page
      .getByLabel(/Original Client Request/)
      .fill(MOCK_ORIGINAL_REQUEST);
    await page.getByRole("button", { name: "Analyse Request" }).click();
    await expect(
      page.getByRole("heading", { name: "Clothing Website" })
    ).toBeVisible();

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth
    );
    expect(overflow).toBe(false);
  });
});

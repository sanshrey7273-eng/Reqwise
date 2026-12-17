import fs from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import type { AnalysisResult } from "../../src/types/analysis";

const ARTIFACT_DIR =
  "C:/Users/Sanshrey/.gemini/antigravity/brain/14ce2405-1953-4b5b-a406-c5d0ec08e306";

async function extractPdfText(filePath: string): Promise<{
  numPages: number;
  text: string;
}> {
  const bytes = new Uint8Array(fs.readFileSync(filePath));
  const loadingTask = pdfjsLib.getDocument({
    data: bytes,
    useSystemFonts: true,
    disableFontFace: true,
  });
  const pdf = await loadingTask.promise;
  let full = "";
  for (let p = 1; p <= pdf.numPages; p += 1) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    full +=
      tc.items.map((x) => ("str" in x ? x.str : "")).join(" ") + "\n";
  }
  await loadingTask.destroy();
  return { numPages: pdf.numPages, text: full };
}

function makeCoffeeMockResult(): AnalysisResult {
  const originalRequest =
    "Build an online store for our specialty coffee roastery with product catalog, roast filter, shopping cart, customer accounts, and Stripe checkout. Budget ₹4,50,000. Launch next month.";
  const catStart = originalRequest.indexOf("product catalog, roast filter");
  const cartStart = originalRequest.indexOf(
    "shopping cart, customer accounts, and Stripe checkout"
  );
  const budgetStart = originalRequest.indexOf("Budget ₹4,50,000");
  const launchStart = originalRequest.indexOf("Launch next month");

  return {
    projectTitle: "Specialty Coffee Roastery Store",
    projectSummary:
      "Specialty Coffee Roastery Store: 3 confirmed, 1 unclear, and 1 missing requirements.",
    originalRequest,
    summaryCounts: { confirmed: 3, unclear: 1, missing: 1, total: 5 },
    analysisWarnings: [],
    requirements: [
      {
        id: "req-1",
        category: "features",
        title: "Product Catalog & Roast Filter",
        description: "Customers browse coffees and filter by roast profile.",
        status: "confirmed",
        evidenceQuote: "product catalog, roast filter",
        evidenceStart: catStart,
        evidenceEnd: catStart + "product catalog, roast filter".length,
        verificationStatus: "verified",
        explanation: "Explicitly stated in original client request.",
        provenanceType: "original_request",
      },
      {
        id: "req-2",
        category: "features",
        title: "Shopping Cart, Accounts & Stripe Checkout",
        description:
          "Customer login accounts, persistent cart, and Stripe payments.",
        status: "confirmed",
        evidenceQuote: "shopping cart, customer accounts, and Stripe checkout",
        evidenceStart: cartStart,
        evidenceEnd:
          cartStart +
          "shopping cart, customer accounts, and Stripe checkout".length,
        verificationStatus: "verified",
        explanation: "Explicitly stated in original client request.",
        provenanceType: "original_request",
      },
      {
        id: "req-3",
        category: "budget",
        title: "Approved INR Budget Ceiling",
        description: "Budget stated as ₹4,50,000.",
        status: "confirmed",
        evidenceQuote: "Budget ₹4,50,000",
        evidenceStart: budgetStart,
        evidenceEnd: budgetStart + "Budget ₹4,50,000".length,
        verificationStatus: "verified",
        explanation: "Explicit budget allocation provided.",
        provenanceType: "original_request",
      },
      {
        id: "req-4",
        category: "timeline",
        title: "Launch Next Month Window",
        description: "Target launch next month needs exact go-live date.",
        status: "unclear",
        evidenceQuote: "Launch next month",
        evidenceStart: launchStart,
        evidenceEnd: launchStart + "Launch next month".length,
        verificationStatus: "flagged",
        explanation: "Confirm exact target release date and testing buffer.",
        provenanceType: "original_request",
      },
      {
        id: "req-5",
        category: "content_ownership",
        title: "Product Photography & Copy Ownership",
        description:
          "Clarify who provides roast imagery and product descriptions.",
        status: "missing",
        evidenceQuote: null,
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "not_applicable",
        explanation: "Missing asset ownership slows catalog setup.",
        provenanceType: "original_request",
      },
    ],
    brief: {
      projectOverview:
        "Direct-to-consumer e-commerce store for a specialty coffee roastery featuring roast filters, accounts, and Stripe checkout.",
      objective: "Launch a high-converting coffee store.",
      confirmedScope: [
        "Product catalog & roast filter",
        "Shopping cart & customer accounts",
        "Stripe checkout",
        "₹4,50,000 budget",
      ],
      functionalRequirements: [
        "Filter catalog by roast profile",
        "Customer checkout with Stripe",
      ],
      designRequirements: ["Clean modern storefront UI"],
      constraintsAndExclusions: ["INR budget ceiling ₹4,50,000"],
      timeline: "Next month (exact target date TBD)",
      responsibilities:
        "Client supplies roast imagery; Engineering delivers storefront.",
      contentOwnership: "Client owns product photography and descriptions.",
      acceptanceCriteria:
        "Stripe test transaction succeeds end-to-end before launch.",
      openDecisions: ["Confirm exact launch calendar date"],
    },
    deliverables: [
      {
        id: "del-1",
        requirementId: "req-1",
        title: "Storefront Catalog & Roast Filter",
        isCompleted: false,
      },
      {
        id: "del-2",
        requirementId: "req-2",
        title: "Customer Accounts & Stripe Checkout",
        isCompleted: false,
      },
    ],
    clarificationQuestions: [
      {
        id: "q-1",
        requirementId: "req-4",
        question: "What is your exact target launch date next month?",
        priority: "HIGH",
        reason: "Sets development and UAT schedule.",
      },
      {
        id: "q-2",
        requirementId: "req-5",
        question: "Who supplies roast photography and product descriptions?",
        priority: "HIGH",
        reason: "Prevents catalog content delay.",
      },
    ],
  };
}

async function analyzeCoffeeSample(page: Page) {
  await page.route("**/api/analyze", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(makeCoffeeMockResult()),
    });
  });

  await page.goto("/workspace/new");
  await page
    .getByLabel(/Original Client Request/i)
    .fill(makeCoffeeMockResult().originalRequest);
  await page.getByRole("button", { name: /Analyse Request/i }).click();
  await expect(
    page.getByRole("heading", { name: /Specialty Coffee Roastery Store/i })
  ).toBeVisible();
}

test.describe("Phase 15 — Client-Ready PDF, Markdown & Preview Export E2E", () => {
  test("guest user can preview document & markdown, copy markdown, and download valid PDF and .md files reflecting live edits", async ({
    page,
    context,
  }) => {
    test.setTimeout(60_000);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await analyzeCoffeeSample(page);

    // Edit Brief objective so export proves live workspace sync
    await page.getByRole("tab", { name: /Project Brief/i }).click();
    await page
      .getByLabel(/Objective/i)
      .fill("Launch direct-to-consumer coffee sales before month end.");

    // Open Preview Document via Export menu
    await page.getByTestId("workspace-export-menu-button").click();
    await page.screenshot({
      path: `${ARTIFACT_DIR}/phase15_export_menu_desktop.png`,
      fullPage: false,
    });
    await page.getByRole("menuitem", { name: /Preview Document/i }).click();

    const modal = page.getByRole("dialog", {
      name: /Preview Client-Ready Export Document/i,
    });
    await expect(modal).toBeVisible();
    await expect(modal.getByText(/Specialty Coffee Roastery Store/i)).toBeVisible();
    await expect(
      modal.getByText(/REQWISE · CLIENT-READY PROJECT BRIEF/i)
    ).toBeVisible();
    await page.screenshot({
      path: `${ARTIFACT_DIR}/phase15_preview_modal_document.png`,
      fullPage: false,
    });

    // Switch to Markdown Source preview tab
    await modal.getByRole("tab", { name: /Markdown Source/i }).click();
    await expect(
      modal.getByText(/# Specialty Coffee Roastery Store/i)
    ).toBeVisible();
    await expect(
      modal.getByText(/Launch direct-to-consumer coffee sales before month end./i)
    ).toBeVisible();
    await page.screenshot({
      path: `${ARTIFACT_DIR}/phase15_preview_modal_markdown.png`,
      fullPage: false,
    });

    // Copy Markdown from Preview modal
    await modal.getByRole("button", { name: /Copy Markdown/i }).click();
    const copiedMd = await page.evaluate(() => navigator.clipboard.readText());
    expect(copiedMd).toContain("# Specialty Coffee Roastery Store");
    expect(copiedMd).toContain(
      "Launch direct-to-consumer coffee sales before month end."
    );

    // Close preview modal cleanly with Escape
    await page.keyboard.press("Escape");
    await expect(modal).toBeHidden();

    // Download PDF via Export menu & verify real %PDF bytes + extracted text
    await page.getByTestId("workspace-export-menu-button").click();
    const [pdfDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("menuitem", { name: /Download PDF/i }).click(),
    ]);
    expect(pdfDownload.suggestedFilename()).toMatch(
      /^Reqwise_Specialty_Coffee_Roastery_Store_Project_Brief_\d{4}-\d{2}-\d{2}\.pdf$/
    );
    const pdfPath = await pdfDownload.path();
    expect(pdfPath).toBeTruthy();
    const pdfBytes = fs.readFileSync(pdfPath!);
    expect(pdfBytes.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(pdfBytes.byteLength).toBeGreaterThan(15_000);

    const parsedPdf = await extractPdfText(pdfPath!);
    expect(parsedPdf.numPages).toBeGreaterThanOrEqual(2);
    expect(parsedPdf.text).toContain("Specialty Coffee Roastery Store");
    expect(parsedPdf.text).toContain(
      "Launch direct-to-consumer coffee sales before month end."
    );
    expect(parsedPdf.text).toContain("₹4,50,000");

    // Download Markdown via Export menu & verify UTF-8 contents
    await page.getByTestId("workspace-export-menu-button").click();
    const [mdDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("menuitem", { name: /Download Markdown/i }).click(),
    ]);
    expect(mdDownload.suggestedFilename()).toMatch(
      /^Reqwise_Specialty_Coffee_Roastery_Store_Project_Brief_\d{4}-\d{2}-\d{2}\.md$/
    );
    const mdPath = await mdDownload.path();
    const mdContent = fs.readFileSync(mdPath!, "utf8");
    expect(mdContent).toContain("# Specialty Coffee Roastery Store");
    expect(mdContent).toMatch(/^## \d+\. Important Notice$/m);
    expect(mdContent).toContain("₹4,50,000");

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);

    // Unauthorized API request specifying a projectId without session returns 401
    const unauthRes = await page.request.post("/api/export/pdf", {
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:3000",
        "Sec-Fetch-Site": "same-origin",
      },
      data: {
        projectId: "11111111-1111-4111-8111-111111111111",
        projectTitle: "Unauthorized Test",
        projectSummary: "Summary",
        originalRequest: "Build a portal for unauthorized test verification.",
        summaryCounts: { confirmed: 0, unclear: 0, missing: 0, total: 0 },
        requirements: [],
        brief: {
          projectOverview: "Overview",
          objective: "Objective",
          confirmedScope: [],
          functionalRequirements: [],
          designRequirements: [],
          constraintsAndExclusions: [],
          timeline: "TBD",
          responsibilities: "TBD",
          contentOwnership: "TBD",
          acceptanceCriteria: "TBD",
          openDecisions: [],
        },
        editedBriefFields: [],
        deliverables: [],
        questions: [],
      },
    });
    expect(unauthRes.status()).toBe(401);
  });

  test("back-to-back workspace switch from Project A (Coffee) to Project B (Telehealth) never contaminates PDF or Markdown", async ({
    page,
  }) => {
    let callNum = 0;
    await page.route("**/api/analyze", async (route) => {
      callNum += 1;
      if (callNum === 1) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(makeCoffeeMockResult()),
        });
        return;
      }
      const teleReq =
        "Build a Telehealth Video Clinic portal with HD video consultations and digital patient intake forms.";
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          projectTitle: "Telehealth Video Clinic Portal",
          projectSummary: "Telehealth Video Clinic Portal: 2 confirmed requirements.",
          originalRequest: teleReq,
          summaryCounts: { confirmed: 2, unclear: 0, missing: 0, total: 2 },
          analysisWarnings: [],
          requirements: [
            {
              id: "tele-1",
              category: "features",
              title: "HD Video Consultations",
              description: "Clinician-patient WebRTC video calls.",
              status: "confirmed",
              evidenceQuote: "HD video consultations",
              evidenceStart: teleReq.indexOf("HD video consultations"),
              evidenceEnd:
                teleReq.indexOf("HD video consultations") +
                "HD video consultations".length,
              verificationStatus: "verified",
              explanation: "Explicitly stated.",
              provenanceType: "original_request",
            },
            {
              id: "tele-2",
              category: "features",
              title: "Digital Patient Intake Forms",
              description: "Pre-visit medical consent intake.",
              status: "confirmed",
              evidenceQuote: "digital patient intake forms",
              evidenceStart: teleReq.indexOf("digital patient intake forms"),
              evidenceEnd:
                teleReq.indexOf("digital patient intake forms") +
                "digital patient intake forms".length,
              verificationStatus: "verified",
              explanation: "Explicitly stated.",
              provenanceType: "original_request",
            },
          ],
          brief: {
            projectOverview: "Virtual healthcare clinic portal.",
            objective: "Deliver compliant telehealth visits.",
            confirmedScope: ["HD Video Consultations", "Digital Patient Intake Forms"],
            functionalRequirements: ["WebRTC video rooms", "Digital intake forms"],
            designRequirements: ["Accessible clinic interface"],
            constraintsAndExclusions: ["Excluded — Hardware kiosks"],
            timeline: "6 weeks",
            responsibilities: "Clinic owns medical forms; Team builds software.",
            contentOwnership: "Clinic owns intake forms.",
            acceptanceCriteria: "Video room and intake save pass UAT.",
            openDecisions: [],
          },
          deliverables: [
            {
              id: "td-1",
              requirementId: "tele-1",
              title: "WebRTC Video Consultation Room",
              isCompleted: false,
            },
          ],
          clarificationQuestions: [],
        }),
      });
    });

    await page.goto("/workspace/new");
    await page
      .getByLabel(/Original Client Request/i)
      .fill(makeCoffeeMockResult().originalRequest);
    await page.getByRole("button", { name: /Analyse Request/i }).click();
    await expect(
      page.getByRole("heading", { name: /Specialty Coffee Roastery Store/i })
    ).toBeVisible();

    // Start a fresh second project immediately after Coffee Roastery
    await page.getByRole("button", { name: "New Analysis" }).click();
    const confirmNew = page.getByRole("button", { name: "Yes, Start New" });
    if (await confirmNew.isVisible({ timeout: 1500 }).catch(() => false)) {
      await confirmNew.click();
    }
    const requestTextbox = page.getByRole("textbox", {
      name: /Original Client Request/i,
    });
    await requestTextbox.waitFor({ state: "visible", timeout: 10000 });
    await requestTextbox.fill(
      "Build a Telehealth Video Clinic portal with HD video consultations and digital patient intake forms."
    );
    await page.getByRole("button", { name: /Analyse Request/i }).click();
    await expect(
      page.getByRole("heading", { name: /Telehealth Video Clinic Portal/i })
    ).toBeVisible();

    // Export both PDF & Markdown for Project B and assert zero Coffee/Stripe leakage
    await page.getByTestId("workspace-export-menu-button").click();
    const [mdDl] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("menuitem", { name: /Download Markdown/i }).click(),
    ]);
    const mdText = fs.readFileSync((await mdDl.path())!, "utf8");
    expect(mdText).toContain("Telehealth Video Clinic Portal");
    expect(mdText.toLowerCase()).not.toContain("coffee");
    expect(mdText.toLowerCase()).not.toContain("roast");
    expect(mdText.toLowerCase()).not.toContain("stripe");

    await page.getByTestId("workspace-export-menu-button").click();
    const [pdfDl] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("menuitem", { name: /Download PDF/i }).click(),
    ]);
    const pdfParsed = await extractPdfText((await pdfDl.path())!);
    expect(pdfParsed.text).toContain("Telehealth Video Clinic Portal");
    expect(pdfParsed.text.toLowerCase()).not.toContain("coffee");
    expect(pdfParsed.text.toLowerCase()).not.toContain("roast");
    expect(pdfParsed.text.toLowerCase()).not.toContain("stripe");
  });

  test("How to Use page documents PDF, Markdown, and Excel accurately without stale disabled notices", async ({
    page,
  }) => {
    await page.goto("/how-to-use");
    await expect(
      page.getByRole("heading", { name: /Export PDF, Markdown & Excel/i })
    ).toBeVisible();
    const bodyText = await page.locator("body").innerText();
    expect(bodyText.toLowerCase()).not.toContain("not yet enabled in this build");
    await expect(page.getByText(/Download A4 PDF/i)).toBeVisible();
  });

  test("responsive layout check across 375px, 390px, 768px, 1024px, 1366px, and 1440px has zero horizontal overflow", async ({
    page,
  }) => {
    const viewports = [
      { width: 375, height: 812 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1366, height: 768 },
      { width: 1440, height: 900 },
    ];

    await analyzeCoffeeSample(page);

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(hasOverflow, `Overflow at ${vp.width}x${vp.height}`).toBe(false);

      if (vp.width === 375) {
        await page.getByTestId("workspace-export-menu-button").click();
        await page.screenshot({
          path: `${ARTIFACT_DIR}/phase15_export_menu_mobile_375.png`,
          fullPage: false,
        });
        await page.getByRole("menuitem", { name: /Preview Document/i }).click();
        await expect(
          page.getByRole("dialog", { name: /Preview Client-Ready Export Document/i })
        ).toBeVisible();
        await page.screenshot({
          path: `${ARTIFACT_DIR}/phase15_preview_modal_mobile_375.png`,
          fullPage: false,
        });
        await page.keyboard.press("Escape");
      }
    }
  });

  test("Export menu dropdown remains completely visible in viewport after brief edits, scrolling, resize, and on mobile 375px", async ({
    page,
  }) => {
    async function assertMenuWithinViewport(vpWidth: number, vpHeight: number) {
      const menu = page.getByRole("menu", { name: /Export project documents/i });
      await expect(menu).toBeVisible();
      const menuBox = await menu.boundingBox();
      expect(menuBox).not.toBeNull();
      expect(menuBox!.x).toBeGreaterThanOrEqual(0);
      expect(menuBox!.y).toBeGreaterThanOrEqual(0);
      expect(menuBox!.x + menuBox!.width).toBeLessThanOrEqual(vpWidth);
      expect(menuBox!.y + menuBox!.height).toBeLessThanOrEqual(vpHeight);

      const items = menu.getByRole("menuitem");
      const count = await items.count();
      expect(count).toBe(5);
      for (let i = 0; i < count; i += 1) {
        const box = await items.nth(i).boundingBox();
        expect(box).not.toBeNull();
        expect(box!.y).toBeGreaterThanOrEqual(0);
        expect(box!.y + box!.height).toBeLessThanOrEqual(vpHeight);
      }
    }

    await analyzeCoffeeSample(page);

    // Edit multiple brief fields & scroll deep down the page
    await page.getByRole("tab", { name: /Project Brief/i }).click();
    await page
      .getByLabel(/Objective/i)
      .fill("Ensure export menu stays clamped inside viewport after scrolling.");
    await page
      .getByLabel(/Acceptance Criteria/i)
      .fill("All menu items remain visible across desktop and mobile viewports.");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

    await page.getByTestId("workspace-export-menu-button").click();
    await assertMenuWithinViewport(1280, 720);

    // Resize vertically while menu is open to a tighter viewport height
    await page.setViewportSize({ width: 1024, height: 520 });
    await page.waitForTimeout(150);
    await assertMenuWithinViewport(1024, 520);
    await page.keyboard.press("Escape");

    // Scroll again on mobile 375x667 after brief edit and verify every menu item is clickable
    await page.setViewportSize({ width: 375, height: 667 });
    await page
      .getByLabel(/Objective/i)
      .fill("Mobile scroll export menu regression check.");
    await page.evaluate(() => window.scrollTo(0, 420));
    await page.getByTestId("workspace-export-menu-button").click();
    await assertMenuWithinViewport(375, 667);

    await page.getByRole("menuitem", { name: /Preview Document/i }).click();
    await expect(
      page.getByRole("dialog", { name: /Preview Client-Ready Export Document/i })
    ).toBeVisible();
    await page.keyboard.press("Escape");
  });

  test("HTTP 429 export rate-limit responses preserve edited workspace data and surface actionable retry guidance", async ({
    page,
  }) => {
    await analyzeCoffeeSample(page);

    // Edit Brief objective so we prove local edits survive HTTP 429 errors
    await page.getByRole("tab", { name: /Project Brief/i }).click();
    await page
      .getByLabel(/Objective/i)
      .fill("Preserve objective during 429 retry check.");

    await page.route("**/api/export/pdf", async (route) => {
      await route.fulfill({
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": "45",
        },
        body: JSON.stringify({
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Too many PDF export requests. Please wait a minute before retrying.",
          },
        }),
      });
    });

    await page.route("**/api/export/markdown", async (route) => {
      await route.fulfill({
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": "45",
        },
        body: JSON.stringify({
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Too many Markdown export requests. Please wait a minute before retrying.",
          },
        }),
      });
    });

    await page.route("**/api/export/excel", async (route) => {
      await route.fulfill({
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": "45",
        },
        body: JSON.stringify({
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Too many Excel export requests. Please wait a minute before retrying.",
          },
        }),
      });
    });

    await page.getByTestId("workspace-export-menu-button").click();
    await page.getByRole("menuitem", { name: /Download PDF/i }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: /Too many PDF export requests.*Retry in 45s\./i })
    ).toBeVisible();

    await page.getByTestId("workspace-export-menu-button").click();
    await page.getByRole("menuitem", { name: /Download Markdown/i }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: /Too many Markdown export requests.*Retry in 45s\./i })
    ).toBeVisible();

    await page.getByTestId("workspace-export-menu-button").click();
    await page.getByRole("menuitem", { name: /Download Excel/i }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: /Too many Excel export requests/i })
    ).toBeVisible();

    // Edited workspace data remains completely intact after all 429 errors
    await expect(page.getByLabel(/Objective/i)).toHaveValue(
      "Preserve objective during 429 retry check."
    );
  });
});

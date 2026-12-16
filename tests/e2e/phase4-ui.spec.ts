import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile-375", width: 375, height: 812 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "laptop-1024", width: 1024, height: 768 },
  { name: "desktop-1440", width: 1440, height: 900 },
  { name: "wide-1920", width: 1920, height: 1080 },
];

test.describe("Phase 4 public UI, guided flow & responsive checks", () => {
  test("landing page renders key sections and links navigate cleanly", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      }
    });

    await page.goto("/");
    await expect(
      page.getByRole("heading", { level: 1 })
    ).toContainText("Turn vague requests into clear requirements.");

    await expect(page.getByText("Team Deploy_or_Die")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Analyse a Request" }).first()
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "How to Use" }).first()
    ).toBeVisible();

    await page.getByRole("link", { name: "How to Use" }).first().click();
    await expect(page).toHaveURL(/\/how-to-use/, { timeout: 15_000 });
    await expect(
      page.getByRole("heading", { level: 1 })
    ).toContainText("How to Use Reqwise", { timeout: 15_000 });

    expect(errors).toEqual([]);
  });

  test("how-to-use supports illustrative exploration without AI calls and Try This Example populates workspace", async ({
    page,
  }) => {
    let analyzeCalled = false;
    await page.route("**/api/analyze", async (route) => {
      analyzeCalled = true;
      await route.abort();
    });

    await page.goto("/how-to-use");

    await expect(page.getByText("How Reqwise Works — Step by Step")).toBeVisible();
    await page.getByRole("button", { name: "Explore Sample Output" }).click();
    await expect(
      page.getByText(
        "Illustrative Sample Output · Static Demonstration (No AI Quota Used)"
      )
    ).toBeVisible();
    await expect(
      page.getByText("Clothing business website", { exact: true }).first()
    ).toBeVisible();
    expect(analyzeCalled).toBe(false);

    await page.getByRole("link", { name: "Try This Example" }).click();
    await expect(page).toHaveURL(/\/workspace\/new\?example=clothing/);

    await expect(page.getByLabel(/Project Title/i)).toHaveValue(
      "Clothing Business Website"
    );
    await expect(
      page.getByRole("textbox", { name: /Original Client Request/i })
    ).toHaveValue(
      "Build a modern website for my clothing business with login. No payment gateway. Need it ASAP."
    );
    expect(analyzeCalled).toBe(false);
  });

  test("privacy and authentication routes render with required controls", async ({
    page,
  }) => {
    await page.goto("/privacy");
    await expect(
      page.getByRole("heading", { level: 1 })
    ).toContainText("How Reqwise handles your data");
    await expect(page.getByText(/Google Gemini/i).first()).toBeVisible();

    for (const path of [
      "/login",
      "/signup",
      "/forgot-password",
      "/reset-password",
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(
        page.getByRole("banner").getByRole("link", { name: /Continue as Guest/i })
      ).toBeVisible();
    }
  });

  test("hackathon page and global 600ms navigation loader work cleanly", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      }
    });

    await page.goto("/");
    const navStartedAt = Date.now();
    await page.getByRole("link", { name: "Hackathon" }).first().click();

    const loader = page.getByTestId("reqwise-navigation-loader");
    await expect(loader).toBeVisible({ timeout: 500 });

    await expect(page).toHaveURL(/\/hackathon/, { timeout: 15_000 });
    await expect(
      page.getByRole("heading", { level: 1 })
    ).toContainText("Turn messy chats into clear project plans.");

    await expect(loader).not.toBeVisible({ timeout: 3000 });
    expect(Date.now() - navStartedAt).toBeGreaterThanOrEqual(500);

    // Verify below-the-fold sections appear smoothly when scrolled into view
    const round1Heading = page.getByText("Round 1: Our Original Idea & Strict Rules");
    await round1Heading.scrollIntoViewIfNeeded();
    await expect(round1Heading).toBeVisible();

    const round2Heading = page.getByText("Round 2: What We Actually Built & Shipped");
    await round2Heading.scrollIntoViewIfNeeded();
    await expect(round2Heading).toBeVisible();

    for (const label of [
      "PROMISE 01: Advanced Requirement Verification",
      "PROMISE 02: Collaborative Project Review and Approval",
      "PROMISE 03: Smart Project Progress Tracking",
      "Samyak Gedam",
    ]) {
      const target = page.getByText(label);
      await target.scrollIntoViewIfNeeded();
      await expect(target).toBeVisible();
    }

    // Verify browser back navigation also clears cleanly without hanging loader
    await page.goBack();
    await expect(page).toHaveURL(/\/$/, { timeout: 10_000 });
    await expect(loader).not.toBeVisible({ timeout: 3000 });
    expect(errors).toEqual([]);
  });

  test("public routes maintain zero horizontal overflow across viewports", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const routes = [
      "/",
      "/hackathon",
      "/how-to-use",
      "/privacy",
      "/workspace/new",
      "/login",
    ];

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of routes) {
        await page.goto(route, { waitUntil: "domcontentloaded" });
        await expect(page.locator("main").first()).toBeVisible();
        const overflow = await page.evaluate(() => {
          return (
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth
          );
        });
        expect(
          overflow,
          `Horizontal overflow on ${route} at ${vp.name}`
        ).toBeLessThanOrEqual(1);
      }
    }
  });
});

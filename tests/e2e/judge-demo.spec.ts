import { expect, test } from "@playwright/test";

test.describe("Judge Demo Login & Full Workflow", () => {
  test("renders Judge Access cleanly on desktop and mobile and preserves guest access", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const page = await context.newPage();

    await page.goto(`${baseURL}/login`, { waitUntil: "networkidle" });

    const section = page.getByTestId("judge-access-section");
    await expect(section).toBeVisible();
    await expect(section.getByText("JUDGE ACCESS")).toBeVisible();
    await expect(
      section.getByText(
        "Exploring Reqwise as a judge? Use our dedicated demo account to experience all application capabilities."
      )
    ).toBeVisible();

    const displayedEmail = (
      await page.getByTestId("judge-demo-email").innerText()
    ).trim();
    const displayedPassword = (
      await page.getByTestId("judge-demo-password").innerText()
    ).trim();

    expect(displayedEmail).toBe("judge@reqwise.app");
    expect(displayedPassword.length).toBeGreaterThanOrEqual(12);

    await section.getByRole("button", { name: "Copy Email" }).click();
    await expect(
      section.getByRole("button", { name: "Copied Email" })
    ).toBeVisible();
    const copiedEmail = await page.evaluate(() =>
      navigator.clipboard.readText()
    );
    expect(copiedEmail).toBe(displayedEmail);

    await section.getByRole("button", { name: "Copy Password" }).click();
    await expect(
      section.getByRole("button", { name: "Copied Password" })
    ).toBeVisible();
    const copiedPassword = await page.evaluate(() =>
      navigator.clipboard.readText()
    );
    expect(copiedPassword).toBe(displayedPassword);

    // Zero overflow on desktop
    const desktopOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth
    );
    expect(desktopOverflow).toBeLessThanOrEqual(1);

    // Zero overflow on mobile 375x812
    await page.setViewportSize({ width: 375, height: 812 });
    const mobileOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth
    );
    expect(mobileOverflow).toBeLessThanOrEqual(1);

    // Continue as Guest still routes straight to /workspace/new
    await section.scrollIntoViewIfNeeded();
    await page
      .locator("form")
      .getByRole("link", { name: "Continue as Guest" })
      .click();
    await expect(page).toHaveURL(/\/workspace\/new/);

    await context.close();
  });

  test("authenticates as Judge, loads preloaded demo project, explores core features, and enforces credential lock", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();

    await page.goto(`${baseURL}/login`, { waitUntil: "networkidle" });

    const loginButton = page
      .getByTestId("judge-access-section")
      .getByRole("button", { name: "Login as Judge" });
    await loginButton.click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
    await expect(page.getByTestId("judge-session-badge")).toBeVisible();

    // Only judge demo projects are loaded (e.g., Meridian Health & Booking Portal)
    const demoCard = page.getByText(
      "Meridian Health & Booking Portal (Judge Demo)"
    );
    await expect(demoCard.first()).toBeVisible({ timeout: 15_000 });
    await demoCard.first().click();

    await expect(page).toHaveURL(/\/workspace\/[0-9a-f-]+/, {
      timeout: 20_000,
    });

    // Requirements summary & exact performance constraint preservation
    await expect(
      page.getByText("within 3 seconds", { exact: false }).first()
    ).toBeVisible({ timeout: 15_000 });

    // Explore Conflicts tab, Readiness, Deliverables, Brief, Export button
    const conflictsTab = page.getByRole("tab", { name: /Conflicts/i });
    await conflictsTab.click();
    await expect(
      page.getByText(
        "Automated SMS Reminders Requested Then Deferred for Launch v1"
      )
    ).toBeVisible({ timeout: 10_000 });

    const readinessTab = page.getByRole("tab", { name: /Readiness/i });
    await readinessTab.click();
    await expect(
      page.getByText(/Needs Clarification/i).first()
    ).toBeVisible({ timeout: 10_000 });

    const deliverablesTab = page.getByRole("tab", { name: /Deliverables/i });
    await deliverablesTab.click();
    await expect(
      page.getByText(/Appointment/i).first()
    ).toBeVisible({ timeout: 10_000 });

    const briefTab = page.getByRole("tab", { name: /Project Brief/i });
    await briefTab.click();
    await expect(
      page.getByText(/Meridian Health/i).first()
    ).toBeVisible({ timeout: 10_000 });

    const exportButton = page.getByTestId("workspace-export-menu-button");
    await expect(exportButton).toBeVisible();
    await exportButton.click();
    await expect(
      page.getByRole("menuitem", { name: /Excel/i })
    ).toBeVisible();
    await expect(
      page.getByRole("menuitem", { name: /PDF/i })
    ).toBeVisible();
    await expect(
      page.getByRole("menuitem", { name: /Download Markdown/i })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Share with Client", exact: true })
    ).toBeVisible();

    // Check /settings enforces Judge Demo read-only protection on shared credentials
    await page.goto(`${baseURL}/settings`, { waitUntil: "networkidle" });
    await expect(page.getByTestId("settings-judge-badge")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Save Profile" })
    ).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Update Password" })
    ).toBeDisabled();

    // Server-side PATCH /api/profile returns 403 DEMO_ACCOUNT_PROTECTED
    const patchResult = await page.evaluate(async () => {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: "Attempted Mutate" }),
      });
      return {
        status: res.status,
        body: (await res.json()) as { code?: string },
      };
    });
    expect(patchResult.status).toBe(403);
    expect(patchResult.body.code).toBe("DEMO_ACCOUNT_PROTECTED");

    await context.close();
  });

  test("normal user login validation still rejects wrong password cleanly", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();

    await page.goto(`${baseURL}/login`, { waitUntil: "networkidle" });
    await page.locator("#login-email").fill("nonexistent.user@reqwise.app");
    await page.locator("#login-password").fill("WrongPassword123!");
    await page.getByRole("button", { name: "Sign In", exact: true }).click();

    await expect(page.locator("[role='alert']").first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(page).toHaveURL(/\/login/);

    await context.close();
  });
});

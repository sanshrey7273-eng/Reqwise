import { expect, test } from "@playwright/test";

test.describe("Phase 5 Security Hardening Checks", () => {
  test("returns CSP, frame, MIME, referrer, and no-store cache headers cleanly", async ({
    request,
    page,
  }) => {
    const homeRes = await page.goto("/");
    expect(homeRes?.status()).toBe(200);
    const headers = homeRes?.headers() ?? {};

    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");

    const csp = headers["content-security-policy"] ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");

    // Private API route returns 401 when unauthenticated and no-store caching
    const projectsRes = await request.get("/api/projects");
    expect(projectsRes.status()).toBe(401);
    expect(projectsRes.headers()["cache-control"]).toContain("no-store");

    // Wrong Content-Type returns 415
    const mediaRes = await request.post("/api/analyze", {
      headers: { "content-type": "text/plain" },
      data: '{"request":"Build a site"}',
    });
    expect(mediaRes.status()).toBe(415);

    // Cross-origin mutation rejected with 403
    const csrfRes = await request.post("/api/analyze", {
      headers: {
        "content-type": "application/json",
        origin: "https://attacker.example",
      },
      data: JSON.stringify({ request: "Build a site" }),
    });
    expect(csrfRes.status()).toBe(403);

    // Extra unexpected field rejected with 400
    const extraKeyRes = await request.post("/api/analyze", {
      headers: { "content-type": "application/json" },
      data: JSON.stringify({
        request: "Build a site",
        unexpectedAdminField: true,
      }),
    });
    expect(extraKeyRes.status()).toBe(400);

    // Oversized body > 32KB rejected with 413
    const hugeRes = await request.post("/api/analyze", {
      headers: { "content-type": "application/json" },
      data: JSON.stringify({ request: "x".repeat(35_000) }),
    });
    expect(hugeRes.status()).toBe(413);
  });

  test("renders HTML, script tags, and event handlers strictly as inert text without XSS or CSP errors", async ({
    page,
  }) => {
    const xssPayload =
      '<script>window.__xssFired=true</script><img src=x onerror="window.__xssFired=true"> Build a store.';
    const start = xssPayload.indexOf("Build a store");

    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.route("**/api/analyze", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          projectTitle: '<img src=x onerror="window.__xssFired=true">',
          projectSummary: "Safe plain-text XSS verification.",
          originalRequest: xssPayload,
          requirements: [
            {
              id: "req-xss",
              category: "project_type",
              title: '<script>alert("xss")</script> Store',
              description: 'Quote containing <b onmouseover="alert(1)">tags</b>.',
              status: "confirmed",
              evidenceQuote: "Build a store",
              evidenceStart: start,
              evidenceEnd: start + "Build a store".length,
              verificationStatus: "verified",
              explanation: "Explicitly stated.",
            },
          ],
          brief: {
            projectOverview: "Safe overview <script>bad()</script>",
            objective: "Build a store.",
            confirmedScope: ["Store"],
            functionalRequirements: ["To be confirmed"],
            designRequirements: ["To be confirmed"],
            constraintsAndExclusions: ["To be confirmed"],
            timeline: "To be confirmed",
            responsibilities: "To be confirmed",
            contentOwnership: "To be confirmed",
            acceptanceCriteria: "To be confirmed",
            openDecisions: ["Timeline"],
          },
          deliverables: [
            {
              id: "del-xss",
              requirementId: "req-xss",
              title: '<svg onload="window.__xssFired=true"> Store setup',
              isCompleted: false,
            },
          ],
          clarificationQuestions: [
            {
              id: "q-xss",
              requirementId: "req-xss",
              question: '<a href="javascript:alert(1)">When to launch?</a>',
              priority: "HIGH",
              reason: "XSS check",
            },
          ],
          analysisWarnings: [],
          summaryCounts: { confirmed: 1, unclear: 0, missing: 0, total: 1 },
        }),
      });
    });

    await page.goto("/workspace/new");
    await page
      .getByRole("textbox", { name: /Original Client Request/i })
      .fill(xssPayload);
    await page.getByRole("button", { name: "Analyse Request" }).click();

    await expect(
      page.getByText('<script>alert("xss")</script> Store')
    ).toBeVisible();

    const xssFired = await page.evaluate(
      () => (window as unknown as { __xssFired?: boolean }).__xssFired
    );
    expect(xssFired).toBeUndefined();
    expect(consoleErrors).toEqual([]);
  });

  test("unauthenticated users are redirected cleanly from private routes", async ({
    page,
  }) => {
    for (const protectedPath of [
      "/dashboard",
      "/settings",
      "/workspace/550e8400-e29b-41d4-a716-446655440000",
    ]) {
      await page.goto(protectedPath);
      await expect(page).toHaveURL(/\/login/);
    }
  });
});

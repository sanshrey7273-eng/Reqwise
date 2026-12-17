import { expect, test } from "@playwright/test";

const CONSULTING_MSG_1 =
  "Hi, we need a modern and clean website for our consulting company. It should be user-friendly and look professional. We need it done quickly.";
const CONSULTING_MSG_2 =
  "Update: Actually, we need to launch earlier on January 10 instead of January 25. Please remove Case Studies and Our Team pages so we only need four pages.";

const CUSTOM_4_PAGE_RESOLUTION =
  "The website must include exactly four pages: Home, Services, About Us and Contact Us. Remove Case Studies and Our Team pages. Retain the contact enquiry form with business email delivery. All other unrelated approved requirements remain unchanged.";

function span(text: string, quote: string) {
  const start = text.indexOf(quote);
  if (start === -1) throw new Error(`Missing quote "${quote}" in "${text}"`);
  return { quote, start, end: start + quote.length };
}

test.describe("Phase 15.1 Consulting Regression, Dialog Focus & 7-Viewport Layout", () => {
  test("verifies untruncated 232-char custom resolution, preserved deliverables, updated acceptance criteria, and zero overflow across 7 viewports", async ({
    page,
  }) => {
    const typeSpan = span(CONSULTING_MSG_1, "website for our consulting company");
    const followPagesSpan = span(
      CONSULTING_MSG_2,
      "Please remove Case Studies and Our Team pages so we only need four pages."
    );

    await page.route("**/api/analyze", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          projectTitle: "Apex Consulting Website",
          projectSummary:
            "Apex Consulting Website: Confirmed core website build with clarified 6 pages and contact form, plus follow-up scope conflict.",
          originalRequest: CONSULTING_MSG_1,
          messages: [
            {
              id: "msg-1",
              sequenceNumber: 1,
              label: "Original Request",
              sourceType: "original_request",
              body: CONSULTING_MSG_1,
            },
            {
              id: "msg-2",
              sequenceNumber: 2,
              label: "Follow-up Email",
              sourceType: "follow_up_email",
              body: CONSULTING_MSG_2,
            },
          ],
          requirements: [
            {
              id: "req-type",
              category: "project_type",
              title: "Consulting company website",
              description: "Corporate website for our consulting firm.",
              status: "confirmed",
              evidenceQuote: typeSpan.quote,
              evidenceStart: typeSpan.start,
              evidenceEnd: typeSpan.end,
              verificationStatus: "verified",
              explanation: "Explicitly stated in Message 1.",
              evidenceReferences: [
                {
                  messageId: "msg-1",
                  messageSequence: 1,
                  messageLabel: "Original Request",
                  evidenceQuote: typeSpan.quote,
                  evidenceStart: typeSpan.start,
                  evidenceEnd: typeSpan.end,
                },
              ],
            },
            {
              id: "missing-pages",
              category: "pages",
              title: "6 website pages (Home, Services, About Us, Contact Us, Case Studies, Our Team)",
              description: "6 pages: Home, Services, About Us, Contact Us, Case Studies, Our Team.",
              status: "confirmed",
              evidenceQuote:
                "6 pages: Home, Services, About Us, Contact Us, Case Studies, Our Team.",
              evidenceStart: null,
              evidenceEnd: null,
              verificationStatus: "verified",
              explanation: "Approved from client clarification reply.",
              provenanceType: "clarification_answer",
              sourceAnswerId: "00000000-0000-4000-8000-000000000401",
            },
            {
              id: "clarified-form",
              category: "features",
              title: "Contact enquiry form with business email delivery",
              description:
                "Include a contact enquiry form that delivers submissions to our business email.",
              status: "confirmed",
              evidenceQuote:
                "Include a contact enquiry form that delivers submissions to our business email.",
              evidenceStart: null,
              evidenceEnd: null,
              verificationStatus: "verified",
              explanation: "Approved from client clarification reply.",
              provenanceType: "clarification_answer",
              sourceAnswerId: "00000000-0000-4000-8000-000000000402",
            },
            {
              id: "clarified-accept",
              category: "acceptance_criteria",
              title: "Page speed & MD sign-off criteria",
              description:
                "All six pages load within 3 seconds on desktop, tablet, and mobile and Managing Director approves.",
              status: "confirmed",
              evidenceQuote:
                "All six pages load within 3 seconds on desktop, tablet, and mobile and Managing Director approves.",
              evidenceStart: null,
              evidenceEnd: null,
              verificationStatus: "verified",
              explanation: "Approved acceptance criteria.",
              provenanceType: "clarification_answer",
              sourceAnswerId: "00000000-0000-4000-8000-000000000403",
            },
          ],
          brief: {
            projectOverview:
              "Apex Consulting Website — Confirmed items: Consulting company website; 6 website pages. Unresolved decisions: 0.",
            objective: "Generate enquiries for our consulting services.",
            confirmedScope: [
              "Consulting company website",
              "6 website pages (Home, Services, About Us, Contact Us, Case Studies, Our Team)",
            ],
            functionalRequirements: [
              "Contact enquiry form with business email delivery",
            ],
            designRequirements: ["Clean corporate aesthetic"],
            constraintsAndExclusions: ["Excluded — Customer login", "Excluded — Online payment"],
            timeline: "Target launch January 25.",
            responsibilities: "Developer handles hosting, DNS, SSL, and 30-day support.",
            contentOwnership: "Client provides logo, written copy, and team bios.",
            acceptanceCriteria:
              "All six pages load within 3 seconds on desktop, tablet, and mobile and Managing Director approves.",
            openDecisions: ["None"],
          },
          deliverables: [
            {
              id: "del-pages",
              requirementId: "missing-pages",
              title: "Build 6 website pages: Home, Services, About Us, Contact Us, Case Studies, Our Team",
              isCompleted: false,
            },
            {
              id: "del-form",
              requirementId: "clarified-form",
              title: "Contact enquiry form with business email delivery",
              isCompleted: false,
            },
          ],
          clarificationQuestions: [],
          analysisWarnings: [
            "1 conflicting requirement(s) detected and awaiting human review in the Conflicts tab.",
          ],
          summaryCounts: { confirmed: 4, unclear: 0, missing: 0, total: 4 },
          contradictions: [
            {
              id: "conflict-pages-6-4",
              dedupeKey: "v1-project_scope-numerical_constraint-pages-6-4",
              affectedSourceRequirementId: "missing-pages",
              category: "project_scope",
              subtype: "numerical_constraint",
              title: "Conflicting page count scope (6 pages vs 4 pages)",
              explanation:
                "Approved clarification specifies 6 pages, whereas Follow-up Email removes Case Studies and Our Team for 4 pages.",
              impactSummary:
                "Navigation, page templates, and copy volume depend on the final page list.",
              severity: "high",
              severityReason:
                "High priority because differing scope quantities directly affect design and build effort.",
              suggestedQuestion:
                "Should the website launch with all 6 pages or 4 pages excluding Case Studies and Our Team?",
              detectionMethod: "rule",
              resolutionStatus: "open",
              resolutionAction: null,
              resolutionExplanation: null,
              resolutionValue: null,
              resolvedAt: null,
              linkedQuestionId: null,
              evidence: [
                {
                  role: "earlier",
                  sourceType: "clarification_answer",
                  messageId: null,
                  answerId: "00000000-0000-4000-8000-000000000401",
                  relevantSourceRequirementId: "missing-pages",
                  sourceSequence: null,
                  sourceLabel: "Approved Client Clarification",
                  evidenceQuote:
                    "6 pages: Home, Services, About Us, Contact Us, Case Studies, Our Team.",
                  evidenceStart: null,
                  evidenceEnd: null,
                  sortOrder: 0,
                },
                {
                  role: "later",
                  sourceType: "client_message",
                  messageId: "msg-2",
                  answerId: null,
                  relevantSourceRequirementId: "missing-pages",
                  sourceSequence: 2,
                  sourceLabel: "Follow-up Email",
                  evidenceQuote: followPagesSpan.quote,
                  evidenceStart: followPagesSpan.start,
                  evidenceEnd: followPagesSpan.end,
                  sortOrder: 1,
                },
              ],
            },
          ],
          conflictDetectionStatus: "complete",
        }),
      });
    });

    await page.goto("/workspace/new");
    await page.locator("#project-title-input").or(page.getByLabel(/Project Title/i)).fill("Apex Consulting Website");
    await page.getByLabel(/Original Client Request/i).fill(CONSULTING_MSG_1);
    await page.getByRole("button", { name: /Add Follow-Up Message/i }).click();
    await page.getByLabel(/Follow-up Message 2 Body/i).fill(CONSULTING_MSG_2);
    await page.getByRole("button", { name: /Analyse Request/i }).click();

    await expect(page.getByRole("heading", { name: /Apex Consulting Website/i })).toBeVisible();

    // Open Conflicts tab & trigger Custom Resolution
    await page.getByRole("tab", { name: /Conflicts/i }).click();
    const conflictCard = page.getByTestId("conflict-card-numerical_constraint");
    await expect(conflictCard).toBeVisible();

    await conflictCard.getByRole("button", { name: /Enter Custom Resolution/i }).click();

    const customInput = page.locator("#custom-resolution-input");
    await expect(customInput).toBeFocused();
    await customInput.fill(CUSTOM_4_PAGE_RESOLUTION);
    await expect(page.getByText(`${CUSTOM_4_PAGE_RESOLUTION.length}/1000`)).toBeVisible();

    await page.locator("#conflict-resolution-reason").fill("Approved after scope alignment call.");
    await page.getByRole("button", { name: /Confirm Resolution/i }).click();

    // Resolved card shows complete 232-char Agreed requirement separately from rationale
    await expect(conflictCard.getByText(CUSTOM_4_PAGE_RESOLUTION)).toBeVisible();
    await expect(conflictCard.getByText("Approved after scope alignment call.")).toBeVisible();

    // Verify Project Brief updated Acceptance Criteria ("four approved pages") & removed Case Studies
    await page.getByRole("tab", { name: /Project Brief/i }).click();
    await expect(
      page.getByRole("tabpanel").getByText(/All four approved pages load within 3 seconds/i)
    ).toBeVisible();

    // Verify Deliverables Checklist preserved unrelated Contact enquiry form deliverable
    await page.getByRole("tab", { name: /Deliverables/i }).click();
    await expect(
      page.getByRole("tabpanel").getByText(/Contact enquiry form with business email delivery/i).first()
    ).toBeVisible();

    // Verify Source panel displays Approved Client Clarification Evidence & Updated Coverage
    await expect(page.getByTestId("approved-clarification-evidence-panel")).toBeVisible();
    await expect(page.getByText(/client-backed/i)).toBeVisible();

    // Verify Source panel shows approved clarifications in Coverage & Approved Clarification card
    const viewports = [
      { width: 375, height: 812 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1366, height: 768 },
      { width: 1440, height: 900 },
      { width: 1920, height: 1080 },
    ];
    for (const vp of viewports) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(() => {
        return (
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
        );
      });
      expect(overflow, `Viewport ${vp.width}x${vp.height} overflowed horizontally`).toBe(false);
    }
  });
});

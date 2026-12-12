import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import ExcelJS from "exceljs";
import {
  buildClarificationWorkbook,
  sanitizeExportFilename,
  sanitizeSpreadsheetText,
} from "@/lib/export/excel-workbook";
import { ExcelExportPayloadSchema } from "@/lib/validation/export-schema";

function createRichExportPayload() {
  const originalRequest =
    "Build an online coffee store 🚀.\nNo mobile app. Launch next month.\n=SUM(1,2) injection check in request.";
  const storeStart = originalRequest.indexOf("online coffee store");
  const exclStart = originalRequest.indexOf("No mobile app");
  const timelineStart = originalRequest.indexOf("Launch next month");

  return ExcelExportPayloadSchema.parse({
    projectTitle: "Café & Roastery Store 2026! 🚀",
    projectSummary:
      "Online coffee store with cart, customer accounts, and exclusions; 2 unclear and 2 missing items.",
    originalRequest,
    summaryCounts: { confirmed: 2, unclear: 1, missing: 1, total: 4 },
    requirements: [
      {
        id: "REQ-001",
        category: "features",
        title: "Shopping cart workflow",
        description: "Customers can add coffee bags to a cart.",
        status: "confirmed",
        evidenceQuote: "online coffee store",
        evidenceStart: storeStart,
        evidenceEnd: storeStart + "online coffee store".length,
        verificationStatus: "verified",
        explanation: "Explicitly stated feature.",
      },
      {
        id: "REQ-002",
        category: "exclusions",
        title: "No mobile app",
        description: "Exclude native mobile application development.",
        status: "confirmed",
        evidenceQuote: "No mobile app",
        evidenceStart: exclStart,
        evidenceEnd: exclStart + "No mobile app".length,
        verificationStatus: "verified",
        explanation: "Explicit exclusion stated by the client.",
      },
      {
        id: "REQ-003",
        category: "timeline",
        title: "Launch next month",
        description: "Relative timeline mentioned without a concrete launch date.",
        status: "unclear",
        evidenceQuote: "Launch next month",
        evidenceStart: timelineStart,
        evidenceEnd: timelineStart + "Launch next month".length,
        verificationStatus: "flagged",
        explanation: "Relative timeframe needs exact date.",
      },
      {
        id: "REQ-004",
        category: "scope",
        title: "Shipping or local pickup options",
        description: "Clarify fulfilment options across shipping and local pickup.",
        status: "missing",
        evidenceQuote: null,
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "not_applicable",
        explanation: "Fulfilment was omitted from request.",
      },
    ],
    brief: {
      projectOverview:
        "Café & Roastery Store — Confirmed items: Shopping cart workflow; No mobile app.",
      objective: "=SUM(1,2) formula injection attempt in edited objective.",
      confirmedScope: ["Online specialty coffee store"],
      functionalRequirements: ["Shopping cart workflow"],
      designRequirements: ["Clean dark theme (edited by user)"],
      constraintsAndExclusions: ["Excluded — No mobile app"],
      timeline: 'The client indicated "next month". Exact date to be confirmed.',
      responsibilities: "To be confirmed",
      contentOwnership: "To be confirmed",
      acceptanceCriteria: "To be confirmed",
      openDecisions: ["[HIGH] Clarify shipping or pickup options"],
    },
    editedBriefFields: ["designRequirements"],
    deliverables: [
      {
        id: "DEL-001",
        requirementId: "REQ-001",
        title: "Implement shopping cart workflow",
        isCompleted: true,
        source: "ai",
        isEdited: false,
      },
      {
        id: "manual-d-1",
        requirementId: "manual",
        title: "Set up kickoff call",
        isCompleted: false,
        source: "manual",
      },
    ],
    questions: [
      {
        id: "Q-LOW",
        requirementId: "REQ-003",
        question: "+HYPERLINK(\"http://evil.example\",\"Click\") launch date?",
        priority: "LOW",
        reason: "Tests priority sorting and formula sanitization.",
        source: "ai",
      },
      {
        id: "Q-HIGH",
        requirementId: "REQ-004",
        question:
          "Will customers receive orders via shipping, local pickup, or both? " +
          "This sentence is intentionally long to verify cell wrapping and generous row height allocation across the clarification worksheet.",
        priority: "HIGH",
        reason: "Determines checkout fulfilment scope.",
        source: "ai",
        isEdited: true,
      },
      {
        id: "Q-MANUAL",
        requirementId: "manual",
        question: "@SUM(1+1) Any wholesale pricing tiers needed?",
        priority: "MEDIUM",
        reason: "Manual developer follow-up.",
        source: "manual",
      },
    ],
    exportedAtIso: "2026-12-12T10:00:00.000Z",
  });
}

describe("Excel clarification workbook export", () => {
  it("neutralizes formula-triggering prefixes and produces safe filenames", () => {
    expect(sanitizeSpreadsheetText("=1+1")).toBe("'=1+1");
    expect(sanitizeSpreadsheetText(" +CMD()")).toBe("' +CMD()");
    expect(sanitizeSpreadsheetText("-2+3")).toBe("'-2+3");
    expect(sanitizeSpreadsheetText("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
    expect(sanitizeSpreadsheetText("Normal coffee catalog")).toBe(
      "Normal coffee catalog"
    );

    const filename = sanitizeExportFilename("../../Coffee & Tea Store!!");
    expect(filename).toBe("Reqwise_Coffee_Tea_Store_Client_Clarification.xlsx");
    expect(sanitizeExportFilename("   ")).toBe(
      "Reqwise_Project_Client_Clarification.xlsx"
    );
  });

  it("builds a valid 5-sheet OOXML workbook preserving IDs, edits, exclusions, Unicode, and formula safety", async () => {
    const payload = createRichExportPayload();
    const bytes = await buildClarificationWorkbook(payload);

    // Genuine ZIP/OOXML header ("PK")
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(Buffer.from(bytes) as unknown as Parameters<typeof wb.xlsx.load>[0]);

    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "Instructions",
      "Project Overview",
      "Confirmed Requirements",
      "Client Clarifications",
      "Deliverables Checklist",
    ]);

    // Sheet 1: Instructions
    const wsInstr = wb.getWorksheet("Instructions")!;
    const instrText = JSON.stringify(wsInstr.getSheetValues());
    expect(instrText).toContain("Café & Roastery Store 2026! 🚀");
    expect(instrText).toContain("human verification");

    // Sheet 2: Project Overview preserves original Unicode + edited badge
    const wsOverview = wb.getWorksheet("Project Overview")!;
    const overviewText = JSON.stringify(wsOverview.getSheetValues());
    expect(overviewText).toContain("Manually edited");
    expect(overviewText).toContain("Build an online coffee store 🚀.");
    expect(overviewText).toContain("'=SUM(1,2) formula injection attempt");
    expect(overviewText).toContain("Confirmed: 2 | Unclear: 1 | Missing: 1");

    // Sheet 3: Confirmed Requirements & explicit exclusion separation
    const wsConfirmed = wb.getWorksheet("Confirmed Requirements")!;
    expect(wsConfirmed.getRow(3).getCell(1).value).toBe("REQ-001");
    expect(wsConfirmed.getRow(4).getCell(1).value).toBe("REQ-002");
    expect(wsConfirmed.getRow(4).getCell(7).value).toBe(
      "Yes — Excluded from scope"
    );
    expect(wsConfirmed.getRow(3).getCell(8).value).toBe("");

    // Sheet 4: Client Clarifications sorted HIGH -> MEDIUM -> LOW, blank responses, formula sanitized
    const wsClarif = wb.getWorksheet("Client Clarifications")!;
    expect(wsClarif.getRow(3).getCell(1).value).toBe("Q-HIGH");
    expect(wsClarif.getRow(3).getCell(2).value).toBe("REQ-004");
    expect(wsClarif.getRow(3).getCell(6).value).toBe("HIGH");
    expect(wsClarif.getRow(3).getCell(10).value).toBe("");
    expect(wsClarif.getRow(3).getCell(11).value).toBe("Pending");
    expect(wsClarif.getRow(3).getCell(12).value).toBe("");
    expect(wsClarif.getRow(3).alignment?.wrapText !== undefined || wsClarif.getRow(3).getCell(8).alignment?.wrapText).toBe(true);
    expect(wsClarif.getRow(3).height).toBeGreaterThan(25);
    expect(wsClarif.getRow(3).getCell(11).dataValidation?.type).toBe("list");

    // Manual question row (MEDIUM)
    expect(wsClarif.getRow(4).getCell(1).value).toBe("Q-MANUAL");
    expect(wsClarif.getRow(4).getCell(2).value).toBe("MANUAL");
    expect(wsClarif.getRow(4).getCell(5).value).toBe("Manual");
    expect(wsClarif.getRow(4).getCell(7).value).toContain("no source evidence");
    expect(String(wsClarif.getRow(4).getCell(8).value)).toMatch(/^'@SUM/);

    // Low question row (formula-safe + original LOW priority)
    expect(wsClarif.getRow(5).getCell(1).value).toBe("Q-LOW");
    expect(String(wsClarif.getRow(5).getCell(8).value)).toMatch(/^'\+HYPERLINK/);

    // Sheet 5: Deliverables Checklist preserves completion + source labels, omits exclusions
    const wsDeliv = wb.getWorksheet("Deliverables Checklist")!;
    expect(wsDeliv.getRow(3).getCell(1).value).toBe("DEL-001");
    expect(wsDeliv.getRow(3).getCell(4).value).toBe("Source-backed");
    expect(wsDeliv.getRow(3).getCell(5).value).toBe("Completed");
    expect(wsDeliv.getRow(4).getCell(1).value).toBe("manual-d-1");
    expect(wsDeliv.getRow(4).getCell(2).value).toBe("MANUAL");
    expect(wsDeliv.getRow(4).getCell(4).value).toContain("Manual item");

    // Verify no secrets or system prompts appear anywhere in the exported workbook
    const allWorkbookDump = JSON.stringify(
      wb.worksheets.map((ws) => ws.getSheetValues())
    );
    expect(allWorkbookDump).not.toContain("GEMINI_API_KEY");
    expect(allWorkbookDump).not.toContain("untrusted_client_request");
    expect(allWorkbookDump).not.toContain("AIzaSy");
  });
});

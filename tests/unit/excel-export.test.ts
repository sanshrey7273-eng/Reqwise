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

describe("Excel clarification workbook export (Phase 4.2 simplified format)", () => {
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

  it("builds a clean 5-sheet protected OOXML workbook with Client Clarifications active and hidden metadata", async () => {
    const payload = createRichExportPayload();
    const bytes = await buildClarificationWorkbook(payload);

    // Genuine ZIP/OOXML header ("PK")
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(
      Buffer.from(bytes) as unknown as Parameters<typeof wb.xlsx.load>[0]
    );

    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "Instructions",
      "Project Overview",
      "Confirmed Requirements",
      "Client Clarifications",
      "Deliverables Checklist",
    ]);

    // Sheet 4 (Client Clarifications) opens active by default
    expect(wb.views[0]?.activeTab).toBe(3);

    // Every sheet hides gridlines, enables worksheet protection, & configures print setup
    for (const ws of wb.worksheets) {
      expect(ws.views[0]?.showGridLines).toBe(false);
      expect(ws.pageSetup.fitToPage).toBe(true);
      expect(ws.pageSetup.printArea).toBeTruthy();
      const protection = (
        ws as unknown as {
          sheetProtection?: Partial<ExcelJS.WorksheetProtection> & {
            sheet?: boolean;
          };
        }
      ).sheetProtection;
      expect(protection?.sheet).toBe(true);
      expect(protection?.autoFilter).toBe(true);
      expect(protection?.sort).toBe(true);
      expect(protection?.selectLockedCells).not.toBe(false);
      expect(protection?.selectUnlockedCells).not.toBe(false);
    }

    // Sheet 1: Instructions
    const wsInstr = wb.getWorksheet("Instructions")!;
    const instrText = JSON.stringify(wsInstr.getSheetValues());
    expect(instrText).toContain("Café & Roastery Store 2026! 🚀");
    expect(instrText).toContain("reviewed by you and your engineer");
    expect(wsInstr.getCell("A1").font?.size).toBe(20);
    // OOXML default locked state omits redundant locked="1" (only editable cells set locked: false)
    expect(wsInstr.getCell("B5").protection?.locked).not.toBe(false);

    // Sheet 2: Project Overview 2-column layout (Section | Details)
    const wsOverview = wb.getWorksheet("Project Overview")!;
    expect(wsOverview.getRow(2).values).toEqual([undefined, "Section", "Details"]);
    const overviewText = JSON.stringify(wsOverview.getSheetValues());
    expect(overviewText).toContain("Café & Roastery Store — Confirmed items");
    expect(overviewText).toContain("[Edited in workspace]");
    expect(overviewText).toContain("To be confirmed");
    expect(overviewText).toContain("'=SUM(1,2) formula injection attempt");
    expect(overviewText).toContain("Build an online coffee store 🚀.");
    expect(wsOverview.getCell("B4").protection?.locked).not.toBe(false);

    // Sheet 3: Confirmed Requirements -> 3 visible cols + 2 hidden metadata cols
    const wsConfirmed = wb.getWorksheet("Confirmed Requirements")!;
    expect(wsConfirmed.getRow(2).getCell(1).value).toBe("Requirement");
    expect(wsConfirmed.getRow(2).getCell(2).value).toBe("Description");
    expect(wsConfirmed.getRow(2).getCell(3).value).toBe("Original Evidence");
    expect(wsConfirmed.getColumn(4).hidden).toBe(true);
    expect(wsConfirmed.getColumn(5).hidden).toBe(true);
    expect(wsConfirmed.getRow(3).getCell(4).value).toBe("REQ-001");
    expect(wsConfirmed.getRow(4).getCell(1).value).toBe(
      "[Excluded from Scope] No mobile app"
    );
    expect(wsConfirmed.getRow(4).getCell(4).value).toBe("REQ-002");

    // Sheet 4: Client Clarifications -> exactly 4 visible cols + protected hidden metadata
    const wsClarif = wb.getWorksheet("Client Clarifications")!;
    expect(wsClarif.getColumn(1).width).toBe(14);
    expect(wsClarif.getColumn(2).width).toBe(55);
    expect(wsClarif.getColumn(3).width).toBe(45);
    expect(wsClarif.getColumn(4).width).toBe(20);
    expect(wsClarif.getColumn(1).hidden).toBeFalsy();
    expect(wsClarif.getColumn(4).hidden).toBeFalsy();
    for (let hiddenCol = 5; hiddenCol <= 9; hiddenCol += 1) {
      expect(wsClarif.getColumn(hiddenCol).hidden).toBe(true);
    }

    expect(wsClarif.getRow(2).getCell(1).value).toBe("Priority");
    expect(wsClarif.getRow(2).getCell(2).value).toBe("Question");
    expect(wsClarif.getRow(2).getCell(3).value).toBe("Your Answer");
    expect(wsClarif.getRow(2).getCell(4).value).toBe("Status");

    // Row 3: High priority, locked ref cells, unlocked blank pale-yellow answer + Pending dropdown
    const rowHigh = wsClarif.getRow(3);
    expect(rowHigh.getCell(1).value).toBe("High");
    expect(rowHigh.getCell(1).protection?.locked).not.toBe(false);
    expect(rowHigh.getCell(2).protection?.locked).not.toBe(false);
    expect(rowHigh.getCell(3).value).toBe("");
    expect(rowHigh.getCell(3).protection?.locked).toBe(false);
    expect(rowHigh.getCell(3).alignment?.wrapText).toBe(true);
    expect(
      (rowHigh.getCell(3).fill as ExcelJS.FillPattern)?.fgColor?.argb
    ).toBe("FFFEF9C3");
    expect(rowHigh.getCell(4).value).toBe("Pending");
    expect(rowHigh.getCell(4).protection?.locked).toBe(false);
    expect(rowHigh.getCell(4).dataValidation?.type).toBe("list");
    expect(rowHigh.getCell(5).value).toBe("Q-HIGH");
    expect(rowHigh.getCell(6).value).toBe("REQ-004");
    expect(rowHigh.getCell(5).protection?.locked).not.toBe(false);
    expect(rowHigh.height).toBeGreaterThanOrEqual(36);

    // Row 4: Manual question (Medium) keeps MANUAL metadata + formula sanitization
    const rowMed = wsClarif.getRow(4);
    expect(rowMed.getCell(1).value).toBe("Medium");
    expect(String(rowMed.getCell(2).value)).toMatch(/^'@SUM/);
    expect(rowMed.getCell(5).value).toBe("Q-MANUAL");
    expect(rowMed.getCell(6).value).toBe("MANUAL");
    expect(rowMed.getCell(7).value).toBe("Manual");

    // Row 5: Low question keeps formula sanitization + linked unclear evidence in hidden col H
    const rowLow = wsClarif.getRow(5);
    expect(rowLow.getCell(1).value).toBe("Low");
    expect(String(rowLow.getCell(2).value)).toMatch(/^'\+HYPERLINK/);
    expect(rowLow.getCell(5).value).toBe("Q-LOW");
    expect(rowLow.getCell(6).value).toBe("REQ-003");
    expect(rowLow.getCell(8).value).toBe("Launch next month");

    // Sheet 5: Deliverables Checklist -> 3 visible cols + 3 hidden metadata cols
    const wsDeliv = wb.getWorksheet("Deliverables Checklist")!;
    expect(wsDeliv.getRow(2).getCell(1).value).toBe("Development Task");
    expect(wsDeliv.getRow(2).getCell(2).value).toBe("Status");
    expect(wsDeliv.getRow(2).getCell(3).value).toBe("Engineer Notes");
    expect(wsDeliv.getColumn(4).hidden).toBe(true);
    expect(wsDeliv.getColumn(5).hidden).toBe(true);
    expect(wsDeliv.getColumn(6).hidden).toBe(true);

    expect(wsDeliv.getRow(3).getCell(1).value).toBe(
      "Implement shopping cart workflow"
    );
    expect(wsDeliv.getRow(3).getCell(1).protection?.locked).not.toBe(false);
    expect(wsDeliv.getRow(3).getCell(2).value).toBe("Completed");
    expect(wsDeliv.getRow(3).getCell(2).protection?.locked).toBe(false);
    expect(wsDeliv.getRow(3).getCell(2).dataValidation?.type).toBe("list");
    expect(wsDeliv.getRow(3).getCell(3).value).toBe("");
    expect(wsDeliv.getRow(3).getCell(3).protection?.locked).toBe(false);
    expect(wsDeliv.getRow(3).getCell(4).value).toBe("DEL-001");

    expect(wsDeliv.getRow(4).getCell(1).value).toBe(
      "[Manual Task] Set up kickoff call"
    );
    expect(wsDeliv.getRow(4).getCell(2).value).toBe("Pending");
    expect(wsDeliv.getRow(4).getCell(5).value).toBe("MANUAL");

    // Verify no secrets or system prompts appear anywhere in the exported workbook
    const allWorkbookDump = JSON.stringify(
      wb.worksheets.map((ws) => ws.getSheetValues())
    );
    expect(allWorkbookDump).not.toContain("GEMINI_API_KEY");
    expect(allWorkbookDump).not.toContain("untrusted_client_request");
    expect(allWorkbookDump).not.toContain("AIzaSy");
  });
});

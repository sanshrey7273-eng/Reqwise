import "server-only";

import ExcelJS from "exceljs";
import type { ExcelExportPayload } from "@/lib/validation/export-schema";
import type { ClarificationPriority, Requirement } from "@/types/analysis";
import type { BriefFieldKey } from "@/types/workspace";

const COLORS = {
  brandDarkGreen: "FF075C32",
  brandMidGreen: "FF0D7A44",
  brandSoftGreen: "FFE9F7EF",
  zebraFill: "FFF5FAF7",
  white: "FFFFFFFF",
  headerText: "FFFFFFFF",
  bodyText: "FF18181B",
  mutedText: "FF52525B",
  borderLight: "FFD4E4D9",
  editableFill: "FFFEF9C3",
  editableBorder: "FFD4B106",
  highFill: "FFFEE2E2",
  highText: "FF991B1B",
  mediumFill: "FFFEF3C7",
  mediumText: "FF92400E",
  lowFill: "FFE0F2FE",
  lowText: "FF075985",
  confirmedFill: "FFDCFCE7",
  confirmedText: "FF166534",
  exclusionFill: "FFFEE2E2",
  exclusionText: "FF991B1B",
} as const;

const PRIORITY_RANK: Record<ClarificationPriority, number> = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

const BRIEF_SECTIONS: Array<{ key: BriefFieldKey; label: string }> = [
  { key: "projectOverview", label: "Project Overview" },
  { key: "objective", label: "Objective" },
  { key: "confirmedScope", label: "Confirmed Scope" },
  { key: "functionalRequirements", label: "Functional Requirements" },
  { key: "designRequirements", label: "Design Preferences & Requirements" },
  { key: "timeline", label: "Timeline" },
  { key: "constraintsAndExclusions", label: "Constraints & Exclusions" },
  { key: "responsibilities", label: "Responsibilities" },
  { key: "contentOwnership", label: "Content Ownership" },
  { key: "acceptanceCriteria", label: "Acceptance Criteria" },
  { key: "openDecisions", label: "Open Decisions (To Be Clarified)" },
];

function stripUnsafeControlChars(input: string): string {
  let out = "";
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    // Preserve tabs (9), newlines (10), carriage returns (13), and printable chars >= 32
    if (
      (code >= 32 && code !== 127) ||
      code === 9 ||
      code === 10 ||
      code === 13
    ) {
      out += input[i];
    }
  }
  return out;
}

/**
 * Prevents spreadsheet formula injection (=, +, -, @, tab, CR) and removes unsafe
 * non-printable control characters while preserving Unicode text and line breaks.
 */
export function sanitizeSpreadsheetText(input: string): string {
  const cleaned = stripUnsafeControlChars(input);
  if (cleaned.length === 0) return "";
  if (/^\s*[=+\-@\t\r]/.test(cleaned)) {
    return `'${cleaned}`;
  }
  return cleaned;
}

/**
 * Produces a safe ASCII/alphanumeric download filename in the form:
 * Reqwise_[Project_Name]_Client_Clarification.xlsx
 */
export function sanitizeExportFilename(projectTitle: string): string {
  const rawSlug = projectTitle
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);

  const safeSlug = rawSlug.length > 0 ? rawSlug : "Project";
  return `Reqwise_${safeSlug}_Client_Clarification.xlsx`;
}

function estimateRowHeight(values: string[], colWidths: number[]): number {
  let maxLines = 1;
  for (let i = 0; i < values.length; i += 1) {
    const text = values[i] ?? "";
    const width = Math.max(12, (colWidths[i] ?? 24) - 3);
    const paragraphs = text.split(/\r?\n/);
    let lines = 0;
    for (const p of paragraphs) {
      lines += Math.max(1, Math.ceil(p.length / width));
    }
    if (lines > maxLines) maxLines = lines;
  }
  return Math.min(280, Math.max(22, maxLines * 15 + 10));
}

function applyCellBorder(
  cell: ExcelJS.Cell,
  color: string = COLORS.borderLight
): void {
  cell.border = {
    top: { style: "thin", color: { argb: color } },
    left: { style: "thin", color: { argb: color } },
    bottom: { style: "thin", color: { argb: color } },
    right: { style: "thin", color: { argb: color } },
  };
}

function styleBannerRow(
  sheet: ExcelJS.Worksheet,
  rowIndex: number,
  colSpan: number,
  title: string
): void {
  sheet.mergeCells(rowIndex, 1, rowIndex, colSpan);
  const row = sheet.getRow(rowIndex);
  const cell = row.getCell(1);
  cell.value = sanitizeSpreadsheetText(title);
  cell.font = {
    name: "Calibri",
    size: 13,
    bold: true,
    color: { argb: COLORS.headerText },
  };
  cell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: COLORS.brandDarkGreen },
  };
  cell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  row.height = 32;
}

function styleHeaderRow(sheet: ExcelJS.Worksheet, rowIndex: number): void {
  const row = sheet.getRow(rowIndex);
  row.height = 28;
  row.eachCell((cell) => {
    cell.font = {
      name: "Calibri",
      size: 10.5,
      bold: true,
      color: { argb: COLORS.headerText },
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COLORS.brandDarkGreen },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: "left",
      wrapText: true,
    };
    applyCellBorder(cell, COLORS.brandMidGreen);
  });
}

function formatCategory(cat: Requirement["category"]): string {
  return cat
    .replace(/_/g, " ")
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

function formatVerificationText(req: Requirement): string {
  if (req.verificationStatus === "verified") return "Evidence matched (review meaning)";
  if (req.verificationStatus === "flagged") return "Needs human review";
  if (req.status === "missing") return "No source evidence (omitted)";
  return "Review required";
}

function formatShortDate(iso?: string): string {
  const parsed = iso ? new Date(iso) : new Date();
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  return parsed.toISOString().slice(0, 10);
}

/**
 * Generates an Office Open XML (.xlsx) Client Clarification Workbook from the
 * current validated analysis and user-edited workspace state.
 */
export async function buildClarificationWorkbook(
  payload: ExcelExportPayload
): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Reqwise";
  workbook.created = new Date();
  workbook.modified = new Date();
  workbook.properties.date1904 = false;

  const exportDate = formatShortDate(payload.exportedAtIso);
  const safeTitle = sanitizeSpreadsheetText(payload.projectTitle);

  // =========================================================================
  // SHEET 1 — Instructions
  // =========================================================================
  const wsInstructions = workbook.addWorksheet("Instructions", {
    views: [{ showGridLines: true }],
  });
  wsInstructions.columns = [
    { width: 28 },
    { width: 88 },
  ];

  styleBannerRow(
    wsInstructions,
    1,
    2,
    "Reqwise — Client Clarification & Scope Alignment Workbook"
  );

  const metaRows: Array<[string, string]> = [
    ["Project Title", safeTitle],
    ["Export Date", exportDate],
    [
      "Workbook Purpose",
      "Collect missing project decisions and clarify ambiguous details with the client before development starts.",
    ],
    [
      "Editable Cells Guide",
      "Cells highlighted in pale yellow are ready for client responses, comments, and status updates. Green headers are locked guide columns.",
    ],
    [
      "Important Review Note",
      "AI-extracted requirement breakdowns and suggested questions require human verification before finalising contracts or estimates.",
    ],
  ];

  let rIdx = 3;
  for (const [label, value] of metaRows) {
    const row = wsInstructions.getRow(rIdx);
    const c1 = row.getCell(1);
    const c2 = row.getCell(2);
    c1.value = sanitizeSpreadsheetText(label);
    c2.value = sanitizeSpreadsheetText(value);
    c1.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: COLORS.brandDarkGreen } };
    c2.font = { name: "Calibri", size: 10.5, color: { argb: COLORS.bodyText } };
    c1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.brandSoftGreen } };
    c2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.white } };
    c1.alignment = { vertical: "top", horizontal: "left", wrapText: true };
    c2.alignment = { vertical: "top", horizontal: "left", wrapText: true };
    applyCellBorder(c1);
    applyCellBorder(c2);
    row.height = estimateRowHeight([label, value], [28, 88]);
    rIdx += 1;
  }

  rIdx += 1;
  const guideHeader = wsInstructions.getRow(rIdx);
  guideHeader.getCell(1).value = "Step";
  guideHeader.getCell(2).value = "Instructions for Completing & Returning This Workbook";
  styleHeaderRow(wsInstructions, rIdx);
  rIdx += 1;

  const instructionsSteps: Array<[string, string]> = [
    ["Step 1", "Review the confirmed project requirements on the 'Confirmed Requirements' sheet and flag any corrections in Client Comments."],
    ["Step 2", "Open the 'Client Clarifications' sheet (sorted by HIGH, MEDIUM, and LOW priority)."],
    ["Step 3", "Answer every relevant HIGH-priority question first, followed by MEDIUM and LOW items."],
    ["Step 4", "Type your decisions directly into the highlighted yellow 'Client Response' cells."],
    ["Step 5", "Use the 'Response Status' dropdown (Pending, Answered, Needs Discussion, Not Applicable) for each row."],
    ["Step 6", "Add extra context, links, or notes inside 'Additional Client Notes' wherever helpful."],
    ["Step 7", "Save this Excel workbook and return the completed .xlsx file to your developer."],
    ["Step 8", "Review the updated scope, deliverables, and timeline together before development begins."],
  ];

  instructionsSteps.forEach(([step, detail], index) => {
    const row = wsInstructions.getRow(rIdx);
    const c1 = row.getCell(1);
    const c2 = row.getCell(2);
    c1.value = step;
    c2.value = sanitizeSpreadsheetText(detail);
    const fill = index % 2 === 1 ? COLORS.zebraFill : COLORS.white;
    c1.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: COLORS.brandDarkGreen } };
    c2.font = { name: "Calibri", size: 10.5, color: { argb: COLORS.bodyText } };
    c1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fill } };
    c2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fill } };
    c1.alignment = { vertical: "top", horizontal: "left", wrapText: true };
    c2.alignment = { vertical: "top", horizontal: "left", wrapText: true };
    applyCellBorder(c1);
    applyCellBorder(c2);
    row.height = estimateRowHeight([step, detail], [28, 88]);
    rIdx += 1;
  });

  // =========================================================================
  // SHEET 2 — Project Overview
  // =========================================================================
  const wsOverview = workbook.addWorksheet("Project Overview", {
    views: [{ state: "frozen", ySplit: 2, showGridLines: true }],
  });
  wsOverview.columns = [
    { width: 30 },
    { width: 78 },
    { width: 22 },
  ];

  styleBannerRow(wsOverview, 1, 3, `Project Overview — ${safeTitle}`);
  wsOverview.getRow(2).values = ["Section", "Current Content", "Origin"];
  styleHeaderRow(wsOverview, 2);

  const editedSet = new Set(payload.editedBriefFields);
  const overviewRows: Array<[string, string, string]> = [
    ["Project Title", safeTitle, "Workspace"],
    ["Export Date", exportDate, "Snapshot"],
    [
      "Requirement Summary Counts",
      `Confirmed: ${payload.summaryCounts.confirmed} | Unclear: ${payload.summaryCounts.unclear} | Missing: ${payload.summaryCounts.missing} | Total: ${payload.summaryCounts.total}`,
      "Deterministic count",
    ],
    ["Project Summary", payload.projectSummary, "AI-extracted + Verified counts"],
    [
      "Original Client Request (Untouched)",
      payload.originalRequest,
      "Original source text",
    ],
  ];

  for (const section of BRIEF_SECTIONS) {
    const rawVal = payload.brief[section.key];
    const formatted = Array.isArray(rawVal)
      ? rawVal.map((line) => `• ${line}`).join("\n")
      : rawVal;
    const origin = editedSet.has(section.key)
      ? "Manually edited"
      : "AI-extracted (needs human review)";
    overviewRows.push([section.label, formatted, origin]);
  }

  overviewRows.forEach(([label, content, origin], idx) => {
    const rowNumber = idx + 3;
    const row = wsOverview.getRow(rowNumber);
    const sLabel = sanitizeSpreadsheetText(label);
    const sContent = sanitizeSpreadsheetText(content);
    const sOrigin = sanitizeSpreadsheetText(origin);
    row.values = [sLabel, sContent, sOrigin];
    const fill = idx % 2 === 1 ? COLORS.zebraFill : COLORS.white;

    row.eachCell((cell, colNumber) => {
      cell.font = {
        name: "Calibri",
        size: 10,
        bold: colNumber === 1,
        color: {
          argb:
            colNumber === 1
              ? COLORS.brandDarkGreen
              : colNumber === 3
                ? COLORS.mutedText
                : COLORS.bodyText,
        },
      };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fill } };
      cell.alignment = { vertical: "top", horizontal: "left", wrapText: true };
      applyCellBorder(cell);
    });
    row.height = estimateRowHeight([sLabel, sContent, sOrigin], [30, 78, 22]);
  });

  // =========================================================================
  // SHEET 3 — Confirmed Requirements
  // =========================================================================
  const wsConfirmed = workbook.addWorksheet("Confirmed Requirements", {
    views: [{ state: "frozen", ySplit: 2, showGridLines: true }],
  });
  const confirmedWidths = [16, 18, 28, 40, 32, 26, 22, 34];
  wsConfirmed.columns = confirmedWidths.map((width) => ({ width }));

  styleBannerRow(wsConfirmed, 1, 8, `Confirmed Requirements & Explicit Exclusions — ${safeTitle}`);
  wsConfirmed.getRow(2).values = [
    "Requirement ID",
    "Category",
    "Requirement Title",
    "Description",
    "Original Evidence",
    "Evidence Status",
    "Explicit Exclusion",
    "Client Comments (Editable)",
  ];
  styleHeaderRow(wsConfirmed, 2);
  wsConfirmed.autoFilter = {
    from: { row: 2, column: 1 },
    to: { row: 2, column: 8 },
  };

  const confirmedReqs = payload.requirements.filter(
    (r) => r.status === "confirmed"
  );

  if (confirmedReqs.length === 0) {
    const emptyRow = wsConfirmed.getRow(3);
    emptyRow.values = [
      "—",
      "—",
      "No confirmed requirements extracted yet",
      "Clarify open items on the Client Clarifications tab first.",
      "",
      "N/A",
      "No",
      "",
    ];
    emptyRow.height = 28;
  } else {
    confirmedReqs.forEach((req, idx) => {
      const rowNumber = idx + 3;
      const row = wsConfirmed.getRow(rowNumber);
      const isExclusion = req.category === "exclusions";
      const rowVals = [
        sanitizeSpreadsheetText(req.id),
        sanitizeSpreadsheetText(formatCategory(req.category)),
        sanitizeSpreadsheetText(req.title),
        sanitizeSpreadsheetText(req.description),
        sanitizeSpreadsheetText(req.evidenceQuote ?? ""),
        sanitizeSpreadsheetText(formatVerificationText(req)),
        isExclusion ? "Yes — Excluded from scope" : "No (Requested)",
        "",
      ];
      row.values = rowVals;
      const baseFill = idx % 2 === 1 ? COLORS.zebraFill : COLORS.white;

      row.eachCell((cell, colNumber) => {
        const isEditableCol = colNumber === 8;
        const isExclusionBadge = colNumber === 7 && isExclusion;
        cell.font = {
          name: "Calibri",
          size: 10,
          bold: colNumber === 3 || isExclusionBadge,
          color: {
            argb: isExclusionBadge ? COLORS.exclusionText : COLORS.bodyText,
          },
        };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: {
            argb: isEditableCol
              ? COLORS.editableFill
              : isExclusionBadge
                ? COLORS.exclusionFill
                : baseFill,
          },
        };
        cell.alignment = { vertical: "top", horizontal: "left", wrapText: true };
        applyCellBorder(
          cell,
          isEditableCol ? COLORS.editableBorder : COLORS.borderLight
        );
      });
      row.height = estimateRowHeight(rowVals, confirmedWidths);
    });
  }

  // =========================================================================
  // SHEET 4 — Client Clarifications (Primary Client-Facing Sheet)
  // =========================================================================
  const wsClarifications = workbook.addWorksheet("Client Clarifications", {
    views: [{ state: "frozen", ySplit: 2, showGridLines: true }],
  });
  const clarifWidths = [14, 18, 18, 28, 13, 12, 30, 42, 34, 40, 18, 32];
  wsClarifications.columns = clarifWidths.map((width) => ({ width }));

  styleBannerRow(
    wsClarifications,
    1,
    12,
    `Client Clarifications (Fill Yellow Response Cells) — ${safeTitle}`
  );
  wsClarifications.getRow(2).values = [
    "Question ID",
    "Requirement ID",
    "Category",
    "Requirement",
    "Status",
    "Priority",
    "Existing Information / Evidence",
    "Clarification Question",
    "Why Clarification Matters",
    "Client Response (Fill Here)",
    "Response Status",
    "Additional Client Notes",
  ];
  styleHeaderRow(wsClarifications, 2);
  wsClarifications.autoFilter = {
    from: { row: 2, column: 1 },
    to: { row: 2, column: 12 },
  };

  const reqMap = new Map(payload.requirements.map((r) => [r.id, r]));
  const sortedQuestions = [...payload.questions].sort(
    (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
  );

  // Also ensure any unclear/missing requirement without a question is still represented
  const coveredReqIds = new Set(sortedQuestions.map((q) => q.requirementId));
  const extraUnresolved = payload.requirements.filter(
    (r) =>
      (r.status === "unclear" || r.status === "missing") &&
      !coveredReqIds.has(r.id)
  );

  interface ClarificationRowModel {
    questionId: string;
    requirementId: string;
    category: string;
    requirementTitle: string;
    status: "Unclear" | "Missing" | "Manual";
    priority: ClarificationPriority;
    evidenceOrExisting: string;
    questionText: string;
    reasonText: string;
  }

  const clarifRows: ClarificationRowModel[] = sortedQuestions.map((q) => {
    const linked = reqMap.get(q.requirementId);
    const isManual = q.source === "manual" || !linked;
    const statusLabel: "Unclear" | "Missing" | "Manual" = isManual
      ? "Manual"
      : linked.status === "unclear"
        ? "Unclear"
        : "Missing";
    const evidenceText = isManual
      ? "Added manually during review (no source evidence)"
      : linked.status === "unclear" && linked.evidenceQuote
        ? `Source quote: "${linked.evidenceQuote}"`
        : "Not specified in original request";
    return {
      questionId: q.id,
      requirementId: isManual ? "MANUAL" : linked.id,
      category: isManual ? "Manual Question" : formatCategory(linked.category),
      requirementTitle: isManual
        ? "Manually added clarification item"
        : linked.title,
      status: statusLabel,
      priority: q.priority,
      evidenceOrExisting: evidenceText,
      questionText: q.isEdited ? `${q.question} [Edited]` : q.question,
      reasonText: q.reason,
    };
  });

  extraUnresolved.forEach((req, idx) => {
    clarifRows.push({
      questionId: `unmapped-${idx + 1}`,
      requirementId: req.id,
      category: formatCategory(req.category),
      requirementTitle: req.title,
      status: req.status === "unclear" ? "Unclear" : "Missing",
      priority: "MEDIUM",
      evidenceOrExisting:
        req.status === "unclear" && req.evidenceQuote
          ? `Source quote: "${req.evidenceQuote}"`
          : "Not specified in original request",
      questionText: `Please clarify expectations for: ${req.title}`,
      reasonText: req.description,
    });
  });

  clarifRows.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);

  clarifRows.forEach((item, idx) => {
    const rowNumber = idx + 3;
    const row = wsClarifications.getRow(rowNumber);
    const rowVals = [
      sanitizeSpreadsheetText(item.questionId),
      sanitizeSpreadsheetText(item.requirementId),
      sanitizeSpreadsheetText(item.category),
      sanitizeSpreadsheetText(item.requirementTitle),
      item.status,
      item.priority,
      sanitizeSpreadsheetText(item.evidenceOrExisting),
      sanitizeSpreadsheetText(item.questionText),
      sanitizeSpreadsheetText(item.reasonText),
      "", // Client Response must be initially blank
      "Pending", // Default dropdown status
      "", // Additional Client Notes must be initially blank
    ];
    row.values = rowVals;
    const baseFill = idx % 2 === 1 ? COLORS.zebraFill : COLORS.white;

    row.eachCell((cell, colNumber) => {
      const isEditable = colNumber >= 10 && colNumber <= 12;
      const isPriority = colNumber === 6;

      let fillArgb: string = baseFill;
      let textArgb: string = COLORS.bodyText;
      let isBold = colNumber === 8;

      if (isEditable) {
        fillArgb = COLORS.editableFill;
        isBold = colNumber === 11;
      } else if (isPriority) {
        isBold = true;
        if (item.priority === "HIGH") {
          fillArgb = COLORS.highFill;
          textArgb = COLORS.highText;
        } else if (item.priority === "MEDIUM") {
          fillArgb = COLORS.mediumFill;
          textArgb = COLORS.mediumText;
        } else {
          fillArgb = COLORS.lowFill;
          textArgb = COLORS.lowText;
        }
      }

      cell.font = {
        name: "Calibri",
        size: 10,
        bold: isBold,
        color: { argb: textArgb },
      };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fillArgb } };
      cell.alignment = {
        vertical: "top",
        horizontal: isPriority || colNumber === 5 || colNumber === 11 ? "center" : "left",
        wrapText: true,
      };
      applyCellBorder(cell, isEditable ? COLORS.editableBorder : COLORS.borderLight);
    });

    // Excel Data Validation dropdown for Response Status column (col 11)
    row.getCell(11).dataValidation = {
      type: "list",
      allowBlank: false,
      formulae: ['"Pending,Answered,Needs Discussion,Not Applicable"'],
      showErrorMessage: true,
      errorStyle: "information",
      errorTitle: "Response Status",
      error: "Choose Pending, Answered, Needs Discussion, or Not Applicable.",
    };

    row.height = estimateRowHeight(rowVals, clarifWidths);
  });

  // =========================================================================
  // SHEET 5 — Deliverables Checklist
  // =========================================================================
  const wsDeliverables = workbook.addWorksheet("Deliverables Checklist", {
    views: [{ state: "frozen", ySplit: 2, showGridLines: true }],
  });
  const delivWidths = [16, 20, 44, 24, 18, 34];
  wsDeliverables.columns = delivWidths.map((width) => ({ width }));

  styleBannerRow(wsDeliverables, 1, 6, `Deliverables Checklist — ${safeTitle}`);
  wsDeliverables.getRow(2).values = [
    "Deliverable ID",
    "Linked Requirement ID",
    "Deliverable",
    "Source Type",
    "Completion Status",
    "Developer Notes",
  ];
  styleHeaderRow(wsDeliverables, 2);
  wsDeliverables.autoFilter = {
    from: { row: 2, column: 1 },
    to: { row: 2, column: 6 },
  };

  if (payload.deliverables.length === 0) {
    const emptyRow = wsDeliverables.getRow(3);
    emptyRow.values = [
      "—",
      "—",
      "No confirmed deliverables yet — clarify open client requirements first.",
      "N/A",
      "Pending",
      "",
    ];
    emptyRow.height = 28;
  } else {
    payload.deliverables.forEach((item, idx) => {
      const rowNumber = idx + 3;
      const row = wsDeliverables.getRow(rowNumber);
      const sourceLabel =
        item.source === "manual"
          ? "Manual item (no source evidence)"
          : item.isEdited
            ? "Source-backed (Edited)"
            : "Source-backed";
      const linkedReqId = item.source === "manual" ? "MANUAL" : item.requirementId;
      const completionLabel = item.isCompleted ? "Completed" : "Pending";
      const rowVals = [
        sanitizeSpreadsheetText(item.id),
        sanitizeSpreadsheetText(linkedReqId),
        sanitizeSpreadsheetText(item.title),
        sourceLabel,
        completionLabel,
        "",
      ];
      row.values = rowVals;
      const baseFill = idx % 2 === 1 ? COLORS.zebraFill : COLORS.white;

      row.eachCell((cell, colNumber) => {
        const isNotes = colNumber === 6;
        const isDoneBadge = colNumber === 5 && item.isCompleted;
        cell.font = {
          name: "Calibri",
          size: 10,
          bold: colNumber === 3 || isDoneBadge,
          color: { argb: isDoneBadge ? COLORS.confirmedText : COLORS.bodyText },
        };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: {
            argb: isNotes
              ? COLORS.editableFill
              : isDoneBadge
                ? COLORS.confirmedFill
                : baseFill,
          },
        };
        cell.alignment = { vertical: "top", horizontal: "left", wrapText: true };
        applyCellBorder(cell, isNotes ? COLORS.editableBorder : COLORS.borderLight);
      });
      row.height = estimateRowHeight(rowVals, delivWidths);
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}

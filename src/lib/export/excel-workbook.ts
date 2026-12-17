import "server-only";

import ExcelJS from "exceljs";
import { buildExportDocument } from "@/lib/export/build-export-document";
import {
  buildFallbackQuestion,
  inferQuestionPriority,
} from "@/lib/formatters/question-prioritizer";
import { normalizeAndConsolidateDeliverables } from "@/lib/formatters/checklist-generator";
import { reconcileProjectState } from "@/lib/workspace/project-state-reconciler";
import { synchronizeApprovedClarifications } from "@/lib/workspace/clarification-sync";
import type { ExcelExportPayload } from "@/lib/validation/export-schema";
import type { ClarificationPriority } from "@/types/analysis";
import type { BriefFieldKey } from "@/types/workspace";

const COLORS = {
  titleBg: "FF075C32",
  tableHeaderBg: "FF107C41",
  headerText: "FFFFFFFF",
  sheetBg: "FFFFFFFF",
  altRowBg: "FFF8FAFC",
  editableBg: "FFFEF9C3",
  bodyText: "FF1F2937",
  mutedText: "FF4B5563",
  borderSubtle: "FFE5E7EB",
  borderEditable: "FFEAB308",
  highText: "FFB91C1C",
  mediumText: "FF92400E",
  lowText: "FF166534",
  exclusionText: "FFB91C1C",
  exclusionBg: "FFFEF2F2",
  completedBg: "FFDCFCE7",
} as const;

const FONT_NAME = "Calibri";

const PRIORITY_RANK: Record<ClarificationPriority, number> = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

const PRIORITY_DISPLAY: Record<ClarificationPriority, string> = {
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};

const BRIEF_SECTIONS: Array<{ key: BriefFieldKey; label: string }> = [
  { key: "projectOverview", label: "Project Overview" },
  { key: "objective", label: "Project Objective" },
  { key: "confirmedScope", label: "Confirmed Scope" },
  { key: "functionalRequirements", label: "Functional Requirements" },
  { key: "designRequirements", label: "Design Preferences" },
  { key: "timeline", label: "Timeline" },
  { key: "contentOwnership", label: "Content Ownership" },
  { key: "responsibilities", label: "Responsibilities" },
  { key: "constraintsAndExclusions", label: "Constraints and Exclusions" },
  { key: "acceptanceCriteria", label: "Acceptance Criteria" },
];

const PROTECTION_OPTIONS: Partial<ExcelJS.WorksheetProtection> = {
  selectLockedCells: true,
  selectUnlockedCells: true,
  autoFilter: true,
  sort: true,
  formatRows: true,
  formatColumns: false,
  formatCells: false,
  insertRows: false,
  deleteRows: false,
  insertColumns: false,
  deleteColumns: false,
  objects: true,
  scenarios: true,
};

function stripUnsafeControlChars(input: string): string {
  let out = "";
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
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
 * Prevents spreadsheet formula injection (=, +, -, @, tab, CR) and strips unsafe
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
 * Produces a safe ASCII/alphanumeric download filename:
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

function estimateRowHeight(
  values: string[],
  colWidths: number[],
  minHeight = 26
): number {
  let maxLines = 1;
  for (let i = 0; i < values.length; i += 1) {
    const text = values[i] ?? "";
    const width = Math.max(12, (colWidths[i] ?? 24) - 4);
    const paragraphs = text.split(/\r?\n/);
    let lines = 0;
    for (const p of paragraphs) {
      lines += Math.max(1, Math.ceil(p.length / width));
    }
    if (lines > maxLines) maxLines = lines;
  }
  return Math.min(320, Math.max(minHeight, maxLines * 17 + 12));
}

function applyThinBorder(
  cell: ExcelJS.Cell,
  color: string = COLORS.borderSubtle
): void {
  cell.border = {
    top: { style: "thin", color: { argb: color } },
    left: { style: "thin", color: { argb: color } },
    bottom: { style: "thin", color: { argb: color } },
    right: { style: "thin", color: { argb: color } },
  };
}

function styleTitleBanner(
  sheet: ExcelJS.Worksheet,
  visibleCols: number,
  title: string
): void {
  sheet.mergeCells(1, 1, 1, visibleCols);
  const row = sheet.getRow(1);
  row.height = 40;
  for (let c = 1; c <= visibleCols; c += 1) {
    const cell = row.getCell(c);
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COLORS.titleBg },
    };
    cell.protection = { locked: true };
  }
  const titleCell = row.getCell(1);
  titleCell.value = sanitizeSpreadsheetText(title);
  titleCell.font = {
    name: FONT_NAME,
    size: 20,
    bold: true,
    color: { argb: COLORS.headerText },
  };
  titleCell.alignment = {
    vertical: "middle",
    horizontal: "left",
    indent: 1,
    wrapText: true,
  };
}

function styleTableHeaderRow(
  sheet: ExcelJS.Worksheet,
  rowIndex: number,
  visibleCols: number
): void {
  const row = sheet.getRow(rowIndex);
  row.height = 30;
  for (let c = 1; c <= visibleCols; c += 1) {
    const cell = row.getCell(c);
    cell.font = {
      name: FONT_NAME,
      size: 11,
      bold: true,
      color: { argb: COLORS.headerText },
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COLORS.tableHeaderBg },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: "left",
      wrapText: true,
    };
    cell.protection = { locked: true };
    applyThinBorder(cell, COLORS.tableHeaderBg);
  }
}

function configurePrintArea(
  sheet: ExcelJS.Worksheet,
  lastVisibleColLetter: string,
  lastRow: number,
  orientation: "portrait" | "landscape" = "landscape"
): void {
  sheet.pageSetup = {
    orientation,
    paperSize: 9, // A4
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printArea: `A1:${lastVisibleColLetter}${Math.max(2, lastRow)}`,
    margins: {
      left: 0.45,
      right: 0.45,
      top: 0.5,
      bottom: 0.5,
      header: 0.25,
      footer: 0.25,
    },
  };
}

function formatShortDate(iso?: string): string {
  const parsed = iso ? new Date(iso) : new Date();
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  return parsed.toISOString().slice(0, 10);
}

/**
 * Generates a simplified, client-friendly Office Open XML (.xlsx) workbook
 * from the current validated analysis and user-edited workspace state.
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
  const contradictions = payload.contradictions ?? [];
  const reconciledExcel = reconcileProjectState({
    projectTitle: payload.projectTitle,
    requirements: payload.requirements,
    brief: payload.brief,
    editedBriefFields: payload.editedBriefFields,
    questions: payload.questions,
    contradictions,
    approvedClarifications: payload.approvedClarifications,
  });
  const hasOpenQuestions = reconciledExcel.filteredQuestions.length > 0;

  // Open onto Sheet 4 (Client Clarifications, index 3) when open questions exist,
  // otherwise land on Sheet 2 (Project Overview, index 1) instead of an empty Q&A sheet.
  workbook.views = [
    {
      x: 0,
      y: 0,
      width: 14000,
      height: 9000,
      firstSheet: 0,
      activeTab: hasOpenQuestions ? 3 : 1,
      visibility: "visible",
    },
  ];

  // =========================================================================
  // SHEET 1 — Instructions
  // =========================================================================
  const wsInstructions = workbook.addWorksheet("Instructions", {
    views: [{ state: "frozen", ySplit: 1, showGridLines: false }],
  });
  const instrWidths = [26, 78];
  wsInstructions.columns = instrWidths.map((width) => ({ width }));

  styleTitleBanner(
    wsInstructions,
    2,
    "Reqwise — Client Clarification Workbook"
  );

  const instrHeader = wsInstructions.getRow(2);
  instrHeader.height = 28;
  wsInstructions.mergeCells(2, 1, 2, 2);
  const instrSub = instrHeader.getCell(1);
  instrSub.value = "How to Complete & Return This Workbook";
  instrSub.font = {
    name: FONT_NAME,
    size: 14,
    bold: true,
    color: { argb: COLORS.titleBg },
  };
  instrSub.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: COLORS.altRowBg },
  };
  instrSub.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  instrSub.protection = { locked: true };
  applyThinBorder(instrSub);
  applyThinBorder(instrHeader.getCell(2));

  const introRows: Array<[string, string]> = [
    ["Project Name", safeTitle],
    ["Prepared On", exportDate],
    [
      "Purpose",
      "Help you and your engineer agree on scope, design preferences, and open questions before development begins.",
    ],
    [
      "Important Review Note",
      "AI-generated requirements and questions are starting drafts and should be reviewed by you and your engineer before development begins.",
    ],
  ];

  let rIdx = 3;
  introRows.forEach(([label, detail], idx) => {
    const row = wsInstructions.getRow(rIdx);
    const sLabel = sanitizeSpreadsheetText(label);
    const sDetail = sanitizeSpreadsheetText(detail);
    const bg = idx % 2 === 1 ? COLORS.altRowBg : COLORS.sheetBg;

    const c1 = row.getCell(1);
    const c2 = row.getCell(2);
    c1.value = sLabel;
    c2.value = sDetail;
    c1.font = { name: FONT_NAME, size: 11, bold: true, color: { argb: COLORS.bodyText } };
    c2.font = { name: FONT_NAME, size: 11, color: { argb: COLORS.bodyText } };
    c1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
    c2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
    c1.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    c2.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    c1.protection = { locked: true };
    c2.protection = { locked: true };
    applyThinBorder(c1);
    applyThinBorder(c2);
    row.height = estimateRowHeight([sLabel, sDetail], instrWidths, 28);
    rIdx += 1;
  });

  const tableHeaderRow = rIdx;
  wsInstructions.getRow(tableHeaderRow).values = ["Step", "What to Do"];
  styleTableHeaderRow(wsInstructions, tableHeaderRow, 2);
  rIdx += 1;

  const clientSteps: Array<[string, string]> = [
    [
      "1. Review Confirmed Items",
      "Check the 'Project Overview' and 'Confirmed Requirements' tabs to confirm everything listed matches what you want built.",
    ],
    [
      "2. Open Client Clarifications",
      "Go to the 'Client Clarifications' tab (sorted High, Medium, then Low priority).",
    ],
    [
      "3. Fill Yellow Answer Cells",
      "Type your response directly into the pale-yellow 'Your Answer' cells. Yellow cells are unlocked for easy editing; reference text is locked to prevent accidental changes.",
    ],
    [
      "4. Update Question Status",
      "Use the 'Status' dropdown on each row to choose Pending, Answered, Needs Discussion, or Not Applicable.",
    ],
    [
      "5. Save & Return File",
      "Save your changes to this .xlsx workbook and email or share the completed file back with your engineer so final scope can be agreed before work starts.",
    ],
  ];

  clientSteps.forEach(([step, text], idx) => {
    const row = wsInstructions.getRow(rIdx);
    const bg = idx % 2 === 1 ? COLORS.altRowBg : COLORS.sheetBg;
    const c1 = row.getCell(1);
    const c2 = row.getCell(2);
    c1.value = step;
    c2.value = sanitizeSpreadsheetText(text);
    c1.font = { name: FONT_NAME, size: 11, bold: true, color: { argb: COLORS.titleBg } };
    c2.font = { name: FONT_NAME, size: 11, color: { argb: COLORS.bodyText } };
    c1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
    c2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
    c1.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    c2.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    c1.protection = { locked: true };
    c2.protection = { locked: true };
    applyThinBorder(c1);
    applyThinBorder(c2);
    row.height = estimateRowHeight([step, text], instrWidths, 30);
    rIdx += 1;
  });

  configurePrintArea(wsInstructions, "B", rIdx - 1, "portrait");
  await wsInstructions.protect("", PROTECTION_OPTIONS);

  // =========================================================================
  // SHEET 2 — Project Overview
  // =========================================================================
  const wsOverview = workbook.addWorksheet("Project Overview", {
    views: [{ state: "frozen", ySplit: 2, showGridLines: false }],
  });
  const overviewWidths = [28, 86];
  wsOverview.columns = overviewWidths.map((width) => ({ width }));

  styleTitleBanner(wsOverview, 2, `Project Overview — ${safeTitle}`);
  wsOverview.getRow(2).values = ["Section", "Details"];
  styleTableHeaderRow(wsOverview, 2, 2);

  const editedSet = new Set(payload.editedBriefFields);
  const openContradictions = contradictions.filter(
    (c) => c.resolutionStatus === "open"
  );
  const openConflictReqIds = reconciledExcel.disputedIds;

  const syncedClarifications = {
    brief: reconciledExcel.brief,
    filteredQuestions: reconciledExcel.filteredQuestions,
    manualConflictWarnings: reconciledExcel.warnings,
  };
  void synchronizeApprovedClarifications;

  const exportDoc = buildExportDocument({
    projectTitle: payload.projectTitle,
    projectSummary: payload.projectSummary,
    originalRequest: payload.originalRequest,
    requirements: payload.requirements,
    brief: payload.brief,
    editedBriefFields: payload.editedBriefFields,
    deliverables: payload.deliverables,
    questions: payload.questions,
    contradictions,
    approvedClarifications: payload.approvedClarifications,
    conflictDetectionStatus: payload.conflictDetectionStatus,
    analysisWarnings: payload.analysisWarnings,
    pendingSubmittedSessionsCount: payload.pendingSubmittedSessionsCount,
    isThreadStale: payload.isThreadStale,
    exportedAtIso: payload.exportedAtIso,
  });

  const readiness = exportDoc.readiness;

  const overviewEntries: Array<[string, string]> = [
    ["Project Name", safeTitle],
    ["Original Client Request", payload.originalRequest],
    [
      "Project Readiness Score",
      `${readiness.score} / 100 (${readiness.status}) — ${readiness.counts.confirmed} Confirmed, ${readiness.counts.unclear} Unclear, ${readiness.counts.missing} Missing, ${readiness.counts.disputed} Disputed | Open Conflicts: ${readiness.openConflictCount} | Critical Blockers: ${readiness.criticalBlockerCount}`,
    ],
  ];

  const appliedExcelCaps = readiness.activeCaps.filter((c) => c.applied);
  if (appliedExcelCaps.length > 0) {
    overviewEntries.push([
      "Applied Safety Caps",
      appliedExcelCaps
        .map((c) => `• ${c.code} (max ${c.maxScore}/100): ${c.reason}`)
        .join("\n"),
    ]);
  }
  const applicableExcelCats = readiness.categories.filter((c) => c.isApplicable).length;
  overviewEntries.push([
    "Readiness Evaluation Scope",
    `Evaluates ${readiness.counts.total} extracted requirement(s) across ${applicableExcelCats} applicable category area(s). Unreferenced optional brief areas marked Not Applicable do not penalize the score until explicit mandatory obligations are added.`,
  ]);

  if (readiness.blockers.length > 0) {
    overviewEntries.push([
      "Top Readiness Blockers",
      readiness.blockers
        .slice(0, 5)
        .map((b) => `• [${b.severity.toUpperCase()}] ${b.title}: ${b.whyItBlocks}`)
        .join("\n"),
    ]);
  }
  overviewEntries.push(["Readiness Note", readiness.disclaimer]);

  if (contradictions.length > 0) {
    const summaryLines =
      openContradictions.length > 0
        ? [
            `${openContradictions.length} Open Conflict(s) require human resolution before scope sign-off:`,
            ...openContradictions.map((c) => `• ${c.title}: ${c.explanation}`),
          ]
        : [
            `All ${contradictions.length} detected conflict(s) have been reviewed and resolved/dismissed.`,
          ];
    overviewEntries.push(["Conflict Review Status", summaryLines.join("\n")]);
  }

  const alignedConstraints = [
    ...exportDoc.technicalConstraints,
    ...exportDoc.operationalConstraints,
    ...exportDoc.explicitExclusions,
  ];
  const overviewBriefOverrides: Partial<Record<BriefFieldKey, string | string[]>> = {
    projectOverview: exportDoc.projectOverview,
    objective: exportDoc.projectObjective,
    functionalRequirements: exportDoc.functionalRequirements,
    designRequirements: exportDoc.designAndTechnicalRequirements,
    timeline: exportDoc.timelineAndBudget.timeline,
    contentOwnership: exportDoc.contentOwnershipSummary,
    constraintsAndExclusions: alignedConstraints,
    acceptanceCriteria: exportDoc.acceptanceCriteria,
  };

  for (const section of BRIEF_SECTIONS) {
    const rawVal =
      overviewBriefOverrides[section.key] ?? syncedClarifications.brief[section.key];
    const formatted = Array.isArray(rawVal)
      ? rawVal.length > 0
        ? rawVal.map((line) => `• ${line}`).join("\n")
        : "To be confirmed"
      : rawVal.trim() || "To be confirmed";
    const finalText = editedSet.has(section.key)
      ? `${formatted}\n[Edited in workspace]`
      : formatted;
    overviewEntries.push([section.label, finalText]);
  }

  overviewEntries.forEach(([section, details], idx) => {
    const rowNum = idx + 3;
    const row = wsOverview.getRow(rowNum);
    const sSection = sanitizeSpreadsheetText(section);
    const sDetails = sanitizeSpreadsheetText(details);
    const bg = idx % 2 === 1 ? COLORS.altRowBg : COLORS.sheetBg;

    const c1 = row.getCell(1);
    const c2 = row.getCell(2);
    c1.value = sSection;
    c2.value = sDetails;
    c1.font = { name: FONT_NAME, size: 11, bold: true, color: { argb: COLORS.bodyText } };
    c2.font = { name: FONT_NAME, size: 11, color: { argb: COLORS.bodyText } };
    c1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
    c2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
    c1.alignment = { vertical: "top", horizontal: "left", wrapText: true };
    c2.alignment = { vertical: "top", horizontal: "left", wrapText: true };
    c1.protection = { locked: true };
    c2.protection = { locked: true };
    applyThinBorder(c1);
    applyThinBorder(c2);
    row.height = estimateRowHeight([sSection, sDetails], overviewWidths, 28);
  });

  const overviewLastRow = overviewEntries.length + 2;
  wsOverview.autoFilter = {
    from: { row: 2, column: 1 },
    to: { row: overviewLastRow, column: 2 },
  };
  configurePrintArea(wsOverview, "B", overviewLastRow, "landscape");
  await wsOverview.protect("", PROTECTION_OPTIONS);

  // =========================================================================
  // SHEET 3 — Confirmed Requirements (3 visible cols + 2 locked hidden metadata cols)
  // =========================================================================
  const wsConfirmed = workbook.addWorksheet("Confirmed Requirements", {
    views: [{ state: "frozen", ySplit: 2, showGridLines: false }],
  });
  const confirmedWidths = [34, 52, 42];
  wsConfirmed.columns = [
    { width: confirmedWidths[0] },
    { width: confirmedWidths[1] },
    { width: confirmedWidths[2] },
    { width: 16, hidden: true }, // D: Hidden Requirement ID
    { width: 18, hidden: true }, // E: Hidden Category
  ];

  styleTitleBanner(wsConfirmed, 3, `Confirmed Requirements — ${safeTitle}`);
  wsConfirmed.getRow(2).values = [
    "Requirement",
    "Description",
    "Original Evidence",
    "_reqId",
    "_category",
  ];
  styleTableHeaderRow(wsConfirmed, 2, 3);
  wsConfirmed.getCell(2, 4).protection = { locked: true };
  wsConfirmed.getCell(2, 5).protection = { locked: true };

  const confirmedReqs = payload.requirements.filter(
    (r) => r.status === "confirmed"
  );

  let confirmedLastRow = 3;
  if (confirmedReqs.length === 0) {
    const row = wsConfirmed.getRow(3);
    row.values = [
      "No confirmed requirements yet",
      "Answer the open items on the Client Clarifications tab first.",
      "N/A",
      "",
      "",
    ];
    for (let c = 1; c <= 5; c += 1) {
      const cell = row.getCell(c);
      cell.font = { name: FONT_NAME, size: 11, color: { argb: COLORS.mutedText } };
      cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
      cell.protection = { locked: true };
      if (c <= 3) applyThinBorder(cell);
    }
    row.height = 28;
  } else {
    confirmedReqs.forEach((req, idx) => {
      const rowNum = idx + 3;
      confirmedLastRow = rowNum;
      const row = wsConfirmed.getRow(rowNum);
      const isExclusion = req.category === "exclusions";
      const isDisputed = openConflictReqIds.has(req.id);
      const displayTitle = isExclusion
        ? `[Excluded from Scope] ${req.title}`
        : isDisputed
          ? `[Disputed — Open Conflict] ${req.title}`
          : req.title;
      const sTitle = sanitizeSpreadsheetText(displayTitle);
      const descText = isDisputed
        ? `${req.description}\n[Review required: unresolved client contradiction affects this requirement]`
        : req.description;
      const sDesc = sanitizeSpreadsheetText(descText);
      const rawEvidenceDisplay =
        req.evidenceReferences && req.evidenceReferences.length > 0
          ? req.evidenceReferences
              .map((ref) => {
                const srcLabel =
                  ref.messageLabel ??
                  (ref.messageSequence ? `Message ${ref.messageSequence}` : "");
                return srcLabel
                  ? `[${srcLabel}] "${ref.evidenceQuote}"`
                  : ref.evidenceQuote;
              })
              .join("\n")
          : req.provenanceType === "clarification_answer" && req.evidenceQuote
            ? `[Approved Client Response] "${req.evidenceQuote}"`
            : req.provenanceType === "human_edit" && req.evidenceQuote
              ? `[Team-Edited Requirement] "${req.evidenceQuote}"`
              : (req.evidenceQuote ?? "");
      const sEvidence = sanitizeSpreadsheetText(rawEvidenceDisplay);
      const sReqId = sanitizeSpreadsheetText(req.id);
      const sCategory = sanitizeSpreadsheetText(req.category);

      row.values = [sTitle, sDesc, sEvidence, sReqId, sCategory];
      const bg = isExclusion
        ? COLORS.exclusionBg
        : idx % 2 === 1
          ? COLORS.altRowBg
          : COLORS.sheetBg;

      for (let c = 1; c <= 5; c += 1) {
        const cell = row.getCell(c);
        cell.font = {
          name: FONT_NAME,
          size: 11,
          bold: c === 1,
          color: {
            argb: isExclusion && c === 1 ? COLORS.exclusionText : COLORS.bodyText,
          },
        };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
        cell.alignment = { vertical: "top", horizontal: "left", wrapText: true };
        cell.protection = { locked: true };
        if (c <= 3) applyThinBorder(cell);
      }
      row.height = estimateRowHeight([sTitle, sDesc, sEvidence], confirmedWidths, 28);
    });
  }

  wsConfirmed.autoFilter = {
    from: { row: 2, column: 1 },
    to: { row: confirmedLastRow, column: 5 },
  };
  configurePrintArea(wsConfirmed, "C", confirmedLastRow, "landscape");
  await wsConfirmed.protect("", PROTECTION_OPTIONS);

  // =========================================================================
  // SHEET 4 — Client Clarifications (Active Sheet: 4 visible cols + locked hidden metadata)
  // =========================================================================
  const wsClarifications = workbook.addWorksheet("Client Clarifications", {
    views: [{ state: "frozen", ySplit: 2, showGridLines: false }],
  });
  const clarifWidths = [14, 55, 45, 20];
  wsClarifications.columns = [
    { width: clarifWidths[0] }, // A: Priority
    { width: clarifWidths[1] }, // B: Question
    { width: clarifWidths[2] }, // C: Your Answer
    { width: clarifWidths[3] }, // D: Status
    { width: 16, hidden: true }, // E: Hidden Question ID
    { width: 18, hidden: true }, // F: Hidden Linked Requirement ID
    { width: 16, hidden: true }, // G: Hidden Requirement Status (Unclear/Missing/Manual)
    { width: 32, hidden: true }, // H: Hidden Original Evidence
    { width: 16, hidden: true }, // I: Hidden Question Source
  ];

  styleTitleBanner(
    wsClarifications,
    4,
    `Client Clarifications — ${safeTitle}`
  );
  wsClarifications.getRow(2).values = [
    "Priority",
    "Question",
    "Your Answer",
    "Status",
    "_questionId",
    "_requirementId",
    "_requirementStatus",
    "_originalEvidence",
    "_questionSource",
  ];
  styleTableHeaderRow(wsClarifications, 2, 4);
  for (let c = 5; c <= 9; c += 1) {
    wsClarifications.getCell(2, c).protection = { locked: true };
  }

  const reqMap = new Map(reconciledExcel.requirements.map((r) => [r.id, r]));
  const sortedQuestions = [...syncedClarifications.filteredQuestions].sort(
    (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
  );

  const coveredReqIds = new Set(sortedQuestions.map((q) => q.requirementId));
  const extraUnresolved = reconciledExcel.requirements.filter(
    (r) =>
      (r.status === "unclear" || r.status === "missing") &&
      !coveredReqIds.has(r.id) &&
      !openConflictReqIds.has(r.id)
  );

  interface ClarifRow {
    priority: ClarificationPriority;
    question: string;
    questionId: string;
    requirementId: string;
    requirementStatus: "Unclear" | "Missing" | "Manual";
    originalEvidence: string;
    questionSource: "ai" | "ai_edited" | "manual";
  }

  const clarifRows: ClarifRow[] = sortedQuestions.map((q) => {
    const linked = reqMap.get(q.requirementId);
    const isManual = q.source === "manual" || !linked;
    return {
      priority: q.priority,
      question: q.question,
      questionId: q.id,
      requirementId: isManual ? "MANUAL" : linked.id,
      requirementStatus: isManual
        ? "Manual"
        : linked.status === "unclear"
          ? "Unclear"
          : "Missing",
      originalEvidence: isManual
        ? "Added manually (no source evidence)"
        : linked.status === "unclear" && linked.evidenceQuote
          ? linked.evidenceQuote
          : "Not specified in original request",
      questionSource: isManual
        ? "manual"
        : q.isEdited
          ? "ai_edited"
          : "ai",
    };
  });

  extraUnresolved.forEach((req, idx) => {
    const fallback = buildFallbackQuestion(req, reconciledExcel.requirements);
    clarifRows.push({
      priority: inferQuestionPriority(req),
      question: fallback.question,
      questionId: `unmapped-${idx + 1}`,
      requirementId: req.id,
      requirementStatus: req.status === "unclear" ? "Unclear" : "Missing",
      originalEvidence:
        req.status === "unclear" && req.evidenceQuote
          ? req.evidenceQuote
          : "Not specified in original request",
      questionSource: "ai",
    });
  });

  clarifRows.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);

  let clarifLastRow = 3;
  if (clarifRows.length === 0) {
    const row = wsClarifications.getRow(3);
    row.values = [
      "Low",
      "No open clarification questions at this time.",
      "",
      "Not Applicable",
      "",
      "",
      "",
      "",
      "",
    ];
    row.getCell(3).protection = { locked: false };
    row.getCell(4).protection = { locked: false };
    row.height = 30;
  } else {
    clarifRows.forEach((item, idx) => {
      const rowNum = idx + 3;
      clarifLastRow = rowNum;
      const row = wsClarifications.getRow(rowNum);
      const priorityText = PRIORITY_DISPLAY[item.priority];
      const sQuestion = sanitizeSpreadsheetText(item.question);
      const bg = idx % 2 === 1 ? COLORS.altRowBg : COLORS.sheetBg;

      row.values = [
        priorityText,
        sQuestion,
        "", // Your Answer: intentionally blank
        "Pending", // Status: default Pending
        sanitizeSpreadsheetText(item.questionId),
        sanitizeSpreadsheetText(item.requirementId),
        item.requirementStatus,
        sanitizeSpreadsheetText(item.originalEvidence),
        item.questionSource,
      ];

      // A: Priority (locked)
      const cPriority = row.getCell(1);
      cPriority.font = {
        name: FONT_NAME,
        size: 11,
        bold: true,
        color: {
          argb:
            item.priority === "HIGH"
              ? COLORS.highText
              : item.priority === "MEDIUM"
                ? COLORS.mediumText
                : COLORS.lowText,
        },
      };
      cPriority.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
      cPriority.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      cPriority.protection = { locked: true };
      applyThinBorder(cPriority);

      // B: Question (locked)
      const cQuestion = row.getCell(2);
      cQuestion.font = { name: FONT_NAME, size: 11, color: { argb: COLORS.bodyText } };
      cQuestion.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
      cQuestion.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
      cQuestion.protection = { locked: true };
      applyThinBorder(cQuestion);

      // C: Your Answer (unlocked + pale yellow + wrapText)
      const cAnswer = row.getCell(3);
      cAnswer.font = { name: FONT_NAME, size: 11, color: { argb: COLORS.bodyText } };
      cAnswer.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: COLORS.editableBg },
      };
      cAnswer.alignment = { vertical: "top", horizontal: "left", wrapText: true };
      cAnswer.protection = { locked: false };
      applyThinBorder(cAnswer, COLORS.borderEditable);

      // D: Status (unlocked + dropdown)
      const cStatus = row.getCell(4);
      cStatus.font = { name: FONT_NAME, size: 11, bold: true, color: { argb: COLORS.bodyText } };
      cStatus.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: COLORS.editableBg },
      };
      cStatus.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      cStatus.protection = { locked: false };
      applyThinBorder(cStatus, COLORS.borderEditable);
      cStatus.dataValidation = {
        type: "list",
        allowBlank: false,
        formulae: ['"Pending,Answered,Needs Discussion,Not Applicable"'],
        showErrorMessage: true,
        errorStyle: "information",
        errorTitle: "Select Question Status",
        error: "Please choose Pending, Answered, Needs Discussion, or Not Applicable.",
      };

      // E..I: Hidden locked metadata columns
      for (let c = 5; c <= 9; c += 1) {
        row.getCell(c).protection = { locked: true };
      }

      row.height = estimateRowHeight([priorityText, sQuestion, "", "Pending"], clarifWidths, 36);
    });
  }

  wsClarifications.autoFilter = {
    from: { row: 2, column: 1 },
    to: { row: clarifLastRow, column: 9 },
  };
  configurePrintArea(wsClarifications, "D", clarifLastRow, "landscape");
  await wsClarifications.protect("", PROTECTION_OPTIONS);

  // =========================================================================
  // SHEET 5 — Deliverables Checklist (3 visible cols + 3 locked hidden metadata cols)
  // =========================================================================
  const wsDeliverables = workbook.addWorksheet("Deliverables Checklist", {
    views: [{ state: "frozen", ySplit: 2, showGridLines: false }],
  });
  const delivWidths = [54, 20, 44];
  wsDeliverables.columns = [
    { width: delivWidths[0] }, // A: Development Task
    { width: delivWidths[1] }, // B: Status
    { width: delivWidths[2] }, // C: Engineer Notes
    { width: 16, hidden: true }, // D: Hidden Deliverable ID
    { width: 18, hidden: true }, // E: Hidden Linked Requirement ID
    { width: 22, hidden: true }, // F: Hidden Source Type
  ];

  styleTitleBanner(wsDeliverables, 3, `Deliverables Checklist — ${safeTitle}`);
  wsDeliverables.getRow(2).values = [
    "Development Task",
    "Status",
    "Engineer Notes",
    "_deliverableId",
    "_requirementId",
    "_sourceType",
  ];
  styleTableHeaderRow(wsDeliverables, 2, 3);
  for (let c = 4; c <= 6; c += 1) {
    wsDeliverables.getCell(2, c).protection = { locked: true };
  }

  const sheet5Deliverables = normalizeAndConsolidateDeliverables(
    payload.deliverables,
    reconciledExcel.requirements
  );

  let delivLastRow = 3;
  if (sheet5Deliverables.length === 0) {
    const row = wsDeliverables.getRow(3);
    row.values = [
      "No confirmed development tasks yet — clarify open client requirements first.",
      "Pending",
      "",
      "",
      "",
      "",
    ];
    row.getCell(1).protection = { locked: true };
    row.getCell(2).protection = { locked: false };
    row.getCell(3).protection = { locked: false };
    for (let c = 4; c <= 6; c += 1) {
      row.getCell(c).protection = { locked: true };
    }
    row.height = 30;
  } else {
    sheet5Deliverables.forEach((item, idx) => {
      const rowNum = idx + 3;
      delivLastRow = rowNum;
      const row = wsDeliverables.getRow(rowNum);
      const isConflictDisputedDeliv =
        item.source !== "manual" && openConflictReqIds.has(item.requirementId);
      const displayTask =
        item.source === "manual"
          ? `[Manual Task] ${item.title}`
          : isConflictDisputedDeliv
            ? `[Pending Conflict Review] ${item.title}`
            : item.title;
      const sTask = sanitizeSpreadsheetText(displayTask);
      const statusText = isConflictDisputedDeliv
        ? "Pending Review"
        : item.isCompleted
          ? "Completed"
          : "Pending";
      const sourceLabel =
        item.source === "manual"
          ? "Manual item"
          : item.isEdited
            ? "Source-backed (Edited)"
            : "Source-backed";
      const linkedReqId = item.source === "manual" ? "MANUAL" : item.requirementId;
      const bg = idx % 2 === 1 ? COLORS.altRowBg : COLORS.sheetBg;

      row.values = [
        sTask,
        statusText,
        "", // Engineer Notes initially blank & editable
        sanitizeSpreadsheetText(item.id),
        sanitizeSpreadsheetText(linkedReqId),
        sourceLabel,
      ];

      // A: Development Task (locked)
      const cTask = row.getCell(1);
      cTask.font = { name: FONT_NAME, size: 11, color: { argb: COLORS.bodyText } };
      cTask.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
      cTask.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
      cTask.protection = { locked: true };
      applyThinBorder(cTask);

      // B: Status (unlocked + dropdown: Pending, In Progress, Completed)
      const cStatus = row.getCell(2);
      cStatus.font = {
        name: FONT_NAME,
        size: 11,
        bold: true,
        color: {
          argb: item.isCompleted ? COLORS.lowText : COLORS.bodyText,
        },
      };
      cStatus.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: {
          argb: item.isCompleted ? COLORS.completedBg : COLORS.editableBg,
        },
      };
      cStatus.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      cStatus.protection = { locked: false };
      applyThinBorder(cStatus, COLORS.borderEditable);
      cStatus.dataValidation = {
        type: "list",
        allowBlank: false,
        formulae: ['"Pending,In Progress,Completed"'],
        showErrorMessage: true,
        errorStyle: "information",
        errorTitle: "Task Status",
        error: "Choose Pending, In Progress, or Completed.",
      };

      // C: Engineer Notes (unlocked + pale yellow editable)
      const cNotes = row.getCell(3);
      cNotes.font = { name: FONT_NAME, size: 11, color: { argb: COLORS.bodyText } };
      cNotes.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: COLORS.editableBg },
      };
      cNotes.alignment = { vertical: "top", horizontal: "left", wrapText: true };
      cNotes.protection = { locked: false };
      applyThinBorder(cNotes, COLORS.borderEditable);

      // D..F: Hidden locked metadata columns
      for (let c = 4; c <= 6; c += 1) {
        row.getCell(c).protection = { locked: true };
      }

      row.height = estimateRowHeight([sTask, statusText, ""], delivWidths, 30);
    });
  }

  wsDeliverables.autoFilter = {
    from: { row: 2, column: 1 },
    to: { row: delivLastRow, column: 6 },
  };
  configurePrintArea(wsDeliverables, "C", delivLastRow, "landscape");
  await wsDeliverables.protect("", PROTECTION_OPTIONS);

  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}

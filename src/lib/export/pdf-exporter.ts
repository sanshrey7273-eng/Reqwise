import "server-only";

import PDFDocument from "pdfkit";
import { extractNonDuplicateDescription } from "@/lib/export/export-privacy";
import { registerPdfFonts } from "@/lib/export/pdf-fonts";
import { PdfLayoutEngine } from "@/lib/export/pdf-layout";
import { PDF_COLORS, PDF_PAGE, type PdfStatusTone } from "@/lib/export/pdf-theme";
import type {
  ExportDocument,
  ExportRequirementEntry,
} from "@/types/export-document";

function drawVectorReqwiseLogo(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  size = 28
): void {
  const scale = size / 28;
  doc.save();
  doc.translate(x, y);
  doc.scale(scale);

  doc
    .roundedRect(1.5, 1.5, 25, 25, 7)
    .fillAndStroke(PDF_COLORS.brandLogoBg, PDF_COLORS.brandPrimary);

  doc
    .path(
      "M8.5 9.5H16.25C18.321 9.5 20 11.179 20 13.25C20 15.321 18.321 17 16.25 17H11.5L18.75 20.5"
    )
    .lineWidth(2.4)
    .lineCap("round")
    .lineJoin("round")
    .stroke("#FFFFFF");

  doc.circle(8.75, 19.75, 1.6).fill(PDF_COLORS.brandLogoDot);
  doc.restore();
}

function getReadinessTone(score: number, openConflicts: number): PdfStatusTone {
  if (openConflicts > 0 && score < 60) return "missing";
  if (score >= 80 && openConflicts === 0) return "confirmed";
  if (score >= 55) return "unclear";
  return "missing";
}

function getPriorityTone(priority: string): PdfStatusTone {
  const lower = priority.toLowerCase();
  if (lower === "high" || lower === "critical") return "missing";
  if (lower === "medium" || lower === "important") return "unclear";
  return "confirmed";
}

function drawDocumentHeaderBand(
  engine: PdfLayoutEngine,
  docData: ExportDocument
): void {
  const doc = engine.doc;
  const x = PDF_PAGE.marginLeft;
  const w = PDF_PAGE.contentWidth;
  const startY = 22;

  const titleLines = engine.wrapTextToLines(
    docData.projectTitle,
    w - 58,
    18,
    "bold"
  );
  const titleHeight = engine.measureLinesTotalHeight(titleLines, 18, 2);
  const bannerHeight = Math.max(72, 38 + titleHeight + 20);

  doc
    .save()
    .roundedRect(x, startY, w, bannerHeight, 6)
    .fill(PDF_COLORS.brandDark)
    .restore();

  drawVectorReqwiseLogo(doc, x + 14, startY + 13, 28);

  const overline = engine.wrapTextToLines(
    "REQWISE · CLIENT-READY PROJECT BRIEF",
    w - 64,
    8.5,
    "bold"
  );
  if (overline[0]) {
    engine.drawSingleLineRuns(
      overline[0],
      x + 52,
      startY + 13,
      8.5,
      PDF_COLORS.brandLogoDot
    );
  }

  let curY = startY + 27;
  for (const line of titleLines) {
    engine.drawSingleLineRuns(line, x + 52, curY, 18, PDF_COLORS.white);
    curY += engine.measureLineHeight(18, 2, line.hasDevanagari);
  }

  const metaText = `${docData.exportDateDisplay}   ·   ${docData.scopeRevisionLabel}   ·   ${docData.reviewCompletenessLabel}   ·   ${docData.reviewStatusLabel}`;
  const metaLines = engine.wrapTextToLines(metaText, w - 64, 8.2, "regular");
  if (metaLines[0]) {
    engine.drawSingleLineRuns(
      metaLines[0],
      x + 52,
      startY + bannerHeight - 19,
      8.2,
      "#D1FAE5"
    );
  }

  engine.y = startY + bannerHeight + 9;
}

function drawExecutiveSummaryStrip(
  engine: PdfLayoutEngine,
  docData: ExportDocument
): void {
  const doc = engine.doc;
  const x = PDF_PAGE.marginLeft;
  const w = PDF_PAGE.contentWidth;
  const y = engine.y;
  const tone = getReadinessTone(docData.readiness.score, docData.activeConflicts.length);

  const panelHeight = 72;
  engine.ensureSpace(panelHeight + 10);

  doc
    .save()
    .roundedRect(x, y, w, panelHeight, 6)
    .fillAndStroke(PDF_COLORS.surfaceSubtle, PDF_COLORS.borderMedium)
    .restore();

  const scoreLine = engine.wrapTextToLines(
    `${docData.readiness.score}/100`,
    110,
    21,
    "bold"
  )[0];
  if (scoreLine) {
    engine.drawSingleLineRuns(scoreLine, x + 14, y + 10, 21, PDF_COLORS.brandDark);
  }

  const labelLine = engine.wrapTextToLines(
    "PROJECT READINESS",
    130,
    7.5,
    "bold"
  )[0];
  if (labelLine) {
    engine.drawSingleLineRuns(labelLine, x + 14, y + 36, 7.5, PDF_COLORS.textMuted);
  }

  engine.drawBadge(docData.readiness.status, x + 14, y + 48, tone, {
    maxWidth: 165,
  });

  const barX = x + 190;
  const barW = w - 204;
  doc
    .save()
    .roundedRect(barX, y + 12, barW, 8, 4)
    .fill(PDF_COLORS.borderLight)
    .restore();

  const fillW = Math.max(4, Math.round((barW * docData.readiness.score) / 100));
  doc
    .save()
    .roundedRect(barX, y + 12, fillW, 8, 4)
    .fill(
      tone === "confirmed"
        ? PDF_COLORS.brandPrimary
        : tone === "unclear"
          ? "#D97706"
          : "#DC2626"
    )
    .restore();

  const metrics: Array<{ label: string; value: number; tone: PdfStatusTone }> = [
    {
      label: "Confirmed",
      value: docData.confirmedRequirements.length,
      tone: "confirmed",
    },
    {
      label: "Unclear",
      value: docData.unclearRequirements.length,
      tone: "unclear",
    },
    {
      label: "Missing",
      value: docData.missingRequirements.length,
      tone: "missing",
    },
    {
      label: "Disputed",
      value: Math.max(
        docData.disputedRequirements.length,
        docData.activeConflicts.length
      ),
      tone: "disputed",
    },
  ];

  const cardGap = 6;
  const cardW = (barW - cardGap * 3) / 4;
  const cardY = y + 26;
  const cardH = 36;

  metrics.forEach((m, idx) => {
    const cx = barX + idx * (cardW + cardGap);
    doc
      .save()
      .roundedRect(cx, cardY, cardW, cardH, 4)
      .fillAndStroke(PDF_COLORS.white, PDF_COLORS.borderLight)
      .restore();

    const numLine = engine.wrapTextToLines(String(m.value), cardW - 10, 12.5, "bold")[0];
    if (numLine) {
      engine.drawSingleLineRuns(
        numLine,
        cx + 5,
        cardY + 4,
        12.5,
        m.value > 0 && (m.tone === "missing" || m.tone === "disputed")
          ? PDF_COLORS.badgeMissingText
          : PDF_COLORS.textHeading,
        { maxWidth: cardW - 10, align: "center" }
      );
    }

    const capLine = engine.wrapTextToLines(m.label, cardW - 4, 7.2, "semibold")[0];
    if (capLine) {
      engine.drawSingleLineRuns(
        capLine,
        cx + 2,
        cardY + 21,
        7.2,
        PDF_COLORS.textMuted,
        { maxWidth: cardW - 4, align: "center" }
      );
    }
  });

  engine.y = y + panelHeight + 6;
}

function drawLabeledParagraphCard(
  engine: PdfLayoutEngine,
  label: string,
  text: string,
  edited: boolean
): void {
  const x = PDF_PAGE.marginLeft;
  const w = PDF_PAGE.contentWidth;
  const displayLabel = edited ? `${label} (Edited by Team)` : label;
  const bodyLines = engine.wrapTextToLines(text || "To be confirmed.", w - 20, 9.2, "regular");
  const bodyH = engine.measureLinesTotalHeight(bodyLines, 9.2, 2);
  const boxH = 24 + bodyH + 7;

  if (boxH <= engine.maxPageBodyHeight * 0.75) {
    engine.ensureSpace(boxH + 5);
    const y = engine.y;
    engine.doc
      .save()
      .roundedRect(x, y, w, boxH, 5)
      .fillAndStroke(PDF_COLORS.surfaceSubtle, PDF_COLORS.borderLight)
      .restore();

    const lbl = engine.wrapTextToLines(displayLabel, w - 20, 8.8, "bold")[0];
    if (lbl) {
      engine.drawSingleLineRuns(lbl, x + 10, y + 7, 8.8, PDF_COLORS.brandDark);
    }

    let curY = y + 22;
    for (const line of bodyLines) {
      engine.drawSingleLineRuns(line, x + 10, curY, 9.2, PDF_COLORS.textBody);
      curY += engine.measureLineHeight(9.2, 2, line.hasDevanagari);
    }

    engine.y = y + boxH + 6;
    return;
  }

  engine.ensureSpace(32);
  engine.drawWrappedParagraph(displayLabel, x, w, 9.2, PDF_COLORS.brandDark, {
    weight: "bold",
    allowPageBreaks: true,
  });
  engine.y += 2;
  engine.drawWrappedParagraph(text || "To be confirmed.", x, w, 9.2, PDF_COLORS.textBody, {
    allowPageBreaks: true,
  });
  engine.y += 6;
}

function drawBulletGroup(
  engine: PdfLayoutEngine,
  title: string,
  items: string[]
): void {
  if (items.length === 0) return;
  const x = PDF_PAGE.marginLeft;
  const w = PDF_PAGE.contentWidth;

  const firstBulletWrapped = engine.wrapTextToLines(
    `• ${items[0]}`,
    w - 8,
    9,
    "regular"
  );
  const firstBulletHeight = Math.min(
    70,
    engine.measureLinesTotalHeight(firstBulletWrapped, 9, 1.8) + 4
  );
  // Keep sub-heading together with its first bullet item so sub-headings never strand alone
  engine.ensureSpace(18 + firstBulletHeight);
  engine.drawWrappedParagraph(title, x, w, 9.5, PDF_COLORS.brandDark, {
    weight: "bold",
    allowPageBreaks: true,
  });
  engine.y += 2;

  for (const item of items) {
    const bulletText = `• ${item}`;
    const wrapped = engine.wrapTextToLines(bulletText, w - 8, 9, "regular");
    const estHeight = engine.measureLinesTotalHeight(wrapped, 9, 1.8) + 2;
    if (wrapped.length <= 4) {
      engine.ensureSpace(estHeight);
    }
    engine.drawWrappedParagraph(bulletText, x + 8, w - 8, 9, PDF_COLORS.textBody, {
      allowPageBreaks: true,
      lineGap: 1.8,
    });
    engine.y += 1.5;
  }
  engine.y += 5;
}

function drawRequirementsSection(
  engine: PdfLayoutEngine,
  sectionNum: string,
  title: string,
  subtitle: string,
  rows: ExportRequirementEntry[],
  emptyMsg: string,
  statusTone: PdfStatusTone
): void {
  engine.drawSectionHeader(sectionNum, title, subtitle);

  engine.drawTable(
    rows,
    [
      {
        key: "serial",
        header: "#",
        width: 28,
        align: "center",
        weight: "bold",
        getText: (r) => String(r.serial),
      },
      {
        key: "title",
        header: "Requirement & Details",
        width: 229.28,
        getText: (r) => {
          const extras: string[] = [r.title];
          const distinctDetails = extractNonDuplicateDescription(
            r.title,
            r.description
          );
          if (distinctDetails) {
            extras.push(distinctDetails);
          }
          if (
            r.explanation &&
            r.explanation !== r.description &&
            r.explanation !== r.title &&
            r.explanation !== distinctDetails
          ) {
            extras.push(`Note: ${r.explanation}`);
          }
          return extras.join("\n");
        },
      },
      {
        key: "category",
        header: "Category",
        width: 90,
        getText: (r) => r.categoryLabel,
      },
      {
        key: "source",
        header: "Source",
        width: 92,
        getText: (r) =>
          r.isManuallyEdited
            ? `${r.sourceDetailLabel ?? r.sourceLabel} (Edited)`
            : (r.sourceDetailLabel ?? r.sourceLabel),
      },
      {
        key: "status",
        header: "Status",
        width: 68,
        getBadge: (r) => ({
          label:
            r.status === "confirmed"
              ? "Confirmed"
              : r.status === "unclear"
                ? "Unclear"
                : r.status === "disputed"
                  ? "Disputed"
                  : "Missing",
          tone: statusTone,
        }),
      },
    ],
    { emptyMessage: emptyMsg }
  );
}

/**
 * Generates an A4 Portrait light-theme client-ready PDF Buffer from the canonical
 * ExportDocument with sequential numbering and compact non-empty section flow.
 */
export async function generateProjectPdfBuffer(
  docData: ExportDocument
): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    try {
      const pdfDoc = new PDFDocument({
        size: PDF_PAGE.size,
        layout: "portrait",
        margin: 0,
        bufferPages: true,
        autoFirstPage: true,
        compress: true,
        info: {
          Title: `${docData.projectTitle} — ${docData.documentType}`,
          Author: "Reqwise",
          Subject: "Project Brief & Requirements Readiness Report",
          Creator: "Reqwise",
          Producer: "Reqwise Export Engine",
        },
      });

      const chunks: Buffer[] = [];
      pdfDoc.on("data", (chunk: Buffer) => chunks.push(chunk));
      pdfDoc.on("error", (err: Error) => reject(err));
      pdfDoc.on("end", () => resolve(Buffer.concat(chunks)));

      registerPdfFonts(pdfDoc);
      const engine = new PdfLayoutEngine(pdfDoc);
      const W = PDF_PAGE.contentWidth; // 507.28

      let secIdx = 0;
      const nextSec = () => String((secIdx += 1)).padStart(2, "0");

      // Header Banner & Section 01: Executive Summary
      drawDocumentHeaderBand(engine, docData);
      engine.drawSectionHeader(
        nextSec(),
        "Executive Summary & Scope Status",
        "Summary of requirement clarity, unresolved gaps, and active conflicts at time of export."
      );
      drawExecutiveSummaryStrip(engine, docData);

      // Section 02: Project Overview & Objective
      engine.drawSectionHeader(nextSec(), "Project Overview & Objective");
      drawLabeledParagraphCard(
        engine,
        "Project Overview",
        docData.projectOverview,
        docData.projectOverviewEdited
      );
      drawLabeledParagraphCard(
        engine,
        "Primary Business & Technical Objective",
        docData.projectObjective,
        docData.projectObjectiveEdited
      );

      // Section 03: Readiness Breakdown (hides irrelevant Not Applicable rows)
      engine.drawSectionHeader(
        nextSec(),
        "Readiness Breakdown & Next Actions",
        `Score ${docData.readiness.score}/100 (Base ${docData.readiness.baseScore}/100) · ${docData.reviewCompletenessLabel} · ${docData.reviewStatusLabel}`
      );
      if (docData.applicableCategoryBreakdown.length > 0) {
        engine.drawTable(
          docData.applicableCategoryBreakdown,
          [
            {
              key: "cat",
              header: "Area",
              width: 122,
              weight: "semibold",
              getText: (c) => c.label,
            },
            {
              key: "status",
              header: "Status",
              width: 98,
              getBadge: (c) => ({
                label: c.statusLabel,
                tone:
                  c.statusLabel === "Clear"
                    ? "confirmed"
                    : c.statusLabel === "Needs Clarification"
                      ? "unclear"
                      : "missing",
              }),
            },
            {
              key: "score",
              header: "Score",
              width: 52,
              align: "center",
              weight: "bold",
              getText: (c) => (c.score === null ? "Pending" : `${Math.round(c.score)}%`),
            },
            {
              key: "notes",
              header: "Summary",
              width: 235.28,
              getText: (c) => c.explanation,
            },
          ],
          { emptyMessage: "No applicable readiness areas evaluated." }
        );
      }
      if (docData.notApplicableCategoryCount > 0) {
        engine.drawWrappedParagraph(
          `${docData.notApplicableCategoryCount} additional category area(s) were not referenced for this project type and are marked Not Applicable.`,
          PDF_PAGE.marginLeft,
          W,
          8.4,
          PDF_COLORS.textMuted,
          { weight: "italic", allowPageBreaks: true }
        );
        engine.y += 3;
      }
      if (docData.readinessTransparencyNote) {
        engine.drawWrappedParagraph(
          docData.readinessTransparencyNote,
          PDF_PAGE.marginLeft,
          W,
          8.3,
          PDF_COLORS.textBody,
          { allowPageBreaks: true, lineGap: 1.8 }
        );
        engine.y += 5;
      }

      const appliedCaps = docData.readiness.activeCaps.filter((c) => c.applied);
      if (appliedCaps.length > 0) {
        engine.drawCalloutBox(
          "Applied Safety Caps",
          appliedCaps.map(
            (cap) => `${cap.code} (capped at ${cap.maxScore}/100): ${cap.reason}`
          ),
          "unclear"
        );
      }

      if (docData.criticalBlockers.length > 0) {
        engine.drawCalloutBox(
          "Critical & Important Readiness Blockers",
          docData.criticalBlockers.map(
            (b) => `[${b.severity.toUpperCase()}] ${b.title}: ${b.reason}`
          ),
          "missing"
        );
      }
      if (docData.recommendedActions.length > 0) {
        engine.drawCalloutBox(
          "Recommended Next Actions",
          docData.recommendedActions.map(
            (r, idx) =>
              `${idx + 1}. ${r.title}${
                r.scoreImprovementPreview ? ` (${r.scoreImprovementPreview})` : ""
              } — ${r.reason}`
          ),
          "info"
        );
      }

      // Confirmed Requirements
      drawRequirementsSection(
        engine,
        nextSec(),
        "Confirmed Requirements",
        "Verified requirements with clear scope and zero unresolved contradictions.",
        docData.confirmedRequirements,
        "No uncontested confirmed requirements are recorded yet.",
        "confirmed"
      );

      // Explicit Scope Exclusions (only rendered when non-empty)
      if (docData.explicitExclusions.length > 0) {
        engine.drawSectionHeader(
          nextSec(),
          "Explicit Scope Exclusions",
          "Items explicitly identified as out of scope for this delivery."
        );
        engine.drawCalloutBox(
          "Out of Scope Items",
          docData.explicitExclusions,
          "neutral"
        );
      }

      // Unclear Requirements (only rendered when non-empty)
      if (docData.unclearRequirements.length > 0) {
        drawRequirementsSection(
          engine,
          nextSec(),
          "Unclear Requirements",
          "Items mentioned by the client that require concrete bounds or design decisions.",
          docData.unclearRequirements,
          "No unclear requirements remain.",
          "unclear"
        );
      }

      // Missing Information (only rendered when non-empty)
      if (docData.missingRequirements.length > 0) {
        drawRequirementsSection(
          engine,
          nextSec(),
          "Missing Information",
          "Important project specifications that have not yet been supplied by the client.",
          docData.missingRequirements,
          "No missing information gaps remain.",
          "missing"
        );
      }

      // Disputed / Conflicted Requirements (only rendered when non-empty)
      if (docData.disputedRequirements.length > 0) {
        drawRequirementsSection(
          engine,
          nextSec(),
          "Disputed / Conflicted Requirements",
          "Requirements withheld from confirmed agreed scope due to unresolved conflicting statements.",
          docData.disputedRequirements,
          "No disputed requirements.",
          "disputed"
        );
      }

      // Functional, Design & Technical Scope (only non-empty groups)
      engine.drawSectionHeader(
        nextSec(),
        "Functional, Design & Technical Scope"
      );
      drawBulletGroup(
        engine,
        "Functional Capabilities",
        docData.functionalRequirements
      );
      drawBulletGroup(
        engine,
        "Design & Experience Expectations",
        docData.designAndTechnicalRequirements
      );
      drawBulletGroup(
        engine,
        "Technical Constraints",
        docData.technicalConstraints
      );
      drawBulletGroup(
        engine,
        "Operational Constraints",
        docData.operationalConstraints
      );
      if (docData.disputedBriefNotes.length > 0) {
        engine.drawCalloutBox(
          "Scope Items Withheld Pending Conflict Resolution",
          docData.disputedBriefNotes,
          "disputed"
        );
      }

      // Timeline & Budget
      engine.drawSectionHeader(
        nextSec(),
        "Timeline, Budget & Schedule Constraints"
      );
      engine.drawTable(
        [
          {
            label: docData.timelineAndBudget.timelineEdited
              ? "Target Timeline (Edited by Team)"
              : "Target Timeline",
            value: docData.timelineAndBudget.timeline,
            status: docData.timelineAndBudget.timelineHasConflict
              ? "Conflict Pending"
              : docData.timelineAndBudget.timelineConfirmed
                ? "Confirmed"
                : docData.timelineAndBudget.timelineEdited
                  ? "Team-Edited"
                  : "Pending Confirmation",
            tone: (docData.timelineAndBudget.timelineHasConflict
              ? "disputed"
              : docData.timelineAndBudget.timelineConfirmed
                ? "confirmed"
                : "unclear") as PdfStatusTone,
          },
          {
            label: "Budget Reference",
            value: docData.timelineAndBudget.budget,
            status: docData.timelineAndBudget.budgetHasConflict
              ? "Conflict Pending"
              : docData.timelineAndBudget.budgetConfirmed
                ? "Confirmed"
                : "Pending Confirmation",
            tone: (docData.timelineAndBudget.budgetHasConflict
              ? "disputed"
              : docData.timelineAndBudget.budgetConfirmed
                ? "confirmed"
                : "unclear") as PdfStatusTone,
          },
        ],
        [
          {
            key: "item",
            header: "Parameter",
            width: 152,
            weight: "semibold",
            getText: (r) => r.label,
          },
          {
            key: "val",
            header: "Current Specification",
            width: 245.28,
            getText: (r) => r.value,
          },
          {
            key: "st",
            header: "Status",
            width: 110,
            getBadge: (r) => ({ label: r.status, tone: r.tone }),
          },
        ]
      );
      drawBulletGroup(
        engine,
        "Budget Constraints",
        docData.timelineAndBudget.budgetConstraints
      );
      drawBulletGroup(
        engine,
        "Open Schedule Considerations",
        docData.timelineAndBudget.scheduleConstraints
      );

      // Responsibilities & Content Ownership
      engine.drawSectionHeader(nextSec(), "Responsibilities & Content Ownership");
      engine.drawTable(
        docData.responsibilitiesRows,
        [
          {
            key: "area",
            header: "Responsibility Area",
            width: 155,
            weight: "semibold",
            getText: (r) => r.responsibility,
          },
          {
            key: "owner",
            header: "Owner / Expectation",
            width: 255.28,
            getText: (r) => r.assignedTo,
          },
          {
            key: "status",
            header: "Status",
            width: 97,
            getBadge: (r) => ({
              label: r.status,
              tone:
                r.status === "Confirmed"
                  ? "confirmed"
                  : r.status === "Edited by Team"
                    ? "info"
                    : "unclear",
            }),
          },
        ]
      );

      // Deliverables & Acceptance Criteria
      engine.drawSectionHeader(nextSec(), "Deliverables & Acceptance Criteria");
      if (docData.deliverables.length > 0) {
        engine.drawTable(
          docData.deliverables,
          [
            {
              key: "num",
              header: "#",
              width: 28,
              align: "center",
              weight: "bold",
              getText: (d) => String(d.serial),
            },
            {
              key: "title",
              header: "Active Implementation Deliverable",
              width: 289.28,
              getText: (d) => d.title,
            },
            {
              key: "source",
              header: "Origin",
              width: 95,
              getText: (d) =>
                d.isEdited ? `${d.sourceLabel} (Edited)` : d.sourceLabel,
            },
            {
              key: "state",
              header: "Status",
              width: 95,
              getBadge: (d) => ({
                label: d.isCompleted ? "Completed" : "Open",
                tone: d.isCompleted ? "confirmed" : "neutral",
              }),
            },
          ]
        );
      } else {
        engine.drawWrappedParagraph(
          "No uncontested deliverables are ready for active implementation yet.",
          PDF_PAGE.marginLeft,
          W,
          9,
          PDF_COLORS.textMuted,
          { weight: "italic" }
        );
        engine.y += 6;
      }

      if (docData.disputedDeliverables.length > 0) {
        engine.drawTable(
          docData.disputedDeliverables,
          [
            {
              key: "num",
              header: "#",
              width: 28,
              align: "center",
              weight: "bold",
              getText: (d) => String(d.serial),
            },
            {
              key: "title",
              header: "Disputed Deliverable (Withheld from Agreed Scope)",
              width: 289.28,
              getText: (d) => d.title,
            },
            {
              key: "source",
              header: "Origin",
              width: 95,
              getText: (d) => d.sourceLabel,
            },
            {
              key: "state",
              header: "Review Gate",
              width: 95,
              getBadge: () => ({
                label: "On Hold",
                tone: "disputed",
              }),
            },
          ],
          { headerBg: PDF_COLORS.badgeMissingText }
        );
      }

      drawLabeledParagraphCard(
        engine,
        `Acceptance Criteria (${
          docData.acceptanceCriteriaConfirmed ? "Confirmed" : "Pending Confirmation"
        })`,
        docData.acceptanceCriteria,
        docData.acceptanceCriteriaEdited
      );

      // Open Decisions & Client Clarification Questions (omitted cleanly when empty)
      if (
        docData.openDecisions.length > 0 ||
        docData.clientQuestions.length > 0
      ) {
        engine.drawSectionHeader(
          nextSec(),
          "Open Decisions & Client Clarification Questions"
        );
        if (docData.openDecisions.length > 0) {
          engine.drawTable(docData.openDecisions, [
            {
              key: "prio",
              header: "Priority",
              width: 68,
              getBadge: (d) => ({
                label: d.priority,
                tone: getPriorityTone(d.priority),
              }),
            },
            {
              key: "dec",
              header: "Decision Required",
              width: 170,
              weight: "semibold",
              getText: (d) => d.decisionRequired,
            },
            {
              key: "cat",
              header: "Area",
              width: 85,
              getText: (d) => d.categoryLabel,
            },
            {
              key: "why",
              header: "Why It Matters",
              width: 184.28,
              getText: (d) => d.whyItMatters,
            },
          ]);
        }

        if (docData.clientQuestions.length > 0) {
          engine.drawTable(docData.clientQuestions, [
            {
              key: "prio",
              header: "Priority",
              width: 68,
              getBadge: (q) => ({
                label: q.priorityLabel,
                tone: getPriorityTone(q.priorityLabel),
              }),
            },
            {
              key: "q",
              header: "Question for Client",
              width: 207,
              weight: "semibold",
              getText: (q) => q.question,
            },
            {
              key: "r",
              header: "Rationale",
              width: 147.28,
              getText: (q) => q.reason,
            },
            {
              key: "src",
              header: "Source",
              width: 85,
              getText: (q) => q.sourceLabel,
            },
          ]);
        }
      }

      // Approved Client Decisions & Conflict Review (omitted cleanly when empty)
      if (
        docData.approvedClientDecisions.length > 0 ||
        docData.activeConflicts.length > 0 ||
        docData.reviewedConflictDecisions.length > 0
      ) {
        engine.drawSectionHeader(
          nextSec(),
          "Approved Client Decisions & Conflict Review"
        );
        if (docData.approvedClientDecisions.length > 0) {
          engine.drawTable(docData.approvedClientDecisions, [
            {
              key: "q",
              header: "Clarification Question",
              width: 195,
              weight: "semibold",
              getText: (a) => a.questionText,
            },
            {
              key: "a",
              header: "Approved Client Response",
              width: 232.28,
              getText: (a) => a.answerText,
            },
            {
              key: "dt",
              header: "Approved",
              width: 80,
              getText: (a) => a.approvedAtDisplay ?? "Confirmed",
            },
          ]);
        }

        if (docData.activeConflicts.length > 0) {
          engine.drawTable(
            docData.activeConflicts,
            [
              {
                key: "subj",
                header: "Open Conflict",
                width: 112,
                weight: "semibold",
                getText: (c) => c.subject,
              },
              {
                key: "sev",
                header: "Severity",
                width: 68,
                getBadge: (c) => ({
                  label: c.severityLabel,
                  tone: getPriorityTone(c.severityLabel),
                }),
              },
              {
                key: "claims",
                header: "Conflicting Client Statements",
                width: 207.28,
                getText: (c) =>
                  `Earlier: ${c.earlierSummary}\nLater: ${c.laterSummary}`,
              },
              {
                key: "act",
                header: "Decision Needed",
                width: 120,
                getText: (c) => c.requiredDecision,
              },
            ],
            { headerBg: PDF_COLORS.badgeMissingText }
          );
        }

        if (docData.reviewedConflictDecisions.length > 0) {
          engine.drawTable(docData.reviewedConflictDecisions, [
            {
              key: "subj",
              header: "Resolved Conflict",
              width: 120,
              weight: "semibold",
              getText: (r) => r.subject,
            },
            {
              key: "act",
              header: "Resolution Action",
              width: 125,
              getText: (r) => r.actionLabel,
            },
            {
              key: "out",
              header: "Approved Outcome & Rationale",
              width: 187.28,
              getText: (r) =>
                r.reason && r.reason !== r.approvedOutcome
                  ? `${r.approvedOutcome}\n${r.reason}`
                  : r.approvedOutcome,
            },
            {
              key: "dt",
              header: "Reviewed",
              width: 75,
              getText: (r) => r.resolvedAtDisplay ?? "Reviewed",
            },
          ]);
        }
      }

      // Warnings & Review Notice
      const combinedWarnings = [
        ...docData.discrepancyWarnings,
        ...docData.completenessReasons.filter(
          (r) => !docData.discrepancyWarnings.includes(r)
        ),
      ];
      if (combinedWarnings.length > 0) {
        engine.drawCalloutBox(
          "Analysis Warnings & Discrepancy Checks",
          combinedWarnings,
          "unclear"
        );
      }

      engine.drawCalloutBox("Important Review Notice", docData.disclaimers, "neutral", {
        compact: true,
      });

      engine.applyRunningHeadersAndFooters(
        docData.shortTitle,
        docData.exportDateDisplay
      );

      pdfDoc.end();
    } catch (error) {
      reject(error);
    }
  });
}

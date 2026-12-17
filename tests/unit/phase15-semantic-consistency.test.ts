import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import ExcelJS from "exceljs";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { buildExportDocument } from "@/lib/export/build-export-document";
import { buildClarificationWorkbook } from "@/lib/export/excel-workbook";
import { buildProjectMarkdown } from "@/lib/export/markdown-exporter";
import { generateProjectPdfBuffer } from "@/lib/export/pdf-exporter";
import { formatCompleteAnalysisForCopy } from "@/lib/formatters/export-text";
import { buildIndependentPhase15Samples } from "../fixtures/phase15-sample-projects";

async function extractPdfPages(buf: Buffer) {
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buf),
    useSystemFonts: true,
    disableFontFace: true,
  });
  const pdf = await loadingTask.promise;
  const pages: string[] = [];
  for (let p = 1; p <= pdf.numPages; p += 1) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    pages.push(tc.items.map((x) => ("str" in x ? x.str : "")).join(" "));
  }
  await loadingTask.destroy();
  return { numPages: pages.length, pages, text: pages.join("\n") };
}

describe("Phase 15 Semantic Accuracy & Consistency Regression Suite", () => {
  const samples = buildIndependentPhase15Samples();
  const byCode = new Map(samples.map((s) => [s.sampleCode, s]));

  it(
    "1. Enforces complete domain isolation across all 7 independent projects (zero coffee contamination in C–G and back-to-back export isolation)",
    async () => {
    // Export Project B (Coffee Roastery) immediately followed by Project C (Telehealth) and Project G (Civic Portal)
    const sampleB = byCode.get("B")!;
    const docB = buildExportDocument(sampleB.snapshot);
    const mdB = buildProjectMarkdown(docB);
    expect(mdB).toContain("Coffee Roastery");

    for (const code of ["A", "C", "D", "E", "F", "G"] as const) {
      const s = byCode.get(code)!;
      const doc = buildExportDocument(s.snapshot);
      const md = buildProjectMarkdown(doc);
      const pdfBuf = await generateProjectPdfBuffer(doc);
      const parsed = await extractPdfPages(pdfBuf);
      const combined = `${md}\n${parsed.text}`.toLowerCase();

      expect(combined, `Coffee contamination in Sample ${code}`).not.toContain("coffee");
      expect(combined, `Roastery contamination in Sample ${code}`).not.toContain("roastery");
      expect(combined, `Roast filter contamination in Sample ${code}`).not.toContain("roast filter");
      expect(combined, `Stripe contamination in Sample ${code}`).not.toContain("stripe");

      // Sequential dynamic headings in Markdown (1..N with zero gaps)
      const headingNumbers = Array.from(md.matchAll(/^## (\d+)\. /gm)).map((m) =>
        Number.parseInt(m[1], 10)
      );
      expect(headingNumbers).toEqual(headingNumbers.map((_, i) => i + 1));

      // Irrelevant Not Applicable categories omitted from category table
      expect(md).not.toContain("| Not Applicable |");
      if (doc.notApplicableCategoryCount > 0) {
        expect(parsed.text).toContain("marked Not Applicable");
      }
    }
  }, 20_000);

  it("2. Keeps Sample A compact (2-3 pages) with clean pagination and fixed 'Disputed' label", async () => {
    const sampleA = byCode.get("A")!;
    const docA = buildExportDocument(sampleA.snapshot);
    const pdfBuf = await generateProjectPdfBuffer(docA);
    const parsed = await extractPdfPages(pdfBuf);

    expect(parsed.numPages).toBeGreaterThanOrEqual(2);
    expect(parsed.numPages).toBeLessThanOrEqual(3);
    expect(parsed.text).toContain("Disputed");
    expect(parsed.text).not.toContain("Disputed /");
    expect(parsed.text).toContain("Pending Confirmation");
  });

  it("3. Enforces contradiction-aware scope withholding in Sample C (Telehealth) without dropping conflict history", async () => {
    const sampleC = byCode.get("C")!;
    const docC = buildExportDocument(sampleC.snapshot);
    const mdC = buildProjectMarkdown(docC);
    const pdfBuf = await generateProjectPdfBuffer(docC);
    const parsed = await extractPdfPages(pdfBuf);

    // Disputed $65 billing MUST NOT appear in confirmed requirements, active functional scope, approved deliverables, or confirmed acceptance
    expect(
      docC.confirmedRequirements.some((r) => r.title.toLowerCase().includes("$65"))
    ).toBe(false);
    expect(
      docC.functionalRequirements.some((line) => line.includes("$65"))
    ).toBe(false);
    expect(
      docC.deliverables.some((d) => d.title.includes("$65"))
    ).toBe(false);
    expect(
      docC.disputedDeliverables.some((d) => d.title.includes("$65"))
    ).toBe(true);
    expect(docC.acceptanceCriteriaConfirmed).toBe(false);
    expect(docC.acceptanceCriteria).toContain("Pending conflict resolution");

    expect(mdC).toContain("Disputed Deliverables (Awaiting Conflict Resolution)");
    expect(parsed.text).toContain("Disputed Deliverable");
    expect(docC.readiness.score).toBeLessThanOrEqual(59);
  });

  it("4. Preserves manual team edits AND flags explicit discrepancy warning when manual edit conflicts with open dispute", () => {
    const sampleC = byCode.get("C")!;
    const docManual = buildExportDocument({
      ...sampleC.snapshot,
      editedBriefFields: ["functionalRequirements", "acceptanceCriteria", "timeline"],
    });

    // Edited acceptance criteria & functional items are preserved verbatim AND explicitly warned!
    expect(docManual.acceptanceCriteria).toContain("Self-pay $65 patient billing completes");
    expect(docManual.acceptanceCriteriaEdited).toBe(true);
    expect(
      docManual.discrepancyWarnings.some((w) => w.includes("Acceptance Criteria"))
    ).toBe(true);
    expect(
      docManual.discrepancyWarnings.some((w) => w.includes("Timeline"))
    ).toBe(true);
  });

  it("5. Synchronizes approved clarifications across PDF, Markdown, Excel, Copy All Output, and strips stale placeholders & resolved questions", async () => {
    const sampleD = byCode.get("D")!;
    const docD = buildExportDocument(sampleD.snapshot);
    const mdD = buildProjectMarkdown(docD);
    const pdfD = await extractPdfPages(await generateProjectPdfBuffer(docD));

    // Stale placeholder MUST be gone everywhere
    const stalePhrase = "style guide pending confirmation";
    expect(mdD.toLowerCase()).not.toContain(stalePhrase);
    expect(pdfD.text.toLowerCase()).not.toContain(stalePhrase);
    expect(docD.clientQuestions).toHaveLength(0);
    expect(docD.approvedClientDecisions).toHaveLength(3);
    expect(docD.designAndTechnicalRequirements.join(" ")).toContain("Acme Brand Kit v3");

    // Verify Excel & Copy All Output agree on score, brief sync, and question removal
    const copyText = formatCompleteAnalysisForCopy({
      result: {
        projectTitle: sampleD.snapshot.projectTitle,
        projectSummary: sampleD.snapshot.projectSummary,
        originalRequest: sampleD.snapshot.originalRequest,
        requirements: sampleD.snapshot.requirements,
        brief: sampleD.snapshot.brief,
        deliverables: [],
        clarificationQuestions: [],
        analysisWarnings: [],
        summaryCounts: { confirmed: 5, unclear: 0, missing: 0, total: 5 },
      },
      brief: sampleD.snapshot.brief,
      editedBriefFields: sampleD.snapshot.editedBriefFields,
      deliverables: sampleD.snapshot.deliverables,
      questions: sampleD.snapshot.questions,
      approvedClarifications: sampleD.snapshot.approvedClarifications,
    });
    expect(copyText.toLowerCase()).not.toContain(stalePhrase);
    expect(copyText).toContain("No open clarification questions.");
    expect(copyText).toContain(`Score: ${docD.readiness.score} / 100`);

    const wbBytes = await buildClarificationWorkbook({
      projectTitle: sampleD.snapshot.projectTitle,
      projectSummary: sampleD.snapshot.projectSummary,
      originalRequest: sampleD.snapshot.originalRequest,
      summaryCounts: { confirmed: 5, unclear: 0, missing: 0, total: 5 },
      requirements: sampleD.snapshot.requirements,
      brief: sampleD.snapshot.brief,
      editedBriefFields: sampleD.snapshot.editedBriefFields,
      deliverables: sampleD.snapshot.deliverables,
      questions: sampleD.snapshot.questions,
      approvedClarifications: sampleD.snapshot.approvedClarifications,
    });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(Buffer.from(wbBytes) as unknown as ArrayBuffer);
    let overviewDump = "";
    wb.getWorksheet("Project Overview")?.eachRow((row) => {
      overviewDump += ` ${row.values.toString()}`;
    });
    expect(overviewDump.toLowerCase()).not.toContain(stalePhrase);
    expect(overviewDump).toContain(`${docD.readiness.score} / 100`);
  });

  it("6. Prevents missing photography ownership in Sample B from appearing Confirmed and properly separates Budget/UI constraints from Exclusions in Sample G", () => {
    const sampleB = byCode.get("B")!;
    const docB = buildExportDocument(sampleB.snapshot);
    const contentRowB = docB.responsibilitiesRows.find((r) =>
      r.responsibility.includes("Content")
    );
    expect(contentRowB?.status).toBe("To Be Confirmed");

    const sampleG = byCode.get("G")!;
    const docG = buildExportDocument(sampleG.snapshot);

    // Budget Reference must NOT say To be confirmed; ₹4,50,000 is confirmed budget, NOT exclusion
    expect(docG.timelineAndBudget.budget).toContain("₹4,50,000");
    expect(docG.timelineAndBudget.budgetConfirmed).toBe(true);
    expect(docG.explicitExclusions.join(" ").toLowerCase()).not.toContain("4,50,000");
    expect(docG.explicitExclusions.join(" ").toLowerCase()).not.toContain("hindi");
    expect(docG.explicitExclusions.join(" ").toLowerCase()).toContain("aadhaar biometric e-kyc");
    expect(docG.designAndTechnicalRequirements.join(" ")).toContain("Hindi");
    // Unresolved missing timeline & unclear WCAG constraint keep Sample G below 100
    expect(docG.readiness.score).toBeLessThan(90);
    expect(docG.readiness.status).not.toBe("Ready for Development Review");
  });

  it("7. Flags unmatched HIGH-priority open questions as blockers while leaving LOW/MEDIUM optional questions non-blocking", () => {
    const sampleA = byCode.get("A")!;
    const baseReqs = sampleA.snapshot.requirements.map((r) => ({
      ...r,
      status: "confirmed" as const,
      verificationStatus: "verified" as const,
    }));

    const withOptionalLow = buildExportDocument({
      ...sampleA.snapshot,
      requirements: baseReqs,
      questions: [
        {
          id: "opt-low",
          requirementId: "manual",
          question: "Would you also like an optional press kit ZIP link?",
          reason: "Nice-to-have footer link",
          priority: "LOW",
          source: "manual",
        },
      ],
    });
    expect(withOptionalLow.readiness.score).toBe(100);
    expect(withOptionalLow.readiness.status).toBe("Ready for Development Review");

    const withMandatoryHigh = buildExportDocument({
      ...sampleA.snapshot,
      requirements: baseReqs,
      questions: [
        {
          id: "mand-high",
          requirementId: "manual",
          question: "Which production domain registrar holds DNS control?",
          reason: "Mandatory launch prerequisite",
          priority: "HIGH",
          source: "manual",
        },
      ],
    });
    expect(withMandatoryHigh.readiness.criticalBlockerCount).toBeGreaterThanOrEqual(1);
    expect(withMandatoryHigh.readiness.score).toBeLessThanOrEqual(69);
    expect(withMandatoryHigh.readiness.status).toBe("Review Required");
  });

  it("8. Replaces ambiguous Complete labels with accurate state labels and provenance-aware explanations across Sample D and resolved conflicts", async () => {
    const sampleA = byCode.get("A")!;
    const sampleC = byCode.get("C")!;
    const sampleD = byCode.get("D")!;
    const sampleE = byCode.get("E")!;

    const docA = buildExportDocument(sampleA.snapshot);
    const docC = buildExportDocument(sampleC.snapshot);
    const docD = buildExportDocument(sampleD.snapshot);
    const docE = buildExportDocument(sampleE.snapshot);

    expect(docA.reviewCompletenessLabel).toBe("Analysis Completed");
    expect(docA.reviewStatusLabel).toBe("Client Clarification Required");
    expect(docC.reviewStatusLabel).toBe("Conflicts Pending Resolution");
    expect(docD.reviewStatusLabel).toBe("Ready for Development Review");
    expect(docE.reviewStatusLabel).toBe("Draft With Unsaved Changes");

    for (const doc of [docA, docC, docD, docE]) {
      const md = buildProjectMarkdown(doc);
      expect(md).not.toMatch(/\*\*Review Status:\*\*[^\n]*\bComplete\b/);
      expect(md).toContain("Analysis Completed");
    }

    // Approved clarification requirements in Sample D never falsely cite source/original request
    const approvedEntries = docD.confirmedRequirements.filter(
      (r) => r.provenanceType === "clarification_answer"
    );
    expect(approvedEntries.length).toBe(3);
    for (const entry of approvedEntries) {
      expect(entry.sourceDetailLabel).toBe("Approved Client Response");
      expect(entry.explanation.toLowerCase()).not.toContain("source request");
      expect(entry.explanation.toLowerCase()).not.toContain("original request");
    }

    // Resolved conflict requirement gets Human-Resolved Conflict attribution
    const resolvedDoc = buildExportDocument({
      ...sampleA.snapshot,
      requirements: sampleA.snapshot.requirements.map((r) =>
        r.id === "arch-5"
          ? {
              ...r,
              status: "confirmed",
              provenanceType: "human_edit",
              explanation: "Explicitly stated and verified in source request.",
            }
          : r
      ),
      contradictions: [
        {
          id: "c-res-1",
          dedupeKey: "timeline:res",
          affectedRequirementId: "arch-5",
          affectedSourceRequirementId: "arch-5",
          category: "timeline",
          subtype: "deadline",
          title: "Launch Week Conflict",
          explanation: "Week 4 vs Week 6",
          impactSummary: "Shift",
          severity: "high",
          severityReason: "Schedule",
          suggestedQuestion: "Which week?",
          detectionMethod: "rule",
          resolutionStatus: "resolved",
          resolutionAction: "accept_earlier",
          resolutionExplanation: "Client confirmed Week 4",
          resolutionValue: { approvedText: "Launch Week 4" },
          resolvedAt: "2026-12-17T08:00:00.000Z",
          evidence: [],
        },
      ],
    });
    const resEntry = resolvedDoc.confirmedRequirements.find((r) =>
      r.title.includes("Target Launch Week")
    );
    expect(resEntry?.sourceDetailLabel).toBe("Human-Resolved Conflict");
    expect(resEntry?.explanation).toContain("human conflict resolution");
  });

  it("9. Exposes readiness transparency, applied safety caps, and ensures resolved HIGH questions never cap readiness", async () => {
    const sampleD = byCode.get("D")!;
    const docD = buildExportDocument(sampleD.snapshot);
    expect(docD.readiness.score).toBe(100);
    expect(docD.readinessTransparencyNote?.toLowerCase()).toContain("optional");
    expect(docD.readinessTransparencyNote).toContain("Budget Reference");

    // Even if a stale resolved HIGH question lingers in snapshot.questions, approvedClarifications neutralizes it
    const withStaleHighQ = buildExportDocument({
      ...sampleD.snapshot,
      questions: [
        {
          id: "saas-q1",
          stableQuestionId: "saas-q1",
          requirementId: "manual",
          question: "Which visual brand kit or style guide should the portal follow?",
          reason: "Visual alignment",
          priority: "HIGH",
          source: "ai",
        },
      ],
    });
    expect(withStaleHighQ.readiness.score).toBe(100);
    expect(withStaleHighQ.readiness.criticalBlockerCount).toBe(0);

    // Sample F exposes explicit safety cap callouts in both Markdown and PDF
    const sampleF = byCode.get("F")!;
    const docF = buildExportDocument(sampleF.snapshot);
    const mdF = buildProjectMarkdown(docF);
    expect(mdF).toContain("### Applied Score Caps");
    const pdfF = await extractPdfPages(await generateProjectPdfBuffer(docF));
    expect(pdfF.text).toContain("Applied Safety Caps");
    expect(pdfF.text).toContain("CRITICAL_BLOCKER_PRESENT");
  }, 20_000);

  it("10. Consolidates semantic duplicates in Samples A, F, G and avoids orphan final notice page in Sample E", async () => {
    const docA = buildExportDocument(byCode.get("A")!.snapshot);
    expect(docA.explicitExclusions).toHaveLength(1);
    expect(docA.functionalRequirements.filter((x) => /inquiry form/i.test(x))).toHaveLength(1);
    expect(
      docA.functionalRequirements.some((x) => /validated studio consultation/i.test(x))
    ).toBe(false);

    const docF = buildExportDocument(byCode.get("F")!.snapshot);
    expect(docF.explicitExclusions).toHaveLength(1);
    expect(docF.technicalConstraints).toHaveLength(2);
    expect(docF.technicalConstraints.join(" ")).toContain("TLS 1.3");
    expect(docF.operationalConstraints).toHaveLength(1);

    const docG = buildExportDocument(byCode.get("G")!.snapshot);
    expect(docG.explicitExclusions).toHaveLength(1);
    expect(docG.functionalRequirements).toHaveLength(2);
    expect(docG.designAndTechnicalRequirements).toHaveLength(1);
    expect(docG.designAndTechnicalRequirements[0]).toContain("toggle required");
    expect(docG.timelineAndBudget.budgetConstraints).toHaveLength(1);

    // Item 5 & Item 6: Neither Sample E nor Sample F (nor any sample A-G) ends on a near-empty Notice-only page,
    // and Sample F preserves "quarterly" frequency in penetration testing question!
    for (const s of samples) {
      const pdf = await extractPdfPages(
        await generateProjectPdfBuffer(buildExportDocument(s.snapshot))
      );
      const lastPage = pdf.pages[pdf.pages.length - 1] ?? "";
      expect(lastPage).toContain("Important Review Notice");
      // Last page always includes substantive section content before Important Review Notice
      expect(lastPage).toMatch(/\b\d{2}\s+[A-Z]/);
    }

    const penTestQ = docF.clientQuestions.find((q) => /penetration/i.test(q.question));
    expect(penTestQ?.question.toLowerCase()).toContain("quarterly");
    expect(penTestQ?.question.toLowerCase()).not.toContain("pre-launch");
  }, 30_000);
});

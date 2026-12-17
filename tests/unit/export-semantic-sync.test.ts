import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import ExcelJS from "exceljs";
import { buildExportDocument } from "@/lib/export/build-export-document";
import { buildClarificationWorkbook } from "@/lib/export/excel-workbook";
import { formatCompleteAnalysisForCopy } from "@/lib/formatters/export-text";
import { calculateProjectReadiness } from "@/lib/readiness/readiness-calculator";
import { synchronizeApprovedClarifications } from "@/lib/workspace/clarification-sync";
import { buildIndependentPhase15Samples } from "../fixtures/phase15-sample-projects";

describe("Push 02 — Clarification Synchronization, Source Attribution & Readiness Accuracy", () => {
  const samples = buildIndependentPhase15Samples();
  const byCode = new Map(samples.map((s) => [s.sampleCode, s]));

  it("enforces complete domain isolation across all 7 independent project snapshots in ExportDocument, Excel, and Copy All Output", async () => {
    for (const code of ["A", "C", "D", "E", "F", "G"] as const) {
      const sample = byCode.get(code)!;
      const doc = buildExportDocument(sample.snapshot);
      const copyText = formatCompleteAnalysisForCopy({
        result: {
          projectTitle: sample.snapshot.projectTitle,
          projectSummary: sample.snapshot.projectSummary,
          originalRequest: sample.snapshot.originalRequest,
          requirements: sample.snapshot.requirements,
          brief: sample.snapshot.brief,
          deliverables: [],
          clarificationQuestions: [],
          analysisWarnings: [],
          summaryCounts: {
            confirmed: doc.readiness.counts.confirmed,
            unclear: doc.readiness.counts.unclear,
            missing: doc.readiness.counts.missing,
            total: doc.readiness.counts.total,
          },
          contradictions: sample.snapshot.contradictions,
          messages: sample.snapshot.messages,
        },
        brief: sample.snapshot.brief,
        editedBriefFields: sample.snapshot.editedBriefFields,
        deliverables: sample.snapshot.deliverables,
        questions: sample.snapshot.questions,
        approvedClarifications: sample.snapshot.approvedClarifications,
        pendingSubmittedSessionsCount:
          sample.snapshot.pendingSubmittedSessionsCount,
      });

      const wbBytes = await buildClarificationWorkbook({
        projectTitle: sample.snapshot.projectTitle,
        projectSummary: sample.snapshot.projectSummary,
        originalRequest: sample.snapshot.originalRequest,
        summaryCounts: {
          confirmed: doc.readiness.counts.confirmed,
          unclear: doc.readiness.counts.unclear,
          missing: doc.readiness.counts.missing,
          total: doc.readiness.counts.total,
        },
        requirements: sample.snapshot.requirements,
        brief: sample.snapshot.brief,
        editedBriefFields: sample.snapshot.editedBriefFields,
        deliverables: sample.snapshot.deliverables,
        questions: sample.snapshot.questions,
        approvedClarifications: sample.snapshot.approvedClarifications,
        contradictions: sample.snapshot.contradictions,
      });

      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(Buffer.from(wbBytes) as unknown as ArrayBuffer);
      let excelText = "";
      wb.eachSheet((ws) => {
        ws.eachRow((row) => {
          excelText += ` ${row.values.toString()}`;
        });
      });

      const combined = `${JSON.stringify(doc)}\n${copyText}\n${excelText}`.toLowerCase();
      expect(combined, `Coffee contamination in ${code}`).not.toContain("coffee");
      expect(combined, `Roastery contamination in ${code}`).not.toContain("roastery");
      expect(combined, `Roast filter contamination in ${code}`).not.toContain("roast filter");
      expect(combined, `Stripe contamination in ${code}`).not.toContain("stripe");
      expect(copyText).toContain(`Score: ${doc.readiness.score} / 100`);
    }
  });

  it("withholds unresolved disputed items from confirmed scope & preserves manual conflict discrepancy warnings", () => {
    const sampleC = byCode.get("C")!;
    const docC = buildExportDocument(sampleC.snapshot);

    expect(
      docC.confirmedRequirements.some((r) => r.title.toLowerCase().includes("$65"))
    ).toBe(false);
    expect(
      docC.functionalRequirements.some((line) => line.includes("$65"))
    ).toBe(false);
    expect(docC.deliverables.some((d) => d.title.includes("$65"))).toBe(false);
    expect(docC.disputedDeliverables.some((d) => d.title.includes("$65"))).toBe(
      true
    );
    expect(docC.acceptanceCriteriaConfirmed).toBe(false);
    expect(docC.acceptanceCriteria).toContain("Pending conflict resolution");
    expect(docC.readiness.score).toBeLessThanOrEqual(59);

    const docManual = buildExportDocument({
      ...sampleC.snapshot,
      editedBriefFields: ["functionalRequirements", "acceptanceCriteria", "timeline"],
    });
    expect(docManual.acceptanceCriteria).toContain("Self-pay $65 patient billing completes");
    expect(docManual.discrepancyWarnings.some((w) => w.includes("Acceptance Criteria"))).toBe(
      true
    );
    expect(docManual.discrepancyWarnings.some((w) => w.includes("Timeline"))).toBe(true);
  });

  it("synchronizes approved clarifications cleanly across ExportDocument, Copy All Output, and Excel without reintroducing stale placeholders", async () => {
    const sampleD = byCode.get("D")!;
    const docD = buildExportDocument(sampleD.snapshot);
    const stalePhrase = "style guide pending confirmation";

    expect(docD.clientQuestions).toHaveLength(0);
    expect(docD.approvedClientDecisions).toHaveLength(3);
    expect(docD.designAndTechnicalRequirements.join(" ")).toContain("Acme Brand Kit v3");
    expect(JSON.stringify(docD).toLowerCase()).not.toContain(stalePhrase);

    const sync = synchronizeApprovedClarifications({
      requirements: sampleD.snapshot.requirements,
      brief: sampleD.snapshot.brief,
      editedBriefFields: sampleD.snapshot.editedBriefFields,
      questions: sampleD.snapshot.questions,
      approvedClarifications: sampleD.snapshot.approvedClarifications,
    });
    expect(sync.filteredQuestions).toHaveLength(0);
    expect(sync.brief.designRequirements.join(" ")).toContain("Acme Brand Kit v3");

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

  it("enforces provenance-aware labels and accurate state labels instead of ambiguous Complete", () => {
    const docA = buildExportDocument(byCode.get("A")!.snapshot);
    const docC = buildExportDocument(byCode.get("C")!.snapshot);
    const docD = buildExportDocument(byCode.get("D")!.snapshot);
    const docE = buildExportDocument(byCode.get("E")!.snapshot);

    expect(docA.reviewCompletenessLabel).toBe("Analysis Completed");
    expect(docA.reviewStatusLabel).toBe("Client Clarification Required");
    expect(docC.reviewStatusLabel).toBe("Conflicts Pending Resolution");
    expect(docD.reviewStatusLabel).toBe("Ready for Development Review");
    expect(docE.reviewStatusLabel).toBe("Draft With Unsaved Changes");

    const approvedEntries = docD.confirmedRequirements.filter(
      (r) => r.provenanceType === "clarification_answer"
    );
    expect(approvedEntries.length).toBe(3);
    for (const entry of approvedEntries) {
      expect(entry.sourceDetailLabel).toBe("Approved Client Response");
      expect(entry.explanation.toLowerCase()).not.toContain("source request");
      expect(entry.explanation.toLowerCase()).not.toContain("original request");
    }

    const resolvedDoc = buildExportDocument({
      ...byCode.get("A")!.snapshot,
      requirements: byCode.get("A")!.snapshot.requirements.map((r) =>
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

  it("applies INCOMPLETE_OR_STALE_ANALYSIS 69 cap when pending_analysis exists and lifts it when re-analyzed", () => {
    const sampleD = byCode.get("D")!;
    const staleReadiness = calculateProjectReadiness({
      projectTitle: sampleD.snapshot.projectTitle,
      originalRequest: sampleD.snapshot.originalRequest,
      requirements: sampleD.snapshot.requirements,
      brief: sampleD.snapshot.brief,
      questions: sampleD.snapshot.questions,
      contradictions: [],
      approvedClarifications: sampleD.snapshot.approvedClarifications,
      messages: [
        {
          id: "m1",
          analysisStatus: "analyzed",
        },
        {
          id: "m2",
          analysisStatus: "pending_analysis",
        },
      ],
    });
    expect(staleReadiness.score).toBe(69);
    expect(staleReadiness.analysisCompleteness).toBe("stale");
    expect(
      staleReadiness.activeCaps.some(
        (c) => c.code === "INCOMPLETE_OR_STALE_ANALYSIS"
      )
    ).toBe(true);
    expect(staleReadiness.appliedCap?.maxScore).toBe(69);

    const freshReadiness = calculateProjectReadiness({
      projectTitle: sampleD.snapshot.projectTitle,
      originalRequest: sampleD.snapshot.originalRequest,
      requirements: sampleD.snapshot.requirements,
      brief: sampleD.snapshot.brief,
      questions: sampleD.snapshot.questions,
      contradictions: [],
      approvedClarifications: sampleD.snapshot.approvedClarifications,
      messages: [
        {
          id: "m1",
          analysisStatus: "analyzed",
        },
        {
          id: "m2",
          analysisStatus: "analyzed",
        },
      ],
    });
    expect(freshReadiness.score).toBe(100);
    expect(freshReadiness.activeCaps).toHaveLength(0);
    expect(freshReadiness.appliedCap).toBeNull();
  });

  it("preserves semantic deduplication and quarterly penetration testing wording in Sample F", () => {
    const docA = buildExportDocument(byCode.get("A")!.snapshot);
    expect(docA.explicitExclusions).toHaveLength(1);
    expect(docA.functionalRequirements.filter((x) => /inquiry form/i.test(x))).toHaveLength(1);

    const docF = buildExportDocument(byCode.get("F")!.snapshot);
    expect(docF.explicitExclusions).toHaveLength(1);
    expect(docF.technicalConstraints).toHaveLength(2);
    const penTestQ = docF.clientQuestions.find((q) => /penetration/i.test(q.question));
    expect(penTestQ?.question.toLowerCase()).toContain("quarterly");
    expect(penTestQ?.question.toLowerCase()).not.toContain("pre-launch");
  });
});

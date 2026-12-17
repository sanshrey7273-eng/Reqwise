import ExcelJS from "exceljs";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import { buildClarificationWorkbook } from "@/lib/export/excel-workbook";
import { formatCompleteAnalysisForCopy } from "@/lib/formatters/export-text";
import {
  ClarifyContradictionApiRequestSchema,
  ResolveContradictionApiRequestSchema,
} from "@/lib/validation/contradiction-schema";
import type { AnalysisResult } from "@/types/analysis";

describe("Phase 13.5 Persistence Schemas, Excel Conflict Sync & Copy Output", () => {
  it("validates strict contradiction API request schemas and rejects malformed payloads", () => {
    const contraId = "11111111-1111-4111-8111-111111111111";

    expect(
      ResolveContradictionApiRequestSchema.safeParse({
        contradictionId: contraId,
        expectedScopeRevision: 2,
        resolutionAction: "accept_later",
      }).success
    ).toBe(true);

    // Requires min-3 custom text for manual_clarified
    expect(
      ResolveContradictionApiRequestSchema.safeParse({
        contradictionId: contraId,
        expectedScopeRevision: 2,
        resolutionAction: "manual_clarified",
        customRequirementText: "hi",
      }).success
    ).toBe(false);

    // Requires min-5 explanation for dismiss_false_positive
    expect(
      ResolveContradictionApiRequestSchema.safeParse({
        contradictionId: contraId,
        expectedScopeRevision: 2,
        resolutionAction: "dismiss_false_positive",
        resolutionExplanation: "no",
      }).success
    ).toBe(false);

    // Rejects unknown injected properties (.strict())
    expect(
      ClarifyContradictionApiRequestSchema.safeParse({
        contradictionId: contraId,
        expectedScopeRevision: 2,
        question: "Confirm payment scope?",
        priority: "HIGH",
        reason: "Payment conflict",
        projectId: "forged-override",
      }).success
    ).toBe(false);
  });

  it("synchronizes open conflicts cleanly across 5-sheet Excel export and copy text while keeping protection and formula safety", async () => {
    const analysis: AnalysisResult = {
      projectTitle: "Coffee Brand Site",
      projectSummary: "Coffee Brand Site: 1 confirmed, 0 unclear, 0 missing.",
      originalRequest: "Integrate Stripe payments.",
      requirements: [
        {
          id: "req-payments",
          category: "features",
          title: "Stripe payments",
          description: "Integrate Stripe checkout.",
          status: "confirmed",
          evidenceQuote: "Integrate Stripe payments.",
          evidenceStart: 0,
          evidenceEnd: 26,
          verificationStatus: "verified",
          explanation: "Requested.",
        },
      ],
      brief: {
        projectOverview: "Coffee store",
        objective: "Sell beans online",
        confirmedScope: ["Stripe payments"],
        functionalRequirements: ["Stripe payments"],
        designRequirements: ["To be confirmed"],
        constraintsAndExclusions: ["Do not include online payments"],
        timeline: "To be confirmed",
        responsibilities: "To be confirmed",
        contentOwnership: "To be confirmed",
        acceptanceCriteria: "To be confirmed",
        openDecisions: ["Resolve payment conflict"],
      },
      deliverables: [
        {
          id: "del-1",
          requirementId: "req-payments",
          title: "Stripe payments setup",
          isCompleted: false,
        },
      ],
      clarificationQuestions: [
        {
          id: "q-1",
          requirementId: "req-payments",
          question: "Should online payments be included or excluded?",
          priority: "HIGH",
          reason: "Conflicting statements.",
        },
      ],
      analysisWarnings: ["1 conflicting requirement(s) detected."],
      summaryCounts: { confirmed: 1, unclear: 0, missing: 0, total: 1 },
      conflictDetectionStatus: "complete",
      contradictions: [
        {
          id: "c-payments",
          dedupeKey: "c-payments",
          affectedSourceRequirementId: "req-payments",
          category: "project_scope",
          subtype: "inclusion_exclusion",
          title: "=CMD() Online payments conflict",
          explanation: "Stripe requested vs excluded.",
          impactSummary: "Checkout build.",
          severity: "high",
          severityReason: "Core scope.",
          suggestedQuestion: "Include or exclude payments?",
          detectionMethod: "rule",
          resolutionStatus: "open",
          resolutionAction: null,
          resolutionExplanation: null,
          resolutionValue: null,
          resolvedAt: null,
          evidence: [
            {
              role: "earlier",
              sourceType: "client_message",
              messageId: "msg-1",
              answerId: null,
              relevantSourceRequirementId: "req-payments",
              sourceSequence: 1,
              sourceLabel: "Original Request",
              evidenceQuote: "Integrate Stripe payments.",
              evidenceStart: 0,
              evidenceEnd: 26,
            },
            {
              role: "later",
              sourceType: "client_message",
              messageId: "msg-2",
              answerId: null,
              relevantSourceRequirementId: "req-payments",
              sourceSequence: 2,
              sourceLabel: "Follow-up",
              evidenceQuote: "No payments",
              evidenceStart: 0,
              evidenceEnd: 11,
            },
          ],
        },
      ],
    };

    const copyOut = formatCompleteAnalysisForCopy({
      result: analysis,
      brief: analysis.brief,
      editedBriefFields: [],
      deliverables: analysis.deliverables.map((d) => ({
        ...d,
        source: "ai",
        isEdited: false,
      })),
      questions: analysis.clarificationQuestions.map((q) => ({
        ...q,
        source: "ai",
        isEdited: false,
      })),
    });
    expect(copyOut).toContain("1 Open Conflicts");
    expect(copyOut).toContain("CONTRADICTION REVIEW LOG:");

    const { buffer } = await buildClarificationWorkbook({
      projectTitle: analysis.projectTitle,
      projectSummary: analysis.projectSummary,
      originalRequest: analysis.originalRequest,
      summaryCounts: analysis.summaryCounts,
      requirements: analysis.requirements,
      brief: analysis.brief,
      editedBriefFields: [],
      deliverables: analysis.deliverables.map((d) => ({
        ...d,
        source: "ai",
        isEdited: false,
      })),
      questions: analysis.clarificationQuestions.map((q) => ({
        ...q,
        source: "ai",
        isEdited: false,
      })),
      contradictions: analysis.contradictions,
    });

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "Instructions",
      "Project Overview",
      "Confirmed Requirements",
      "Client Clarifications",
      "Deliverables Checklist",
    ]);

    const wsOverview = wb.getWorksheet("Project Overview")!;
    const overviewRowTexts: string[] = [];
    wsOverview.eachRow((row) => {
      overviewRowTexts.push(`${row.getCell(1).value ?? ""} => ${row.getCell(2).value ?? ""}`);
    });
    const conflictRow = overviewRowTexts.find((r) =>
      r.includes("Conflict Review Status")
    );
    expect(conflictRow).toBeDefined();
    expect(conflictRow).toContain("Open Conflict(s)");
    // Neutralized formula prefix in Overview details
    expect(conflictRow).not.toMatch(/\n=CMD/);

    const wsConfirmed = wb.getWorksheet("Confirmed Requirements")!;
    expect(String(wsConfirmed.getRow(3).getCell(1).value)).toContain(
      "[Disputed — Open Conflict]"
    );

    const wsDeliv = wb.getWorksheet("Deliverables Checklist")!;
    expect(String(wsDeliv.getRow(3).getCell(1).value)).toContain(
      "[Pending Conflict Review]"
    );
    expect(wsDeliv.getRow(3).getCell(2).value).toBe("Pending Review");
  });
});

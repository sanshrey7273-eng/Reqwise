import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { runAnalysisPipeline } from "@/lib/ai/analyze";
import {
  runClarificationProposalPipeline,
  type ReclassifyProjectContext,
} from "@/lib/ai/clarify-reclassify";
import { buildExportDocument } from "@/lib/export/build-export-document";
import { buildClarificationWorkbook } from "@/lib/export/excel-workbook";
import { buildProjectMarkdown } from "@/lib/export/markdown-exporter";
import { generateProjectPdfBuffer } from "@/lib/export/pdf-exporter";
import { formatCompleteAnalysisForCopy } from "@/lib/formatters/export-text";
import { calculateProjectReadiness } from "@/lib/readiness/readiness-calculator";
import {
  applyConflictResolutionToSession,
  buildConflictResolutionPreview,
} from "@/lib/workspace/conflict-resolution";
import { computeEvidenceCoverage } from "@/lib/workspace/evidence-coverage";
import { reconcileProjectState } from "@/lib/workspace/project-state-reconciler";
import { computeManualEditedBriefFields } from "@/lib/supabase/projects";
import { normalizeAndConsolidateDeliverables } from "@/lib/formatters/checklist-generator";
import type { ApprovedClarificationContext, WorkspaceAnalysisSession } from "@/types/workspace";
import {
  PHASE15_1_BENCHMARK_CASES,
  PHASE15_1_CONSULTING_INITIAL_REQUEST,
  PHASE15_1_CONSULTING_MESSAGES,
} from "../fixtures/phase15-1-benchmark-dataset";

describe("Phase 15.1 — 30-Case Cross-Domain Benchmark & Mandatory Consulting End-to-End Suite", () => {
  it("evaluates 30 new diverse domain cases for zero artifacts, zero domain leakage, and conflict precision/recall", async () => {
    let tp = 0;
    let fp = 0;
    let fn = 0;
    let tn = 0;
    let scenarioTp = 0;
    let scenarioTn = 0;
    let scenarioFp = 0;
    let scenarioFn = 0;
    let evidenceFailures = 0;
    let domainLeakFailures = 0;
    let artifactFailures = 0;

    for (const testCase of PHASE15_1_BENCHMARK_CASES) {
      const result = await runAnalysisPipeline(testCase.originalRequest, {
        projectTitle: testCase.title,
        messages: testCase.messages,
        provider: async () => ({ raw: testCase.rawOutput, modelUsed: "deterministic-fixture" }),
      });

      const fullSerialized = JSON.stringify(result).toLowerCase();

      // 1. No internal extraction artifacts
      if (testCase.forbidInternalArtifacts) {
        if (fullSerialized.includes("separated into an atomic requirement")) {
          artifactFailures += 1;
        }
      }

      // 2. Domain isolation (no coffee/SKU jargon leakage into consulting/healthcare/logistics/etc.)
      for (const forbidden of testCase.forbidDomainLeakTerms ?? []) {
        if (fullSerialized.includes(forbidden.toLowerCase())) {
          domainLeakFailures += 1;
        }
      }

      // 3. Evidence span validity for non-missing message items
      const combinedMessages = (testCase.messages ?? [
        {
          id: "msg-1",
          sequenceNumber: 1,
          label: "Original Request",
          sourceType: "original_request",
          body: testCase.originalRequest,
        },
      ]);
      for (const req of result.requirements) {
        if (
          req.status !== "missing" &&
          req.provenanceType !== "clarification_answer" &&
          req.provenanceType !== "human_edit" &&
          req.evidenceQuote
        ) {
          const matchedInAny = combinedMessages.some((m) =>
            m.body.includes(req.evidenceQuote!)
          );
          if (!matchedInAny) {
            evidenceFailures += 1;
          }
        }
      }

      // 4. Conflict precision/recall against expected sub-types
      const actualSubtypes = (result.contradictions ?? []).map((c) => c.subtype);
      if (testCase.expectedZeroConflicts) {
        if (actualSubtypes.length === 0) {
          tn += 1;
          scenarioTn += 1;
        } else {
          fp += actualSubtypes.length;
          scenarioFp += 1;
        }
      } else {
        const remainingActual = [...actualSubtypes];
        const missedExpected: string[] = [];
        for (const expected of testCase.expectedConflictSubtypes) {
          const idx = remainingActual.indexOf(expected);
          if (idx >= 0) {
            tp += 1;
            remainingActual.splice(idx, 1);
          } else {
            fn += 1;
            missedExpected.push(expected);
          }
        }
        fp += remainingActual.length;
        if (missedExpected.length === 0 && remainingActual.length === 0) {
          scenarioTp += 1;
        } else {
          scenarioFn += 1;
        }
        if (missedExpected.length > 0 || remainingActual.length > 0) {
          console.info("Benchmark mismatch:", testCase.id, {
            expected: testCase.expectedConflictSubtypes,
            actual: actualSubtypes,
            missedExpected,
            unexpectedExtra: remainingActual,
          });
        }
      }

      // 5. Missing/Unclear expectation
      const openCount = result.summaryCounts.unclear + result.summaryCounts.missing;
      expect(
        openCount,
        `${testCase.id}: expected at least ${testCase.expectedMissingOrUnclearCountMin} unclear/missing items`
      ).toBeGreaterThanOrEqual(testCase.expectedMissingOrUnclearCountMin);
    }

    const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 1;
    const f1 =
      precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 1;

    console.info("Phase 15.1 30-Case Benchmark Summary:", {
      cases: PHASE15_1_BENCHMARK_CASES.length,
      perScenario: {
        TP: scenarioTp,
        TN: scenarioTn,
        FP: scenarioFp,
        FN: scenarioFn,
        total: scenarioTp + scenarioTn + scenarioFp + scenarioFn,
      },
      perConflictAssertions: {
        TP: tp,
        FP: fp,
        FN: fn,
        zeroConflictScenarios: tn,
      },
      TP: tp,
      FP: fp,
      FN: fn,
      TN: tn,
      precision: Number(precision.toFixed(4)),
      recall: Number(recall.toFixed(4)),
      f1: Number(f1.toFixed(4)),
      evidenceFailures,
      domainLeakFailures,
      artifactFailures,
    });

    expect(artifactFailures).toBe(0);
    expect(domainLeakFailures).toBe(0);
    expect(evidenceFailures).toBe(0);
    expect(precision).toBeGreaterThanOrEqual(0.95);
    expect(recall).toBeGreaterThanOrEqual(0.95);
  });

  it("verifies Consulting Website Stage 1-5 lifecycle, coordinated negation splitting, custom 232-char resolution, Excel activeTab, and cross-surface parity", async () => {
    // STAGE 1 — Initial consulting request (exact "Business Website Redesign" preset)
    const stage1 = await runAnalysisPipeline(PHASE15_1_CONSULTING_INITIAL_REQUEST, {
      projectTitle: "Business Website Redesign",
      provider: async () => ({
        raw: {
          suggestedTitle: "Business Website Redesign",
          projectTypeContext: "website",
          requirements: [
            {
              id: "req-type",
              category: "project_type",
              title: "Consulting company website",
              description: "Public website for a consulting firm.",
              status: "confirmed",
              evidenceQuote: "website for our consulting company",
              explanation: "Requested project type.",
              isExplicitExclusion: false,
            },
            {
              id: "req-obj",
              category: "objective",
              title: "Consulting website",
              description: "Website for a consulting company.",
              status: "confirmed",
              evidenceQuote: "website for our consulting company",
              explanation: "Tautological objective that must be downgraded.",
              isExplicitExclusion: false,
            },
            {
              id: "req-design",
              category: "design",
              title: "Visual styling direction",
              description: "Modern and clean, professional aesthetic.",
              status: "unclear",
              evidenceQuote: "modern and clean",
              explanation: "Subjective styling preference.",
              isExplicitExclusion: false,
            },
            {
              id: "req-usability",
              category: "constraints",
              title: "Usability expectation",
              description: "User-friendly website experience.",
              status: "unclear",
              evidenceQuote: "user-friendly",
              explanation: "Needs measurable usability criteria.",
              isExplicitExclusion: false,
            },
          ],
          deliverables: [{ id: "del-1", requirementId: "req-type", title: "Consulting website build" }],
          clarificationQuestions: [],
          modelWarnings: [],
          contradictionCandidates: [],
        },
      }),
    });

    // Visual styling ("design") and usability ("constraints") must stay separate
    expect(stage1.requirements.some((r) => r.category === "design" && r.status === "unclear")).toBe(true);
    expect(
      stage1.requirements.some(
        (r) => r.category === "constraints" && (r.evidenceQuote ?? "").includes("user-friendly")
      )
    ).toBe(true);
    // Tautological objective must NOT remain confirmed or pollute Objective brief field
    expect(stage1.brief.objective).toBe("To be confirmed");
    // No SKU/coffee jargon in consulting questions
    expect(JSON.stringify(stage1.clarificationQuestions).toLowerCase()).not.toContain("product details");
    // Excel opens onto Client Clarifications (index 3) while open questions remain
    expect(stage1.clarificationQuestions.length).toBeGreaterThan(0);

    // STAGE 2 — Clarification proposal generation including acceptanceCriteria + multi-fact answer
    const reqAccept = stage1.requirements.find((r) => r.category === "acceptance_criteria");
    expect(reqAccept).toBeDefined();

    const reclassifyCtx: ReclassifyProjectContext = {
      projectId: "00000000-0000-4000-8000-000000000101",
      sessionId: "00000000-0000-4000-8000-000000000201",
      projectTitle: stage1.projectTitle,
      scopeRevision: 1,
      requirements: stage1.requirements,
      brief: stage1.brief,
      existingDeliverables: stage1.deliverables.map((d) => ({
        id: d.id,
        title: d.title,
        requirementId: d.requirementId,
      })),
      qaItems: [
        {
          sessionQuestionId: "00000000-0000-4000-8000-000000000301",
          stableQuestionId: "q-accept",
          targetSourceRequirementId: reqAccept!.id,
          questionText: "What checks must pass for final sign-off?",
          answerId: "00000000-0000-4000-8000-000000000401",
          answerStatus: "answered",
          answerText: PHASE15_1_CONSULTING_MESSAGES.answerAcceptance,
        },
        {
          sessionQuestionId: "00000000-0000-4000-8000-000000000302",
          stableQuestionId: "q-pages",
          targetSourceRequirementId: "missing-pages",
          questionText: "Which pages are required?",
          answerId: "00000000-0000-4000-8000-000000000402",
          answerStatus: "answered",
          answerText: PHASE15_1_CONSULTING_MESSAGES.answerPagesScope,
        },
      ],
    };

    const reclassifyRes = await runClarificationProposalPipeline(reclassifyCtx, async () => ({
      raw: {
        requirementProposals: [
          {
            sourceAnswerId: "00000000-0000-4000-8000-000000000401",
            targetRequirementId: reqAccept!.id,
            proposedStatus: "confirmed",
            proposedTitle: "Performance, cross-device navigation, form & MD sign-off",
            proposedDescription: PHASE15_1_CONSULTING_MESSAGES.answerAcceptance,
            evidenceQuote: "All six pages load within 3 seconds on desktop, tablet, and mobile",
            explanation: "Confirmed measurable acceptance criteria from client reply.",
            isIncompatible: false,
          },
          {
            sourceAnswerId: "00000000-0000-4000-8000-000000000402",
            targetRequirementId: "missing-pages",
            proposedStatus: "confirmed",
            proposedTitle: "6 website pages (Home, Services, About Us, Contact Us, Case Studies, Our Team)",
            proposedDescription: PHASE15_1_CONSULTING_MESSAGES.answerPagesScope,
            evidenceQuote: "6 pages: Home, Services, About Us, Contact Us, Case Studies, Our Team",
            explanation: "Confirmed six-page website structure.",
            isIncompatible: false,
          },
        ],
        briefFieldProposals: [
          {
            sourceAnswerId: "00000000-0000-4000-8000-000000000401",
            briefFieldKey: "acceptanceCriteria",
            proposedText: PHASE15_1_CONSULTING_MESSAGES.answerAcceptance,
            proposedItems: null,
            evidenceQuote: "Managing Director grants final approval",
            explanation: "Aligned acceptance criteria including MD approval and load SLA.",
          },
        ],
        deliverableProposals: [
          {
            sourceAnswerId: "00000000-0000-4000-8000-000000000402",
            title: "Contact enquiry form with business email delivery",
            relatedRequirementId: "missing-pages",
            evidenceQuote: "contact enquiry form that delivers submissions to our business email",
            explanation: "Concrete functional deliverable requested in client answer.",
          },
        ],
        warnings: [],
      },
    }));

    expect(
      reclassifyRes.warnings.some((w) => w.includes("acceptanceCriteria"))
    ).toBe(false);
    expect(
      reclassifyRes.proposals.some(
        (p) => p.targetType === "brief_field" && p.targetIdentifier === "acceptanceCriteria"
      )
    ).toBe(true);

    // Verify Evidence Coverage counts approved clarification_answer items accurately (NOT stuck at 14%!)
    const stage2Reqs = [
      ...stage1.requirements.map((r) =>
        r.id === reqAccept!.id
          ? {
              ...r,
              status: "confirmed" as const,
              description: PHASE15_1_CONSULTING_MESSAGES.answerAcceptance,
              evidenceQuote: PHASE15_1_CONSULTING_MESSAGES.answerAcceptance,
              provenanceType: "clarification_answer" as const,
              sourceAnswerId: "00000000-0000-4000-8000-000000000401",
            }
          : r.id === "missing-pages"
            ? {
                ...r,
                status: "confirmed" as const,
                title: "6 pages: Home, Services, About Us, Contact Us, Case Studies, Our Team",
                description: PHASE15_1_CONSULTING_MESSAGES.answerPagesScope,
                evidenceQuote: PHASE15_1_CONSULTING_MESSAGES.answerPagesScope,
                provenanceType: "clarification_answer" as const,
                sourceAnswerId: "00000000-0000-4000-8000-000000000402",
              }
            : r
      ),
      {
        id: "clarified-form",
        category: "features" as const,
        title: "Contact enquiry form with business email delivery",
        description: "Contact enquiry form delivers submissions to business email.",
        status: "confirmed" as const,
        evidenceQuote: "Include a contact enquiry form that delivers submissions to our business email.",
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "verified" as const,
        explanation: "Approved from client clarification reply.",
        provenanceType: "clarification_answer" as const,
        sourceAnswerId: "00000000-0000-4000-8000-000000000402",
      },
      {
        id: "clarified-excl-login",
        category: "exclusions" as const,
        title: "Exclude customer login",
        description: "No login functionality is required.",
        status: "confirmed" as const,
        evidenceQuote: "No login or online payment functionality is required.",
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "verified" as const,
        explanation: "Coordinated negation exclusion.",
        provenanceType: "clarification_answer" as const,
        sourceAnswerId: "00000000-0000-4000-8000-000000000402",
      },
      {
        id: "clarified-excl-pay",
        category: "exclusions" as const,
        title: "Exclude online payment",
        description: "No online payment functionality is required.",
        status: "confirmed" as const,
        evidenceQuote: "No login or online payment functionality is required.",
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "verified" as const,
        explanation: "Coordinated negation exclusion.",
        provenanceType: "clarification_answer" as const,
        sourceAnswerId: "00000000-0000-4000-8000-000000000402",
      },
      {
        id: "clarified-usability",
        category: "constraints" as const,
        title: "Two-click navigation and responsive usability target",
        description: PHASE15_1_CONSULTING_MESSAGES.answerUsability,
        status: "confirmed" as const,
        evidenceQuote: PHASE15_1_CONSULTING_MESSAGES.answerUsability,
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "verified" as const,
        explanation: "Approved measurable usability target (within two clicks).",
        provenanceType: "clarification_answer" as const,
        sourceAnswerId: "00000000-0000-4000-8000-000000000404",
      },
    ];

    const covStage2 = computeEvidenceCoverage(stage2Reqs);
    expect(covStage2.clarificationAnswerCount).toBe(6);
    expect(covStage2.overallEvidenceCoveragePct).toBeGreaterThan(
      covStage2.originalMessageCoveragePct
    );

    // STAGE 3 — Follow-up contradicts Jan 25 -> Jan 10, login, payment, and 6 pages -> 4 pages
    const stage3 = await runAnalysisPipeline(PHASE15_1_CONSULTING_INITIAL_REQUEST, {
      projectTitle: "Business Website Redesign",
      messages: [
        {
          id: "msg-1",
          sequenceNumber: 1,
          label: "Original Request",
          sourceType: "original_request",
          body: PHASE15_1_CONSULTING_INITIAL_REQUEST,
        },
        {
          id: "msg-2",
          sequenceNumber: 2,
          label: "Client Follow-up",
          sourceType: "follow_up_email",
          body: PHASE15_1_CONSULTING_MESSAGES.followUpChange,
        },
      ],
      approvedRequirements: stage2Reqs
        .filter(
          (r) =>
            r.provenanceType === "clarification_answer" ||
            r.status === "confirmed"
        )
        .concat([
          {
            id: "clarified-timeline",
            category: "timeline",
            title: "Milestone schedule",
            description: PHASE15_1_CONSULTING_MESSAGES.answerTimeline,
            status: "confirmed",
            evidenceQuote: PHASE15_1_CONSULTING_MESSAGES.answerTimeline,
            evidenceStart: null,
            evidenceEnd: null,
            verificationStatus: "verified",
            explanation: "Approved milestones.",
            provenanceType: "clarification_answer",
            sourceAnswerId: "00000000-0000-4000-8000-000000000403",
          },
        ]),
      provider: async () => ({
        raw: {
          suggestedTitle: "Business Website Redesign",
          projectTypeContext: "website",
          requirements: [
            {
              id: "req-type",
              category: "project_type",
              title: "Consulting company website",
              description: "Public website for consulting company.",
              status: "confirmed",
              evidenceQuote: "website for our consulting company",
              evidenceRefs: [{ messageId: "msg-1", evidenceQuote: "website for our consulting company" }],
              explanation: "Preserved core project type.",
              isExplicitExclusion: false,
            },
            {
              id: "req-usability-recheck",
              category: "constraints",
              title: "Usability expectation",
              description: "Website should be user-friendly.",
              status: "unclear",
              evidenceQuote: "user-friendly",
              evidenceRefs: [{ messageId: "msg-1", evidenceQuote: "user-friendly" }],
              explanation: "Should be suppressed because two-click usability is already confirmed.",
              isExplicitExclusion: false,
            },
          ],
          deliverables: [],
          clarificationQuestions: [],
          modelWarnings: [],
          contradictionCandidates: [],
        },
      }),
    });

    const conflicts = stage3.contradictions ?? [];
    const subtypes = conflicts.map((c) => c.subtype);
    // Must detect deadline, BOTH login AND payment separately, and 6-vs-4 pages
    expect(subtypes.filter((s) => s === "deadline").length).toBe(1);
    expect(subtypes.filter((s) => s === "feature" || s === "inclusion_exclusion").length).toBe(2);
    expect(subtypes.filter((s) => s === "numerical_constraint").length).toBe(1);
    expect(conflicts.length).toBe(4);
    // Previously clarified two-click usability must NOT reappear as unclear!
    expect(
      stage3.requirements.some(
        (r) =>
          r.status === "unclear" &&
          /user-friendly|usability/i.test(`${r.title} ${r.evidenceQuote ?? ""}`)
      )
    ).toBe(false);
    // Login/payment conflicts must NEVER bind onto pages, enquiry form, or acceptance criteria!
    for (const c of conflicts) {
      if (c.subtype !== "numerical_constraint") {
        expect(c.affectedSourceRequirementId).not.toBe("missing-pages");
      }
      expect(c.affectedSourceRequirementId).not.toBe("clarified-form");
      expect(c.affectedSourceRequirementId).not.toBe(reqAccept!.id);
    }

    // STAGE 4 — Resolve 6-vs-4 pages with full 232-char custom decision without truncation or collateral damage
    const pageConflict = conflicts.find((c) => c.subtype === "numerical_constraint")!;
    const approvedClarifications: ApprovedClarificationContext[] = [
      {
        answerId: "00000000-0000-4000-8000-000000000401",
        stableQuestionId: "q-accept",
        targetSourceRequirementId: reqAccept!.id,
        questionText: "What checks must pass for final sign-off?",
        answerText: PHASE15_1_CONSULTING_MESSAGES.answerAcceptance,
        approvedAt: "2026-12-17T12:00:00Z",
      },
    ];

    const preSession: WorkspaceAnalysisSession = {
      originalResult: {
        ...stage3,
        contradictions: conflicts,
      },
      briefState: {
        draft: {
          ...stage3.brief,
          timeline: PHASE15_1_CONSULTING_MESSAGES.answerTimeline,
          acceptanceCriteria: PHASE15_1_CONSULTING_MESSAGES.answerAcceptance,
        },
        editedFields: [],
      },
      deliverables: [
        {
          id: "del-pages",
          requirementId: "missing-pages",
          title: "Build 6 pages: Home, Services, About Us, Contact Us, Case Studies, Our Team",
          isCompleted: false,
          source: "ai",
          isEdited: false,
        },
        {
          id: "del-form",
          requirementId: "clarified-form",
          title: "Contact enquiry form with business email delivery",
          isCompleted: false,
          source: "ai",
          isEdited: false,
        },
      ],
      questions: [],
      approvedClarifications,
    };

    const pageResolutionPreview = buildConflictResolutionPreview({
      session: preSession,
      conflict: pageConflict,
      action: "manual_clarified",
      customRequirementText: PHASE15_1_CONSULTING_MESSAGES.customResolution4Pages,
      resolutionExplanation: "Client leadership confirmed 4-page launch scope.",
      resolvedAtIso: "2026-12-17T15:30:00Z",
    });
    let resolvedSession = applyConflictResolutionToSession(
      preSession,
      pageResolutionPreview
    );

    // Resolve remaining 3 open conflicts sequentially (deadline, login, payment) without corrupting 4-page req or losing milestones!
    for (const c of resolvedSession.originalResult.contradictions ?? []) {
      if (c.resolutionStatus !== "open") continue;
      const preview = buildConflictResolutionPreview({
        session: resolvedSession,
        conflict: c,
        action: "accept_earlier",
        resolutionExplanation:
          c.subtype === "deadline"
            ? "Retained January 25 launch so 5-day testing stays intact."
            : "Retained informational Phase 1 exclusions.",
        resolvedAtIso: "2026-12-17T15:35:00Z",
      });
      resolvedSession = applyConflictResolutionToSession(resolvedSession, preview);
    }

    // All 4 milestones preserved after resolving deadline!
    expect(resolvedSession.briefState.draft.timeline).toContain("December 28");
    expect(resolvedSession.briefState.draft.timeline).toContain("January 5");
    expect(resolvedSession.briefState.draft.timeline).toContain("January 25");
    expect(resolvedSession.briefState.draft.timeline).toContain("5 days");

    // 4-page deliverable must remain intact after sequential resolution!
    expect(
      resolvedSession.deliverables.some(
        (d) =>
          d.id === "del-pages" &&
          /four pages/i.test(d.title) &&
          !/exclude/i.test(d.title)
      )
    ).toBe(true);

    // Full 232-char decision must NOT be truncated!
    const resolvedConflictRecord = resolvedSession.originalResult.contradictions!.find(
      (c) => c.id === pageConflict.id
    )!;
    expect(resolvedConflictRecord.resolutionValue?.finalRequirementText).toBe(
      PHASE15_1_CONSULTING_MESSAGES.customResolution4Pages
    );
    expect(String(resolvedConflictRecord.resolutionValue?.finalRequirementText ?? "").length).toBeGreaterThanOrEqual(230);

    // Unrelated deliverable ("Contact enquiry form with business email delivery") must remain intact!
    expect(
      resolvedSession.deliverables.some((d) =>
        d.title.toLowerCase().includes("contact enquiry form")
      )
    ).toBe(true);
    // Acceptance criteria dependent count reconciled ("All four approved pages...")
    expect(resolvedSession.briefState.draft.acceptanceCriteria).toContain("four approved pages");
    expect(resolvedSession.briefState.draft.acceptanceCriteria).not.toContain("six pages");

    // STAGE 5 — Reconciled state + Readiness + Copy All Output + PDF + Markdown + Excel (activeTab 1 when 0 questions)
    const reconciled = reconcileProjectState({
      projectTitle: resolvedSession.originalResult.projectTitle,
      requirements: resolvedSession.originalResult.requirements,
      brief: resolvedSession.briefState.draft,
      editedBriefFields: resolvedSession.briefState.editedFields,
      questions: resolvedSession.questions,
      contradictions: resolvedSession.originalResult.contradictions ?? [],
      approvedClarifications,
    });

    const readiness = calculateProjectReadiness({
      projectTitle: resolvedSession.originalResult.projectTitle,
      originalRequest: resolvedSession.originalResult.originalRequest,
      requirements: reconciled.requirements,
      contradictions: resolvedSession.originalResult.contradictions ?? [],
      brief: reconciled.brief,
      questions: reconciled.filteredQuestions,
      messages: resolvedSession.originalResult.messages,
      approvedClarifications,
    });

    const copyText = formatCompleteAnalysisForCopy({
      result: resolvedSession.originalResult,
      brief: resolvedSession.briefState.draft,
      editedBriefFields: resolvedSession.briefState.editedFields,
      deliverables: resolvedSession.deliverables,
      questions: resolvedSession.questions,
      approvedClarifications,
    });

    const exportDoc = buildExportDocument({
      projectTitle: resolvedSession.originalResult.projectTitle,
      projectSummary: resolvedSession.originalResult.projectSummary,
      originalRequest: resolvedSession.originalResult.originalRequest,
      messages: resolvedSession.originalResult.messages,
      requirements: resolvedSession.originalResult.requirements,
      brief: resolvedSession.briefState.draft,
      editedBriefFields: resolvedSession.briefState.editedFields,
      deliverables: resolvedSession.deliverables,
      questions: resolvedSession.questions,
      contradictions: resolvedSession.originalResult.contradictions ?? [],
      approvedClarifications,
      isSavedProject: true,
      scopeRevision: 5,
    });

    const md = buildProjectMarkdown(exportDoc);
    const pdfBuf = await generateProjectPdfBuffer(exportDoc);
    const xlsxBytes = await buildClarificationWorkbook({
      projectTitle: resolvedSession.originalResult.projectTitle,
      projectSummary: resolvedSession.originalResult.projectSummary,
      originalRequest: resolvedSession.originalResult.originalRequest,
      summaryCounts: resolvedSession.originalResult.summaryCounts,
      requirements: resolvedSession.originalResult.requirements,
      brief: resolvedSession.briefState.draft,
      editedBriefFields: resolvedSession.briefState.editedFields,
      deliverables: resolvedSession.deliverables,
      questions: resolvedSession.questions,
      contradictions: resolvedSession.originalResult.contradictions ?? [],
      approvedClarifications,
    });

    // Parity & integrity assertions
    expect(exportDoc.readiness.score).toBe(readiness.score);
    expect(copyText).toContain(`Score: ${readiness.score} / 100`);
    expect(md).toContain(PHASE15_1_CONSULTING_MESSAGES.customResolution4Pages);
    expect(exportDoc.explicitExclusions).toHaveLength(2);
    expect(exportDoc.explicitExclusions.some((e) => /login/i.test(e))).toBe(true);
    expect(exportDoc.explicitExclusions.some((e) => /payment/i.test(e))).toBe(true);
    // 4-page requirement identity preserved as "pages" (never corrupted into an exclusion)
    const finalPagesReq = resolvedSession.originalResult.requirements.find(
      (r) => r.id === "missing-pages"
    );
    expect(finalPagesReq?.category).toBe("pages");
    expect(finalPagesReq?.status).toBe("confirmed");
    expect(pdfBuf.byteLength).toBeGreaterThan(2000);
    expect(xlsxBytes.byteLength).toBeGreaterThan(3000);

    // Inspect Excel activeTab directly via ExcelJS when 0 questions remain -> activeTab 1 (Project Overview)
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsxBytes as unknown as Parameters<typeof wb.xlsx.load>[0]);
    expect(wb.views[0]?.activeTab).toBe(1);
  }, 30_000);

  it("verifies exact original 6 clarification answers + exact follow-up: full years, complete source labels, partial acceptance pending wording, preserved enquiry deliverable, and zero MD/PDF/Excel duplicates", async () => {
    const s3 = await runAnalysisPipeline(PHASE15_1_CONSULTING_INITIAL_REQUEST, {
      projectTitle: "Business Website Redesign",
      messages: [
        {
          id: "msg-1",
          sequenceNumber: 1,
          label: "Original Request",
          sourceType: "original_request",
          body: PHASE15_1_CONSULTING_INITIAL_REQUEST,
        },
        {
          id: "msg-2",
          sequenceNumber: 2,
          label: "Follow-up Message",
          sourceType: "follow_up_email",
          body: PHASE15_1_CONSULTING_MESSAGES.exactFollowUpChange,
        },
      ],
      approvedRequirements: [
        {
          id: "clar-pages",
          category: "pages",
          title: "6 pages: Home, About Us, Services, Case Studies, Our Team, and Contact Us",
          description: PHASE15_1_CONSULTING_MESSAGES.exactAnswer2Pages,
          status: "confirmed",
          evidenceQuote: PHASE15_1_CONSULTING_MESSAGES.exactAnswer2Pages,
          evidenceStart: null,
          evidenceEnd: null,
          verificationStatus: "verified",
          explanation: "Approved from answer 2.",
          provenanceType: "clarification_answer",
          sourceAnswerId: "00000000-0000-4000-8000-000000000502",
        },
        {
          id: "clar-form",
          category: "features",
          title: "Contact page enquiry form",
          description: "The Contact page must include an enquiry form.",
          status: "confirmed",
          evidenceQuote: "The Contact page must include an enquiry form.",
          evidenceStart: null,
          evidenceEnd: null,
          verificationStatus: "verified",
          explanation: "Approved from answer 2.",
          provenanceType: "clarification_answer",
          sourceAnswerId: "00000000-0000-4000-8000-000000000502",
        },
        {
          id: "clar-excl-login",
          category: "exclusions",
          title: "Exclude customer login",
          description: "No login functionality is required.",
          status: "confirmed",
          evidenceQuote: "No login or online payment functionality is required.",
          evidenceStart: null,
          evidenceEnd: null,
          verificationStatus: "verified",
          explanation: "Approved from answer 2.",
          provenanceType: "clarification_answer",
          sourceAnswerId: "00000000-0000-4000-8000-000000000502",
        },
        {
          id: "clar-excl-pay",
          category: "exclusions",
          title: "Exclude online payment",
          description: "No online payment functionality is required.",
          status: "confirmed",
          evidenceQuote: "No login or online payment functionality is required.",
          evidenceStart: null,
          evidenceEnd: null,
          verificationStatus: "verified",
          explanation: "Approved from answer 2.",
          provenanceType: "clarification_answer",
          sourceAnswerId: "00000000-0000-4000-8000-000000000502",
        },
        {
          id: "clar-timeline",
          category: "timeline",
          title: "Target milestones: Dec 28, 2026 assets; Jan 5, 2027 draft; Jan 25, 2027 live",
          description: `${PHASE15_1_CONSULTING_MESSAGES.exactAnswer1Timeline} ${PHASE15_1_CONSULTING_MESSAGES.exactAnswer4Content}`,
          status: "confirmed",
          evidenceQuote: PHASE15_1_CONSULTING_MESSAGES.exactAnswer1Timeline,
          evidenceStart: null,
          evidenceEnd: null,
          verificationStatus: "verified",
          explanation: "Approved from answers 1 and 4.",
          provenanceType: "clarification_answer",
          sourceAnswerId: "00000000-0000-4000-8000-000000000501",
        },
        {
          id: "clar-design",
          category: "design",
          title: "Minimalist corporate visual direction (navy, white, gold, Inter)",
          description: PHASE15_1_CONSULTING_MESSAGES.exactAnswer6DesignAndUsability,
          status: "confirmed",
          evidenceQuote: PHASE15_1_CONSULTING_MESSAGES.exactAnswer6DesignAndUsability,
          evidenceStart: null,
          evidenceEnd: null,
          verificationStatus: "verified",
          explanation: "Approved from answer 6.",
          provenanceType: "clarification_answer",
          sourceAnswerId: "00000000-0000-4000-8000-000000000506",
        },
        {
          id: "clar-accept",
          category: "acceptance_criteria",
          title: "Cross-device support, email delivery, links, 3s load & MD approval",
          description: PHASE15_1_CONSULTING_MESSAGES.exactAnswer3Acceptance,
          status: "confirmed",
          evidenceQuote: PHASE15_1_CONSULTING_MESSAGES.exactAnswer3Acceptance,
          evidenceStart: null,
          evidenceEnd: null,
          verificationStatus: "verified",
          explanation: "Approved from answer 3.",
          provenanceType: "clarification_answer",
          sourceAnswerId: "00000000-0000-4000-8000-000000000503",
        },
      ],
      provider: async () => ({
        raw: {
          suggestedTitle: "Business Website Redesign",
          projectTypeContext: "website",
          requirements: [
            {
              id: "req-type",
              category: "project_type",
              title: "Consulting company website",
              description: "Corporate website for consulting company.",
              status: "confirmed",
              evidenceQuote: "website for our consulting company",
              evidenceRefs: [{ messageId: "msg-1", evidenceQuote: "website for our consulting company" }],
              explanation: "Requested project type.",
              isExplicitExclusion: false,
            },
          ],
          deliverables: [],
          clarificationQuestions: [],
          modelWarnings: [],
          contradictionCandidates: [],
        },
      }),
    });

    const conflicts = s3.contradictions ?? [];
    expect(conflicts).toHaveLength(4);
    for (const c of conflicts) {
      for (const ev of c.evidence) {
        expect(ev.sourceLabel).not.toMatch(/laun$|Ca$/);
        const openCount = (ev.sourceLabel.match(/\(/g) ?? []).length;
        const closeCount = (ev.sourceLabel.match(/\)/g) ?? []).length;
        expect(openCount).toBe(closeCount);
      }
    }

    const disputedStageDoc = buildExportDocument({
      projectTitle: "Business Website Redesign",
      projectSummary: s3.projectSummary,
      originalRequest: PHASE15_1_CONSULTING_INITIAL_REQUEST,
      messages: s3.messages,
      requirements: s3.requirements,
      brief: {
        ...s3.brief,
        designRequirements: [PHASE15_1_CONSULTING_MESSAGES.exactAnswer6DesignAndUsability],
        timeline: `${PHASE15_1_CONSULTING_MESSAGES.exactAnswer1Timeline} ${PHASE15_1_CONSULTING_MESSAGES.exactAnswer4Content}`,
        acceptanceCriteria: PHASE15_1_CONSULTING_MESSAGES.exactAnswer3Acceptance,
      },
      editedBriefFields: [],
      deliverables: [
        { id: "del-pages", requirementId: "clar-pages", title: "Build 6 pages", isCompleted: false, source: "ai", isEdited: false },
        { id: "del-form", requirementId: "clar-form", title: "Contact page enquiry form", isCompleted: false, source: "ai", isEdited: false },
      ],
      questions: [],
      contradictions: conflicts,
      approvedClarifications: [],
      isSavedProject: true,
      scopeRevision: 3,
    });

    // Independent acceptance clauses preserved while page-count clause is marked pending resolution!
    expect(disputedStageDoc.acceptanceCriteria).toContain("The contact form must deliver enquiries to our business email.");
    expect(disputedStageDoc.acceptanceCriteria).toContain("Final approval will be provided by our managing director.");
    expect(disputedStageDoc.acceptanceCriteria).toContain("Pending resolution");
    expect(disputedStageDoc.acceptanceCriteria).toContain("All six pages must work correctly on desktop, tablet and mobile.");

    // Resolve all 4 conflicts & inspect final Stage 5 outputs
    let session: WorkspaceAnalysisSession = {
      originalResult: s3,
      briefState: {
        draft: {
          ...s3.brief,
          designRequirements: [PHASE15_1_CONSULTING_MESSAGES.exactAnswer6DesignAndUsability],
          timeline: `${PHASE15_1_CONSULTING_MESSAGES.exactAnswer1Timeline} ${PHASE15_1_CONSULTING_MESSAGES.exactAnswer4Content}`,
          acceptanceCriteria: PHASE15_1_CONSULTING_MESSAGES.exactAnswer3Acceptance,
        },
        editedFields: [],
      },
      deliverables: [
        { id: "del-pages", requirementId: "clar-pages", title: "Build 6 pages", isCompleted: false, source: "ai", isEdited: false },
        { id: "del-form", requirementId: "clar-form", title: "Contact page enquiry form", isCompleted: false, source: "ai", isEdited: false },
      ],
      questions: [],
      approvedClarifications: [],
    };
    const pageC = session.originalResult.contradictions!.find((c) => c.subtype === "numerical_constraint")!;
    session = applyConflictResolutionToSession(
      session,
      buildConflictResolutionPreview({
        session,
        conflict: pageC,
        action: "manual_clarified",
        customRequirementText: PHASE15_1_CONSULTING_MESSAGES.customResolution4Pages,
        resolutionExplanation: "Streamlined to 4 pages.",
        resolvedAtIso: "2026-12-17T15:00:00Z",
      })
    );
    for (const c of session.originalResult.contradictions!) {
      if (c.resolutionStatus !== "open") continue;
      session = applyConflictResolutionToSession(
        session,
        buildConflictResolutionPreview({
          session,
          conflict: c,
          action: "accept_earlier",
          resolutionExplanation: "Retained baseline.",
          resolvedAtIso: "2026-12-17T15:15:00Z",
        })
      );
    }

    expect(session.briefState.draft.timeline).toContain("January 5, 2027");
    expect(session.briefState.draft.timeline).toContain("December 28, 2026");
    expect(session.briefState.draft.timeline).toContain("January 25, 2027");
    expect(
      session.deliverables.some((d) => d.id === "del-form" && d.title === "Contact page enquiry form")
    ).toBe(true);

    const finalDoc = buildExportDocument({
      projectTitle: "Business Website Redesign",
      projectSummary: session.originalResult.projectSummary,
      originalRequest: PHASE15_1_CONSULTING_INITIAL_REQUEST,
      messages: session.originalResult.messages,
      requirements: session.originalResult.requirements,
      brief: session.briefState.draft,
      editedBriefFields: [],
      deliverables: session.deliverables,
      questions: [],
      contradictions: session.originalResult.contradictions ?? [],
      approvedClarifications: [],
      isSavedProject: true,
      scopeRevision: 5,
    });
    const finalMd = buildProjectMarkdown(finalDoc);
    // Functional Capabilities must not emit "Title: Title..." duplicate prefix
    expect(finalMd).not.toContain(
      "The website must include exactly four pages: Home, Services, About Us and Contact Us: The website must include"
    );
    expect(finalDoc.explicitExclusions).toHaveLength(2);
    expect(finalDoc.designAndTechnicalRequirements).toHaveLength(1);

    const xlsxBytes = await buildClarificationWorkbook({
      projectTitle: "Business Website Redesign",
      projectSummary: session.originalResult.projectSummary,
      originalRequest: PHASE15_1_CONSULTING_INITIAL_REQUEST,
      summaryCounts: session.originalResult.summaryCounts,
      requirements: session.originalResult.requirements,
      brief: session.briefState.draft,
      editedBriefFields: [],
      deliverables: session.deliverables,
      questions: [],
      contradictions: session.originalResult.contradictions ?? [],
      approvedClarifications: [],
    });
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsxBytes as unknown as Parameters<typeof wb.xlsx.load>[0]);
    const ov = wb.getWorksheet("Project Overview");
    let designCell = "";
    ov?.eachRow((r) => {
      if (r.getCell(1).value === "Design Preferences") {
        designCell = String(r.getCell(2).value ?? "");
      }
    });
    expect(designCell.split("\n").filter(Boolean)).toHaveLength(1);
  }, 30_000);

  it("enforces critical-blocker <-> clarification/open-decision HIGH priority parity, contextual questions, and deduplicated openDecisions", async () => {
    const vagueRequest =
      "We want a modern, user-friendly website for our consulting business.";
    const analysis = await runAnalysisPipeline(vagueRequest, {
      projectTitle: "Consulting Website",
      provider: async () => ({
        modelUsed: "deterministic-fixture",
        raw: {
          suggestedTitle: "Consulting Website",
          projectTypeContext: "website",
          requirements: [
            {
              id: "req-site",
              category: "project_type",
              title: "Consulting business website",
              description: "Website for a consulting business.",
              status: "confirmed",
              evidenceQuote: "website for our consulting business",
              explanation: "Explicitly stated.",
            },
            {
              id: "req-modern",
              category: "design",
              title: "Modern visual design",
              description: "Modern look and feel.",
              status: "unclear",
              evidenceQuote: "modern",
              explanation: "Subjective design adjective.",
            },
            {
              id: "req-usability",
              category: "constraints",
              title: "Usability expectation",
              description: "User-friendly website experience.",
              status: "unclear",
              evidenceQuote: "user-friendly",
              explanation: "Needs measurable UX criteria.",
            },
            {
              id: "missing-objective",
              category: "objective",
              title: "Primary business goal and purpose",
              description: "To be confirmed.",
              status: "missing",
              evidenceQuote: null,
              explanation: "Primary business goal not specified.",
            },
            {
              id: "missing-pages",
              category: "pages",
              title: "Exact pages or screens",
              description: "To be confirmed.",
              status: "missing",
              evidenceQuote: null,
              explanation: "Specific pages not specified.",
            },
            {
              id: "missing-acceptance",
              category: "acceptance_criteria",
              title: "Acceptance criteria / definition of done",
              description: "To be confirmed.",
              status: "missing",
              evidenceQuote: null,
              explanation: "Acceptance criteria not specified.",
            },
          ],
          clarificationQuestions: [
            {
              id: "q-obj",
              requirementId: "missing-objective",
              priority: "MEDIUM",
              question: "What is the main business goal of this consulting website?",
              reason: "Clarifies target conversion outcomes.",
            },
            {
              id: "q-pages",
              requirementId: "missing-pages",
              priority: "MEDIUM",
              question: "Which pages should be included in the initial site?",
              reason: "Defines navigation and page build scope.",
            },
          ],
          deliverables: [],
        },
      }),
    });

    for (const q of analysis.clarificationQuestions) {
      expect(q.question).not.toMatch(/Could you clarify what you expect for/i);
      expect(q.question).not.toMatch(/Could you clarify what you need for/i);
    }
    const usabilityQ = analysis.clarificationQuestions.find(
      (q) => q.requirementId === "req-usability"
    );
    expect(usabilityQ?.question).toMatch(/navigation|responsiveness|steps|user experience/i);

    const reconciled = reconcileProjectState({
      projectTitle: analysis.projectTitle,
      requirements: analysis.requirements,
      brief: analysis.brief,
      editedBriefFields: [],
      questions: analysis.clarificationQuestions.map((q) => ({
        ...q,
        source: "ai" as const,
        isEdited: false,
      })),
      contradictions: [],
      approvedClarifications: [],
    });

    const readiness = calculateProjectReadiness({
      projectTitle: analysis.projectTitle,
      originalRequest: vagueRequest,
      requirements: reconciled.requirements,
      brief: reconciled.brief,
      questions: reconciled.filteredQuestions,
      contradictions: [],
    });

    for (const b of readiness.blockers) {
      if (b.severity === "critical" && b.suggestedQuestion) {
        expect(b.suggestedQuestion.priority).toBe("HIGH");
      }
    }

    const doc = buildExportDocument({
      projectTitle: analysis.projectTitle,
      projectSummary: analysis.projectSummary,
      originalRequest: vagueRequest,
      requirements: analysis.requirements,
      brief: analysis.brief,
      editedBriefFields: [],
      deliverables: [],
      questions: analysis.clarificationQuestions.map((q) => ({
        ...q,
        source: "ai" as const,
        isEdited: false,
      })),
      contradictions: [],
      approvedClarifications: [],
    });

    const objQ = doc.clientQuestions.find((q) => /business goal/i.test(q.question));
    const pagesQ = doc.clientQuestions.find((q) => /pages/i.test(q.question));
    expect(objQ?.priority).toBe("HIGH");
    expect(pagesQ?.priority).toBe("HIGH");
    expect(
      doc.openDecisions.filter((d) => /acceptance criteria/i.test(d.decisionRequired))
        .length
    ).toBeLessThanOrEqual(1);
    for (const d of doc.openDecisions) {
      expect(d.decisionRequired).not.toMatch(/^\[MISSING\]/i);
      if (/objective|business goal|pages|acceptance criteria/i.test(d.decisionRequired)) {
        expect(d.priority).toBe("High");
      }
    }

    const xlsxBytes = await buildClarificationWorkbook({
      projectTitle: analysis.projectTitle,
      projectSummary: analysis.projectSummary,
      originalRequest: vagueRequest,
      summaryCounts: analysis.summaryCounts,
      requirements: analysis.requirements,
      brief: analysis.brief,
      editedBriefFields: [],
      deliverables: [],
      questions: [
        {
          id: "q-obj-only",
          requirementId: "missing-objective",
          priority: "HIGH",
          question: "What is the main business goal of this consulting website?",
          reason: "Clarifies core outcome.",
          source: "ai",
          isEdited: false,
        },
      ],
      contradictions: [],
      approvedClarifications: [],
    });
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsxBytes as unknown as Parameters<typeof wb.xlsx.load>[0]);
    const wsClar = wb.getWorksheet("Client Clarifications")!;
    const clarRows: Array<{ priority: string; question: string }> = [];
    wsClar.eachRow((row, idx) => {
      if (idx >= 3) {
        clarRows.push({
          priority: String(row.getCell(1).value ?? ""),
          question: String(row.getCell(2).value ?? ""),
        });
      }
    });
    for (const cr of clarRows) {
      expect(cr.question).not.toMatch(/Could you clarify what you need for/i);
      if (/pages|acceptance|business goal/i.test(cr.question)) {
        expect(cr.priority).toBe("High");
      }
    }
  }, 30_000);

  it("syncs approved business goal into brief.objective and reaches 100/100 consistently across all outputs", async () => {
    const reqsAfterGoalApproval = [
      {
        id: "req-site",
        category: "project_type" as const,
        title: "Consulting business website",
        description: "Modern responsive website for consulting business.",
        status: "confirmed" as const,
        evidenceQuote: "website for our consulting business",
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "verified" as const,
        explanation: "Explicitly stated.",
        provenanceType: "original_request" as const,
      },
      {
        id: "missing-objective",
        category: "objective" as const,
        title: "Primary business goal and purpose",
        description:
          "Generate qualified enterprise leads and showcase consulting case studies.",
        status: "confirmed" as const,
        evidenceQuote:
          "Generate qualified enterprise leads and showcase consulting case studies.",
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "verified" as const,
        explanation: "Confirmed via approved client response.",
        provenanceType: "clarification_answer" as const,
        sourceAnswerId: "00000000-0000-4000-8000-000000000777",
      },
    ];

    const initialStaleBrief = {
      projectOverview: "Consulting website build.",
      objective: "To be confirmed",
      confirmedScope: ["Consulting business website"],
      functionalRequirements: ["Service pages and enquiry CTA"],
      designRequirements: ["Clean high-contrast executive typography"],
      constraintsAndExclusions: ["Responsive desktop and mobile support"],
      timeline: "January 25, 2027",
      responsibilities: "Agency builds site; client supplies content.",
      contentOwnership: "Client provides brand copy and case study text.",
      acceptanceCriteria: "All pages pass smoke and responsive checks.",
      openDecisions: [],
    };

    const approvedClarifications: ApprovedClarificationContext[] = [
      {
        answerId: "00000000-0000-4000-8000-000000000777",
        stableQuestionId: "q-missing-objective",
        questionText: "What is the primary business goal of this project?",
        answerText:
          "Generate qualified enterprise leads and showcase consulting case studies.",
        targetSourceRequirementId: "missing-objective",
        approvedAt: "2026-12-17T18:00:00.000Z",
      },
    ];

    const reconciled = reconcileProjectState({
      projectTitle: "Consulting Website",
      requirements: reqsAfterGoalApproval,
      brief: initialStaleBrief,
      editedBriefFields: [],
      questions: [],
      contradictions: [],
      approvedClarifications,
    });
    expect(reconciled.brief.objective).toContain("qualified enterprise leads");
    expect(reconciled.brief.objective).not.toBe("To be confirmed");

    const readiness = calculateProjectReadiness({
      projectTitle: "Consulting Website",
      originalRequest: "Build a website for our consulting business.",
      requirements: reconciled.requirements,
      brief: reconciled.brief,
      questions: reconciled.filteredQuestions,
      contradictions: [],
      approvedClarifications,
    });
    expect(readiness.score).toBe(100);
    expect(readiness.status).toBe("Ready for Development Review");

    const copyOut = formatCompleteAnalysisForCopy({
      result: {
        projectTitle: "Consulting Website",
        projectSummary: "Consulting website summary.",
        originalRequest: "Build a website for our consulting business.",
        requirements: reqsAfterGoalApproval,
        brief: initialStaleBrief,
        deliverables: [],
        clarificationQuestions: [],
        analysisWarnings: [],
        contradictions: [],
        summaryCounts: { confirmed: 2, unclear: 0, missing: 0, total: 2 },
      },
      brief: initialStaleBrief,
      editedBriefFields: [],
      deliverables: [],
      questions: [],
      approvedClarifications,
    });
    expect(copyOut).toContain("100 / 100");
    expect(copyOut).toContain("qualified enterprise leads");
    expect(copyOut).toContain("Open Decisions (To Be Clarified):\n- None");

    const doc = buildExportDocument({
      projectTitle: "Consulting Website",
      projectSummary: "Consulting website summary.",
      originalRequest: "Build a website for our consulting business.",
      requirements: reqsAfterGoalApproval,
      brief: initialStaleBrief,
      editedBriefFields: [],
      deliverables: [],
      questions: [],
      contradictions: [],
      approvedClarifications,
    });
    expect(doc.readiness.score).toBe(100);
    expect(doc.projectObjective).toContain("qualified enterprise leads");

    const md = buildProjectMarkdown(doc);
    expect(md).toContain("100/100");
    expect(md).toContain("qualified enterprise leads");

    const pdfBytes = await generateProjectPdfBuffer(doc);
    expect(pdfBytes.byteLength).toBeGreaterThan(1000);
    expect(Buffer.from(pdfBytes.slice(0, 5)).toString("utf8")).toBe("%PDF-");

    const xlsxBytes = await buildClarificationWorkbook({
      projectTitle: "Consulting Website",
      projectSummary: "Consulting website summary.",
      originalRequest: "Build a website for our consulting business.",
      summaryCounts: { confirmed: 2, unclear: 0, missing: 0, total: 2 },
      requirements: reqsAfterGoalApproval,
      brief: initialStaleBrief,
      editedBriefFields: [],
      deliverables: [],
      questions: [],
      contradictions: [],
      approvedClarifications,
    });
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsxBytes as unknown as Parameters<typeof wb.xlsx.load>[0]);
    const wsOverview = wb.getWorksheet("Project Overview")!;
    let excelScore = "";
    let excelObjective = "";
    wsOverview.eachRow((row) => {
      if (row.getCell(1).value === "Project Readiness Score") {
        excelScore = String(row.getCell(2).value ?? "");
      }
      if (row.getCell(1).value === "Project Objective") {
        excelObjective = String(row.getCell(2).value ?? "");
      }
    });
    expect(excelScore).toContain("100 / 100");
    expect(excelObjective).toContain("qualified enterprise leads");
    expect(excelObjective).not.toBe("To be confirmed");
  }, 30_000);

  it("resolves all manual QA Business Website Redesign bugs: deduped design brief/questions, usability Qs, 27->27->36->100->59->59->100 journey, zero misleading reanalysis warnings, conflict withholding, 4-page Acceptance Criteria sync across all exports, and non-empty functional deliverables", async () => {
    const initialReqText =
      "Hi, we need a modern and clean website for our consulting company. It should be user-friendly and look professional. We need it done quickly.";

    // Stage 1: Initial Analysis (including Gemini putting user-friendly under design + overlapping modern/clean/professional)
    const stage1 = await runAnalysisPipeline(initialReqText, {
      projectTitle: "Business Website Redesign - Final QA",
      provider: async () => ({
        modelUsed: "deterministic-fixture",
        raw: {
          suggestedTitle: "Business Website Redesign - Final QA",
          projectTypeContext: "website",
          requirements: [
            {
              id: "req-1",
              category: "project_type",
              title: "Website for a consulting company",
              description: "Build a website for a consulting company.",
              status: "confirmed",
              evidenceQuote: "website for our consulting company",
              explanation: "Explicitly stated.",
            },
            {
              id: "req-2",
              category: "design",
              title: "Modern visual style",
              description: "The website should have a modern design.",
              status: "unclear",
              evidenceQuote: "modern and clean website",
              explanation: "Subjective modern term.",
            },
            {
              id: "req-3",
              category: "design",
              title: "Clean visual style",
              description: "The website should have a clean design.",
              status: "unclear",
              evidenceQuote: "modern and clean website",
              explanation: "Subjective clean term.",
            },
            {
              id: "req-4",
              category: "design",
              title: "User-friendly interface",
              description: "The website must be user-friendly.",
              status: "unclear",
              evidenceQuote: "user-friendly",
              explanation: "Refers to navigation and accessibility.",
            },
            {
              id: "req-5",
              category: "design",
              title: "Professional appearance",
              description: "The website should look professional.",
              status: "unclear",
              evidenceQuote: "look professional",
              explanation: "Subjective professional term.",
            },
            {
              id: "req-6",
              category: "timeline",
              title: "Fast timeline preference",
              description: "The client requested the project to be done quickly.",
              status: "unclear",
              evidenceQuote: "done quickly",
              explanation: "No concrete launch date provided.",
            },
            {
              id: "req-7",
              category: "scope",
              title: "Specific Pages and Features",
              description: "Determine the exact pages and features required for the consulting website.",
              status: "missing",
              evidenceQuote: null,
              explanation: "Pages and features absent.",
            },
            {
              id: "req-8",
              category: "content_ownership",
              title: "Website Content Provision",
              description: "Determine content provider.",
              status: "missing",
              evidenceQuote: null,
              explanation: "Ownership absent.",
            },
          ],
          deliverables: [
            {
              id: "del-1",
              requirementId: "req-1",
              title: "Consulting company website build",
            },
          ],
          clarificationQuestions: [
            {
              id: "q-4",
              requirementId: "req-2",
              priority: "LOW",
              question: 'Do you have example sites, brand colours, or layout references matching "modern and clean website"?',
              reason: "Visual style references.",
            },
            {
              id: "q-5",
              requirementId: "req-4",
              priority: "LOW",
              question: 'Do you have example sites, brand colours, or layout references matching "user-friendly"?',
              reason: "Visual style references.",
            },
            {
              id: "q-6",
              requirementId: "req-5",
              priority: "LOW",
              question: 'Do you have example sites, brand colours, or layout references matching "look professional"?',
              reason: "Visual style references.",
            },
          ],
        },
      }),
    });

    // 1. Initial Analysis checks
    // Identical "modern and clean website" design sentences deduplicated
    const modernCleanCount = stage1.brief.designRequirements.filter((l) =>
      l.includes("modern and clean website")
    ).length;
    expect(modernCleanCount).toBe(1);
    // Usability routed out of design visual refs and asks navigation/accessibility question
    const usabilityReq = stage1.requirements.find((r) => r.id === "req-4");
    expect(usabilityReq?.category).toBe("constraints");
    const usabilityQ = stage1.clarificationQuestions.find((q) => q.requirementId === "req-4");
    expect(usabilityQ?.question).toMatch(/navigation|accessibility|responsiveness|steps/i);
    expect(usabilityQ?.question).not.toMatch(/brand colou?rs/i);
    // Overlapping visual design questions consolidated (at most 1 visual ref question covering modern/clean/professional)
    const visualRefQs = stage1.clarificationQuestions.filter((q) =>
      /brand colou?rs|example (?:sites|websites)|layout references/i.test(q.question)
    );
    expect(visualRefQs).toHaveLength(1);
    expect(visualRefQs[0]?.question).toMatch(/modern|clean|professional/i);

    // Readiness journey Step 1: 27/100 (1C / 5U / 5M)
    const rStage1 = calculateProjectReadiness({
      projectTitle: stage1.projectTitle,
      originalRequest: initialReqText,
      requirements: stage1.requirements,
      brief: stage1.brief,
      questions: stage1.clarificationQuestions.map((q) => ({
        ...q,
        source: "ai" as const,
        isEdited: false,
      })),
      contradictions: [],
    });
    expect(rStage1.score).toBe(27);

    // Step 2: 9 client answers submitted pending approval -> still 27/100
    const rPending = calculateProjectReadiness({
      projectTitle: stage1.projectTitle,
      originalRequest: initialReqText,
      requirements: stage1.requirements,
      brief: stage1.brief,
      pendingSubmittedSessionsCount: 1,
      contradictions: [],
    });
    expect(rPending.score).toBe(27);

    // Step 3: Partial approval (1 missing objective approved -> 2C/5U/4M = 36/100)
    const partialReqs = stage1.requirements.map((r) =>
      r.id === "missing-objective"
        ? {
            ...r,
            status: "confirmed" as const,
            description:
              "Generate qualified consulting enquiries, establish credibility, and showcase services to potential business clients.",
            evidenceQuote:
              "Our primary goal is to generate qualified consulting enquiries, establish credibility and showcase our services to potential business clients.",
            provenanceType: "clarification_answer" as const,
            sourceAnswerId: "00000000-0000-4000-8000-000000000901",
          }
        : r
    );
    const rPartial = calculateProjectReadiness({
      projectTitle: stage1.projectTitle,
      originalRequest: initialReqText,
      requirements: partialReqs,
      contradictions: [],
    });
    expect(rPartial.score).toBe(36);

    // Step 4: Full approval of all 9 answers (preserving testing duration, 30-day support, broadband speed, stale openDecisions removed)
    const fullApprovedReqs = [
      stage1.requirements.find((r) => r.id === "req-1")!,
      {
        ...stage1.requirements.find((r) => r.id === "req-2")!,
        status: "confirmed" as const,
        title: "Minimalist corporate visual style",
        description: "Minimalist corporate design with navy blue, white and subtle gold accents, Inter typography, and generous whitespace.",
        evidenceQuote: "We prefer a minimalist corporate design with navy blue, white and subtle gold accents. Use Inter typography, generous whitespace and a consistent professional layout.",
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "verified" as const,
        provenanceType: "clarification_answer" as const,
        sourceAnswerId: "00000000-0000-4000-8000-000000000907",
      },
      {
        ...stage1.requirements.find((r) => r.id === "req-3")!,
        status: "confirmed" as const,
        title: "Clean corporate layout",
        description: "Clean visual design featuring generous whitespace and a consistent professional layout.",
        evidenceQuote: "Use Inter typography, generous whitespace and a consistent professional layout.",
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "verified" as const,
        provenanceType: "clarification_answer" as const,
        sourceAnswerId: "00000000-0000-4000-8000-000000000907",
      },
      {
        ...usabilityReq!,
        status: "confirmed" as const,
        category: "constraints" as const,
        title: "Accessible and intuitive user interface",
        description: "Visitors must find services and contact within two clicks; navigation must be intuitive, mobile responsive, and keyboard accessible.",
        evidenceQuote: "Visitors should be able to find our services and contact us within two clicks. Navigation must be intuitive, mobile responsive and accessible to keyboard users.",
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "verified" as const,
        provenanceType: "clarification_answer" as const,
        sourceAnswerId: "00000000-0000-4000-8000-000000000908",
      },
      {
        ...stage1.requirements.find((r) => r.id === "req-5")!,
        status: "confirmed" as const,
        title: "Corporate professional appearance",
        description: "Professional appearance inspired by Deloitte and McKinsey with structured service cards and high-quality imagery.",
        evidenceQuote: "inspired by Deloitte and McKinsey websites, with consistent typography, high-quality imagery, structured service cards",
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "verified" as const,
        provenanceType: "clarification_answer" as const,
        sourceAnswerId: "00000000-0000-4000-8000-000000000909",
      },
      {
        ...stage1.requirements.find((r) => r.id === "req-6")!,
        status: "confirmed" as const,
        title: "Target delivery deadline and testing window",
        description: "Website live by January 25, 2027.",
        evidenceQuote:
          "We need the website live by January 25, 2027. The first design draft should be ready by January 5, 2027, with five days reserved for final testing and approval.",
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "verified" as const,
        provenanceType: "clarification_answer" as const,
        sourceAnswerId: "00000000-0000-4000-8000-000000000901",
      },
      {
        ...stage1.requirements.find((r) => r.id === "req-7")!,
        status: "confirmed" as const,
        title: "Six-page website structure and contact enquiry form",
        description: "Six pages: Home, About Us, Services, Case Studies, Our Team and Contact Us with enquiry form.",
        evidenceQuote:
          "We require six pages: Home, About Us, Services, Case Studies, Our Team and Contact Us. The Contact page must include an enquiry form. No customer login or online payment functionality is required.",
        verificationStatus: "verified" as const,
        provenanceType: "clarification_answer" as const,
        sourceAnswerId: "00000000-0000-4000-8000-000000000902",
      },
      {
        id: "new-feature-login-payment-part1",
        category: "exclusions" as const,
        title: "Exclude user accounts & login",
        description: "No customer login or account functionality is required.",
        status: "confirmed" as const,
        evidenceQuote: "No customer login or online payment functionality is required.",
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "verified" as const,
        explanation: "Explicit exclusion from client answer.",
        provenanceType: "clarification_answer" as const,
        sourceAnswerId: "00000000-0000-4000-8000-000000000902",
      },
      {
        id: "new-feature-login-payment-part2",
        category: "exclusions" as const,
        title: "Exclude online payments / checkout",
        description: "No online payment functionality is required.",
        status: "confirmed" as const,
        evidenceQuote: "No customer login or online payment functionality is required.",
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "verified" as const,
        explanation: "Explicit exclusion from client answer.",
        provenanceType: "clarification_answer" as const,
        sourceAnswerId: "00000000-0000-4000-8000-000000000902",
      },
      {
        ...stage1.requirements.find((r) => r.id === "req-8")!,
        status: "confirmed" as const,
        title: "Client content provision",
        description: "Marketing team supplies branding, photos, case studies, and copy by December 28, 2026.",
        evidenceQuote:
          "Our marketing team will provide the company logo, brand guidelines, service descriptions, employee photographs, case studies and all website copy by December 28, 2026.",
        verificationStatus: "verified" as const,
        provenanceType: "clarification_answer" as const,
        sourceAnswerId: "00000000-0000-4000-8000-000000000905",
      },
      partialReqs.find((r) => r.id === "missing-objective")!,
      {
        ...stage1.requirements.find((r) => r.id === "missing-responsibilities")!,
        status: "confirmed" as const,
        title: "Hosting and maintenance responsibilities",
        // Deliberately shortened description — enrichment must recover 30-day post-launch support period from evidenceQuote
        description:
          "Client owns domain; development team configures hosting, DNS, SSL, and deployment; internal IT manages ongoing maintenance.",
        evidenceQuote:
          "We already own our domain. The development team will configure hosting, DNS, SSL and production deployment. Our internal IT team will manage ongoing maintenance after a 30-day post-launch support period.",
        verificationStatus: "verified" as const,
        provenanceType: "clarification_answer" as const,
        sourceAnswerId: "00000000-0000-4000-8000-000000000906",
      },
      {
        ...stage1.requirements.find((r) => r.id === "missing-acceptance")!,
        status: "confirmed" as const,
        title: "Acceptance criteria and definition of done",
        description:
          "All six pages must work correctly on desktop, tablet and mobile. Contact form must deliver enquiries to business email. All navigation links must work, and pages must load within 3 seconds on standard broadband. Final approval by managing director.",
        evidenceQuote:
          "All six pages must work correctly on desktop, tablet and mobile. The contact form must deliver enquiries to our business email. All navigation links must work, and pages should load within 3 seconds on a standard broadband connection. Final approval will be provided by our managing director.",
        verificationStatus: "verified" as const,
        provenanceType: "clarification_answer" as const,
        sourceAnswerId: "00000000-0000-4000-8000-000000000904",
      },
    ];

    const reconciledFull = reconcileProjectState({
      projectTitle: stage1.projectTitle,
      requirements: fullApprovedReqs,
      brief: {
        ...stage1.brief,
        openDecisions: ["[UNCLEAR] User-friendly interface: stale decision", "None"],
      },
      editedBriefFields: [],
      questions: [],
      contradictions: [],
    });

    // Preserved full quantitative details (testing duration, 30-day support, broadband) & cleared stale openDecisions
    expect(reconciledFull.brief.timeline).toContain("five days reserved for final testing");
    expect(reconciledFull.brief.responsibilities).toContain("30-day post-launch support");
    expect(reconciledFull.brief.acceptanceCriteria).toContain("within 3 seconds on standard broadband");
    expect(reconciledFull.brief.openDecisions).toEqual([]);
    const rFull = calculateProjectReadiness({
      projectTitle: stage1.projectTitle,
      originalRequest: initialReqText,
      requirements: reconciledFull.requirements,
      brief: reconciledFull.brief,
      questions: [],
      contradictions: [],
    });
    expect(rFull.score).toBe(100);

    // Step 5: Follow-up message with 4 conflicts — must NOT emit misleading rejection warnings for preserved answers
    const followUpBody =
      "Hi, we have discussed the project internally and have some changes.\n\nWe now require customer login and online payment functionality using Stripe.\n\nThe website must go live by January 10, 2027.\n\nWe only need four pages: Home, Services, About Us and Contact Us. Please remove the Case Studies and Our Team pages.\n\nEverything else remains unchanged.";
    const reanalyzed = await runAnalysisPipeline(initialReqText, {
      projectTitle: stage1.projectTitle,
      messages: [
        { id: "msg-1", sequenceNumber: 1, label: "Original Request", sourceType: "original_request", body: initialReqText },
        { id: "msg-2", sequenceNumber: 2, label: "Client Scope Revision", sourceType: "follow_up_email", body: followUpBody },
      ],
      approvedRequirements: fullApprovedReqs.filter((r) => r.provenanceType === "clarification_answer"),
      provider: async () => ({
        modelUsed: "deterministic-fixture",
        raw: {
          suggestedTitle: "Business Website Redesign - Final QA",
          projectTypeContext: "website",
          requirements: [
            // Echoed approved clarification citing Q&A answer quote (outside threadMessages!) — must NOT trigger false rejection warning
            {
              id: "missing-objective",
              category: "objective",
              title: "Primary business goal and purpose",
              description: "Generate qualified consulting enquiries.",
              status: "confirmed",
              evidenceQuote:
                "Our primary goal is to generate qualified consulting enquiries, establish credibility and showcase our services to potential business clients.",
              explanation: "Preserved approved objective.",
            },
            {
              id: "f-pages",
              category: "pages",
              title: "Four-page scope revision",
              description: "Home, Services, About Us and Contact Us pages.",
              status: "confirmed",
              evidenceQuote: "We only need four pages: Home, Services, About Us and Contact Us.",
              evidenceRefs: [{ messageId: "msg-2", evidenceQuote: "We only need four pages: Home, Services, About Us and Contact Us." }],
              explanation: "Client follow-up revised page count.",
            },
            {
              id: "f-deadline",
              category: "timeline",
              title: "January 10, 2027 launch deadline",
              description: "Go live by January 10, 2027.",
              status: "confirmed",
              evidenceQuote: "The website must go live by January 10, 2027.",
              evidenceRefs: [{ messageId: "msg-2", evidenceQuote: "The website must go live by January 10, 2027." }],
              explanation: "Follow-up changed launch deadline.",
            },
            {
              id: "f-login-pay",
              category: "features",
              title: "Customer login and Stripe payment",
              description: "Require customer login and Stripe online payment.",
              status: "confirmed",
              evidenceQuote: "We now require customer login and online payment functionality using Stripe.",
              evidenceRefs: [{ messageId: "msg-2", evidenceQuote: "We now require customer login and online payment functionality using Stripe." }],
              explanation: "Follow-up requested login and payments.",
            },
          ],
          deliverables: [],
          clarificationQuestions: [],
        },
      }),
    });

    expect(
      reanalyzed.analysisWarnings.some((w) => /Rejected unverified requirement/i.test(w))
    ).toBe(false);

    const openConts = (reanalyzed.contradictions ?? []).filter((c) => c.resolutionStatus === "open");
    expect(openConts.length).toBeGreaterThanOrEqual(3);

    const reconciledConflicts = reconcileProjectState({
      projectTitle: stage1.projectTitle,
      requirements: reanalyzed.requirements,
      brief: reconciledFull.brief,
      editedBriefFields: [],
      questions: [],
      contradictions: reanalyzed.contradictions,
    });
    expect(reconciledConflicts.brief.projectOverview).not.toMatch(/aligned and verified without pending open items/i);
    expect(reconciledConflicts.brief.openDecisions.some((d) => /^\[CONFLICT PENDING\]/i.test(d))).toBe(true);
    expect(reconciledConflicts.brief.functionalRequirements.join(" ").toLowerCase()).not.toContain("stripe");

    const rConflict = calculateProjectReadiness({
      projectTitle: stage1.projectTitle,
      originalRequest: initialReqText,
      requirements: reconciledConflicts.requirements,
      brief: reconciledConflicts.brief,
      contradictions: reanalyzed.contradictions,
    });
    expect(rConflict.score).toBe(59);

    // Step 6 -> 7: Resolve all conflicts cleanly (custom 4 pages retaining contact enquiry form, retain Jan 25 + no login + no payment)
    let resolvedSession: WorkspaceAnalysisSession = {
      originalResult: reanalyzed,
      briefState: { draft: reconciledConflicts.brief, editedFields: [] },
      deliverables: [
        { id: "d-vis1", requirementId: "req-2", title: "Minimalist corporate visual design system", isCompleted: false, source: "ai", isEdited: false },
        { id: "d-vis2", requirementId: "req-3", title: "Clean corporate layout", isCompleted: false, source: "ai", isEdited: false },
        { id: "d-acc", requirementId: "req-4", title: "Accessible and intuitive user interface", isCompleted: false, source: "ai", isEdited: false },
        { id: "d-vis3", requirementId: "req-5", title: "Corporate professional appearance", isCompleted: false, source: "ai", isEdited: false },
        { id: "d-pages", requirementId: "req-7", title: "Six-page website implementation", isCompleted: false, source: "ai", isEdited: false },
      ],
      questions: [],
    };

    const custom4PagesText =
      "The website must include exactly four pages: Home, Services, About Us and Contact Us. Remove Case Studies and Our Team pages. Retain the contact enquiry form with business email delivery. All other unrelated approved requirements remain unchanged.";

    for (const c of reanalyzed.contradictions ?? []) {
      if (c.resolutionStatus !== "open") continue;
      if (c.subtype === "numerical_constraint") {
        resolvedSession = applyConflictResolutionToSession(
          resolvedSession,
          buildConflictResolutionPreview({
            session: resolvedSession,
            conflict: c,
            action: "manual_clarified",
            customRequirementText: custom4PagesText,
            resolutionExplanation: "Reduced to four pages while retaining contact enquiry form.",
            resolvedAtIso: "2026-12-17T19:00:14Z",
          })
        );
      } else {
        resolvedSession = applyConflictResolutionToSession(
          resolvedSession,
          buildConflictResolutionPreview({
            session: resolvedSession,
            conflict: c,
            action: "accept_earlier",
            resolutionExplanation: "Retained original approved boundary.",
            resolvedAtIso: "2026-12-17T19:03:00Z",
          })
        );
      }
    }

    // Final readiness reaches 100 and ZERO fields are falsely tagged as user-edited!
    expect(resolvedSession.briefState.editedFields).toEqual([]);
    const finalReconciled = reconcileProjectState({
      projectTitle: stage1.projectTitle,
      requirements: resolvedSession.originalResult.requirements,
      brief: resolvedSession.briefState.draft,
      editedBriefFields: [],
      questions: [],
      contradictions: resolvedSession.originalResult.contradictions,
    });
    const rFinal = calculateProjectReadiness({
      projectTitle: stage1.projectTitle,
      originalRequest: initialReqText,
      requirements: finalReconciled.requirements,
      brief: finalReconciled.brief,
      contradictions: resolvedSession.originalResult.contradictions,
    });
    expect(rFinal.score).toBe(100);

    // Acceptance Criteria updated from six pages -> four approved pages while preserving unaffected criteria AND historical evidenceQuote
    expect(finalReconciled.brief.acceptanceCriteria).toContain("four approved pages");
    expect(finalReconciled.brief.acceptanceCriteria).not.toMatch(/\bsix pages\b/i);
    expect(finalReconciled.brief.acceptanceCriteria).toContain("Contact form must deliver enquiries to business email");
    expect(finalReconciled.brief.acceptanceCriteria).toContain("within 3 seconds on standard broadband");
    expect(finalReconciled.brief.acceptanceCriteria).toContain("managing director");
    const accReqFinal = finalReconciled.requirements.find((r) => r.id === "missing-acceptance");
    expect(accReqFinal?.evidenceQuote).toContain("All six pages must work correctly");
    expect(accReqFinal?.description).not.toMatch(/\bsix pages\b/i);

    // Functional Requirements NOT "To be confirmed" and includes contact enquiry form
    expect(finalReconciled.brief.functionalRequirements.length).toBeGreaterThan(0);
    expect(finalReconciled.brief.functionalRequirements.join(" ")).toMatch(/contact enquiry form/i);
    expect(finalReconciled.brief.timeline).toContain("January 25, 2027");
    expect(finalReconciled.brief.timeline).toContain("five days reserved for final testing");
    expect(finalReconciled.brief.responsibilities).toContain("30-day post-launch support");

    // Deliverables consolidated (overlapping visual designs -> 1, accessibility kept separate, contact enquiry form separate)
    const delivTitles = resolvedSession.deliverables.map((d) => d.title);
    expect(delivTitles.some((t) => /Accessible and intuitive user interface/i.test(t))).toBe(true);
    expect(delivTitles.some((t) => /Contact enquiry form/i.test(t))).toBe(true);
    const pureVisualDelivs = delivTitles.filter((t) =>
      /\b(?:Minimalist corporate visual|Clean corporate layout|Corporate professional appearance)\b/i.test(t)
    );
    expect(pureVisualDelivs).toHaveLength(1);

    // Cross-surface parity: Copy All Output, ExportDocument, Markdown, PDF, Excel
    const finalCopy = formatCompleteAnalysisForCopy({
      result: resolvedSession.originalResult,
      brief: resolvedSession.briefState.draft,
      editedBriefFields: [],
      deliverables: resolvedSession.deliverables,
      questions: [],
    });
    expect(finalCopy).toContain("100 / 100");
    expect(finalCopy).toContain("four approved pages");
    expect(finalCopy).not.toMatch(/Acceptance Criteria[\s\S]*\bsix pages\b/i);
    expect(finalCopy).toContain("Contact enquiry form with business email delivery");
    expect(finalCopy).not.toContain("[Edited by user]");

    const finalDoc = buildExportDocument({
      projectTitle: stage1.projectTitle,
      projectSummary: resolvedSession.originalResult.projectSummary,
      originalRequest: initialReqText,
      messages: resolvedSession.originalResult.messages,
      requirements: resolvedSession.originalResult.requirements,
      brief: resolvedSession.briefState.draft,
      editedBriefFields: [],
      deliverables: resolvedSession.deliverables,
      questions: [],
      contradictions: resolvedSession.originalResult.contradictions ?? [],
      approvedClarifications: [],
      isSavedProject: true,
      scopeRevision: 8,
    });
    expect(finalDoc.readiness.score).toBe(100);
    expect(finalDoc.acceptanceCriteria).toContain("four approved pages");
    expect(finalDoc.acceptanceCriteria).not.toMatch(/\bsix pages\b/i);
    expect(finalDoc.functionalRequirements.join(" ")).toMatch(/contact enquiry form/i);
    expect(finalDoc.deliverables.some((d) => /Accessible and intuitive/i.test(d.title))).toBe(true);

    const finalMd = buildProjectMarkdown(finalDoc);
    expect(finalMd).toContain("four approved pages");
    expect(finalMd).toContain("Contact enquiry form with business email delivery");

    const finalPdf = await generateProjectPdfBuffer(finalDoc);
    expect(finalPdf.byteLength).toBeGreaterThan(1000);
    expect(Buffer.from(finalPdf.slice(0, 5)).toString("utf8")).toBe("%PDF-");

    const finalXlsx = await buildClarificationWorkbook({
      projectTitle: stage1.projectTitle,
      projectSummary: resolvedSession.originalResult.projectSummary,
      originalRequest: initialReqText,
      summaryCounts: resolvedSession.originalResult.summaryCounts,
      requirements: resolvedSession.originalResult.requirements,
      brief: resolvedSession.briefState.draft,
      editedBriefFields: [],
      deliverables: resolvedSession.deliverables,
      questions: [],
      contradictions: resolvedSession.originalResult.contradictions ?? [],
      approvedClarifications: [],
    });
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(finalXlsx as unknown as Parameters<typeof wb.xlsx.load>[0]);
    const wsOverview = wb.getWorksheet("Project Overview")!;
    let excelAcc = "";
    let excelFunc = "";
    let excelScore = "";
    wsOverview.eachRow((row) => {
      if (row.getCell(1).value === "Project Readiness Score") {
        excelScore = String(row.getCell(2).value ?? "");
      }
      if (row.getCell(1).value === "Acceptance Criteria") {
        excelAcc = String(row.getCell(2).value ?? "");
      }
      if (row.getCell(1).value === "Functional Requirements") {
        excelFunc = String(row.getCell(2).value ?? "");
      }
    });
    expect(excelScore).toContain("100 / 100");
    expect(excelAcc).toContain("four approved pages");
    expect(excelAcc).not.toMatch(/\bsix pages\b/i);
    expect(excelFunc).toMatch(/contact enquiry form/i);
  }, 30_000);

  it("never flags approved/reconciled brief fields as manually edited while preserving true human brief edits", () => {
    const originalBrief = {
      projectOverview: "Old overview. 10 item(s) still require client clarification.",
      objective: "To be confirmed",
      confirmedScope: ["Website for a consulting company"],
      functionalRequirements: ["To be confirmed"],
      designRequirements: ['The client prefers "modern and clean website".'],
      constraintsAndExclusions: ["To be confirmed"],
      timeline: "The client indicated \"done quickly\". The exact launch date is to be confirmed.",
      responsibilities: "To be confirmed",
      contentOwnership: "To be confirmed",
      acceptanceCriteria: "To be confirmed",
      openDecisions: ["[MISSING] Acceptance criteria"],
    };

    const draftAfterApprovalsAndConflict = {
      projectOverview:
        "Business Website Redesign - Final QA — Confirmed scope (11): Website for a consulting company.",
      objective:
        "Our primary goal is to generate qualified consulting enquiries, establish credibility and showcase our services to potential business clients.",
      confirmedScope: ["The website must include exactly four pages: Home, Services, About Us and Contact Us."],
      functionalRequirements: ["Contact enquiry form with business email delivery"],
      designRequirements: ["Minimalist corporate visual style"],
      constraintsAndExclusions: ["Exclude online payments / checkout", "Exclude user accounts & login"],
      timeline:
        "First design draft ready by January 5, 2027, with five days reserved for final testing and approval. We need the website live by January 25, 2027.",
      responsibilities:
        "Client owns domain. Development team configures hosting, DNS, SSL, and production deployment. Internal IT team manages ongoing maintenance after a 30-day post-launch support period.",
      contentOwnership:
        "Client marketing team provides company logo, brand guidelines, copy by December 28, 2026.",
      acceptanceCriteria:
        "All six pages must work correctly on desktop, tablet and mobile. Contact form must deliver enquiries to business email.",
      openDecisions: ["None"],
    };

    const approvedBriefValues = new Map<
      keyof typeof originalBrief,
      unknown[]
    >([
      ["objective", [draftAfterApprovalsAndConflict.objective]],
      ["timeline", [draftAfterApprovalsAndConflict.timeline]],
      ["responsibilities", [draftAfterApprovalsAndConflict.responsibilities]],
      ["contentOwnership", [draftAfterApprovalsAndConflict.contentOwnership]],
      ["acceptanceCriteria", [draftAfterApprovalsAndConflict.acceptanceCriteria]],
      ["designRequirements", [draftAfterApprovalsAndConflict.designRequirements]],
    ]);

    const reqs = [
      {
        id: "req-7",
        category: "scope" as const,
        title: "Four-page website: Home, Services, About Us and Contact Us",
        description:
          "The website must include exactly four pages: Home, Services, About Us and Contact Us. Remove Case Studies and Our Team pages. Retain the contact enquiry form with business email delivery.",
        status: "confirmed" as const,
        evidenceQuote: "The website must include exactly four pages.",
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "verified" as const,
        explanation: "Resolved 4-page scope.",
        provenanceType: "human_edit" as const,
      },
      {
        id: "missing-acceptance",
        category: "acceptance_criteria" as const,
        title: "Acceptance criteria and definition of done",
        description: draftAfterApprovalsAndConflict.acceptanceCriteria,
        status: "confirmed" as const,
        evidenceQuote: "All six pages must work correctly on desktop, tablet and mobile.",
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "verified" as const,
        explanation: "Approved acceptance criteria.",
        provenanceType: "clarification_answer" as const,
      },
    ];

    const resolvedContradictions = [
      {
        id: "c-pages",
        dedupeKey: "c-pages",
        affectedSourceRequirementId: "req-7",
        category: "project_scope" as const,
        subtype: "numerical_constraint" as const,
        title: "Conflicting pages count requirement",
        explanation: "4 vs 6 pages",
        impactSummary: "Page count",
        severity: "high" as const,
        severityReason: "Scope",
        suggestedQuestion: "4 or 6?",
        detectionMethod: "rule" as const,
        resolutionStatus: "resolved" as const,
        resolutionAction: "manual_clarified" as const,
        resolutionExplanation: "Use 4 pages.",
        resolutionValue: {
          finalRequirementText:
            "The website must include exactly four pages: Home, Services, About Us and Contact Us.",
        },
        resolvedAt: "2026-12-17T19:00:14Z",
        evidence: [],
      },
    ];

    const autoBaseline = reconcileProjectState({
      projectTitle: "Business Website Redesign - Final QA",
      requirements: reqs,
      brief: originalBrief,
      editedBriefFields: [],
      questions: [],
      contradictions: resolvedContradictions,
    });

    const detectedWithoutUserEdit = computeManualEditedBriefFields({
      projectTitle: "Business Website Redesign - Final QA",
      originalBrief,
      draftBrief: draftAfterApprovalsAndConflict,
      autoSyncedBrief: autoBaseline.brief,
      approvedBriefValues,
      requirements: reqs,
      contradictions: resolvedContradictions,
    });
    expect(detectedWithoutUserEdit).toEqual([]);

    const syncedAfterReload = reconcileProjectState({
      projectTitle: "Business Website Redesign - Final QA",
      requirements: reqs,
      brief: draftAfterApprovalsAndConflict,
      editedBriefFields: detectedWithoutUserEdit,
      questions: [],
      contradictions: resolvedContradictions,
    });
    expect(syncedAfterReload.brief.acceptanceCriteria).toContain("four approved pages");
    expect(syncedAfterReload.brief.acceptanceCriteria).not.toMatch(/\bsix pages\b/i);

    const detectedWithRealUserEdit = computeManualEditedBriefFields({
      projectTitle: "Business Website Redesign - Final QA",
      originalBrief,
      draftBrief: {
        ...draftAfterApprovalsAndConflict,
        contentOwnership: "Custom hand-typed ownership rule by engineer.",
      },
      autoSyncedBrief: autoBaseline.brief,
      approvedBriefValues,
      requirements: reqs,
      contradictions: resolvedContradictions,
    });
    expect(detectedWithRealUserEdit).toEqual(["contentOwnership"]);

    const consolidated = normalizeAndConsolidateDeliverables(
      [
        { id: "d1", requirementId: "r1", title: "Minimalist corporate visual design system", isCompleted: false, source: "ai", isEdited: false },
        { id: "d2", requirementId: "r2", title: "Clean corporate layout", isCompleted: false, source: "ai", isEdited: false },
        { id: "d3", requirementId: "r3", title: "Accessible and intuitive user interface", isCompleted: false, source: "ai", isEdited: false },
        { id: "d4", requirementId: "r4", title: "Corporate professional appearance", isCompleted: false, source: "ai", isEdited: false },
      ],
      [
        { id: "r1", category: "design", title: "Minimalist", description: "Visual", status: "confirmed", evidenceQuote: null, evidenceStart: null, evidenceEnd: null, verificationStatus: "verified", explanation: "" },
        { id: "r2", category: "design", title: "Clean", description: "Visual", status: "confirmed", evidenceQuote: null, evidenceStart: null, evidenceEnd: null, verificationStatus: "verified", explanation: "" },
        { id: "r3", category: "constraints", title: "Accessible", description: "Keyboard & 2-click", status: "confirmed", evidenceQuote: null, evidenceStart: null, evidenceEnd: null, verificationStatus: "verified", explanation: "" },
        { id: "r4", category: "design", title: "Corporate", description: "Visual", status: "confirmed", evidenceQuote: null, evidenceStart: null, evidenceEnd: null, verificationStatus: "verified", explanation: "" },
      ]
    );
    expect(consolidated).toHaveLength(2);
    expect(consolidated.some((d) => /Accessible and intuitive/i.test(d.title))).toBe(true);

    // 1 & 2: Empty functionalRequirements array (from conflict/placeholder cleanup) must not trigger
    // false manual-edit tagging and must reconcile confirmed functional items in Copy All Output
    const emptyFuncDraft = {
      ...draftAfterApprovalsAndConflict,
      functionalRequirements: [],
    };
    expect(
      computeManualEditedBriefFields({
        projectTitle: "Business Website Redesign - Final QA",
        originalBrief,
        draftBrief: emptyFuncDraft,
        autoSyncedBrief: autoBaseline.brief,
        approvedBriefValues,
        requirements: reqs,
        contradictions: resolvedContradictions,
      })
    ).toEqual([]);

    const copyWithEmptyFuncDraft = formatCompleteAnalysisForCopy({
      result: {
        projectTitle: "Business Website Redesign - Final QA",
        projectSummary: "Summary.",
        originalRequest: "Build a website for our consulting company.",
        requirements: reqs,
        brief: emptyFuncDraft,
        deliverables: [],
        clarificationQuestions: [],
        analysisWarnings: [],
        contradictions: resolvedContradictions,
        summaryCounts: { confirmed: 2, unclear: 0, missing: 0, total: 2 },
      },
      brief: emptyFuncDraft,
      editedBriefFields: ["functionalRequirements"],
      deliverables: [],
      questions: [],
    });
    expect(copyWithEmptyFuncDraft).toContain("Contact enquiry form with business email delivery");
    expect(copyWithEmptyFuncDraft).not.toContain("Functional Requirements:\n- To be confirmed");
    expect(copyWithEmptyFuncDraft).not.toContain("Functional Requirements [Edited by user]");

    // 3: Preserve inclusive "within 3 seconds" boundary semantics (never rewrite to "under 3 seconds")
    const reqsWithUnder = [
      ...reqs.slice(0, 1),
      {
        ...reqs[1]!,
        description:
          "Cross-device responsiveness, contact enquiry form delivery, and under 3-second load time on standard broadband.",
        evidenceQuote:
          "All six pages must work correctly on desktop, tablet and mobile, and pages should load within 3 seconds on a standard broadband connection.",
      },
    ];
    const syncedPerf = reconcileProjectState({
      projectTitle: "Business Website Redesign - Final QA",
      requirements: reqsWithUnder,
      brief: {
        ...draftAfterApprovalsAndConflict,
        acceptanceCriteria:
          "All six pages must work cleanly and load under 3 seconds on standard broadband.",
      },
      editedBriefFields: [],
      questions: [],
      contradictions: resolvedContradictions,
    });
    expect(syncedPerf.brief.acceptanceCriteria).toContain("within 3 seconds");
    expect(syncedPerf.brief.acceptanceCriteria).not.toMatch(/\bunder\s+3\s+seconds\b/i);
    expect(syncedPerf.requirements[1]!.description).toContain("within 3 seconds");
    expect(syncedPerf.requirements[1]!.description).not.toMatch(/\bunder\s+3[\s-]second/i);
  });
});

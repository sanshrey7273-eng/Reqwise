import { describe, expect, it } from "vitest";
import { runAnalysisPipeline } from "@/lib/ai/analyze";
import { detectRequirementContradictions } from "@/lib/verification/contradiction-detector";
import {
  extractBudgetClaims,
  extractDeadlineClaims,
  extractNumericCountClaims,
} from "@/lib/verification/contradiction-normalizers";
import type { ClientMessageItem, RawModelAnalysisOutput, Requirement } from "@/types/analysis";
import type { RawModelContradictionCandidate } from "@/types/contradiction";

const MSG_1_ID = "11111111-1111-4111-8111-111111111111";
const MSG_2_ID = "22222222-2222-4222-8222-222222222222";
const MSG_3_ID = "33333333-3333-4333-8333-333333333333";
const ANSWER_ID = "44444444-4444-4444-8444-444444444444";

describe("Phase 13.2 Hybrid Contradiction Detection Engine", () => {
  it("normalizes Indian currency formats, dates, and numeric counts accurately", () => {
    const b1 = extractBudgetClaims({
      text: "The fixed budget is ₹50,000",
      start: 0,
      end: 27,
    });
    const b2 = extractBudgetClaims({
      text: "Budget cap is 1.5 lakh INR",
      start: 0,
      end: 26,
    });
    const b3 = extractBudgetClaims({
      text: "Budget is INR 50000",
      start: 0,
      end: 19,
    });
    expect(b1[0]).toMatchObject({ currency: "INR", amount: 50000, bound: "fixed" });
    expect(b2[0]).toMatchObject({ currency: "INR", amount: 150000, bound: "max" });
    expect(b3[0]).toMatchObject({ currency: "INR", amount: 50000, bound: "fixed" });

    const d1 = extractDeadlineClaims({
      text: "Deliver the website by 20 December",
      start: 0,
      end: 34,
    });
    const d2 = extractDeadlineClaims({
      text: "The launch date is 15 December 2026",
      start: 0,
      end: 35,
    });
    expect(d1[0]).toMatchObject({ isoDate: "12-20", hasYear: false });
    expect(d2[0]).toMatchObject({ isoDate: "2026-12-15", hasYear: true });

    const n1 = extractNumericCountClaims({
      text: "The website must contain exactly five pages",
      start: 0,
      end: 43,
    });
    const n2 = extractNumericCountClaims({
      text: "Support at least five pages and 10 products",
      start: 0,
      end: 43,
    });
    expect(n1[0]).toMatchObject({ unit: "pages", value: 5, bound: "exact" });
    expect(n2).toHaveLength(2);
    expect(n2[0]).toMatchObject({ unit: "pages", value: 5, bound: "min" });
    expect(n2[1]).toMatchObject({ unit: "products", value: 10, bound: "exact" });
  });

  it("detects all 9 required contradiction categories with exact UTF-16 offsets", () => {
    const messages: ClientMessageItem[] = [
      {
        id: MSG_1_ID,
        sequenceNumber: 1,
        label: "Original Request",
        sourceType: "original_request",
        body: [
          "🚀 Build an e-commerce store with customer login, Stripe payments and exactly five pages.",
          "The fixed budget is ₹50,000.",
          "The launch date is 20 December 2026.",
          "The application must be Android only.",
          "Use an exclusively dark theme.",
          "We will provide all product content.",
          "The website must use WordPress.",
        ].join(" "),
      },
      {
        id: MSG_2_ID,
        sequenceNumber: 2,
        label: "Follow-up Email",
        sourceType: "follow_up_email",
        body: [
          "Do not include online payment functionality.",
          "Customers should not have accounts.",
          "The website must have exactly eight pages.",
          "The maximum budget is ₹30,000.",
          "The launch date must be 15 December 2026.",
          "The application must support iOS.",
          "Only a light theme is acceptable.",
          "The developer must create all product content.",
          "WordPress must not be used.",
        ].join(" "),
      },
    ];

    const report = detectRequirementContradictions({
      messages,
      requirements: [],
    });

    const subtypes = new Set(report.contradictions.map((c) => c.subtype));
    expect(subtypes.has("deadline")).toBe(true);
    expect(subtypes.has("budget")).toBe(true);
    expect(subtypes.has("numerical_constraint")).toBe(true);
    expect(subtypes.has("platform")).toBe(true);
    expect(subtypes.has("design")).toBe(true);
    expect(subtypes.has("ownership")).toBe(true);
    expect(subtypes.has("technical_constraint")).toBe(true);
    expect(subtypes.has("inclusion_exclusion")).toBe(true);
    expect(subtypes.has("feature")).toBe(true);

    // Every UTF-16 offset must slice verbatim from its declared message despite leading 🚀 emoji
    const msgMap = new Map(messages.map((m) => [m.id, m.body]));
    for (const conflict of report.contradictions) {
      expect(conflict.evidence.length).toBeGreaterThanOrEqual(2);
      expect(conflict.suggestedQuestion.length).toBeGreaterThan(10);
      expect(conflict.severityReason.length).toBeGreaterThan(10);
      for (const ev of conflict.evidence) {
        expect(ev.sourceType).toBe("client_message");
        const body = msgMap.get(ev.messageId!)!;
        expect(body.slice(ev.evidenceStart!, ev.evidenceEnd!)).toBe(ev.evidenceQuote);
      }
    }
  });

  it("detects conflicts within a single message and across approved clarification answers", () => {
    const singleMsg: ClientMessageItem[] = [
      {
        id: MSG_1_ID,
        sequenceNumber: 1,
        label: "Original Request",
        sourceType: "original_request",
        body: "Customer login is mandatory, but customers should not have accounts.",
      },
    ];

    const intra = detectRequirementContradictions({
      messages: singleMsg,
      requirements: [],
    });
    expect(intra.contradictions.length).toBeGreaterThanOrEqual(1);
    expect(intra.contradictions[0]?.subtype).toBe("feature");

    const approvedReqs: Requirement[] = [
      {
        id: "req-approved-budget",
        category: "budget",
        title: "Fixed ₹50,000 budget",
        description: "Client confirmed fixed budget in clarification.",
        status: "confirmed",
        evidenceQuote: "Our fixed budget is ₹50,000",
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "verified",
        explanation: "Approved from Q&A.",
        provenanceType: "clarification_answer",
        sourceAnswerId: ANSWER_ID,
      },
    ];
    const followUp: ClientMessageItem[] = [
      {
        id: MSG_1_ID,
        sequenceNumber: 1,
        label: "Original Request",
        sourceType: "original_request",
        body: "Build a booking website.",
      },
      {
        id: MSG_3_ID,
        sequenceNumber: 2,
        label: "Follow-up #2",
        sourceType: "follow_up_email",
        body: "Our maximum budget is ₹30,000.",
      },
    ];

    const crossAnswer = detectRequirementContradictions({
      messages: followUp,
      requirements: approvedReqs,
    });
    expect(crossAnswer.contradictions.some((c) => c.subtype === "budget")).toBe(true);
    expect(
      crossAnswer.contradictions
        .find((c) => c.subtype === "budget")
        ?.evidence.some((e) => e.sourceType === "clarification_answer" && e.answerId === ANSWER_ID)
    ).toBe(true);
  });

  it("prevents false positives on compatible additions, ranges, roles, milestones, units, and equivalent currencies", () => {
    const messages: ClientMessageItem[] = [
      {
        id: MSG_1_ID,
        sequenceNumber: 1,
        label: "Original Request",
        sourceType: "original_request",
        body: [
          "Build a product catalog with at least five pages.",
          "Deliver the homepage by 15 December.",
          "Customers can browse without login.",
          "Budget is ₹50,000 and support 10 products.",
        ].join(" "),
      },
      {
        id: MSG_2_ID,
        sequenceNumber: 2,
        label: "Follow-up Email",
        sourceType: "follow_up_email",
        body: [
          "Also add a search filter.",
          "Build seven pages.",
          "Deliver the complete website by 20 December.",
          "Administrators must log in.",
          "Budget is INR 50000.",
        ].join(" "),
      },
    ];

    const clean = detectRequirementContradictions({
      messages,
      requirements: [],
    });
    expect(clean.contradictions).toHaveLength(0);
  });

  it("validates Gemini semantic candidates, rejects fabricated AI quotes, and marks partial status cleanly", async () => {
    const providerMock = async (): Promise<{ raw: RawModelAnalysisOutput }> => ({
      raw: {
        suggestedTitle: "Custom Portal",
        projectTypeContext: "web_app",
        requirements: [
          {
            id: "req-portal",
            category: "scope",
            title: "Custom portal",
            description: "Build a custom portal",
            status: "confirmed",
            evidenceQuote: "Build a custom portal",
            explanation: "Explicitly stated.",
          },
        ],
        deliverables: [
          { id: "del-1", requirementId: "req-portal", title: "Custom portal build" },
        ],
        clarificationQuestions: [],
        contradictionCandidates: [
          {
            id: "ai-real",
            category: "deliverables",
            subtype: "other",
            title: "Conflicting onboarding flow",
            explanation: "Self-serve onboarding clashes with concierge setup.",
            severity: "medium",
            suggestedQuestion: "Should users onboard themselves or via staff setup?",
            sourceA: { messageId: "msg-1", evidenceQuote: "Build a custom portal" },
            sourceB: { messageId: "msg-1", evidenceQuote: "Build a custom portal" }, // same-span invalid!
          },
          {
            id: "ai-fake",
            category: "timeline",
            subtype: "deadline",
            title: "Hallucinated conflict",
            explanation: "Fake quotes must be discarded.",
            severity: "high",
            sourceA: { messageId: "msg-1", evidenceQuote: "Nonexistent sentence A" },
            sourceB: { messageId: "msg-1", evidenceQuote: "Nonexistent sentence B" },
          },
        ],
      },
    });

    const partialResult = await runAnalysisPipeline("Build a custom portal with ₹50,000 budget and later cap of ₹30,000.", {
      semanticConflictDetectionFailed: true,
      provider: providerMock,
    });

    expect(partialResult.conflictDetectionStatus).toBe("partial");
    expect(partialResult.contradictions?.some((c) => c.subtype === "budget")).toBe(true);
    expect(
      partialResult.analysisWarnings.some((w) => w.toLowerCase().includes("partial conflict analysis"))
    ).toBe(true);
    expect(
      partialResult.contradictions?.some((c) => c.title === "Hallucinated conflict")
    ).toBe(false);
  });

  it("merges cross-category AI semantic duplicates into rule conflicts, handles repeated statements, and preserves resolved/dismissed history", () => {
    const messages: ClientMessageItem[] = [
      {
        id: MSG_1_ID,
        sequenceNumber: 1,
        label: "Original Request",
        sourceType: "original_request",
        body: "Build an e-commerce website for my clothing brand with customer login, Stripe payments and exactly five pages. The fixed budget is ₹50,000. The launch date is 20 December 2026.",
      },
      {
        id: MSG_2_ID,
        sequenceNumber: 2,
        label: "Client Email #2",
        sourceType: "follow_up_email",
        body: "Do not include online payment functionality. The website must have exactly eight pages. The maximum budget is ₹30,000. The launch date must be 15 December 2026.",
      },
    ];

    // Simulate Gemini emitting differently categorized semantic duplicates with trailing periods
    const aiDuplicates: RawModelContradictionCandidate[] = [
      {
        id: "ai-dup-pay",
        category: "functional_requirements",
        subtype: "inclusion_exclusion",
        title: "Stripe Payments Included vs Excluded",
        explanation: "Message 1 requests Stripe payments while Message 2 excludes payments.",
        severity: "high",
        sourceA: { messageId: MSG_1_ID, evidenceQuote: "Stripe payments" },
        sourceB: {
          messageId: MSG_2_ID,
          evidenceQuote: "Do not include online payment functionality.",
        },
      },
      {
        id: "ai-dup-pages",
        category: "deliverables",
        subtype: "numerical_constraint",
        title: "Conflicting Page Counts",
        explanation: "5 pages vs 8 pages.",
        severity: "high",
        sourceA: { messageId: MSG_1_ID, evidenceQuote: "exactly five pages." },
        sourceB: {
          messageId: MSG_2_ID,
          evidenceQuote: "The website must have exactly eight pages.",
        },
      },
    ];

    const s1 = detectRequirementContradictions({
      messages,
      requirements: [],
      rawCandidates: aiDuplicates,
    });

    // Exactly 4 independent genuine conflicts (Deadline, Budget, Pages, Payments), zero duplicates
    expect(s1.contradictions).toHaveLength(4);
    const paymentsConflict = s1.contradictions.find(
      (c) => c.subtype === "inclusion_exclusion"
    );
    expect(paymentsConflict?.detectionMethod).toBe("hybrid");
    // Supporting AI phrase ("Stripe payments") is preserved alongside rule evidence
    expect(paymentsConflict?.evidence.some((e) => e.role === "supporting")).toBe(
      true
    );

    // Repeated statements in Msg #3 plus resolved Budget (Accept Updated ₹30,000) + Dismissed Pages
    const budgetItem = s1.contradictions.find((c) => c.subtype === "budget")!;
    const pagesItem = s1.contradictions.find(
      (c) => c.subtype === "numerical_constraint"
    )!;
    const existingHistory = [
      {
        ...budgetItem,
        resolutionStatus: "resolved" as const,
        resolutionAction: "accept_later" as const,
      },
      {
        ...pagesItem,
        resolutionStatus: "dismissed" as const,
        resolutionAction: "dismiss_false_positive" as const,
      },
    ];

    const messagesWithFollowUp3: ClientMessageItem[] = [
      ...messages,
      {
        id: MSG_3_ID,
        sequenceNumber: 3,
        label: "Schedule Change #3",
        sourceType: "follow_up_email",
        body: "Again, do not include online payment functionality. Actually push the launch date to 30 January 2027 and keep the budget at ₹60,000 fixed.",
      },
    ];

    const s4 = detectRequirementContradictions({
      messages: messagesWithFollowUp3,
      requirements: [],
      rawCandidates: [
        ...aiDuplicates,
        {
          id: "ai-budget-dup",
          category: "budget",
          subtype: "budget",
          title: "Revised Budget Conflict",
          explanation: "Budget changed to ₹60,000.",
          severity: "high",
          sourceA: { messageId: MSG_2_ID, evidenceQuote: "The maximum budget is ₹30,000." },
          sourceB: {
            messageId: MSG_3_ID,
            evidenceQuote: "keep the budget at ₹60,000 fixed.",
          },
        },
      ],
      existingContradictions: existingHistory,
    });

    // Budget must NOT resurrect rejected ₹50,000 vs ₹60,000 and must merge AI+rule into ONE open ₹30,000 vs ₹60,000
    const openBudgets = s4.contradictions.filter((c) => c.subtype === "budget");
    expect(openBudgets).toHaveLength(1);
    expect(openBudgets[0]?.detectionMethod).toBe("hybrid");
    expect(openBudgets[0]?.evidence[0]?.evidenceQuote).toContain("30,000");

    // Dismissed pages must NOT be recreated even when AI uses a different title
    expect(s4.contradictions.some((c) => c.subtype === "numerical_constraint")).toBe(
      false
    );

    // Repeated payment exclusion does not spawn duplicate payment cards
    expect(
      s4.contradictions.filter((c) => c.subtype === "inclusion_exclusion")
    ).toHaveLength(1);

    // Deadlines chain sequentially (20Dec vs 15Dec, 15Dec vs 30Jan) instead of combinatorial pairs
    expect(s4.contradictions.filter((c) => c.subtype === "deadline")).toHaveLength(
      2
    );
  });
});

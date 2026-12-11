import { describe, expect, it } from "vitest";
import { runAnalysisPipeline } from "@/lib/ai/analyze";
import {
  detectExplicitExclusions,
  detectVagueQualifiers,
} from "@/lib/verification/ambiguity-detector";
import { validateAndVerifyRequirements } from "@/lib/verification/requirement-validator";
import { generateProjectBrief } from "@/lib/formatters/brief-generator";
import { generateDeliverablesChecklist } from "@/lib/formatters/checklist-generator";
import { prioritizeClarificationQuestions } from "@/lib/formatters/question-prioritizer";
import type { RawModelAnalysisOutput } from "@/types/analysis";

describe("ambiguity & exclusion detection", () => {
  it("detects common vague qualifiers while respecting concrete measurable context", () => {
    const vague = detectVagueQualifiers("Build a modern website ASAP.");
    expect(vague.map((v) => v.term)).toEqual(
      expect.arrayContaining(["modern", "ASAP"])
    );

    const concrete = detectVagueQualifiers(
      "API must respond fast within 200ms and launch by 15 May 2027."
    );
    expect(concrete).toHaveLength(0);
  });

  it("extracts explicit exclusions without false positives on phrases like 'no problem'", () => {
    const exclusions = detectExplicitExclusions(
      "Build a clothing site. No payment gateway. No problem if simple, without blog."
    );
    const subjects = exclusions.map((e) => e.excludedSubject.toLowerCase());
    expect(subjects).toContain("payment gateway");
    expect(subjects).toContain("blog");
    expect(subjects).not.toContain("problem");
  });
});

describe("requirement verification & formatters", () => {
  it("rejects fabricated quotes, downgrades vague & ungrounded claims, and prevents excluded deliverables", async () => {
    const request =
      "Build a modern website for my clothing business with login. No payment gateway. Need it ASAP.";

    const mockOutput: RawModelAnalysisOutput = {
      suggestedTitle: "Clothing Website",
      projectTypeContext: "ecommerce",
      requirements: [
        {
          id: "r1",
          category: "project_type",
          title: "Clothing business website",
          description: "A website for a clothing business.",
          status: "confirmed",
          evidenceQuote: "website for my clothing business",
          explanation: "Explicitly stated.",
        },
        {
          id: "r2",
          category: "features",
          title: "User login",
          description: "Support user login.",
          status: "confirmed",
          evidenceQuote: "with login",
          explanation: "Explicitly stated.",
        },
        {
          id: "r3",
          category: "design",
          title: "Modern design",
          description: "A modern visual look.",
          // Model mistakenly marks subjective "modern" as confirmed:
          status: "confirmed",
          evidenceQuote: "modern website",
          explanation: "Requested modern site.",
        },
        {
          id: "r4",
          category: "features",
          title: "Stripe billing",
          description: "Integrate Stripe checkout.",
          // Hallucinated quote + ungrounded tech + conflicts with exclusion:
          status: "confirmed",
          evidenceQuote: "Accept Stripe cards",
          explanation: "Needed for clothing store.",
        },
        {
          id: "r5",
          category: "features",
          title: "Payment gateway",
          description: "Process online payments.",
          status: "confirmed",
          evidenceQuote: "payment gateway",
          explanation: "Mentioned payment gateway.",
        },
        {
          id: "r6",
          category: "timeline",
          title: "ASAP delivery",
          description: "Client requested ASAP delivery.",
          status: "unclear",
          evidenceQuote: "Need it ASAP",
          explanation: "ASAP has no concrete date.",
        },
      ],
      deliverables: [
        { id: "d1", requirementId: "r1", title: "Clothing business website" },
        { id: "d2", requirementId: "r2", title: "Implement user login" },
        { id: "d3", requirementId: "r3", title: "Modern UI design" },
        { id: "d4", requirementId: "r4", title: "Stripe payment gateway" },
        { id: "d5", requirementId: "r5", title: "Payment gateway integration" },
      ],
      clarificationQuestions: [
        {
          id: "q1",
          requirementId: "r6",
          question: "What exact launch date do you mean by ASAP?",
          priority: "HIGH",
          reason: "Clarifies deadline.",
        },
        {
          id: "q2",
          requirementId: "r2",
          // Invalid: asking about an already confirmed requirement!
          question: "Do you want user login?",
          priority: "MEDIUM",
          reason: "Already confirmed.",
        },
      ],
    };

    const result = await runAnalysisPipeline(request, {
      projectTitle: "Clothing Website",
      provider: async () => ({ raw: mockOutput }),
    });

    // Fabricated r4 rejected; excluded r5 blocked/converted; r3 downgraded to unclear
    const r3 = result.requirements.find((r) => r.id === "r3");
    expect(r3?.status).toBe("unclear");
    expect(r3?.verificationStatus).toBe("flagged");

    expect(result.requirements.find((r) => r.id === "r4")).toBeUndefined();
    expect(
      result.analysisWarnings.some((w) => w.includes("Stripe billing"))
    ).toBe(true);

    // No payment gateway deliverable allowed!
    expect(
      result.deliverables.some((d) =>
        d.title.toLowerCase().includes("payment gateway")
      )
    ).toBe(false);
    // Unclear r3 must not become a confirmed deliverable
    expect(result.deliverables.some((d) => d.requirementId === "r3")).toBe(false);
    // Confirmed login & website deliverables present with isCompleted=false
    expect(result.deliverables.every((d) => d.isCompleted === false)).toBe(true);
    expect(result.deliverables.some((d) => d.requirementId === "r2")).toBe(true);

    // No duplicate missing deadline since ASAP unclear timeline exists
    const timelineReqs = result.requirements.filter(
      (r) => r.category === "timeline"
    );
    expect(timelineReqs).toHaveLength(1);
    expect(timelineReqs[0]?.status).toBe("unclear");

    // Missing pages, content ownership, responsibilities, acceptance criteria detected
    expect(
      result.requirements.some(
        (r) => r.status === "missing" && r.category === "pages"
      )
    ).toBe(true);
    expect(
      result.requirements.some(
        (r) => r.status === "missing" && r.category === "content_ownership"
      )
    ).toBe(true);

    // Unresolved brief fields default to "To be confirmed"
    expect(result.brief.timeline).toBe("To be confirmed");
    expect(result.brief.contentOwnership).toBe("To be confirmed");
    expect(result.brief.acceptanceCriteria).toBe("To be confirmed");

    // Questions must not reference confirmed r2
    expect(
      result.clarificationQuestions.some((q) => q.requirementId === "r2")
    ).toBe(false);
    expect(result.clarificationQuestions[0]?.priority).toBe("HIGH");
  });

  it("flags ungrounded specific tech even when quote matches original text", () => {
    const original = "Build a website for our bakery.";
    const validation = validateAndVerifyRequirements(original, "website", [
      {
        id: "r1",
        category: "features",
        title: "PostgreSQL and GraphQL backend",
        description: "Store bakery orders in PostgreSQL with GraphQL API.",
        status: "confirmed",
        evidenceQuote: "website for our bakery",
        explanation: "Assumed stack.",
      },
    ]);

    expect(validation.requirements[0]?.status).toBe("unclear");
    expect(validation.requirements[0]?.verificationStatus).toBe("flagged");
  });

  it("deduplicates similar clarification questions and excludes missing items from checklist", () => {
    const reqs = validateAndVerifyRequirements(
      "Build a REST API service.",
      "api_backend",
      [
        {
          id: "r1",
          category: "project_type",
          title: "REST API service",
          description: "Build a REST API service.",
          status: "confirmed",
          evidenceQuote: "REST API service",
          explanation: "Explicitly stated.",
        },
      ]
    ).requirements;

    // api_backend should not ask for web pages or marketing content ownership
    expect(reqs.some((r) => r.category === "pages")).toBe(false);
    expect(reqs.some((r) => r.category === "content_ownership")).toBe(false);

    const checklist = generateDeliverablesChecklist("Build a REST API service.", reqs);
    expect(checklist).toHaveLength(1);
    expect(checklist[0]?.requirementId).toBe("r1");

    const questions = prioritizeClarificationQuestions(reqs, [
      {
        id: "q1",
        requirementId: "missing-timeline",
        question: "What is the target launch date for the API?",
        priority: "HIGH",
        reason: "Needed for scheduling.",
      },
      {
        id: "q2",
        requirementId: "missing-timeline",
        question: "What is the target launch date for the API?",
        priority: "HIGH",
        reason: "Duplicate.",
      },
    ]);

    const timelineQuestions = questions.filter(
      (q) => q.requirementId === "missing-timeline"
    );
    expect(timelineQuestions).toHaveLength(1);

    const brief = generateProjectBrief("API Service", reqs);
    expect(brief.timeline).toBe("To be confirmed");
  });
});

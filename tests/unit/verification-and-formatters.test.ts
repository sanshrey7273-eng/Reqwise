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

    // Unresolved brief timeline preserves client urgency qualifier while staying "to be confirmed"
    expect(result.brief.timeline).toContain("ASAP");
    expect(result.brief.timeline.toLowerCase()).toContain("to be confirmed");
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

  it("handles coffee roastery e-commerce regression cleanly: preserves partial preferences and surfaces domain missing decisions", async () => {
    const request =
      "Build an online store for our specialty coffee roastery with a product catalog, roast filter, shopping cart, customer accounts, and Stripe checkout. Needs to feel sleek and launch next month.";

    const mockOutput: RawModelAnalysisOutput = {
      suggestedTitle: "Specialty Coffee Roastery Store",
      projectTypeContext: "ecommerce",
      requirements: [
        {
          id: "r1",
          category: "project_type",
          title: "Online specialty coffee store",
          description: "Build an e-commerce store for a specialty coffee roastery.",
          status: "confirmed",
          evidenceQuote: "online store for our specialty coffee roastery",
          explanation: "Explicit project domain.",
        },
        {
          id: "r2",
          category: "features",
          title: "Product catalog",
          description: "Display coffee products in a catalog.",
          status: "confirmed",
          evidenceQuote: "product catalog",
          explanation: "Explicitly listed feature.",
        },
        {
          id: "r3",
          category: "features",
          title: "Roast filter",
          description: "Filter catalog products by coffee roast.",
          status: "confirmed",
          evidenceQuote: "roast filter",
          explanation: "Explicitly listed feature.",
        },
        {
          id: "r4",
          category: "features",
          title: "Shopping cart",
          description: "Shopping cart workflow.",
          status: "confirmed",
          evidenceQuote: "shopping cart",
          explanation: "Explicitly listed feature.",
        },
        {
          id: "r5",
          category: "features",
          title: "Customer accounts",
          description: "Support customer account registration and login.",
          status: "confirmed",
          evidenceQuote: "customer accounts",
          explanation: "Explicitly listed feature.",
        },
        {
          id: "r6",
          category: "features",
          title: "Stripe checkout",
          description: "Integrate Stripe for checkout payments.",
          status: "confirmed",
          evidenceQuote: "Stripe checkout",
          explanation: "Explicitly requested payment integration.",
        },
        {
          id: "u1",
          category: "design",
          title: "Sleek aesthetic preference",
          description: "Store should feel sleek.",
          status: "unclear",
          evidenceQuote: "sleek",
          explanation: "Subjective visual term.",
        },
        {
          id: "u2",
          category: "timeline",
          title: "Launch next month",
          description: "Relative timeframe 'next month' without exact target date.",
          status: "unclear",
          evidenceQuote: "launch next month",
          explanation: "Relative date lacks calendar milestone.",
        },
      ],
      deliverables: [
        { id: "d1", requirementId: "r1", title: "Coffee roastery online storefront" },
        { id: "d2", requirementId: "r2", title: "Coffee product catalog" },
        { id: "d3", requirementId: "r3", title: "Roast level product filter" },
        { id: "d4", requirementId: "r4", title: "Shopping cart" },
        { id: "d5", requirementId: "r5", title: "Customer account login & profile" },
        { id: "d6", requirementId: "r6", title: "Stripe checkout integration" },
      ],
      clarificationQuestions: [],
    };

    const result = await runAnalysisPipeline(request, {
      provider: async () => ({ raw: mockOutput }),
    });

    // Concrete features remain confirmed (6 confirmed total)
    expect(result.summaryCounts.confirmed).toBe(6);

    // Partial design & relative timeline preserved without inventing dates
    expect(result.brief.designRequirements[0]).toContain("sleek");
    expect(result.brief.designRequirements[0]?.toLowerCase()).toContain(
      "to be confirmed"
    );
    expect(result.brief.timeline).toContain("launch next month");
    expect(result.brief.timeline.toLowerCase()).toContain("to be confirmed");
    expect(result.brief.timeline).not.toMatch(/202\d/);

    // No redundant missing timeline emitted
    const timelineReqs = result.requirements.filter(
      (r) => r.category === "timeline"
    );
    expect(timelineReqs).toHaveLength(1);

    // E-commerce context-aware missing checks surfaced cleanly
    const titles = result.requirements
      .filter((r) => r.status === "missing")
      .map((r) => r.title.toLowerCase());
    expect(titles.some((t) => t.includes("variations"))).toBe(true);
    expect(titles.some((t) => t.includes("shipping"))).toBe(true);
    expect(titles.some((t) => t.includes("inventory"))).toBe(true);

    // Optional inventory must NOT become a confirmed deliverable
    expect(
      result.deliverables.some((d) =>
        d.title.toLowerCase().includes("inventory")
      )
    ).toBe(false);

    // Client-friendly questions generated and prioritised
    expect(
      result.clarificationQuestions.some((q) =>
        q.question.toLowerCase().includes("shipping")
      )
    ).toBe(true);
    expect(
      result.clarificationQuestions.some((q) =>
        q.question.toLowerCase().includes("inventory")
      )
    ).toBe(true);
  });
});

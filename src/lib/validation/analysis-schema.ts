import { z } from "zod";

export const DEFAULT_MAX_REQUEST_CHARS = 8000;
export const MAX_PROJECT_TITLE_CHARS = 120;

export function getMaxRequestChars(): number {
  const raw = process.env.REQWISE_MAX_REQUEST_CHARS;
  if (!raw) return DEFAULT_MAX_REQUEST_CHARS;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 100 || parsed > 50000) {
    return DEFAULT_MAX_REQUEST_CHARS;
  }
  return parsed;
}

export const RequirementStatusSchema = z.enum([
  "confirmed",
  "unclear",
  "missing",
]);

export const VerificationStatusSchema = z.enum([
  "verified",
  "flagged",
  "rejected",
  "not_applicable",
]);

export const RequirementCategorySchema = z.enum([
  "objective",
  "project_type",
  "scope",
  "pages",
  "features",
  "design",
  "content_ownership",
  "timeline",
  "budget",
  "constraints",
  "responsibilities",
  "acceptance_criteria",
  "exclusions",
]);

export const ClarificationPrioritySchema = z.enum(["HIGH", "MEDIUM", "LOW"]);

export const ProjectTypeContextSchema = z.enum([
  "website",
  "web_app",
  "ecommerce",
  "portfolio",
  "mobile_app",
  "api_backend",
  "other",
]);

export function createAnalyzeRequestSchema(maxChars = getMaxRequestChars()) {
  return z.object({
    projectTitle: z
      .string()
      .max(
        MAX_PROJECT_TITLE_CHARS,
        `Project title must be at most ${MAX_PROJECT_TITLE_CHARS} characters.`
      )
      .optional(),
    request: z
      .string({ error: "Client request text is required." })
      .refine((value) => value.trim().length > 0, {
        message: "Client request cannot be empty.",
      })
      .refine((value) => value.length <= maxChars, {
        message: `Client request exceeds the ${maxChars} character limit.`,
      }),
  }).strict();
}

export const AnalyzeRequestSchema = createAnalyzeRequestSchema();

export const ModelRequirementSchema = z.object({
  id: z.string().min(1).max(64),
  category: RequirementCategorySchema,
  title: z.string().min(1).max(160),
  description: z.string().min(1).max(600),
  status: RequirementStatusSchema,
  evidenceQuote: z.string().max(600).nullable(),
  isExplicitExclusion: z.boolean().optional(),
  explanation: z.string().min(1).max(500),
});

export const ModelDeliverableSchema = z.object({
  id: z.string().min(1).max(64),
  requirementId: z.string().min(1).max(64),
  title: z.string().min(1).max(200),
});

export const ModelQuestionSchema = z.object({
  id: z.string().min(1).max(64),
  requirementId: z.string().min(1).max(64),
  question: z.string().min(1).max(320),
  priority: ClarificationPrioritySchema,
  reason: z.string().min(1).max(400),
});

export const ModelAnalysisOutputSchema = z.object({
  suggestedTitle: z.string().min(1).max(120),
  projectTypeContext: ProjectTypeContextSchema,
  requirements: z.array(ModelRequirementSchema).max(40),
  deliverables: z.array(ModelDeliverableSchema).max(30),
  clarificationQuestions: z.array(ModelQuestionSchema).max(25),
  modelWarnings: z.array(z.string().max(300)).max(10).optional(),
});

/**
 * Lightweight schema passed to Gemini's constrained JSON decoder (omits string/array
 * min/max length bounds that inflate Gemini's finite-state grammar). Full strict
 * bounds are enforced immediately afterward via ModelAnalysisOutputSchema.safeParse().
 */
export const GeminiWireSchema = z.object({
  suggestedTitle: z.string(),
  projectTypeContext: ProjectTypeContextSchema,
  requirements: z.array(
    z.object({
      id: z.string(),
      category: RequirementCategorySchema,
      title: z.string(),
      description: z.string(),
      status: RequirementStatusSchema,
      evidenceQuote: z.string().nullable(),
      isExplicitExclusion: z.boolean().optional(),
      explanation: z.string(),
    })
  ),
  deliverables: z.array(
    z.object({
      id: z.string(),
      requirementId: z.string(),
      title: z.string(),
    })
  ),
  clarificationQuestions: z.array(
    z.object({
      id: z.string(),
      requirementId: z.string(),
      question: z.string(),
      priority: ClarificationPrioritySchema,
      reason: z.string(),
    })
  ),
  modelWarnings: z.array(z.string()).optional(),
});

export const RequirementSchema = z
  .object({
    id: z.string().min(1).max(64),
    category: RequirementCategorySchema,
    title: z.string().min(1).max(160),
    description: z.string().min(1).max(600),
    status: RequirementStatusSchema,
    evidenceQuote: z.string().max(600).nullable(),
    evidenceStart: z.number().int().nonnegative().nullable(),
    evidenceEnd: z.number().int().nonnegative().nullable(),
    verificationStatus: VerificationStatusSchema,
    explanation: z.string().min(1).max(500),
    provenanceType: z
      .enum(["original_request", "clarification_answer", "human_edit"])
      .optional(),
    sourceAnswerId: z.string().uuid().nullable().optional(),
    approvedAt: z.string().nullable().optional(),
  })
  .superRefine((req, ctx) => {
    const provenance = req.provenanceType ?? "original_request";

    if (provenance === "clarification_answer") {
      if (req.status === "missing") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Answer-derived requirements cannot remain missing.",
        });
      }
      if (!req.sourceAnswerId || !req.evidenceQuote || !req.evidenceQuote.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Answer-derived requirements must include sourceAnswerId and supporting evidenceQuote.",
        });
      }
      if (req.evidenceStart !== null || req.evidenceEnd !== null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Answer-derived requirements must not invent character offsets into the original request.",
        });
      }
      return;
    }

    if (provenance === "human_edit") {
      if (req.status === "missing") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Human-edited non-original requirements cannot remain missing.",
        });
      }
      if (
        req.evidenceStart !== null ||
        req.evidenceEnd !== null ||
        (req.sourceAnswerId !== undefined && req.sourceAnswerId !== null)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Human-edited requirements must keep null request offsets and null sourceAnswerId.",
        });
      }
      return;
    }

    if (req.sourceAnswerId !== undefined && req.sourceAnswerId !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Original-request requirements cannot reference a clarification answer.",
      });
    }

    if (req.status === "missing") {
      if (
        req.evidenceQuote !== null ||
        req.evidenceStart !== null ||
        req.evidenceEnd !== null
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Missing requirements must have null evidence fields.",
        });
      }
      return;
    }

    if (
      req.evidenceQuote === null ||
      req.evidenceStart === null ||
      req.evidenceEnd === null
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Confirmed and unclear requirements must include verified evidence and offsets.",
      });
      return;
    }

    if (req.evidenceEnd <= req.evidenceStart) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "evidenceEnd must be strictly greater than evidenceStart.",
      });
    }
  });

export const ClarificationQuestionSchema = z.object({
  id: z.string().min(1).max(64),
  requirementId: z.string().min(1).max(64),
  question: z.string().min(1).max(320),
  priority: ClarificationPrioritySchema,
  reason: z.string().min(1).max(400),
});

export const DeliverableItemSchema = z.object({
  id: z.string().min(1).max(64),
  requirementId: z.string().min(1).max(64),
  title: z.string().min(1).max(200),
  isCompleted: z.boolean(),
});

export const ProjectBriefSchema = z.object({
  projectOverview: z.string().min(1).max(800),
  objective: z.string().min(1).max(500),
  confirmedScope: z.array(z.string().min(1).max(300)),
  functionalRequirements: z.array(z.string().min(1).max(300)),
  designRequirements: z.array(z.string().min(1).max(300)),
  constraintsAndExclusions: z.array(z.string().min(1).max(300)),
  timeline: z.string().min(1).max(300),
  responsibilities: z.string().min(1).max(400),
  contentOwnership: z.string().min(1).max(400),
  acceptanceCriteria: z.string().min(1).max(500),
  openDecisions: z.array(z.string().min(1).max(300)),
});

export const SummaryCountsSchema = z.object({
  confirmed: z.number().int().nonnegative(),
  unclear: z.number().int().nonnegative(),
  missing: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
});

export const AnalysisResultSchema = z
  .object({
    projectTitle: z.string().min(1).max(120),
    projectSummary: z.string().min(1).max(800),
    originalRequest: z.string().min(1),
    requirements: z.array(RequirementSchema),
    brief: ProjectBriefSchema,
    deliverables: z.array(DeliverableItemSchema),
    clarificationQuestions: z.array(ClarificationQuestionSchema),
    analysisWarnings: z.array(z.string().max(400)),
    summaryCounts: SummaryCountsSchema,
  })
  .superRefine((data, ctx) => {
    const reqIds = new Set<string>();
    let confirmed = 0;
    let unclear = 0;
    let missing = 0;

    for (const req of data.requirements) {
      if (reqIds.has(req.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate requirement ID: ${req.id}`,
        });
      }
      reqIds.add(req.id);

      if (req.status === "confirmed") confirmed += 1;
      else if (req.status === "unclear") unclear += 1;
      else missing += 1;

      if (
        req.evidenceStart !== null &&
        req.evidenceEnd !== null &&
        (req.evidenceEnd > data.originalRequest.length ||
          data.originalRequest.slice(req.evidenceStart, req.evidenceEnd) !==
            req.evidenceQuote)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Requirement ${req.id} offsets do not match originalRequest slice.`,
        });
      }
    }

    const delivIds = new Set<string>();
    for (const item of data.deliverables) {
      if (delivIds.has(item.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate deliverable ID: ${item.id}`,
        });
      }
      delivIds.add(item.id);
      if (!reqIds.has(item.requirementId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Deliverable ${item.id} references unknown requirement ${item.requirementId}.`,
        });
      }
    }

    const qIds = new Set<string>();
    for (const q of data.clarificationQuestions) {
      if (qIds.has(q.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate question ID: ${q.id}`,
        });
      }
      qIds.add(q.id);
      if (!reqIds.has(q.requirementId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Question ${q.id} references unknown requirement ${q.requirementId}.`,
        });
      }
    }

    if (
      data.summaryCounts.confirmed !== confirmed ||
      data.summaryCounts.unclear !== unclear ||
      data.summaryCounts.missing !== missing ||
      data.summaryCounts.total !== data.requirements.length
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "summaryCounts does not match validated requirements.",
      });
    }
  });

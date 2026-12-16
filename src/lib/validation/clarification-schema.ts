import { z } from "zod";
import {
  ClarificationPrioritySchema,
  RequirementStatusSchema,
} from "@/lib/validation/analysis-schema";
import { UuidSchema } from "@/lib/validation/project-schema";

export const RequirementProvenanceTypeSchema = z.enum([
  "original_request",
  "clarification_answer",
  "human_edit",
]);

export const ClarificationSessionStatusSchema = z.enum([
  "active",
  "submitted",
  "revoked",
  "expired",
]);

export const ClarificationAnswerStatusSchema = z.enum([
  "answered",
  "needs_discussion",
  "not_applicable",
]);

export const ProposalTargetTypeSchema = z.enum([
  "requirement",
  "brief_field",
  "deliverable",
]);

export const ProposalReviewStatusSchema = z.enum([
  "pending",
  "approved",
  "rejected",
]);

export const TokenHashSchema = z
  .string()
  .regex(/^[0-9a-f]{64}$/, "Token hash must be a lowercase 64-character SHA-256 hex digest.");

export const CreateClarificationSessionQuestionInputSchema = z.object({
  stableQuestionId: z.string().trim().min(1).max(80),
  targetSourceRequirementId: z.string().trim().min(1).max(64).nullable().optional(),
  questionText: z.string().trim().min(1).max(500),
  priority: ClarificationPrioritySchema,
  reason: z.string().max(500).optional(),
  isRequired: z.boolean().optional(),
});

export const CreateClarificationSessionInputSchema = z
  .object({
    projectId: UuidSchema,
    tokenHash: TokenHashSchema,
    expiresAt: z.string().datetime({ offset: true }),
    clientLabel: z.string().trim().min(1).max(120).nullable().optional(),
    questions: z
      .array(CreateClarificationSessionQuestionInputSchema)
      .min(1, "At least one clarification question is required.")
      .max(50),
  })
  .strict();

export const MAX_CLARIFICATION_ANSWER_CHARS = 2000;

export const ClarificationAnswerSubmissionItemSchema = z
  .object({
    sessionQuestionId: UuidSchema,
    answerStatus: ClarificationAnswerStatusSchema,
    answerText: z
      .string()
      .max(
        MAX_CLARIFICATION_ANSWER_CHARS,
        `Answer must be ${MAX_CLARIFICATION_ANSWER_CHARS} characters or fewer.`
      )
      .nullable()
      .optional(),
  })
  .superRefine((item, ctx) => {
    const trimmed = item.answerText?.trim() ?? "";
    if (item.answerStatus === "answered" && trimmed.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Answered questions must include non-empty answer text.",
        path: ["answerText"],
      });
    }
  });

export const SubmitClarificationAnswersInputSchema = z
  .object({
    tokenHash: TokenHashSchema,
    answers: z.array(ClarificationAnswerSubmissionItemSchema).min(1).max(50),
  })
  .strict();

export const ProposalEvidenceProvenanceSchema = z.object({
  provenanceType: RequirementProvenanceTypeSchema,
  sourceAnswerId: UuidSchema,
  sessionId: UuidSchema,
  sessionQuestionId: UuidSchema.optional(),
  stableQuestionId: z.string().trim().min(1).max(80).optional(),
  evidenceQuote: z.string().trim().min(1).max(1000).nullable().optional(),
});

export const RequirementChangeProposalInputSchema = z
  .object({
    sourceAnswerId: UuidSchema,
    targetType: ProposalTargetTypeSchema,
    targetIdentifier: z.string().trim().min(1).max(120),
    previousValue: z.record(z.string(), z.unknown()),
    proposedValue: z.record(z.string(), z.unknown()),
    proposedStatus: RequirementStatusSchema.nullable(),
    evidenceProvenance: ProposalEvidenceProvenanceSchema,
    explanation: z.string().trim().min(1).max(1000),
    baseScopeRevision: z.number().int().positive().optional(),
  })
  .superRefine((proposal, ctx) => {
    if (proposal.targetType === "requirement") {
      if (
        proposal.proposedStatus !== "confirmed" &&
        proposal.proposedStatus !== "unclear"
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Requirement change proposals must specify proposedStatus as confirmed or unclear.",
          path: ["proposedStatus"],
        });
      }
      if (proposal.evidenceProvenance.provenanceType !== "clarification_answer") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Requirement proposals must carry clarification_answer provenance.",
          path: ["evidenceProvenance", "provenanceType"],
        });
      }
      if (!proposal.evidenceProvenance.evidenceQuote) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Requirement proposals must include exact supporting evidenceQuote from the answer.",
          path: ["evidenceProvenance", "evidenceQuote"],
        });
      }
    } else if (proposal.proposedStatus !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Non-requirement proposals must have proposedStatus set to null.",
        path: ["proposedStatus"],
      });
    }
  });

export const ReviewProposalDecisionSchema = z.enum(["approved", "rejected"]);

export const SubmitPublicClarificationBodySchema = z
  .object({
    answers: z
      .array(ClarificationAnswerSubmissionItemSchema)
      .min(1, "At least one response is required.")
      .max(50, "Cannot submit more than 50 responses at once."),
  })
  .strict()
  .superRefine((body, ctx) => {
    const seen = new Set<string>();
    body.answers.forEach((ans, idx) => {
      if (seen.has(ans.sessionQuestionId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate response for question ${ans.sessionQuestionId}.`,
          path: ["answers", idx, "sessionQuestionId"],
        });
      }
      seen.add(ans.sessionQuestionId);
    });
  });

export const GenerateClarificationProposalsRequestSchema = z
  .object({
    regenerate: z.boolean().optional(),
  })
  .strict();

export const ReviewClarificationProposalsRequestSchema = z
  .object({
    proposalIds: z
      .array(UuidSchema)
      .min(1, "Select at least one proposal to review.")
      .max(50, "Cannot review more than 50 proposals in one batch."),
    decision: ReviewProposalDecisionSchema,
  })
  .strict()
  .superRefine((body, ctx) => {
    const seen = new Set<string>();
    body.proposalIds.forEach((id, idx) => {
      if (seen.has(id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate proposal identifier ${id}.`,
          path: ["proposalIds", idx],
        });
      }
      seen.add(id);
    });
  });

export const ALLOWED_CLARIFICATION_EXPIRY_DAYS = [1, 3, 7, 14, 30] as const;
export const DEFAULT_CLARIFICATION_EXPIRY_DAYS = 7 as const;

export const ClarificationExpiryDaysSchema = z
  .number()
  .int()
  .refine(
    (value): value is (typeof ALLOWED_CLARIFICATION_EXPIRY_DAYS)[number] =>
      (ALLOWED_CLARIFICATION_EXPIRY_DAYS as readonly number[]).includes(value),
    {
      message: "Expiration must be 1, 3, 7, 14, or 30 days.",
    }
  );

export const CreateProjectSessionQuestionPayloadSchema = z
  .object({
    stableQuestionId: z.string().trim().min(1).max(80),
    questionText: z
      .string()
      .trim()
      .min(1, "Selected question wording cannot be empty.")
      .max(500, "Question wording must be 500 characters or fewer."),
    isRequired: z.boolean().default(true),
  })
  .strict();

export const CreateProjectClarificationSessionRequestSchema = z
  .object({
    clientLabel: z
      .string()
      .trim()
      .min(1, "Client label cannot be blank when provided.")
      .max(120, "Client label must be 120 characters or fewer.")
      .nullable()
      .optional(),
    expiryDays: ClarificationExpiryDaysSchema.default(
      DEFAULT_CLARIFICATION_EXPIRY_DAYS
    ),
    questions: z
      .array(CreateProjectSessionQuestionPayloadSchema)
      .min(1, "Select at least one question to generate a client link.")
      .max(50, "A clarification session can contain at most 50 questions."),
  })
  .strict()
  .superRefine((payload, ctx) => {
    const seen = new Set<string>();
    payload.questions.forEach((item, index) => {
      if (seen.has(item.stableQuestionId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate question selection: ${item.stableQuestionId}.`,
          path: ["questions", index, "stableQuestionId"],
        });
      }
      seen.add(item.stableQuestionId);
    });
  });

export const RevokeClarificationSessionRequestSchema = z
  .object({
    action: z.literal("revoke"),
  })
  .strict();

export type ClarificationSessionStatusValue = z.infer<
  typeof ClarificationSessionStatusSchema
>;

export function computeEffectiveSessionStatus(
  storedStatus: ClarificationSessionStatusValue,
  expiresAtIso: string,
  nowMs: number = Date.now()
): ClarificationSessionStatusValue {
  if (storedStatus === "active") {
    const expiresMs = Date.parse(expiresAtIso);
    if (!Number.isFinite(expiresMs) || expiresMs <= nowMs) {
      return "expired";
    }
  }
  return storedStatus;
}

export interface RawClarificationSessionRow {
  id: string;
  project_id: string;
  status: ClarificationSessionStatusValue;
  client_label: string | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
  submitted_at: string | null;
  revoked_at: string | null;
}

export function toSafeClarificationSessionDto(
  row: RawClarificationSessionRow,
  questionCount: number,
  nowMs: number = Date.now()
) {
  return {
    id: row.id,
    projectId: row.project_id,
    clientLabel: row.client_label ?? null,
    status: computeEffectiveSessionStatus(row.status, row.expires_at, nowMs),
    questionCount,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    expiresAt: row.expires_at,
    submittedAt: row.submitted_at ?? null,
    revokedAt: row.revoked_at ?? null,
  };
}

export interface RawPublicSessionQuestionRow {
  id: string;
  question_text: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  is_required: boolean;
  sort_order: number;
}

/**
 * Strictly allowlists public questionnaire DTO fields so internal DB identifiers,
 * requirement IDs, original client request, brief drafts, and token hashes can never leak.
 */
export function toPublicClarificationQuestionnaireDto(input: {
  projectTitle: string;
  clientLabel: string | null;
  expiresAt: string;
  questions: RawPublicSessionQuestionRow[];
}) {
  const ordered = [...input.questions].sort(
    (a, b) => a.sort_order - b.sort_order
  );

  return {
    status: "active" as const,
    questionnaireReady: true as const,
    submissionReady: true as const,
    projectTitle: input.projectTitle,
    clientLabel: input.clientLabel ?? null,
    expiresAt: input.expiresAt,
    questions: ordered.map((q) => ({
      id: q.id,
      questionText: q.question_text,
      priority: q.priority,
      isRequired: Boolean(q.is_required),
      sortOrder: q.sort_order,
    })),
  };
}

export function validatePublicClarificationDraft(
  questions: Array<{ id: string; isRequired: boolean; sortOrder?: number }>,
  drafts: Record<
    string,
    { answerStatus: "answered" | "needs_discussion" | "not_applicable" | null; answerText: string }
  >
) {
  const errorsByQuestionId: Record<string, string> = {};
  const payloadAnswers: Array<{
    sessionQuestionId: string;
    answerStatus: "answered" | "needs_discussion" | "not_applicable";
    answerText: string | null;
  }> = [];

  const seenQuestionIds = new Set<string>();
  let formError: string | null = null;
  let requiredCount = 0;
  let addressedCount = 0;
  let addressedRequiredCount = 0;

  for (const question of questions) {
    if (seenQuestionIds.has(question.id)) {
      formError = "Duplicate clarification question identifiers detected.";
      break;
    }
    seenQuestionIds.add(question.id);

    if (question.isRequired) {
      requiredCount += 1;
    }

    const draft = drafts[question.id] ?? {
      answerStatus: null,
      answerText: "",
    };
    const status = draft.answerStatus;
    const rawText = draft.answerText ?? "";
    const trimmed = rawText.trim();

    if (rawText.length > MAX_CLARIFICATION_ANSWER_CHARS) {
      errorsByQuestionId[question.id] =
        `Response exceeds the ${MAX_CLARIFICATION_ANSWER_CHARS.toLocaleString("en-US")} character limit.`;
      continue;
    }

    if (status === null) {
      if (trimmed.length > 0) {
        errorsByQuestionId[question.id] =
          "Select an answer status (Answered, Needs Discussion, or Not Applicable) for this response.";
      } else if (question.isRequired) {
        errorsByQuestionId[question.id] =
          "This required question needs a selected status or response.";
      }
      continue;
    }

    if (status === "answered") {
      if (trimmed.length === 0) {
        errorsByQuestionId[question.id] =
          "Please provide a meaningful answer or switch status to Needs Discussion / Not Applicable.";
        continue;
      }

      const itemCheck = ClarificationAnswerSubmissionItemSchema.safeParse({
        sessionQuestionId: question.id,
        answerStatus: status,
        answerText: rawText,
      });
      if (!itemCheck.success) {
        errorsByQuestionId[question.id] =
          itemCheck.error.issues[0]?.message ?? "Invalid answer input.";
        continue;
      }

      addressedCount += 1;
      if (question.isRequired) addressedRequiredCount += 1;
      payloadAnswers.push({
        sessionQuestionId: question.id,
        answerStatus: status,
        answerText: rawText,
      });
      continue;
    }

    // "needs_discussion" or "not_applicable"
    const itemCheck = ClarificationAnswerSubmissionItemSchema.safeParse({
      sessionQuestionId: question.id,
      answerStatus: status,
      answerText: trimmed.length > 0 ? rawText : null,
    });
    if (!itemCheck.success) {
      errorsByQuestionId[question.id] =
        itemCheck.error.issues[0]?.message ?? "Invalid response input.";
      continue;
    }

    addressedCount += 1;
    if (question.isRequired) addressedRequiredCount += 1;
    payloadAnswers.push({
      sessionQuestionId: question.id,
      answerStatus: status,
      answerText: trimmed.length > 0 ? rawText : null,
    });
  }

  return {
    valid: !formError && Object.keys(errorsByQuestionId).length === 0,
    errorsByQuestionId,
    formError,
    payloadAnswers,
    progress: {
      totalCount: questions.length,
      requiredCount,
      addressedCount,
      addressedRequiredCount,
    },
  };
}

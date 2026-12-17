import { z } from "zod";
import {
  ContradictionCategorySchema,
  ContradictionSeveritySchema,
  ContradictionSubtypeSchema,
  ModelContradictionCandidateSchema,
  WorkspaceContradictionItemSchema,
} from "@/lib/validation/contradiction-base-schema";

export const DEFAULT_MAX_REQUEST_CHARS = 8000;
export const MAX_PROJECT_TITLE_CHARS = 120;
export const MAX_MESSAGES_PER_THREAD = 10;
export const MAX_MESSAGE_LABEL_CHARS = 80;
export const MAX_TOTAL_THREAD_CHARS = 24000;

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

export const ClientMessageSourceTypeSchema = z.enum([
  "original_request",
  "client_chat",
  "follow_up_email",
  "other",
]);

export const FollowUpMessageSourceTypeSchema = z.enum([
  "client_chat",
  "follow_up_email",
  "other",
]);

export const ClientMessageAnalysisStatusSchema = z.enum([
  "pending_analysis",
  "analyzed",
]);

export function createClientMessageItemSchema(
  maxMessageChars = getMaxRequestChars()
) {
  return z
    .object({
      id: z.string().trim().min(1).max(64),
      sequenceNumber: z.number().int().min(1).max(MAX_MESSAGES_PER_THREAD),
      label: z.string().trim().min(1).max(MAX_MESSAGE_LABEL_CHARS),
      sourceType: ClientMessageSourceTypeSchema,
      // Keep exact verbatim text (no trim) so per-message character offsets stay accurate.
      body: z
        .string()
        .refine((v) => v.trim().length > 0, {
          message: "Client message body cannot be empty.",
        })
        .refine((v) => v.length <= maxMessageChars, {
          message: `Client message exceeds the ${maxMessageChars} character limit.`,
        }),
      clientSentAt: z.string().trim().max(64).nullable().optional(),
      analysisStatus: ClientMessageAnalysisStatusSchema.optional(),
      createdAt: z.string().max(64).optional(),
    })
    .strict();
}

export const ClientMessageItemSchema = createClientMessageItemSchema();

export const EvidenceReferenceSchema = z
  .object({
    messageId: z.string().trim().min(1).max(64),
    messageSequence: z.number().int().min(1).max(MAX_MESSAGES_PER_THREAD).optional(),
    messageLabel: z.string().trim().min(1).max(MAX_MESSAGE_LABEL_CHARS).optional(),
    evidenceQuote: z.string().min(1).max(600),
    evidenceStart: z.number().int().nonnegative(),
    evidenceEnd: z.number().int().positive(),
  })
  .strict()
  .superRefine((ref, ctx) => {
    if (ref.evidenceEnd <= ref.evidenceStart) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "evidenceEnd must be strictly greater than evidenceStart.",
      });
    }
  });

export const AppendFollowUpMessageRequestSchema = z
  .object({
    sourceType: FollowUpMessageSourceTypeSchema,
    label: z
      .string()
      .trim()
      .min(1, "Message label is required.")
      .max(MAX_MESSAGE_LABEL_CHARS),
    body: z
      .string({ error: "Follow-up message body is required." })
      .refine((v) => v.trim().length > 0, {
        message: "Follow-up message cannot be empty.",
      })
      .refine((v) => v.length <= DEFAULT_MAX_REQUEST_CHARS, {
        message: `Follow-up message exceeds the ${DEFAULT_MAX_REQUEST_CHARS} character limit.`,
      }),
    clientSentAt: z.string().trim().max(64).nullable().optional(),
    reanalyze: z.boolean().optional(),
  })
  .strict();

export function createAnalyzeRequestSchema(maxChars = getMaxRequestChars()) {
  const messageSchema = createClientMessageItemSchema(maxChars);
  return z
    .object({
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
      messages: z
        .array(messageSchema)
        .min(1)
        .max(
          MAX_MESSAGES_PER_THREAD,
          `Conversation thread cannot exceed ${MAX_MESSAGES_PER_THREAD} messages.`
        )
        .optional(),
    })
    .strict()
    .superRefine((data, ctx) => {
      if (!data.messages) return;

      const seenIds = new Set<string>();
      const seenSeq = new Set<number>();
      let totalChars = 0;

      for (let i = 0; i < data.messages.length; i += 1) {
        const msg = data.messages[i]!;
        if (seenIds.has(msg.id)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Duplicate message identifier: ${msg.id}`,
          });
        }
        seenIds.add(msg.id);

        if (seenSeq.has(msg.sequenceNumber)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Duplicate message sequence number: ${msg.sequenceNumber}`,
          });
        }
        seenSeq.add(msg.sequenceNumber);

        if (msg.sequenceNumber !== i + 1) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Message sequence numbers must be strictly sequential starting at 1.`,
          });
        }

        if (i === 0) {
          if (msg.sourceType !== "original_request") {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "Message 1 must have sourceType 'original_request'.",
            });
          }
          if (msg.body !== data.request) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message:
                "Message 1 body must match the original client request verbatim.",
            });
          }
        } else if (msg.sourceType === "original_request") {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message:
              "Only Message 1 may use sourceType 'original_request'.",
          });
        }

        totalChars += msg.body.length;
      }

      if (totalChars > MAX_TOTAL_THREAD_CHARS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Combined thread exceeds the ${MAX_TOTAL_THREAD_CHARS} character limit.`,
        });
      }
    });
}

export const AnalyzeRequestSchema = createAnalyzeRequestSchema();

export const ModelEvidenceRefSchema = z.object({
  messageId: z.string().min(1).max(64),
  evidenceQuote: z.string().min(1).max(600),
});

export const ModelRequirementSchema = z.object({
  id: z.string().min(1).max(64),
  category: RequirementCategorySchema,
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(1200),
  status: RequirementStatusSchema,
  evidenceQuote: z.string().max(600).nullable(),
  evidenceRefs: z.array(ModelEvidenceRefSchema).max(10).optional(),
  isExplicitExclusion: z.boolean().optional(),
  explanation: z.string().min(1).max(500),
});

export const ModelDeliverableSchema = z.object({
  id: z.string().min(1).max(64),
  requirementId: z.string().min(1).max(64),
  title: z.string().min(1).max(300),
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
  contradictionCandidates: z.array(ModelContradictionCandidateSchema).max(15).optional(),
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
      evidenceRefs: z
        .array(
          z.object({
            messageId: z.string(),
            evidenceQuote: z.string(),
          })
        )
        .optional(),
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
  contradictionCandidates: z
    .array(
      z.object({
        id: z.string(),
        category: ContradictionCategorySchema,
        subtype: ContradictionSubtypeSchema.optional(),
        title: z.string(),
        explanation: z.string(),
        impactSummary: z.string().optional(),
        severity: ContradictionSeveritySchema,
        severityReason: z.string().optional(),
        suggestedQuestion: z.string().optional(),
        affectedRequirementId: z.string().nullable().optional(),
        sourceA: z.object({
          messageId: z.string(),
          evidenceQuote: z.string(),
        }),
        sourceB: z.object({
          messageId: z.string(),
          evidenceQuote: z.string(),
        }),
      })
    )
    .optional(),
  modelWarnings: z.array(z.string()).optional(),
});

export const RequirementSchema = z
  .object({
    id: z.string().min(1).max(64),
    category: RequirementCategorySchema,
    title: z.string().min(1).max(200),
    description: z.string().min(1).max(1200),
    status: RequirementStatusSchema,
    evidenceQuote: z.string().max(1000).nullable(),
    evidenceStart: z.number().int().nonnegative().nullable(),
    evidenceEnd: z.number().int().nonnegative().nullable(),
    verificationStatus: VerificationStatusSchema,
    explanation: z.string().min(1).max(500),
    provenanceType: z
      .enum(["original_request", "client_message", "clarification_answer", "human_edit"])
      .optional(),
    sourceAnswerId: z.string().uuid().nullable().optional(),
    sourceMessageId: z.string().max(64).nullable().optional(),
    approvedAt: z.string().nullable().optional(),
    evidenceReferences: z.array(EvidenceReferenceSchema).max(10).optional(),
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
  title: z.string().min(1).max(300),
  isCompleted: z.boolean(),
});

export const ProjectBriefSchema = z.object({
  projectOverview: z.string().min(1).max(1200),
  objective: z.string().min(1).max(800),
  confirmedScope: z.array(z.string().min(1).max(500)),
  functionalRequirements: z.array(z.string().min(1).max(500)),
  designRequirements: z.array(z.string().min(1).max(500)),
  constraintsAndExclusions: z.array(z.string().min(1).max(500)),
  timeline: z.string().min(1).max(600),
  responsibilities: z.string().min(1).max(600),
  contentOwnership: z.string().min(1).max(600),
  acceptanceCriteria: z.string().min(1).max(800),
  openDecisions: z.array(z.string().min(1).max(400)),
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
    messages: z.array(ClientMessageItemSchema).max(MAX_MESSAGES_PER_THREAD).optional(),
    requirements: z.array(RequirementSchema),
    brief: ProjectBriefSchema,
    deliverables: z.array(DeliverableItemSchema),
    clarificationQuestions: z.array(ClarificationQuestionSchema),
    analysisWarnings: z.array(z.string().max(400)),
    summaryCounts: SummaryCountsSchema,
    contradictions: z.array(WorkspaceContradictionItemSchema).max(50).optional(),
    conflictDetectionStatus: z.enum(["complete", "partial"]).optional(),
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

      const msgMap = data.messages
        ? new Map(data.messages.map((m) => [m.id, m]))
        : null;

      if (msgMap && req.evidenceReferences && req.evidenceReferences.length > 0) {
        for (const ref of req.evidenceReferences) {
          const msg = msgMap.get(ref.messageId);
          if (!msg) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Requirement ${req.id} references unknown message ${ref.messageId}.`,
            });
            continue;
          }
          if (
            ref.evidenceEnd > msg.body.length ||
            msg.body.slice(ref.evidenceStart, ref.evidenceEnd) !== ref.evidenceQuote
          ) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Requirement ${req.id} evidence offsets do not match message ${ref.messageId}.`,
            });
          }
        }
      } else if (
        req.evidenceStart !== null &&
        req.evidenceEnd !== null &&
        req.provenanceType !== "client_message" &&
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

    if (data.contradictions && data.contradictions.length > 0) {
      const msgMap = data.messages
        ? new Map(data.messages.map((m) => [m.id, m.body]))
        : null;
      for (const conflict of data.contradictions) {
        for (const ev of conflict.evidence) {
          if (ev.sourceType !== "client_message") continue;
          if (ev.evidenceStart === null || ev.evidenceEnd === null) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Contradiction ${conflict.id} client_message evidence is missing offsets.`,
            });
            continue;
          }
          const body =
            (ev.messageId && msgMap?.get(ev.messageId)) ??
            (!data.messages || ev.messageId === "msg-1" ? data.originalRequest : undefined);
          if (!body) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Contradiction ${conflict.id} references unknown message ${ev.messageId}.`,
            });
            continue;
          }
          if (
            ev.evidenceEnd > body.length ||
            body.slice(ev.evidenceStart, ev.evidenceEnd) !== ev.evidenceQuote
          ) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Contradiction ${conflict.id} evidence quote does not match source slice.`,
            });
          }
        }
      }
    }
  });

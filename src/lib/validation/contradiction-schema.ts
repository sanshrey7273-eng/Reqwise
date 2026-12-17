import { z } from "zod";
import { UuidSchema } from "@/lib/validation/project-schema";
import {
  canTransitionContradictionStatus,
  ContradictionCategorySchema,
  ContradictionDetectionMethodSchema,
  ContradictionEvidenceRoleSchema,
  ContradictionEvidenceSourceTypeSchema,
  ContradictionResolutionActionSchema,
  ContradictionResolutionStatusSchema,
  ContradictionSeveritySchema,
  ContradictionSubtypeSchema,
  RESOLVED_ACTIONS,
} from "@/lib/validation/contradiction-base-schema";
import type {
  ContradictionCategory,
  ContradictionDetectionMethod,
  ContradictionEvidenceRecord,
  ContradictionEvidenceRole,
  ContradictionEvidenceSourceType,
  ContradictionResolutionAction,
  ContradictionResolutionStatus,
  ContradictionSeverity,
  RequirementContradictionRecord,
} from "@/types/contradiction";
import type { ClientMessageItem } from "@/types/analysis";

export {
  canTransitionContradictionStatus,
  ContradictionCategorySchema,
  ContradictionDetectionMethodSchema,
  ContradictionEvidenceRoleSchema,
  ContradictionEvidenceSourceTypeSchema,
  ContradictionResolutionActionSchema,
  ContradictionResolutionStatusSchema,
  ContradictionSeveritySchema,
  ContradictionSubtypeSchema,
  RESOLVED_ACTIONS,
};

export const StageContradictionEvidenceSchema = z
  .object({
    role: ContradictionEvidenceRoleSchema,
    sourceType: ContradictionEvidenceSourceTypeSchema.default("client_message"),
    messageId: UuidSchema.nullable().optional(),
    answerId: UuidSchema.nullable().optional(),
    requirementEvidenceId: UuidSchema.nullable().optional(),
    relevantSourceRequirementId: z.string().trim().min(1).max(80).nullable().optional(),
    sourceSequence: z.number().int().min(1).nullable().optional(),
    sourceLabel: z.string().trim().min(1).max(80),
    evidenceQuote: z.string().trim().min(1).max(600),
    evidenceStart: z.number().int().nonnegative().nullable().optional(),
    evidenceEnd: z.number().int().positive().nullable().optional(),
  })
  .strict()
  .superRefine((ev, ctx) => {
    if (ev.sourceType === "client_message") {
      if (!ev.messageId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "client_message evidence requires a valid messageId UUID.",
          path: ["messageId"],
        });
      }
      if (ev.answerId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "client_message evidence cannot specify an answerId.",
          path: ["answerId"],
        });
      }
      if (typeof ev.sourceSequence !== "number" || ev.sourceSequence < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "client_message evidence requires sourceSequence >= 1.",
          path: ["sourceSequence"],
        });
      }
      if (
        typeof ev.evidenceStart !== "number" ||
        typeof ev.evidenceEnd !== "number" ||
        ev.evidenceEnd <= ev.evidenceStart
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "client_message evidence requires valid offsets with evidenceEnd > evidenceStart.",
          path: ["evidenceStart"],
        });
      }
    } else {
      if (!ev.answerId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "clarification_answer evidence requires a valid answerId UUID.",
          path: ["answerId"],
        });
      }
      if (ev.messageId || ev.requirementEvidenceId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "clarification_answer evidence cannot reference client_messages or requirement_evidence.",
          path: ["messageId"],
        });
      }
      if (ev.evidenceStart != null || ev.evidenceEnd != null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "clarification_answer evidence must keep evidenceStart/evidenceEnd null.",
          path: ["evidenceStart"],
        });
      }
    }
  });

export const StageRequirementContradictionSchema = z
  .object({
    dedupeKey: z.string().trim().min(1).max(160),
    affectedSourceRequirementId: z.string().trim().min(1).max(80).nullable().optional(),
    category: ContradictionCategorySchema,
    title: z.string().trim().min(1).max(200),
    explanation: z.string().trim().min(1).max(1200),
    severity: ContradictionSeveritySchema,
    detectionMethod: ContradictionDetectionMethodSchema,
    metadata: z.record(z.string(), z.unknown()).nullable().optional(),
    evidence: z
      .array(StageContradictionEvidenceSchema)
      .min(2, "Each contradiction must include at least two evidence items.")
      .max(12),
  })
  .strict();

export const ResolveContradictionApiRequestSchema = z
  .object({
    contradictionId: UuidSchema,
    expectedScopeRevision: z.number().int().min(1),
    resolutionAction: z.enum([
      "accept_earlier",
      "accept_later",
      "accept_revised",
      "manual_clarified",
      "dismiss_false_positive",
    ]),
    customRequirementText: z.string().trim().max(1000).optional(),
    resolutionExplanation: z.string().trim().max(1200).optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (
      (val.resolutionAction === "manual_clarified" ||
        val.resolutionAction === "accept_revised") &&
      (!val.customRequirementText || val.customRequirementText.trim().length < 3)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Custom resolution text must be at least 3 characters.",
        path: ["customRequirementText"],
      });
    }
    if (
      val.resolutionAction === "dismiss_false_positive" &&
      (!val.resolutionExplanation || val.resolutionExplanation.trim().length < 5)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Dismissal reason must be at least 5 characters.",
        path: ["resolutionExplanation"],
      });
    }
  });

export const ClarifyContradictionApiRequestSchema = z
  .object({
    contradictionId: UuidSchema,
    expectedScopeRevision: z.number().int().min(1),
    question: z.string().trim().min(5).max(320),
    priority: z.enum(["HIGH", "MEDIUM", "LOW"]),
    reason: z.string().trim().min(1).max(400),
  })
  .strict();

export const StageRequirementContradictionsBatchSchema = z
  .object({
    projectId: UuidSchema,
    expectedScopeRevision: z.number().int().min(1),
    contradictions: z.array(StageRequirementContradictionSchema).max(50),
  })
  .strict()
  .superRefine((batch, ctx) => {
    const seen = new Set<string>();
    batch.contradictions.forEach((item, index) => {
      if (seen.has(item.dedupeKey)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate contradiction dedupeKey in batch: ${item.dedupeKey}`,
          path: ["contradictions", index, "dedupeKey"],
        });
      }
      seen.add(item.dedupeKey);
    });
  });

/**
 * Validates that every client_message evidence reference matches the exact UTF-16 slice
 * within the project's known persisted message thread, preventing fabricated offsets or
 * cross-project message references.
 */
export function validateContradictionEvidenceAgainstMessages(
  contradictions: Array<z.infer<typeof StageRequirementContradictionSchema>>,
  messages: Pick<ClientMessageItem, "id" | "sequenceNumber" | "body">[]
): { valid: boolean; error: string | null } {
  const msgMap = new Map(messages.map((m) => [m.id, m]));

  for (const item of contradictions) {
    for (const ev of item.evidence) {
      if (ev.sourceType !== "client_message") continue;
      if (!ev.messageId) {
        return { valid: false, error: "Evidence entry is missing messageId." };
      }
      const msg = msgMap.get(ev.messageId);
      if (!msg) {
        return {
          valid: false,
          error: `Contradiction evidence references unknown message ${ev.messageId}.`,
        };
      }
      if (ev.sourceSequence !== msg.sequenceNumber) {
        return {
          valid: false,
          error: `Evidence sourceSequence ${ev.sourceSequence} does not match message sequence ${msg.sequenceNumber}.`,
        };
      }
      if (
        typeof ev.evidenceStart !== "number" ||
        typeof ev.evidenceEnd !== "number" ||
        ev.evidenceEnd > msg.body.length ||
        msg.body.slice(ev.evidenceStart, ev.evidenceEnd) !== ev.evidenceQuote
      ) {
        return {
          valid: false,
          error: `Evidence quote "${ev.evidenceQuote}" does not match exact UTF-16 offsets [${ev.evidenceStart}, ${ev.evidenceEnd}] in message ${msg.sequenceNumber}.`,
        };
      }
    }
  }

  return { valid: true, error: null };
}

export const ResolveContradictionRequestSchema = z
  .object({
    contradictionId: UuidSchema,
    expectedScopeRevision: z.number().int().min(1),
    resolutionStatus: z.enum(["resolved", "dismissed", "superseded"]),
    resolutionAction: ContradictionResolutionActionSchema,
    resolutionExplanation: z.string().trim().max(1200).nullable().optional(),
    resolutionValue: z.record(z.string(), z.unknown()).nullable().optional(),
  })
  .strict()
  .superRefine((payload, ctx) => {
    if (
      payload.resolutionStatus === "resolved" &&
      !(RESOLVED_ACTIONS as readonly string[]).includes(payload.resolutionAction)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Resolved status requires an explicit resolution action, got ${payload.resolutionAction}.`,
        path: ["resolutionAction"],
      });
    }
    if (
      payload.resolutionStatus === "dismissed" &&
      payload.resolutionAction !== "dismiss_false_positive"
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Dismissed status requires resolutionAction 'dismiss_false_positive'.",
        path: ["resolutionAction"],
      });
    }
    if (
      payload.resolutionStatus === "superseded" &&
      payload.resolutionAction !== "superseded_by_reanalysis"
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Superseded status requires resolutionAction 'superseded_by_reanalysis'.",
        path: ["resolutionAction"],
      });
    }
  });

export interface RawContradictionRow {
  id: string;
  project_id: string;
  affected_requirement_id: string | null;
  affected_source_requirement_id: string | null;
  category: string;
  title: string;
  explanation: string;
  severity: string;
  detection_method: string;
  detected_at: string;
  detected_scope_revision: number;
  dedupe_key: string;
  resolution_status: string;
  resolution_action: string | null;
  resolution_explanation: string | null;
  resolution_value: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
  resolved_at: string | null;
  resolved_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface RawContradictionEvidenceRow {
  id: string;
  project_id: string;
  contradiction_id: string;
  role: string;
  source_type: string;
  message_id: string | null;
  answer_id: string | null;
  requirement_evidence_id: string | null;
  relevant_requirement_id: string | null;
  relevant_source_requirement_id: string | null;
  source_sequence: number | null;
  source_label: string;
  evidence_quote: string;
  evidence_start: number | null;
  evidence_end: number | null;
  sort_order: number;
  created_at: string;
}

export function mapContradictionEvidenceRow(
  row: RawContradictionEvidenceRow
): ContradictionEvidenceRecord {
  return {
    id: row.id,
    projectId: row.project_id,
    contradictionId: row.contradiction_id,
    role: row.role as ContradictionEvidenceRole,
    sourceType: row.source_type as ContradictionEvidenceSourceType,
    messageId: row.message_id ?? null,
    answerId: row.answer_id ?? null,
    requirementEvidenceId: row.requirement_evidence_id ?? null,
    relevantRequirementId: row.relevant_requirement_id ?? null,
    relevantSourceRequirementId: row.relevant_source_requirement_id ?? null,
    sourceSequence: row.source_sequence ?? null,
    sourceLabel: row.source_label,
    evidenceQuote: row.evidence_quote,
    evidenceStart: row.evidence_start ?? null,
    evidenceEnd: row.evidence_end ?? null,
    sortOrder: Number(row.sort_order ?? 0),
    createdAt: row.created_at,
  };
}

export function mapContradictionRow(
  row: RawContradictionRow,
  evidence: ContradictionEvidenceRecord[]
): RequirementContradictionRecord {
  return {
    id: row.id,
    projectId: row.project_id,
    affectedRequirementId: row.affected_requirement_id ?? null,
    affectedSourceRequirementId: row.affected_source_requirement_id ?? null,
    category: row.category as ContradictionCategory,
    title: row.title,
    explanation: row.explanation,
    severity: row.severity as ContradictionSeverity,
    detectionMethod: row.detection_method as ContradictionDetectionMethod,
    detectedAt: row.detected_at,
    detectedScopeRevision: Number(row.detected_scope_revision ?? 1),
    dedupeKey: row.dedupe_key,
    resolutionStatus: row.resolution_status as ContradictionResolutionStatus,
    resolutionAction:
      (row.resolution_action as ContradictionResolutionAction | null) ?? null,
    resolutionExplanation: row.resolution_explanation ?? null,
    resolutionValue:
      row.metadata && typeof row.metadata === "object"
        ? { ...row.metadata, ...(row.resolution_value ?? {}) }
        : row.resolution_value ?? null,
    resolvedAt: row.resolved_at ?? null,
    resolvedBy: row.resolved_by ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    evidence,
  };
}

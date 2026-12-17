import { z } from "zod";
import {
  PERMITTED_CONTRADICTION_TRANSITIONS,
  type ContradictionResolutionStatus,
} from "@/types/contradiction";

export const ContradictionCategorySchema = z.enum([
  "timeline",
  "budget",
  "project_scope",
  "functional_requirements",
  "technical_requirements",
  "deliverables",
  "content_ownership",
  "acceptance_criteria",
  "other",
]);

export const ContradictionSubtypeSchema = z.enum([
  "deadline",
  "feature",
  "inclusion_exclusion",
  "budget",
  "numerical_constraint",
  "platform",
  "design",
  "ownership",
  "technical_constraint",
  "other",
]);

export const ConflictDetectionStatusSchema = z.enum(["complete", "partial"]);

export const ContradictionSeveritySchema = z.enum([
  "critical",
  "high",
  "medium",
  "low",
]);

export const ContradictionDetectionMethodSchema = z.enum([
  "ai",
  "rule",
  "hybrid",
]);

export const ContradictionResolutionStatusSchema = z.enum([
  "open",
  "resolved",
  "dismissed",
  "superseded",
]);

export const ContradictionResolutionActionSchema = z.enum([
  "accept_earlier",
  "accept_later",
  "accept_revised",
  "manual_clarified",
  "request_clarification",
  "dismiss_false_positive",
  "superseded_by_reanalysis",
]);

export const ContradictionEvidenceRoleSchema = z.enum([
  "earlier",
  "later",
  "supporting",
]);

export const ContradictionEvidenceSourceTypeSchema = z.enum([
  "client_message",
  "clarification_answer",
]);

export const RESOLVED_ACTIONS = [
  "accept_earlier",
  "accept_later",
  "accept_revised",
  "manual_clarified",
  "request_clarification",
] as const;

export function canTransitionContradictionStatus(
  fromStatus: ContradictionResolutionStatus,
  toStatus: ContradictionResolutionStatus
): boolean {
  return PERMITTED_CONTRADICTION_TRANSITIONS[fromStatus].includes(toStatus);
}

export const ModelContradictionEvidenceRefSchema = z.object({
  messageId: z.string().min(1).max(64),
  evidenceQuote: z.string().min(1).max(600),
});

export const ModelContradictionCandidateSchema = z.object({
  id: z.string().min(1).max(64),
  category: ContradictionCategorySchema,
  subtype: ContradictionSubtypeSchema.optional(),
  title: z.string().min(1).max(200),
  explanation: z.string().min(1).max(1200),
  impactSummary: z.string().max(600).optional(),
  severity: ContradictionSeveritySchema,
  severityReason: z.string().max(400).optional(),
  suggestedQuestion: z.string().max(320).optional(),
  affectedRequirementId: z.string().max(80).nullable().optional(),
  sourceA: ModelContradictionEvidenceRefSchema,
  sourceB: ModelContradictionEvidenceRefSchema,
});

export const ContradictionEvidenceRefSchema = z
  .object({
    id: z.string().max(160).optional(),
    role: ContradictionEvidenceRoleSchema,
    sourceType: ContradictionEvidenceSourceTypeSchema,
    messageId: z.string().max(64).nullable(),
    answerId: z.string().max(64).nullable(),
    requirementEvidenceId: z.string().max(64).nullable().optional(),
    relevantRequirementId: z.string().max(64).nullable().optional(),
    relevantSourceRequirementId: z.string().max(80).nullable().optional(),
    sourceSequence: z.number().int().min(1).nullable(),
    sourceLabel: z.string().trim().min(1).max(80),
    evidenceQuote: z.string().min(1).max(600),
    evidenceStart: z.number().int().nonnegative().nullable(),
    evidenceEnd: z.number().int().positive().nullable(),
    sortOrder: z.number().int().nonnegative().optional(),
  })
  .strict();

export const WorkspaceContradictionItemSchema = z
  .object({
    id: z.string().min(1).max(160),
    dedupeKey: z.string().min(1).max(160),
    affectedRequirementId: z.string().max(64).nullable().optional(),
    affectedSourceRequirementId: z.string().max(80).nullable(),
    category: ContradictionCategorySchema,
    subtype: ContradictionSubtypeSchema,
    title: z.string().trim().min(1).max(200),
    explanation: z.string().trim().min(1).max(1200),
    impactSummary: z.string().trim().min(1).max(600),
    severity: ContradictionSeveritySchema,
    severityReason: z.string().trim().min(1).max(400),
    suggestedQuestion: z.string().trim().min(1).max(320),
    detectionMethod: ContradictionDetectionMethodSchema,
    detectedAt: z.string().max(64).optional(),
    detectedScopeRevision: z.number().int().min(1).optional(),
    resolutionStatus: ContradictionResolutionStatusSchema,
    resolutionAction: ContradictionResolutionActionSchema.nullable(),
    resolutionExplanation: z.string().max(1200).nullable(),
    resolutionValue: z.record(z.string(), z.unknown()).nullable(),
    resolvedAt: z.string().max(64).nullable(),
    resolvedBy: z.string().max(64).nullable().optional(),
    linkedQuestionId: z.string().max(80).nullable().optional(),
    evidence: z.array(ContradictionEvidenceRefSchema).min(2).max(12),
  })
  .strict();

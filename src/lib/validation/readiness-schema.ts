import { z } from "zod";
import {
  ClarificationPrioritySchema,
  ProjectBriefSchema,
  RequirementSchema,
} from "@/lib/validation/analysis-schema";
import {
  ConflictDetectionStatusSchema,
  WorkspaceContradictionItemSchema,
} from "@/lib/validation/contradiction-base-schema";
import type { ReadinessCalculationInput } from "@/types/readiness";

const ReadinessQuestionInputSchema = z.object({
  id: z.string().min(1).max(80),
  requirementId: z.string().min(1).max(80),
  question: z.string().min(1).max(500),
  priority: ClarificationPrioritySchema,
  reason: z.string().min(1).max(500),
});

const ReadinessMessageInputSchema = z.object({
  id: z.string().min(1).max(80),
  analysisStatus: z.enum(["pending_analysis", "analyzed"]).optional(),
});

const ApprovedClarificationInputSchema = z.object({
  answerId: z.string().min(1).max(80),
  stableQuestionId: z.string().nullable(),
  targetSourceRequirementId: z.string().nullable(),
  questionText: z.string().max(500),
  answerText: z.string().max(4000),
  approvedAt: z.string().nullable().optional(),
});

export const ReadinessCalculationInputSchema = z.object({
  projectTitle: z.string().max(160).optional(),
  originalRequest: z.string().max(12000).optional(),
  requirements: z.array(RequirementSchema).max(80),
  contradictions: z.array(WorkspaceContradictionItemSchema).max(60).optional(),
  brief: ProjectBriefSchema.partial().nullable().optional(),
  questions: z.array(ReadinessQuestionInputSchema).max(80).optional(),
  messages: z.array(ReadinessMessageInputSchema).max(50).optional(),
  approvedClarifications: z.array(ApprovedClarificationInputSchema).max(80).optional(),
  conflictDetectionStatus: ConflictDetectionStatusSchema.optional(),
  analysisWarnings: z.array(z.string().max(500)).max(30).optional(),
  pendingSubmittedSessionsCount: z.number().int().min(0).max(50).optional(),
  isThreadStale: z.boolean().optional(),
});

export function parseReadinessCalculationInput(
  raw: unknown
): { ok: true; data: ReadinessCalculationInput } | { ok: false; error: string } {
  const parsed = ReadinessCalculationInputSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Invalid project readiness calculation input.",
    };
  }
  return { ok: true, data: parsed.data };
}

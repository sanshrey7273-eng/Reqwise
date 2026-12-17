import { z } from "zod";
import {
  ClarificationPrioritySchema,
  ProjectBriefSchema,
  RequirementSchema,
  SummaryCountsSchema,
} from "@/lib/validation/analysis-schema";
import {
  ConflictDetectionStatusSchema,
  WorkspaceContradictionItemSchema,
} from "@/lib/validation/contradiction-base-schema";

const BriefFieldKeySchema = z.enum([
  "projectOverview",
  "objective",
  "confirmedScope",
  "functionalRequirements",
  "designRequirements",
  "constraintsAndExclusions",
  "timeline",
  "responsibilities",
  "contentOwnership",
  "acceptanceCriteria",
  "openDecisions",
]);

export const ExportDeliverableSchema = z.object({
  id: z.string().min(1).max(64),
  requirementId: z.string().min(1).max(64),
  title: z.string().min(1).max(300),
  isCompleted: z.boolean(),
  source: z.enum(["ai", "manual"]),
  isEdited: z.boolean().optional(),
});

export const ExportQuestionSchema = z.object({
  id: z.string().min(1).max(64),
  requirementId: z.string().min(1).max(64),
  question: z.string().min(1).max(500),
  priority: ClarificationPrioritySchema,
  reason: z.string().min(1).max(500),
  source: z.enum(["ai", "manual"]),
  isEdited: z.boolean().optional(),
});

export const ExcelExportPayloadSchema = z.object({
  projectTitle: z.string().min(1).max(160),
  projectSummary: z.string().min(1).max(1200),
  originalRequest: z.string().min(1).max(12000),
  summaryCounts: SummaryCountsSchema,
  requirements: z.array(RequirementSchema).max(60),
  brief: ProjectBriefSchema,
  editedBriefFields: z.array(BriefFieldKeySchema).max(11),
  deliverables: z.array(ExportDeliverableSchema).max(80),
  questions: z.array(ExportQuestionSchema).max(80),
  contradictions: z.array(WorkspaceContradictionItemSchema).max(50).optional(),
  approvedClarifications: z
    .array(
      z
        .object({
          answerId: z.string().min(1).max(80),
          stableQuestionId: z.string().max(80).nullable(),
          targetSourceRequirementId: z.string().max(80).nullable(),
          questionText: z.string().min(1).max(500),
          answerText: z.string().min(1).max(2000),
          approvedAt: z.string().max(64).nullable().optional(),
        })
        .strict()
    )
    .max(60)
    .optional(),
  conflictDetectionStatus: ConflictDetectionStatusSchema.optional(),
  analysisWarnings: z.array(z.string().max(500)).max(25).optional(),
  pendingSubmittedSessionsCount: z.number().int().min(0).max(50).optional(),
  isThreadStale: z.boolean().optional(),
  exportedAtIso: z.string().max(40).optional(),
}).strict();

export type ExcelExportPayload = z.infer<typeof ExcelExportPayloadSchema>;

import { z } from "zod";
import {
  ClientMessageItemSchema,
  DEFAULT_MAX_REQUEST_CHARS,
  MAX_MESSAGES_PER_THREAD,
  ProjectBriefSchema,
  RequirementSchema,
  SummaryCountsSchema,
} from "@/lib/validation/analysis-schema";
import {
  ConflictDetectionStatusSchema,
  WorkspaceContradictionItemSchema,
} from "@/lib/validation/contradiction-base-schema";
import {
  ExportDeliverableSchema,
  ExportQuestionSchema,
} from "@/lib/validation/export-schema";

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

const ExportApprovedClarificationSchema = z
  .object({
    answerId: z.string().min(1).max(80),
    stableQuestionId: z.string().max(80).nullable(),
    targetSourceRequirementId: z.string().max(80).nullable(),
    questionText: z.string().min(1).max(500),
    answerText: z.string().min(1).max(2000),
    approvedAt: z.string().max(64).nullable().optional(),
  })
  .strict();

const MAX_EXPORT_ORIGINAL_REQUEST_CHARS = Math.max(
  12_000,
  DEFAULT_MAX_REQUEST_CHARS
);

export const DocumentExportPayloadSchema = z
  .object({
    projectId: z.string().uuid().optional(),
    projectTitle: z.string().max(160).default(""),
    projectSummary: z.string().min(1).max(1200),
    originalRequest: z.string().min(1).max(MAX_EXPORT_ORIGINAL_REQUEST_CHARS),
    summaryCounts: SummaryCountsSchema,
    requirements: z.array(RequirementSchema).max(80),
    brief: ProjectBriefSchema,
    editedBriefFields: z.array(BriefFieldKeySchema).max(11),
    deliverables: z.array(ExportDeliverableSchema).max(100),
    questions: z.array(ExportQuestionSchema).max(100),
    messages: z
      .array(ClientMessageItemSchema)
      .max(MAX_MESSAGES_PER_THREAD)
      .optional(),
    contradictions: z.array(WorkspaceContradictionItemSchema).max(50).optional(),
    approvedClarifications: z
      .array(ExportApprovedClarificationSchema)
      .max(60)
      .optional(),
    conflictDetectionStatus: ConflictDetectionStatusSchema.optional(),
    analysisWarnings: z.array(z.string().max(500)).max(30).optional(),
    pendingSubmittedSessionsCount: z.number().int().min(0).max(50).optional(),
    isThreadStale: z.boolean().optional(),
    isSavedProject: z.boolean().optional(),
    hasUnsavedEdits: z.boolean().optional(),
    scopeRevision: z.number().int().min(1).max(10_000).optional(),
    exportedAtIso: z.string().max(40).optional(),
  })
  .strict();

export type DocumentExportPayload = z.infer<typeof DocumentExportPayloadSchema>;

import { z } from "zod";
import {
  ClarificationPrioritySchema,
  ProjectBriefSchema,
  RequirementSchema,
  SummaryCountsSchema,
} from "@/lib/validation/analysis-schema";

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
  projectSummary: z.string().min(1).max(1000),
  originalRequest: z.string().min(1).max(12000),
  summaryCounts: SummaryCountsSchema,
  requirements: z.array(RequirementSchema).max(60),
  brief: ProjectBriefSchema,
  editedBriefFields: z.array(BriefFieldKeySchema).max(11),
  deliverables: z.array(ExportDeliverableSchema).max(80),
  questions: z.array(ExportQuestionSchema).max(80),
  exportedAtIso: z.string().max(40).optional(),
}).strict();

export type ExcelExportPayload = z.infer<typeof ExcelExportPayloadSchema>;

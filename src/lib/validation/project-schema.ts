import { z } from "zod";
import {
  AnalysisResultSchema,
  ClarificationPrioritySchema,
  ClientMessageItemSchema,
  MAX_MESSAGES_PER_THREAD,
  ProjectBriefSchema,
} from "@/lib/validation/analysis-schema";

export const UuidSchema = z.string().uuid("Invalid identifier format.");

export const WorkspaceDeliverableInputSchema = z.object({
  id: z.string().min(1).max(80),
  requirementId: z.string().min(1).max(80),
  title: z.string().trim().min(1).max(300),
  isCompleted: z.boolean(),
  source: z.enum(["ai", "manual"]),
  isEdited: z.boolean().optional(),
});

export const WorkspaceQuestionInputSchema = z.object({
  id: z.string().min(1).max(80),
  stableQuestionId: z.string().trim().min(1).max(80).optional(),
  requirementId: z.string().min(1).max(80),
  question: z.string().trim().min(1).max(320),
  priority: ClarificationPrioritySchema,
  reason: z.string().trim().min(1).max(400),
  source: z.enum(["ai", "manual"]),
  isEdited: z.boolean().optional(),
});

export const SaveProjectRequestSchema = z.object({
  projectId: UuidSchema.optional(),
  title: z.string().trim().min(1, "Project title is required.").max(120),
  originalRequest: z.string().min(1).max(8000),
  originalAnalysis: AnalysisResultSchema,
  brief: ProjectBriefSchema,
  deliverables: z.array(WorkspaceDeliverableInputSchema).max(100),
  questions: z.array(WorkspaceQuestionInputSchema).max(100),
  messages: z.array(ClientMessageItemSchema).max(MAX_MESSAGES_PER_THREAD).optional(),
}).strict();

export const RenameProjectRequestSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Project title cannot be empty.")
    .max(120, "Project title must be 120 characters or fewer."),
}).strict();

export const UpdateProfileRequestSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, "Full name is required.")
    .max(100, "Full name must be 100 characters or fewer."),
}).strict();

export type SaveProjectRequest = z.infer<typeof SaveProjectRequestSchema>;
export type RenameProjectRequest = z.infer<typeof RenameProjectRequestSchema>;
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;

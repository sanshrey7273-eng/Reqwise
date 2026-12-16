import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { computeSummaryCounts } from "@/lib/formatters/brief-generator";
import { AnalysisResultSchema } from "@/lib/validation/analysis-schema";
import type { SaveProjectRequest } from "@/lib/validation/project-schema";
import type { RequirementProvenanceType } from "@/types/clarification";
import type {
  AnalysisResult,
  ClarificationPriority,
  ProjectBrief,
  Requirement,
  RequirementCategory,
  RequirementStatus,
  SummaryCounts,
  VerificationStatus,
} from "@/types/analysis";
import type {
  BriefFieldKey,
  WorkspaceAnalysisSession,
  WorkspaceDeliverable,
  WorkspaceQuestion,
} from "@/types/workspace";

export interface DashboardProjectSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  counts: SummaryCounts;
}

export interface SavedProjectRecord {
  id: string;
  title: string;
  scopeRevision?: number;
  createdAt: string;
  updatedAt: string;
  session: WorkspaceAnalysisSession;
}

function diffBriefFields(
  original: ProjectBrief,
  draft: ProjectBrief
): BriefFieldKey[] {
  const keys = Object.keys(original) as BriefFieldKey[];
  const edited: BriefFieldKey[] = [];
  for (const key of keys) {
    if (JSON.stringify(original[key]) !== JSON.stringify(draft[key])) {
      edited.push(key);
    }
  }
  return edited;
}

export async function listUserProjects(
  supabase: SupabaseClient,
  userId: string
): Promise<DashboardProjectSummary[]> {
  const { data: projectRows, error: projectErr } = await supabase
    .from("projects")
    .select("id, title, created_at, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (projectErr) {
    throw new Error("Failed to load projects.");
  }

  const projects = projectRows ?? [];
  if (projects.length === 0) return [];

  const projectIds = projects.map((p) => p.id as string);
  const { data: reqRows, error: reqErr } = await supabase
    .from("requirements")
    .select("project_id, status")
    .in("project_id", projectIds);

  if (reqErr) {
    throw new Error("Failed to load project requirement statistics.");
  }

  const countsMap = new Map<string, SummaryCounts>();
  for (const id of projectIds) {
    countsMap.set(id, { confirmed: 0, unclear: 0, missing: 0, total: 0 });
  }

  for (const row of reqRows ?? []) {
    const bucket = countsMap.get(row.project_id as string);
    if (!bucket) continue;
    const status = row.status as RequirementStatus;
    if (status === "confirmed") bucket.confirmed += 1;
    else if (status === "unclear") bucket.unclear += 1;
    else if (status === "missing") bucket.missing += 1;
    bucket.total += 1;
  }

  return projects.map((p) => ({
    id: p.id as string,
    title: p.title as string,
    createdAt: p.created_at as string,
    updatedAt: p.updated_at as string,
    counts: countsMap.get(p.id as string) ?? {
      confirmed: 0,
      unclear: 0,
      missing: 0,
      total: 0,
    },
  }));
}

export async function getSavedProjectById(
  supabase: SupabaseClient,
  projectId: string
): Promise<SavedProjectRecord | null> {
  const { data: project, error: projErr } = await supabase
    .from("projects")
    .select(
      "id, user_id, title, scope_revision, original_request, original_analysis, brief_json, created_at, updated_at"
    )
    .eq("id", projectId)
    .maybeSingle();

  if (projErr) {
    throw new Error("Failed to load saved project.");
  }
  if (!project) return null;

  const [reqRes, delivRes, qRes] = await Promise.all([
    supabase
      .from("requirements")
      .select(
        "id, source_requirement_id, category, title, description, status, evidence_quote, evidence_start, evidence_end, verification_status, explanation, provenance_type, source_answer_id, approved_at"
      )
      .eq("project_id", projectId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("deliverables")
      .select("id, requirement_id, title, is_completed, source_type, is_edited")
      .eq("project_id", projectId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("clarification_questions")
      .select(
        "id, stable_question_id, requirement_id, question, priority, reason, source_type, is_edited"
      )
      .eq("project_id", projectId)
      .order("sort_order", { ascending: true }),
  ]);

  if (reqRes.error || delivRes.error || qRes.error) {
    throw new Error("Failed to reconstruct saved project workspace.");
  }

  const reqUuidToSourceId = new Map<string, string>();
  const requirements: Requirement[] = (reqRes.data ?? []).map((row) => {
    reqUuidToSourceId.set(row.id as string, row.source_requirement_id as string);
    const provenanceType =
      (row.provenance_type as RequirementProvenanceType | undefined) ??
      "original_request";
    return {
      id: row.source_requirement_id as string,
      category: row.category as RequirementCategory,
      title: row.title as string,
      description: row.description as string,
      status: row.status as RequirementStatus,
      evidenceQuote: (row.evidence_quote as string | null) ?? null,
      evidenceStart: (row.evidence_start as number | null) ?? null,
      evidenceEnd: (row.evidence_end as number | null) ?? null,
      verificationStatus: row.verification_status as VerificationStatus,
      explanation: row.explanation as string,
      provenanceType,
      sourceAnswerId: (row.source_answer_id as string | null) ?? null,
      approvedAt: (row.approved_at as string | null) ?? null,
    };
  });

  const parsedOriginal = AnalysisResultSchema.safeParse(project.original_analysis);
  const baseOriginal: AnalysisResult = parsedOriginal.success
    ? parsedOriginal.data
    : {
        projectTitle: project.title as string,
        projectSummary: `${project.title as string}: reconstructed from saved analysis.`,
        originalRequest: project.original_request as string,
        requirements,
        brief: project.brief_json as ProjectBrief,
        deliverables: [],
        clarificationQuestions: [],
        analysisWarnings: [],
        summaryCounts: computeSummaryCounts(requirements),
      };

  const originalResult: AnalysisResult = {
    ...baseOriginal,
    projectTitle: project.title as string,
    originalRequest: project.original_request as string,
    requirements:
      requirements.length > 0 ? requirements : baseOriginal.requirements,
    summaryCounts: computeSummaryCounts(
      requirements.length > 0 ? requirements : baseOriginal.requirements
    ),
  };

  const draftBrief = project.brief_json as ProjectBrief;

  const deliverables: WorkspaceDeliverable[] = (delivRes.data ?? []).map(
    (row) => {
      const sourceType = row.source_type as "ai" | "manual";
      const reqId = row.requirement_id
        ? (reqUuidToSourceId.get(row.requirement_id as string) ?? "manual")
        : "manual";
      return {
        id: row.id as string,
        requirementId: sourceType === "manual" ? "manual" : reqId,
        title: row.title as string,
        isCompleted: Boolean(row.is_completed),
        source: sourceType,
        isEdited: Boolean(row.is_edited),
      };
    }
  );

  const questions: WorkspaceQuestion[] = (qRes.data ?? []).map((row) => {
    const sourceType = row.source_type as "ai" | "manual";
    const reqId = row.requirement_id
      ? (reqUuidToSourceId.get(row.requirement_id as string) ?? "manual")
      : "manual";
    const stableQuestionId =
      (row.stable_question_id as string | null) ?? (row.id as string);
    return {
      id: stableQuestionId,
      stableQuestionId,
      requirementId: sourceType === "manual" ? "manual" : reqId,
      question: row.question as string,
      priority: row.priority as ClarificationPriority,
      reason: row.reason as string,
      source: sourceType,
      isEdited: Boolean(row.is_edited),
    };
  });

  return {
    id: project.id as string,
    title: project.title as string,
    scopeRevision:
      typeof project.scope_revision === "number"
        ? project.scope_revision
        : undefined,
    createdAt: project.created_at as string,
    updatedAt: project.updated_at as string,
    session: {
      originalResult,
      briefState: {
        draft: draftBrief,
        editedFields: diffBriefFields(baseOriginal.brief, draftBrief),
      },
      deliverables,
      questions,
    },
  };
}

export async function saveProjectAnalysisAtomically(
  supabase: SupabaseClient,
  input: SaveProjectRequest
): Promise<string> {
  const { data, error } = await supabase.rpc("save_project_analysis", {
    p_project_id: input.projectId ?? null,
    p_title: input.title,
    p_original_request: input.originalRequest,
    p_original_analysis: input.originalAnalysis,
    p_brief_json: input.brief,
    p_requirements: input.originalAnalysis.requirements,
    p_deliverables: input.deliverables,
    p_questions: input.questions,
  });

  if (error || !data || typeof data !== "string") {
    throw new Error(error?.message || "Failed to save project atomically.");
  }

  return data;
}

export async function renameUserProject(
  supabase: SupabaseClient,
  projectId: string,
  title: string
): Promise<{ id: string; title: string; updatedAt: string } | null> {
  const { data, error } = await supabase
    .from("projects")
    .update({ title })
    .eq("id", projectId)
    .select("id, title, updated_at")
    .maybeSingle();

  if (error) {
    throw new Error("Failed to rename project.");
  }
  if (!data) return null;

  return {
    id: data.id as string,
    title: data.title as string,
    updatedAt: data.updated_at as string,
  };
}

export async function deleteUserProject(
  supabase: SupabaseClient,
  projectId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("projects")
    .delete()
    .eq("id", projectId)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error("Failed to delete project.");
  }

  return Boolean(data?.id);
}

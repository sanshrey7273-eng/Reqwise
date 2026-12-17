import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { toWorkspaceContradictionItem } from "@/lib/verification/contradiction-detector";
import {
  mapContradictionEvidenceRow,
  mapContradictionRow,
  ResolveContradictionRequestSchema,
  StageRequirementContradictionsBatchSchema,
  validateContradictionEvidenceAgainstMessages,
  type RawContradictionEvidenceRow,
  type RawContradictionRow,
} from "@/lib/validation/contradiction-schema";
import type {
  ClientMessageItem,
  ProjectBrief,
  Requirement,
} from "@/types/analysis";
import type {
  ContradictionEvidenceRecord,
  RequirementContradictionRecord,
  ResolveContradictionInput,
  StageRequirementContradictionInput,
  WorkspaceContradictionItem,
} from "@/types/contradiction";
import type {
  WorkspaceDeliverable,
  WorkspaceQuestion,
} from "@/types/workspace";

const SAFE_CONTRADICTION_COLUMNS =
  "id, project_id, affected_requirement_id, affected_source_requirement_id, category, title, explanation, severity, detection_method, detected_at, detected_scope_revision, dedupe_key, resolution_status, resolution_action, resolution_explanation, resolution_value, metadata, resolved_at, resolved_by, created_at, updated_at";

const SAFE_CONTRADICTION_EVIDENCE_COLUMNS =
  "id, project_id, contradiction_id, role, source_type, message_id, answer_id, requirement_evidence_id, relevant_requirement_id, relevant_source_requirement_id, source_sequence, source_label, evidence_quote, evidence_start, evidence_end, sort_order, created_at";

/**
 * Loads persisted contradictions and multi-source evidence for an owned project.
 * Legacy Round 2 / Phase 11 / Phase 12 projects without contradictions safely return [].
 */
export async function listProjectContradictions(
  supabase: SupabaseClient,
  projectId: string
): Promise<RequirementContradictionRecord[]> {
  const { data: contraRows, error: contraErr } = await supabase
    .from("requirement_contradictions")
    .select(SAFE_CONTRADICTION_COLUMNS)
    .eq("project_id", projectId)
    .order("detected_at", { ascending: false });

  if (contraErr) {
    if (contraErr.code === "42P01" || contraErr.code === "PGRST205") {
      return [];
    }
    throw new Error("Failed to load project contradictions.");
  }

  const typedContras = (contraRows ?? []) as RawContradictionRow[];
  if (typedContras.length === 0) {
    return [];
  }

  const contradictionIds = typedContras.map((c) => c.id);
  const { data: evRows, error: evErr } = await supabase
    .from("contradiction_evidence")
    .select(SAFE_CONTRADICTION_EVIDENCE_COLUMNS)
    .eq("project_id", projectId)
    .in("contradiction_id", contradictionIds)
    .order("sort_order", { ascending: true });

  if (evErr) {
    throw new Error("Failed to load contradiction evidence.");
  }

  const evidenceByContradiction = new Map<string, ContradictionEvidenceRecord[]>();
  for (const rawEv of (evRows ?? []) as RawContradictionEvidenceRow[]) {
    const mapped = mapContradictionEvidenceRow(rawEv);
    const list = evidenceByContradiction.get(mapped.contradictionId) ?? [];
    list.push(mapped);
    evidenceByContradiction.set(mapped.contradictionId, list);
  }

  return typedContras.map((row) =>
    mapContradictionRow(row, evidenceByContradiction.get(row.id) ?? [])
  );
}

/**
 * Batch-loads contradictions grouped by project ID for dashboard readiness summaries.
 */
export async function listWorkspaceContradictionsByProjectIds(
  supabase: SupabaseClient,
  projectIds: string[]
): Promise<Map<string, WorkspaceContradictionItem[]>> {
  const resultMap = new Map<string, WorkspaceContradictionItem[]>();
  for (const id of projectIds) {
    resultMap.set(id, []);
  }
  if (projectIds.length === 0) return resultMap;

  const { data: contraRows, error: contraErr } = await supabase
    .from("requirement_contradictions")
    .select(SAFE_CONTRADICTION_COLUMNS)
    .in("project_id", projectIds)
    .order("detected_at", { ascending: false });

  if (contraErr) {
    if (contraErr.code === "42P01" || contraErr.code === "PGRST205") {
      return resultMap;
    }
    throw new Error("Failed to load project contradictions.");
  }

  const typedContras = (contraRows ?? []) as RawContradictionRow[];
  if (typedContras.length === 0) return resultMap;

  const contradictionIds = typedContras.map((c) => c.id);
  const { data: evRows, error: evErr } = await supabase
    .from("contradiction_evidence")
    .select(SAFE_CONTRADICTION_EVIDENCE_COLUMNS)
    .in("contradiction_id", contradictionIds)
    .order("sort_order", { ascending: true });

  if (evErr) {
    throw new Error("Failed to load contradiction evidence.");
  }

  const evidenceByContradiction = new Map<string, ContradictionEvidenceRecord[]>();
  for (const rawEv of (evRows ?? []) as RawContradictionEvidenceRow[]) {
    const mapped = mapContradictionEvidenceRow(rawEv);
    const list = evidenceByContradiction.get(mapped.contradictionId) ?? [];
    list.push(mapped);
    evidenceByContradiction.set(mapped.contradictionId, list);
  }

  for (const row of typedContras) {
    const mapped = toWorkspaceContradictionItem(
      mapContradictionRow(row, evidenceByContradiction.get(row.id) ?? [])
    );
    const bucket = resultMap.get(row.project_id) ?? [];
    bucket.push(mapped);
    resultMap.set(row.project_id, bucket);
  }

  return resultMap;
}

/**
 * Stages validated contradictions via transactional RPC without mutating
 * approved project scope or immutable source messages.
 */
export async function stageProjectContradictions(
  supabase: SupabaseClient,
  projectId: string,
  expectedScopeRevision: number,
  contradictions: StageRequirementContradictionInput[]
): Promise<Array<{ contradictionId: string; dedupeKey: string }>> {
  const parsed = StageRequirementContradictionsBatchSchema.parse({
    projectId,
    expectedScopeRevision,
    contradictions,
  });

  if (parsed.contradictions.length === 0) {
    return [];
  }

  const { data, error } = await supabase.rpc("stage_requirement_contradictions", {
    p_project_id: parsed.projectId,
    p_expected_scope_revision: parsed.expectedScopeRevision,
    p_contradictions: parsed.contradictions,
  });

  if (error) {
    throw new Error(error.message || "Failed to stage requirement contradictions.");
  }

  return ((data ?? []) as Array<{ contradiction_id: string; dedupe_key: string }>).map(
    (row) => ({
      contradictionId: row.contradiction_id,
      dedupeKey: row.dedupe_key,
    })
  );
}

/**
 * Applies an explicit engineer lifecycle decision to an open contradiction
 * via transactional RPC guarded by scope_revision and state transitions.
 */
export async function resolveProjectContradiction(
  supabase: SupabaseClient,
  input: ResolveContradictionInput
): Promise<{
  contradictionId: string;
  resolutionStatus: string;
  resolvedAt: string;
}> {
  const parsed = ResolveContradictionRequestSchema.parse(input);

  const { data, error } = await supabase.rpc("resolve_requirement_contradiction", {
    p_contradiction_id: parsed.contradictionId,
    p_expected_scope_revision: parsed.expectedScopeRevision,
    p_resolution_status: parsed.resolutionStatus,
    p_resolution_action: parsed.resolutionAction,
    p_resolution_explanation: parsed.resolutionExplanation ?? null,
    p_resolution_value: parsed.resolutionValue ?? null,
  });

  if (error) {
    throw new Error(error.message || "Failed to resolve contradiction.");
  }

  const row = (
    data as Array<{
      contradiction_id: string;
      resolution_status: string;
      resolved_at: string;
    }> | null
  )?.[0];

  if (!row) {
    throw new Error("Contradiction resolution returned no result.");
  }

  return {
    contradictionId: row.contradiction_id,
    resolutionStatus: row.resolution_status,
    resolvedAt: row.resolved_at,
  };
}

function buildStageInputsFromWorkspaceContradictions(
  contradictions: WorkspaceContradictionItem[],
  persistedMessages: Array<Pick<ClientMessageItem, "id" | "sequenceNumber" | "body"> & { label?: string }>
): StageRequirementContradictionInput[] {
  const msgById = new Map(persistedMessages.map((m) => [m.id, m]));
  const msgBySeq = new Map(persistedMessages.map((m) => [m.sequenceNumber, m]));
  const staged: StageRequirementContradictionInput[] = [];

  for (const item of contradictions) {
    const mappedEv = item.evidence
      .map((ev) => {
        if (ev.sourceType === "clarification_answer") {
          return {
            role: ev.role,
            sourceType: "clarification_answer" as const,
            messageId: null,
            answerId: ev.answerId ?? null,
            relevantSourceRequirementId: ev.relevantSourceRequirementId ?? null,
            sourceSequence: null,
            sourceLabel: ev.sourceLabel,
            evidenceQuote: ev.evidenceQuote,
            evidenceStart: null,
            evidenceEnd: null,
          };
        }

        const matchedMsg =
          (ev.messageId ? msgById.get(ev.messageId) : undefined) ??
          (ev.sourceSequence ? msgBySeq.get(ev.sourceSequence) : undefined) ??
          msgBySeq.get(1);
        if (!matchedMsg) return null;

        return {
          role: ev.role,
          sourceType: "client_message" as const,
          messageId: matchedMsg.id,
          answerId: null,
          relevantSourceRequirementId: ev.relevantSourceRequirementId ?? null,
          sourceSequence: matchedMsg.sequenceNumber,
          sourceLabel: matchedMsg.label ?? ev.sourceLabel,
          evidenceQuote: ev.evidenceQuote,
          evidenceStart: ev.evidenceStart,
          evidenceEnd: ev.evidenceEnd,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (mappedEv.length < 2) continue;

    const candidate: StageRequirementContradictionInput = {
      dedupeKey: item.dedupeKey,
      affectedSourceRequirementId: item.affectedSourceRequirementId,
      category: item.category,
      title: item.title,
      explanation: item.explanation,
      severity: item.severity,
      detectionMethod: item.detectionMethod,
      metadata: {
        subtype: item.subtype,
        impactSummary: item.impactSummary,
        severityReason: item.severityReason,
        suggestedQuestion: item.suggestedQuestion,
        ...(item.linkedQuestionId ? { linkedQuestionId: item.linkedQuestionId } : {}),
      },
      evidence: mappedEv,
    };

    const check = validateContradictionEvidenceAgainstMessages(
      [candidate],
      persistedMessages
    );
    if (check.valid) {
      staged.push(candidate);
    }
  }

  return staged;
}

export async function syncContradictionsForPersistedProject(options: {
  supabase: SupabaseClient;
  projectId: string;
  expectedScopeRevision: number;
  contradictions: WorkspaceContradictionItem[];
  persistedMessages: Pick<ClientMessageItem, "id" | "sequenceNumber" | "body" | "label">[];
  mode: "stage" | "reconcile";
}): Promise<void> {
  const { supabase, projectId, expectedScopeRevision, contradictions, persistedMessages, mode } =
    options;

  const stageInputs = buildStageInputsFromWorkspaceContradictions(
    contradictions,
    persistedMessages
  );

  if (mode === "stage") {
    if (stageInputs.length === 0) return;
    const stagedRows = await stageProjectContradictions(
      supabase,
      projectId,
      expectedScopeRevision,
      stageInputs
    );

    // Preserve any pre-save guest resolutions on initial save cleanly
    const byDedupe = new Map(contradictions.map((c) => [c.dedupeKey, c]));
    for (const s of stagedRows) {
      const orig = byDedupe.get(s.dedupeKey);
      if (
        orig &&
        (orig.resolutionStatus === "resolved" || orig.resolutionStatus === "dismissed") &&
        orig.resolutionAction
      ) {
        await resolveProjectContradiction(supabase, {
          contradictionId: s.contradictionId,
          expectedScopeRevision,
          resolutionStatus: orig.resolutionStatus,
          resolutionAction: orig.resolutionAction,
          resolutionExplanation: orig.resolutionExplanation,
          resolutionValue: orig.resolutionValue,
        });
      }
    }
    return;
  }

  const parsedBatch = StageRequirementContradictionsBatchSchema.parse({
    projectId,
    expectedScopeRevision,
    contradictions: stageInputs,
  });

  const { error } = await supabase.rpc(
    "sync_project_contradictions_after_reanalysis",
    {
      p_project_id: parsedBatch.projectId,
      p_expected_scope_revision: parsedBatch.expectedScopeRevision,
      p_contradictions: parsedBatch.contradictions,
    }
  );

  if (error) {
    throw new Error(
      error.message || "Failed to synchronize contradictions after reanalysis."
    );
  }
}

export async function resolveProjectContradictionAtomically(options: {
  supabase: SupabaseClient;
  contradictionId: string;
  expectedScopeRevision: number;
  resolutionStatus: "resolved" | "dismissed";
  resolutionAction: ResolveContradictionInput["resolutionAction"];
  resolutionExplanation?: string | null;
  resolutionValue?: Record<string, unknown> | null;
  briefJson?: ProjectBrief | null;
  requirements?: Requirement[] | null;
  deliverables?: WorkspaceDeliverable[] | null;
  questions?: WorkspaceQuestion[] | null;
}): Promise<
  | {
      ok: true;
      contradictionId: string;
      resolutionStatus: string;
      resolvedAt: string;
      newScopeRevision: number;
    }
  | { ok: false; status: 400 | 404 | 409 | 500; code: string; message: string }
> {
  const { data, error } = await options.supabase.rpc(
    "resolve_project_contradiction_atomic",
    {
      p_contradiction_id: options.contradictionId,
      p_expected_scope_revision: options.expectedScopeRevision,
      p_resolution_status: options.resolutionStatus,
      p_resolution_action: options.resolutionAction,
      p_resolution_explanation: options.resolutionExplanation ?? null,
      p_resolution_value: options.resolutionValue ?? null,
      p_brief_json: options.briefJson ?? null,
      p_requirements: options.requirements ?? null,
      p_deliverables: options.deliverables ?? null,
      p_questions: options.questions ?? null,
    }
  );

  if (error) {
    const code = error.code ?? "";
    const msg = error.message ?? "";
    if (code === "40001" || msg.includes("STALE_SCOPE_REVISION")) {
      return {
        ok: false,
        status: 409,
        code: "STALE_SCOPE_REVISION",
        message:
          "Project scope changed in another tab or session. Reloading latest project state.",
      };
    }
    if (msg.includes("CONFLICT_ALREADY_RESOLVED")) {
      return {
        ok: false,
        status: 409,
        code: "CONFLICT_ALREADY_RESOLVED",
        message: "This conflict has already been resolved or dismissed.",
      };
    }
    if (code === "42501") {
      return {
        ok: false,
        status: 404,
        code: "NOT_FOUND",
        message: "Contradiction not found or access denied.",
      };
    }
    if (code === "22023" || code === "23503" || code === "23514") {
      return {
        ok: false,
        status: 400,
        code: "VALIDATION_ERROR",
        message: msg || "Invalid contradiction resolution state.",
      };
    }
    return {
      ok: false,
      status: 500,
      code: "DB_ERROR",
      message: "Unable to resolve contradiction cleanly.",
    };
  }

  const row = (
    data as Array<{
      contradiction_id: string;
      resolution_status: string;
      resolved_at: string;
      new_scope_revision: number;
    }> | null
  )?.[0];

  if (!row) {
    return {
      ok: false,
      status: 500,
      code: "DB_ERROR",
      message: "Resolution RPC returned no updated state.",
    };
  }

  return {
    ok: true,
    contradictionId: row.contradiction_id,
    resolutionStatus: row.resolution_status,
    resolvedAt: row.resolved_at,
    newScopeRevision: Number(row.new_scope_revision),
  };
}

export async function linkContradictionQuestionAtomically(options: {
  supabase: SupabaseClient;
  contradictionId: string;
  expectedScopeRevision: number;
  stableQuestionId: string;
  question: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  reason: string;
}): Promise<
  | {
      ok: true;
      questionStableId: string;
      newScopeRevision: number;
      deduplicated: boolean;
    }
  | { ok: false; status: 400 | 404 | 409 | 500; code: string; message: string }
> {
  const { data, error } = await options.supabase.rpc(
    "link_contradiction_clarification_question",
    {
      p_contradiction_id: options.contradictionId,
      p_expected_scope_revision: options.expectedScopeRevision,
      p_stable_question_id: options.stableQuestionId,
      p_question: options.question,
      p_priority: options.priority,
      p_reason: options.reason,
    }
  );

  if (error) {
    const code = error.code ?? "";
    const msg = error.message ?? "";
    if (code === "40001" || msg.includes("STALE_SCOPE_REVISION")) {
      return {
        ok: false,
        status: 409,
        code: "STALE_SCOPE_REVISION",
        message:
          "Project scope changed before adding question. Reloading latest project state.",
      };
    }
    if (code === "42501") {
      return {
        ok: false,
        status: 404,
        code: "NOT_FOUND",
        message: "Contradiction not found or access denied.",
      };
    }
    return {
      ok: false,
      status: 500,
      code: "DB_ERROR",
      message: "Unable to save clarification question.",
    };
  }

  const row = (
    data as Array<{
      question_stable_id: string;
      new_scope_revision: number;
      deduplicated: boolean;
    }> | null
  )?.[0];

  if (!row) {
    return {
      ok: false,
      status: 500,
      code: "DB_ERROR",
      message: "Failed to return linked question identifier.",
    };
  }

  return {
    ok: true,
    questionStableId: row.question_stable_id,
    newScopeRevision: Number(row.new_scope_revision),
    deduplicated: Boolean(row.deduplicated),
  };
}

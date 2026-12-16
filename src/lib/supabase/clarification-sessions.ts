import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  runClarificationProposalPipeline,
  type ClarificationProposalProvider,
  type ReclassifyProjectContext,
} from "@/lib/ai/clarify-reclassify";
import { getSavedProjectById } from "@/lib/supabase/projects";
import {
  buildClarificationShareUrl,
  computeExpirationIso,
  generateClarificationToken,
  hashClarificationToken,
} from "@/lib/security/clarification-tokens";
import {
  computeEffectiveSessionStatus,
  toSafeClarificationSessionDto,
  type RawClarificationSessionRow,
} from "@/lib/validation/clarification-schema";
import type {
  ClarificationAnswerStatus,
  ClarificationSessionDetailDto,
  ClarificationSessionDetailQuestionDto,
  ClarificationSessionDto,
  CreateProjectClarificationSessionPayload,
  CreateProjectClarificationSessionResponse,
  GenerateClarificationProposalsResponse,
  ProposalEvidenceProvenance,
  ProposalReviewStatus,
  ProposalTargetType,
  RequirementChangeProposalRecord,
  ReviewClarificationProposalsResponse,
} from "@/types/clarification";
import type { ClarificationPriority, RequirementStatus } from "@/types/analysis";

const SAFE_SESSION_SELECT_COLUMNS =
  "id, project_id, status, client_label, expires_at, created_at, updated_at, submitted_at, revoked_at";

export type ClarificationServiceError = {
  ok: false;
  status: 400 | 404 | 409 | 500;
  code: string;
  message: string;
};

async function verifyOwnedProjectExists(
  supabase: SupabaseClient,
  projectId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .maybeSingle();

  if (error) {
    throw new Error("Failed to verify project access.");
  }
  return Boolean(data?.id);
}

async function fetchQuestionCountsBySession(
  supabase: SupabaseClient,
  projectId: string,
  sessionIds: string[]
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (sessionIds.length === 0) return counts;

  const { data, error } = await supabase
    .from("clarification_session_questions")
    .select("session_id")
    .eq("project_id", projectId)
    .in("session_id", sessionIds);

  if (error) {
    throw new Error("Failed to count clarification session questions.");
  }

  for (const row of data ?? []) {
    const sid = row.session_id as string;
    counts.set(sid, (counts.get(sid) ?? 0) + 1);
  }
  return counts;
}

export async function listProjectClarificationSessions(
  supabase: SupabaseClient,
  projectId: string,
  nowMs: number = Date.now()
): Promise<
  | { ok: true; sessions: ClarificationSessionDto[] }
  | ClarificationServiceError
> {
  const ownsProject = await verifyOwnedProjectExists(supabase, projectId);
  if (!ownsProject) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Project not found.",
    };
  }

  const { data: rows, error } = await supabase
    .from("clarification_sessions")
    .select(SAFE_SESSION_SELECT_COLUMNS)
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return {
      ok: false,
      status: 500,
      code: "DB_ERROR",
      message: "Unable to load clarification sessions.",
    };
  }

  const typedRows = (rows ?? []) as RawClarificationSessionRow[];
  const sessionIds = typedRows.map((row) => row.id);
  const countMap = await fetchQuestionCountsBySession(
    supabase,
    projectId,
    sessionIds
  );

  const sessions: ClarificationSessionDto[] = typedRows.map((row) =>
    toSafeClarificationSessionDto(row, countMap.get(row.id) ?? 0, nowMs)
  );

  return { ok: true, sessions };
}

export async function createProjectClarificationSession(
  supabase: SupabaseClient,
  projectId: string,
  payload: CreateProjectClarificationSessionPayload
): Promise<
  | { ok: true; data: CreateProjectClarificationSessionResponse }
  | ClarificationServiceError
> {
  const ownsProject = await verifyOwnedProjectExists(supabase, projectId);
  if (!ownsProject) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Project not found.",
    };
  }

  const stableIds = payload.questions.map((q) => q.stableQuestionId);
  const { data: savedQuestions, error: qError } = await supabase
    .from("clarification_questions")
    .select("id, stable_question_id, priority, reason")
    .eq("project_id", projectId)
    .in("stable_question_id", stableIds);

  if (qError) {
    return {
      ok: false,
      status: 500,
      code: "DB_ERROR",
      message: "Unable to verify selected project questions.",
    };
  }

  const questionMap = new Map<
    string,
    { id: string; stable_question_id: string; priority: string; reason: string }
  >();
  for (const row of savedQuestions ?? []) {
    questionMap.set(row.stable_question_id as string, {
      id: row.id as string,
      stable_question_id: row.stable_question_id as string,
      priority: row.priority as string,
      reason: (row.reason as string) ?? "",
    });
  }

  if (questionMap.size !== stableIds.length) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_QUESTION_REFERENCE",
      message:
        "One or more selected questions are not saved on this project. Save your project first and try again.",
    };
  }

  const rawToken = generateClarificationToken();
  const tokenHash = hashClarificationToken(rawToken);
  const expiresAt = computeExpirationIso(payload.expiryDays);
  const { shareUrl, isLocalOnly } = buildClarificationShareUrl(rawToken);

  const rpcQuestions = payload.questions.map((selected) => {
    const dbQuestion = questionMap.get(selected.stableQuestionId)!;
    return {
      stableQuestionId: dbQuestion.stable_question_id,
      questionText: selected.questionText,
      priority: dbQuestion.priority,
      reason: dbQuestion.reason,
      isRequired: selected.isRequired,
    };
  });

  const { data: sessionId, error: rpcError } = await supabase.rpc(
    "create_clarification_session",
    {
      p_project_id: projectId,
      p_token_hash: tokenHash,
      p_expires_at: expiresAt,
      p_client_label: payload.clientLabel ?? null,
      p_questions: rpcQuestions,
    }
  );

  if (rpcError || typeof sessionId !== "string") {
    return {
      ok: false,
      status: 500,
      code: "SESSION_CREATE_FAILED",
      message: "Unable to create clarification link right now.",
    };
  }

  const { data: createdRow, error: fetchError } = await supabase
    .from("clarification_sessions")
    .select(SAFE_SESSION_SELECT_COLUMNS)
    .eq("id", sessionId)
    .eq("project_id", projectId)
    .maybeSingle();

  if (fetchError || !createdRow) {
    return {
      ok: false,
      status: 500,
      code: "DB_ERROR",
      message: "Clarification link created, but session metadata could not be loaded.",
    };
  }

  const session = toSafeClarificationSessionDto(
    createdRow as RawClarificationSessionRow,
    rpcQuestions.length
  );

  const notice = isLocalOnly
    ? "Development link (localhost-only). Public client Q&A submission is active."
    : "Copy this link now—raw tokens are not stored and cannot be viewed again. Public client Q&A submission is active.";

  return {
    ok: true,
    data: {
      session,
      shareUrl,
      isLocalOnly,
      publicFormReady: true,
      questionnaireReady: true,
      submissionReady: true,
      notice,
    },
  };
}

export async function revokeProjectClarificationSession(
  supabase: SupabaseClient,
  projectId: string,
  sessionId: string
): Promise<
  | { ok: true; session: ClarificationSessionDto }
  | ClarificationServiceError
> {
  const ownsProject = await verifyOwnedProjectExists(supabase, projectId);
  if (!ownsProject) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Project not found.",
    };
  }

  const { data: existing, error: fetchErr } = await supabase
    .from("clarification_sessions")
    .select(SAFE_SESSION_SELECT_COLUMNS)
    .eq("id", sessionId)
    .eq("project_id", projectId)
    .maybeSingle();

  if (fetchErr) {
    return {
      ok: false,
      status: 500,
      code: "DB_ERROR",
      message: "Unable to verify clarification session.",
    };
  }

  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Clarification session not found for this project.",
    };
  }

  const typedExisting = existing as RawClarificationSessionRow;
  const effectiveStatus = computeEffectiveSessionStatus(
    typedExisting.status,
    typedExisting.expires_at
  );

  if (effectiveStatus === "revoked") {
    return {
      ok: false,
      status: 409,
      code: "SESSION_ALREADY_REVOKED",
      message: "This clarification link has already been revoked.",
    };
  }

  if (effectiveStatus === "submitted") {
    return {
      ok: false,
      status: 409,
      code: "SESSION_ALREADY_SUBMITTED",
      message: "Submitted clarification links cannot be revoked.",
    };
  }

  if (effectiveStatus === "expired") {
    return {
      ok: false,
      status: 409,
      code: "SESSION_EXPIRED",
      message: "Expired clarification links cannot be revoked.",
    };
  }

  const { error: revokeErr } = await supabase.rpc(
    "revoke_clarification_session",
    { p_session_id: sessionId }
  );

  if (revokeErr) {
    return {
      ok: false,
      status: 409,
      code: "REVOKE_REJECTED",
      message: "Unable to revoke clarification link because its state changed.",
    };
  }

  const [{ data: updatedRow, error: reloadErr }, counts] = await Promise.all([
    supabase
      .from("clarification_sessions")
      .select(SAFE_SESSION_SELECT_COLUMNS)
      .eq("id", sessionId)
      .eq("project_id", projectId)
      .maybeSingle(),
    fetchQuestionCountsBySession(supabase, projectId, [sessionId]),
  ]);

  if (reloadErr || !updatedRow) {
    return {
      ok: false,
      status: 500,
      code: "DB_ERROR",
      message: "Clarification link revoked, but updated status could not be loaded.",
    };
  }

  return {
    ok: true,
    session: toSafeClarificationSessionDto(
      updatedRow as RawClarificationSessionRow,
      counts.get(sessionId) ?? 0
    ),
  };
}

export function mapProposalRow(
  row: Record<string, unknown>
): RequirementChangeProposalRecord {
  return {
    id: row.id as string,
    projectId: row.project_id as string,
    sessionId: row.session_id as string,
    sourceAnswerId: row.source_answer_id as string,
    targetType: row.target_type as ProposalTargetType,
    targetIdentifier: row.target_identifier as string,
    targetRequirementId: (row.target_requirement_id as string | null) ?? null,
    previousValue: (row.previous_value as Record<string, unknown>) ?? {},
    proposedValue: (row.proposed_value as Record<string, unknown>) ?? {},
    proposedStatus: (row.proposed_status as RequirementStatus | null) ?? null,
    evidenceProvenance: row.evidence_provenance as ProposalEvidenceProvenance,
    explanation: row.explanation as string,
    baseScopeRevision: Number(row.base_scope_revision ?? 1),
    reviewStatus: row.review_status as ProposalReviewStatus,
    createdAt: row.created_at as string,
    reviewedAt: (row.reviewed_at as string | null) ?? null,
    reviewedBy: (row.reviewed_by as string | null) ?? null,
  };
}

export async function getProjectClarificationSessionDetail(
  supabase: SupabaseClient,
  projectId: string,
  sessionId: string,
  nowMs: number = Date.now()
): Promise<
  | { ok: true; detail: ClarificationSessionDetailDto }
  | ClarificationServiceError
> {
  const ownsProject = await verifyOwnedProjectExists(supabase, projectId);
  if (!ownsProject) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Project not found.",
    };
  }

  const { data: sessionRow, error: sessionErr } = await supabase
    .from("clarification_sessions")
    .select(SAFE_SESSION_SELECT_COLUMNS)
    .eq("id", sessionId)
    .eq("project_id", projectId)
    .maybeSingle();

  if (sessionErr) {
    return {
      ok: false,
      status: 500,
      code: "DB_ERROR",
      message: "Unable to load clarification session details.",
    };
  }

  if (!sessionRow) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Clarification session not found for this project.",
    };
  }

  const [questionsRes, answersRes, proposalsRes] = await Promise.all([
    supabase
      .from("clarification_session_questions")
      .select(
        "id, stable_question_id, target_source_requirement_id, question_text, priority, is_required, sort_order"
      )
      .eq("session_id", sessionId)
      .eq("project_id", projectId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("clarification_answers")
      .select("id, session_question_id, answer_status, answer_text, submitted_at")
      .eq("session_id", sessionId)
      .eq("project_id", projectId),
    supabase
      .from("requirement_change_proposals")
      .select(
        "id, project_id, session_id, source_answer_id, target_type, target_identifier, target_requirement_id, previous_value, proposed_value, proposed_status, evidence_provenance, explanation, base_scope_revision, review_status, created_at, reviewed_at, reviewed_by"
      )
      .eq("session_id", sessionId)
      .eq("project_id", projectId)
      .order("created_at", { ascending: true }),
  ]);

  if (questionsRes.error || answersRes.error || proposalsRes.error) {
    return {
      ok: false,
      status: 500,
      code: "DB_ERROR",
      message: "Unable to load clarification answers and proposals.",
    };
  }

  const answerMap = new Map<
    string,
    {
      id: string;
      answerStatus: ClarificationAnswerStatus;
      answerText: string | null;
      submittedAt: string;
    }
  >();

  for (const row of answersRes.data ?? []) {
    answerMap.set(row.session_question_id as string, {
      id: row.id as string,
      answerStatus: row.answer_status as ClarificationAnswerStatus,
      answerText: (row.answer_text as string | null) ?? null,
      submittedAt: row.submitted_at as string,
    });
  }

  const questions: ClarificationSessionDetailQuestionDto[] = (
    questionsRes.data ?? []
  ).map((row) => ({
    id: row.id as string,
    stableQuestionId: row.stable_question_id as string,
    targetSourceRequirementId:
      (row.target_source_requirement_id as string | null) ?? null,
    questionText: row.question_text as string,
    priority: row.priority as ClarificationPriority,
    isRequired: Boolean(row.is_required),
    sortOrder: Number(row.sort_order ?? 0),
    answer: answerMap.get(row.id as string) ?? null,
  }));

  const proposals = (proposalsRes.data ?? []).map((row) =>
    mapProposalRow(row as Record<string, unknown>)
  );

  return {
    ok: true,
    detail: {
      session: toSafeClarificationSessionDto(
        sessionRow as RawClarificationSessionRow,
        questions.length,
        nowMs
      ),
      questions,
      proposals,
    },
  };
}

export async function stageProposalsForProjectSession(
  supabase: SupabaseClient,
  projectId: string,
  sessionId: string,
  options: {
    regenerate: boolean;
    provider: ClarificationProposalProvider;
  }
): Promise<
  | { ok: true; data: GenerateClarificationProposalsResponse }
  | ClarificationServiceError
> {
  const detailRes = await getProjectClarificationSessionDetail(
    supabase,
    projectId,
    sessionId
  );
  if (!detailRes.ok) {
    return detailRes;
  }

  const { detail } = detailRes;
  if (detail.session.status !== "submitted") {
    return {
      ok: false,
      status: 409,
      code: "SESSION_NOT_SUBMITTED",
      message: "Proposals can only be generated after the client submits answers.",
    };
  }

  const hasPending = detail.proposals.some((p) => p.reviewStatus === "pending");
  if (hasPending && !options.regenerate) {
    return {
      ok: false,
      status: 409,
      code: "DUPLICATE_PENDING_PROPOSALS",
      message:
        "Pending proposals already exist for this session. Review them or regenerate to replace pending proposals.",
    };
  }

  const answeredQuestions = detail.questions.filter(
    (
      q
    ): q is ClarificationSessionDetailQuestionDto & {
      answer: NonNullable<ClarificationSessionDetailQuestionDto["answer"]>;
    } => q.answer !== null
  );

  if (answeredQuestions.length === 0) {
    return {
      ok: false,
      status: 409,
      code: "NO_SUBMITTED_ANSWERS",
      message: "No submitted clarification answers found for this session.",
    };
  }

  const hasDirectAnswers = answeredQuestions.some(
    (q) =>
      q.answer.answerStatus === "answered" &&
      Boolean(q.answer.answerText && q.answer.answerText.trim().length > 0)
  );

  if (!hasDirectAnswers) {
    return {
      ok: true,
      data: {
        createdCount: 0,
        proposals: detail.proposals,
        warnings: [
          "All client replies were marked Needs Discussion or Not Applicable. Unresolved items remain unchanged.",
        ],
      },
    };
  }

  const savedProject = await getSavedProjectById(supabase, projectId);
  if (!savedProject) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Project not found.",
    };
  }

  const context: ReclassifyProjectContext = {
    projectId,
    projectTitle: savedProject.title,
    scopeRevision: savedProject.scopeRevision ?? 1,
    sessionId,
    requirements: savedProject.session.originalResult.requirements,
    brief: savedProject.session.briefState.draft,
    existingDeliverables: savedProject.session.deliverables.map((d) => ({
      id: d.id,
      title: d.title,
      requirementId: d.requirementId,
    })),
    qaItems: answeredQuestions.map((q) => ({
      sessionQuestionId: q.id,
      stableQuestionId: q.stableQuestionId,
      targetSourceRequirementId: q.targetSourceRequirementId,
      questionText: q.questionText,
      answerId: q.answer.id,
      answerStatus: q.answer.answerStatus,
      answerText: q.answer.answerText,
    })),
  };

  const pipelineResult = await runClarificationProposalPipeline(
    context,
    options.provider
  );

  if (pipelineResult.proposals.length === 0) {
    const warnings = [...pipelineResult.warnings];
    if (warnings.length === 0) {
      warnings.push(
        "No verified requirement, brief, or deliverable changes could be proposed from these answers."
      );
    }
    if (hasPending && options.regenerate) {
      warnings.push(
        "Regeneration produced zero new verified proposals; existing pending proposals were preserved."
      );
    }
    return {
      ok: true,
      data: {
        createdCount: 0,
        proposals: detail.proposals,
        warnings,
      },
    };
  }

  const { data: createdIds, error: rpcErr } = await supabase.rpc(
    "create_requirement_change_proposals",
    {
      p_project_id: projectId,
      p_session_id: sessionId,
      p_proposals: pipelineResult.proposals,
      p_replace_pending: options.regenerate,
    }
  );

  if (rpcErr) {
    const msg = rpcErr.message ?? "";
    const code = rpcErr.code ?? "";
    if (code === "23505" || msg.includes("DUPLICATE_PENDING_PROPOSALS")) {
      return {
        ok: false,
        status: 409,
        code: "DUPLICATE_PENDING_PROPOSALS",
        message:
          "Pending proposals already exist for this session. Review them or regenerate to replace pending proposals.",
      };
    }
    if (code === "40001" || msg.includes("STALE_PROPOSAL")) {
      return {
        ok: false,
        status: 409,
        code: "STALE_PROPOSAL",
        message:
          "The project scope changed while analyzing answers. Please retry.",
      };
    }
    return {
      ok: false,
      status: 500,
      code: "DB_ERROR",
      message: "Unable to store generated change proposals.",
    };
  }

  const updatedDetailRes = await getProjectClarificationSessionDetail(
    supabase,
    projectId,
    sessionId
  );

  const createdCount = Array.isArray(createdIds)
    ? createdIds.length
    : pipelineResult.proposals.length;

  return {
    ok: true,
    data: {
      createdCount,
      proposals: updatedDetailRes.ok
        ? updatedDetailRes.detail.proposals
        : detail.proposals,
      warnings: pipelineResult.warnings,
    },
  };
}

export async function reviewProjectClarificationProposalsBatch(
  supabase: SupabaseClient,
  projectId: string,
  sessionId: string,
  proposalIds: string[],
  decision: Exclude<ProposalReviewStatus, "pending">
): Promise<
  | { ok: true; data: ReviewClarificationProposalsResponse }
  | ClarificationServiceError
> {
  const detailRes = await getProjectClarificationSessionDetail(
    supabase,
    projectId,
    sessionId
  );
  if (!detailRes.ok) {
    return detailRes;
  }

  const sessionProposalMap = new Map<string, RequirementChangeProposalRecord>();
  for (const proposal of detailRes.detail.proposals) {
    sessionProposalMap.set(proposal.id, proposal);
  }

  for (const proposalId of proposalIds) {
    const found = sessionProposalMap.get(proposalId);
    if (!found) {
      return {
        ok: false,
        status: 404,
        code: "PROPOSAL_NOT_FOUND",
        message: "One or more selected proposals do not belong to this session.",
      };
    }
    if (found.reviewStatus !== "pending") {
      return {
        ok: false,
        status: 409,
        code: "ALREADY_REVIEWED",
        message:
          "One or more selected proposals have already been reviewed. Reloading current state.",
      };
    }
  }

  const { data: reviewRows, error: reviewErr } = await supabase.rpc(
    "review_requirement_change_proposals_batch",
    {
      p_project_id: projectId,
      p_proposal_ids: proposalIds,
      p_decision: decision,
    }
  );

  if (reviewErr) {
    const code = reviewErr.code ?? "";
    const msg = reviewErr.message ?? "";

    if (code === "40001" || msg.includes("STALE_PROPOSAL")) {
      return {
        ok: false,
        status: 409,
        code: "STALE_PROPOSAL",
        message:
          "The project scope changed after these proposals were generated. Regenerate proposals against the latest project state.",
      };
    }
    if (msg.includes("CONFLICTING_PROPOSALS")) {
      return {
        ok: false,
        status: 409,
        code: "CONFLICTING_PROPOSALS",
        message:
          "Selected proposals target the same requirement or brief field. Approve conflicting proposals one at a time.",
      };
    }
    if (msg.includes("already been reviewed") || code === "23505") {
      return {
        ok: false,
        status: 409,
        code: "ALREADY_REVIEWED",
        message: "One or more selected proposals have already been reviewed.",
      };
    }

    return {
      ok: false,
      status: 500,
      code: "DB_ERROR",
      message: "Unable to apply proposal review decision.",
    };
  }

  const rowsArray = (reviewRows ?? []) as Array<{
    proposal_id?: string;
    review_status?: string;
    new_scope_revision?: number;
  }>;
  const newScopeRevision =
    typeof rowsArray[0]?.new_scope_revision === "number"
      ? rowsArray[0].new_scope_revision
      : 1;

  const afterDetailRes = await getProjectClarificationSessionDetail(
    supabase,
    projectId,
    sessionId
  );

  return {
    ok: true,
    data: {
      reviewedCount: proposalIds.length,
      decision,
      newScopeRevision,
      proposals: afterDetailRes.ok
        ? afterDetailRes.detail.proposals
        : detailRes.detail.proposals,
    },
  };
}

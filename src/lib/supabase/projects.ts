import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  runAnalysisPipeline,
  type ModelAnalysisProvider,
} from "@/lib/ai/analyze";
import {
  buildVerifiedProjectSummary,
  computeSummaryCounts,
} from "@/lib/formatters/brief-generator";
import { normalizeAndConsolidateDeliverables } from "@/lib/formatters/checklist-generator";
import {
  isPlaceholderOrStaleLine,
  syncResolvedPageCountAcrossAcceptance,
} from "@/lib/workspace/clarification-sync";
import { reconcileProjectState } from "@/lib/workspace/project-state-reconciler";
import { AnalysisResultSchema } from "@/lib/validation/analysis-schema";
import { calculateProjectReadiness } from "@/lib/readiness/readiness-calculator";
import { toWorkspaceContradictionItem } from "@/lib/verification/contradiction-detector";
import {
  listProjectContradictions,
  listWorkspaceContradictionsByProjectIds,
  syncContradictionsForPersistedProject,
} from "@/lib/supabase/contradictions";
import type { SaveProjectRequest } from "@/lib/validation/project-schema";
import type { RequirementProvenanceType } from "@/types/clarification";
import type { ReadinessReport } from "@/types/readiness";
import type {
  AnalysisResult,
  ClarificationPriority,
  ClientMessageAnalysisStatus,
  ClientMessageItem,
  ClientMessageSourceType,
  EvidenceReference,
  ProjectBrief,
  Requirement,
  RequirementCategory,
  RequirementStatus,
  SummaryCounts,
  VerificationStatus,
} from "@/types/analysis";
import type {
  ApprovedClarificationContext,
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
  readiness: ReadinessReport;
}

export interface SavedProjectRecord {
  id: string;
  title: string;
  scopeRevision?: number;
  createdAt: string;
  updatedAt: string;
  session: WorkspaceAnalysisSession;
}

function nextContradictionDummyRemovedUNUSED(): never {
  throw new Error("unused");
}
void nextContradictionDummyRemovedUNUSED;

export function computeManualEditedBriefFields(params: {
  projectTitle: string;
  originalBrief: ProjectBrief;
  draftBrief: ProjectBrief;
  autoSyncedBrief: ProjectBrief;
  approvedBriefValues: Map<BriefFieldKey, unknown[]>;
  requirements: Requirement[];
  contradictions: ReturnType<typeof toWorkspaceContradictionItem>[];
}): BriefFieldKey[] {
  const {
    projectTitle,
    originalBrief,
    draftBrief,
    autoSyncedBrief,
    approvedBriefValues,
    requirements,
    contradictions,
  } = params;
  const keys = Object.keys(originalBrief) as BriefFieldKey[];
  const edited: BriefFieldKey[] = [];

  for (const key of keys) {
    const draftVal = draftBrief[key];
    const draftJson = JSON.stringify(draftVal);
    if (draftJson === JSON.stringify(originalBrief[key])) continue;
    if (draftJson === JSON.stringify(autoSyncedBrief[key])) continue;

    // Empty arrays or pure placeholder lines on array brief sections are never manual edits
    if (
      Array.isArray(draftVal) &&
      (draftVal.length === 0 ||
        draftVal.every(
          (item) =>
            isPlaceholderOrStaleLine(item) ||
            item.trim().toLowerCase() === "none"
        ))
    ) {
      continue;
    }

    // Auto-generated projectOverview summaries are never manual edits unless freeform-altered
    if (key === "projectOverview" && typeof draftBrief.projectOverview === "string") {
      const ov = draftBrief.projectOverview.trim();
      if (
        ov.startsWith(`${projectTitle} —`) ||
        /\bConfirmed scope(?:\s*\(\d+\))?:/i.test(ov) ||
        /\bUnresolved decisions:\s*\d+/i.test(ov)
      ) {
        continue;
      }
    }

    // Check if value matches an approved clarification brief_field proposal (including reconciled page counts)
    const approvedList = approvedBriefValues.get(key) ?? [];
    if (
      approvedList.some((approvedVal) => {
        if (JSON.stringify(approvedVal) === draftJson) return true;
        if (
          key === "acceptanceCriteria" &&
          typeof approvedVal === "string" &&
          typeof draftBrief.acceptanceCriteria === "string"
        ) {
          const syncedApproved = syncResolvedPageCountAcrossAcceptance(
            approvedVal,
            requirements,
            contradictions
          );
          if (syncedApproved === draftBrief.acceptanceCriteria) return true;
        }
        return false;
      })
    ) {
      continue;
    }

    // Open-decisions cleared automatically ("None" or [] or system [CONFLICT PENDING])
    if (
      key === "openDecisions" &&
      Array.isArray(draftBrief.openDecisions) &&
      (draftBrief.openDecisions.length === 0 ||
        (draftBrief.openDecisions.length === 1 &&
          draftBrief.openDecisions[0]?.trim().toLowerCase() === "none"))
    ) {
      continue;
    }

    // System conflict-resolution updates to brief fields must NOT tag the field as hand-edited
    const resolvedContradictions = contradictions.filter(
      (c) => c.resolutionStatus === "resolved"
    );
    if (resolvedContradictions.length > 0) {
      if (
        key === "timeline" &&
        resolvedContradictions.some((c) => {
          const finalTxt =
            typeof c.resolutionValue?.finalRequirementText === "string"
              ? c.resolutionValue.finalRequirementText
              : "__NO_MATCH__";
          return (
            c.subtype === "deadline" &&
            typeof draftBrief.timeline === "string" &&
            (draftBrief.timeline.includes(finalTxt) ||
              /\(Human resolution\)$/i.test(draftBrief.timeline))
          );
        })
      ) {
        continue;
      }
      if (
        (key === "confirmedScope" || key === "functionalRequirements" || key === "constraintsAndExclusions") &&
        Array.isArray(draftBrief[key]) &&
        resolvedContradictions.some((c) => {
          const rawFinal = c.resolutionValue?.finalRequirementText;
          const resText = typeof rawFinal === "string" ? rawFinal.trim() : "";
          if (!resText) return false;
          const prefix = resText.slice(0, 40).toLowerCase();
          return (draftBrief[key] as string[]).some(
            (line) =>
              line.toLowerCase().includes(prefix) ||
              line.toLowerCase().startsWith("exclude ") ||
              line.toLowerCase().startsWith("human exclusion decision:")
          );
        })
      ) {
        continue;
      }
    }

    edited.push(key);
  }
  return edited;
}

async function countPendingSubmittedSessionsByProjectIds(
  supabase: SupabaseClient,
  projectIds: string[]
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  for (const id of projectIds) counts.set(id, 0);
  if (projectIds.length === 0) return counts;

  try {
    const [sessRes, propRes, ansRes] = await Promise.all([
      supabase
        .from("clarification_sessions")
        .select("id, project_id, status")
        .in("project_id", projectIds)
        .eq("status", "submitted"),
      supabase
        .from("requirement_change_proposals")
        .select("session_id, project_id, review_status")
        .in("project_id", projectIds),
      supabase
        .from("clarification_answers")
        .select("session_id, project_id, answer_status")
        .in("project_id", projectIds)
        .in("answer_status", ["answered", "needs_discussion"]),
    ]);

    if (sessRes.error || propRes.error || ansRes.error) {
      return counts;
    }

    const totalProposalsBySess = new Map<string, number>();
    const pendingProposalsBySess = new Map<string, number>();
    for (const row of propRes.data ?? []) {
      const sid = row.session_id as string;
      totalProposalsBySess.set(sid, (totalProposalsBySess.get(sid) ?? 0) + 1);
      if (row.review_status === "pending") {
        pendingProposalsBySess.set(
          sid,
          (pendingProposalsBySess.get(sid) ?? 0) + 1
        );
      }
    }

    const answerCountBySess = new Map<string, number>();
    for (const row of ansRes.data ?? []) {
      const sid = row.session_id as string;
      answerCountBySess.set(sid, (answerCountBySess.get(sid) ?? 0) + 1);
    }

    for (const row of sessRes.data ?? []) {
      const sid = row.id as string;
      const pid = row.project_id as string;
      const pendingProps = pendingProposalsBySess.get(sid) ?? 0;
      const totalProps = totalProposalsBySess.get(sid) ?? 0;
      const answers = answerCountBySess.get(sid) ?? 0;
      if (pendingProps > 0 || (answers > 0 && totalProps === 0)) {
        counts.set(pid, (counts.get(pid) ?? 0) + 1);
      }
    }

    return counts;
  } catch {
    return counts;
  }
}

export async function listUserProjects(
  supabase: SupabaseClient,
  userId: string
): Promise<DashboardProjectSummary[]> {
  const { data: projectRows, error: projectErr } = await supabase
    .from("projects")
    .select("id, title, original_request, original_analysis, created_at, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (projectErr) {
    throw new Error("Failed to load projects.");
  }

  const projects = projectRows ?? [];
  if (projects.length === 0) return [];

  const projectIds = projects.map((p) => p.id as string);
  const [
    reqRes,
    qRes,
    msgStatusRes,
    contradictionsByProject,
    pendingSubmittedMap,
  ] = await Promise.all([
    supabase
      .from("requirements")
      .select(
        "id, project_id, source_requirement_id, category, title, description, status, explanation, provenance_type"
      )
      .in("project_id", projectIds)
      .order("sort_order", { ascending: true }),
    supabase
      .from("clarification_questions")
      .select("id, stable_question_id, project_id, requirement_id, question, priority, reason")
      .in("project_id", projectIds)
      .order("sort_order", { ascending: true }),
    supabase
      .from("client_messages")
      .select("id, project_id, analysis_status")
      .in("project_id", projectIds),
    listWorkspaceContradictionsByProjectIds(supabase, projectIds),
    countPendingSubmittedSessionsByProjectIds(supabase, projectIds),
  ]);

  if (reqRes.error) {
    throw new Error("Failed to load project requirement statistics.");
  }

  const countsMap = new Map<string, SummaryCounts>();
  const reqsByProject = new Map<string, Requirement[]>();
  const reqUuidToSourceId = new Map<string, string>();

  for (const id of projectIds) {
    countsMap.set(id, { confirmed: 0, unclear: 0, missing: 0, total: 0 });
    reqsByProject.set(id, []);
  }

  for (const row of reqRes.data ?? []) {
    const pid = row.project_id as string;
    const reqUuid = row.id as string;
    const sourceReqId = row.source_requirement_id as string;
    reqUuidToSourceId.set(reqUuid, sourceReqId);

    const bucket = countsMap.get(pid);
    if (bucket) {
      const status = row.status as RequirementStatus;
      if (status === "confirmed") bucket.confirmed += 1;
      else if (status === "unclear") bucket.unclear += 1;
      else if (status === "missing") bucket.missing += 1;
      bucket.total += 1;
    }

    const reqList = reqsByProject.get(pid);
    if (reqList) {
      reqList.push({
        id: sourceReqId,
        category: row.category as RequirementCategory,
        title: (row.title as string) ?? "",
        description: (row.description as string) ?? "",
        status: row.status as RequirementStatus,
        evidenceQuote: null,
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus:
          row.status === "missing" ? "not_applicable" : "verified",
        explanation: (row.explanation as string) ?? "",
        provenanceType:
          (row.provenance_type as RequirementProvenanceType | undefined) ??
          "original_request",
      });
    }
  }

  const questionsByProject = new Map<string, WorkspaceQuestion[]>();
  for (const id of projectIds) questionsByProject.set(id, []);
  if (!qRes.error) {
    for (const row of qRes.data ?? []) {
      const pid = row.project_id as string;
      const qList = questionsByProject.get(pid);
      if (!qList) continue;
      const stableId =
        (row.stable_question_id as string | null) ?? (row.id as string);
      const reqId = row.requirement_id
        ? (reqUuidToSourceId.get(row.requirement_id as string) ?? "manual")
        : "manual";
      qList.push({
        id: stableId,
        stableQuestionId: stableId,
        requirementId: reqId,
        question: (row.question as string) ?? "",
        priority: row.priority as ClarificationPriority,
        reason: (row.reason as string) ?? "",
        source: "ai",
      });
    }
  }

  const messagesByProject = new Map<
    string,
    Array<Pick<ClientMessageItem, "id" | "analysisStatus">>
  >();
  for (const id of projectIds) messagesByProject.set(id, []);
  if (!msgStatusRes.error) {
    for (const row of msgStatusRes.data ?? []) {
      const pid = row.project_id as string;
      const list = messagesByProject.get(pid);
      if (!list) continue;
      list.push({
        id: row.id as string,
        analysisStatus:
          (row.analysis_status as ClientMessageAnalysisStatus | undefined) ??
          "analyzed",
      });
    }
  }

  return projects.map((p) => {
    const pid = p.id as string;
    const rawOriginal = p.original_analysis as
      | {
          conflictDetectionStatus?: "complete" | "partial";
          analysisWarnings?: string[];
        }
      | null
      | undefined;

    const projReqs = reqsByProject.get(pid) ?? [];
    const confirmedClarifiedReqIds = new Set(
      projReqs
        .filter(
          (r) =>
            r.status === "confirmed" &&
            r.provenanceType === "clarification_answer"
        )
        .map((r) => r.id)
    );
    const activeQuestions = (questionsByProject.get(pid) ?? []).filter(
      (q) => !confirmedClarifiedReqIds.has(q.requirementId)
    );

    const readiness = calculateProjectReadiness({
      projectTitle: p.title as string,
      originalRequest: (p.original_request as string | undefined) ?? "",
      requirements: projReqs,
      contradictions: contradictionsByProject.get(pid) ?? [],
      questions: activeQuestions,
      messages: messagesByProject.get(pid) ?? [],
      conflictDetectionStatus: rawOriginal?.conflictDetectionStatus ?? "complete",
      analysisWarnings: Array.isArray(rawOriginal?.analysisWarnings)
        ? rawOriginal.analysisWarnings
        : [],
      pendingSubmittedSessionsCount: pendingSubmittedMap.get(pid) ?? 0,
    });

    return {
      id: pid,
      title: p.title as string,
      createdAt: p.created_at as string,
      updatedAt: p.updated_at as string,
      counts: countsMap.get(pid) ?? {
        confirmed: 0,
        unclear: 0,
        missing: 0,
        total: 0,
      },
      readiness,
    };
  });
}

async function listApprovedClarificationsForProject(
  supabase: SupabaseClient,
  projectId: string,
  requirements: Requirement[]
): Promise<ApprovedClarificationContext[]> {
  try {
    const [propRes, ansRes, sqRes] = await Promise.all([
      supabase
        .from("requirement_change_proposals")
        .select("source_answer_id, reviewed_at")
        .eq("project_id", projectId)
        .eq("review_status", "approved"),
      supabase
        .from("clarification_answers")
        .select("id, session_question_id, answer_status, answer_text")
        .eq("project_id", projectId)
        .eq("answer_status", "answered"),
      supabase
        .from("clarification_session_questions")
        .select("id, stable_question_id, target_source_requirement_id, question_text")
        .eq("project_id", projectId),
    ]);

    if (propRes.error || ansRes.error || sqRes.error) {
      return [];
    }

    const approvedAnswerIds = new Map<string, string | null>();
    for (const row of propRes.data ?? []) {
      const aid = row.source_answer_id as string | null;
      if (aid) {
        approvedAnswerIds.set(aid, (row.reviewed_at as string | null) ?? null);
      }
    }
    for (const req of requirements) {
      if (req.provenanceType === "clarification_answer" && req.sourceAnswerId) {
        if (!approvedAnswerIds.has(req.sourceAnswerId)) {
          approvedAnswerIds.set(req.sourceAnswerId, req.approvedAt ?? null);
        }
      }
    }

    if (approvedAnswerIds.size === 0) return [];

    const sqMap = new Map(
      (sqRes.data ?? []).map((sq) => [
        sq.id as string,
        {
          stableQuestionId: (sq.stable_question_id as string | null) ?? null,
          targetSourceRequirementId:
            (sq.target_source_requirement_id as string | null) ?? null,
          questionText: (sq.question_text as string) ?? "",
        },
      ])
    );

    const results: ApprovedClarificationContext[] = [];
    for (const ans of ansRes.data ?? []) {
      const answerId = ans.id as string;
      const answerText = ((ans.answer_text as string | null) ?? "").trim();
      if (!approvedAnswerIds.has(answerId) || !answerText) continue;

      const sq = sqMap.get(ans.session_question_id as string);
      results.push({
        answerId,
        stableQuestionId: sq?.stableQuestionId ?? null,
        targetSourceRequirementId: sq?.targetSourceRequirementId ?? null,
        questionText: sq?.questionText ?? "Client clarification response",
        answerText,
        approvedAt: approvedAnswerIds.get(answerId) ?? null,
      });
    }

    return results;
  } catch {
    return [];
  }
}

async function listApprovedBriefFieldProposalValues(
  supabase: SupabaseClient,
  projectId: string
): Promise<Map<BriefFieldKey, unknown[]>> {
  const map = new Map<BriefFieldKey, unknown[]>();
  try {
    const { data, error } = await supabase
      .from("requirement_change_proposals")
      .select("target_identifier, proposed_value")
      .eq("project_id", projectId)
      .eq("review_status", "approved")
      .eq("target_type", "brief_field");
    if (error || !data) return map;
    for (const row of data) {
      const key = row.target_identifier as BriefFieldKey;
      const pv = row.proposed_value as { value?: unknown } | null;
      if (!key || !pv || pv.value === undefined) continue;
      const list = map.get(key) ?? [];
      list.push(pv.value);
      map.set(key, list);
    }
    return map;
  } catch {
    return map;
  }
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

  const [reqRes, delivRes, qRes, msgRes, evRes] = await Promise.all([
    supabase
      .from("requirements")
      .select(
        "id, source_requirement_id, category, title, description, status, evidence_quote, evidence_start, evidence_end, verification_status, explanation, provenance_type, source_answer_id, source_message_id, approved_at"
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
    supabase
      .from("client_messages")
      .select(
        "id, sequence_number, label, source_type, body, client_sent_at, analysis_status, created_at"
      )
      .eq("project_id", projectId)
      .order("sequence_number", { ascending: true }),
    supabase
      .from("requirement_evidence")
      .select(
        "requirement_id, message_id, evidence_quote, evidence_start, evidence_end, sort_order"
      )
      .eq("project_id", projectId)
      .order("sort_order", { ascending: true }),
  ]);

  if (
    reqRes.error ||
    delivRes.error ||
    qRes.error ||
    msgRes.error ||
    evRes.error
  ) {
    throw new Error("Failed to reconstruct saved project workspace.");
  }

  const messages: ClientMessageItem[] =
    (msgRes.data ?? []).length > 0
      ? (msgRes.data ?? []).map((row) => ({
          id: row.id as string,
          sequenceNumber: Number(row.sequence_number),
          label: row.label as string,
          sourceType: row.source_type as ClientMessageSourceType,
          body: row.body as string,
          clientSentAt: (row.client_sent_at as string | null) ?? null,
          analysisStatus:
            (row.analysis_status as ClientMessageAnalysisStatus | undefined) ??
            "analyzed",
          createdAt: row.created_at as string,
        }))
      : [
          {
            id: "msg-1",
            sequenceNumber: 1,
            label: "Original Request",
            sourceType: "original_request",
            body: project.original_request as string,
            analysisStatus: "analyzed",
            createdAt: project.created_at as string,
          },
        ];

  const messageById = new Map(messages.map((m) => [m.id, m]));
  const evidenceByReqUuid = new Map<string, EvidenceReference[]>();
  for (const row of evRes.data ?? []) {
    const reqUuid = row.requirement_id as string;
    const msgId = row.message_id as string;
    const msgMeta = messageById.get(msgId);
    const list = evidenceByReqUuid.get(reqUuid) ?? [];
    list.push({
      messageId: msgId,
      messageSequence: msgMeta?.sequenceNumber,
      messageLabel: msgMeta?.label,
      evidenceQuote: row.evidence_quote as string,
      evidenceStart: Number(row.evidence_start),
      evidenceEnd: Number(row.evidence_end),
    });
    evidenceByReqUuid.set(reqUuid, list);
  }

  const reqUuidToSourceId = new Map<string, string>();
  const requirements: Requirement[] = (reqRes.data ?? []).map((row) => {
    const reqUuid = row.id as string;
    reqUuidToSourceId.set(reqUuid, row.source_requirement_id as string);
    const provenanceType =
      (row.provenance_type as RequirementProvenanceType | undefined) ??
      "original_request";
    const evRefs = evidenceByReqUuid.get(reqUuid);
    const msg1 = messages[0];
    const fallbackRefs: EvidenceReference[] | undefined =
      (!evRefs || evRefs.length === 0) &&
      (provenanceType === "original_request" ||
        provenanceType === "client_message") &&
      row.evidence_quote !== null &&
      row.evidence_start !== null &&
      row.evidence_end !== null
        ? [
            {
              messageId:
                (row.source_message_id as string | null) ?? msg1?.id ?? "msg-1",
              messageSequence:
                messageById.get(
                  (row.source_message_id as string | null) ?? msg1?.id ?? "msg-1"
                )?.sequenceNumber ?? 1,
              messageLabel:
                messageById.get(
                  (row.source_message_id as string | null) ?? msg1?.id ?? "msg-1"
                )?.label ?? "Original Request",
              evidenceQuote: row.evidence_quote as string,
              evidenceStart: Number(row.evidence_start),
              evidenceEnd: Number(row.evidence_end),
            },
          ]
        : evRefs;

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
      sourceMessageId: (row.source_message_id as string | null) ?? null,
      approvedAt: (row.approved_at as string | null) ?? null,
      ...(fallbackRefs && fallbackRefs.length > 0
        ? { evidenceReferences: fallbackRefs }
        : {}),
    };
  });

  const parsedOriginal = AnalysisResultSchema.safeParse(project.original_analysis);
  const baseOriginal: AnalysisResult = parsedOriginal.success
    ? parsedOriginal.data
    : {
        projectTitle: project.title as string,
        projectSummary: `${project.title as string}: reconstructed from saved analysis.`,
        originalRequest: project.original_request as string,
        messages,
        requirements,
        brief: project.brief_json as ProjectBrief,
        deliverables: [],
        clarificationQuestions: [],
        analysisWarnings: [],
        summaryCounts: computeSummaryCounts(requirements),
      };

  const effectiveRequirements =
    requirements.length > 0 ? requirements : baseOriginal.requirements;

  const [
    persistedContradictions,
    approvedClarifications,
    approvedBriefValues,
    pendingSubmittedSessionsMap,
  ] = await Promise.all([
    listProjectContradictions(supabase, projectId),
    listApprovedClarificationsForProject(
      supabase,
      projectId,
      effectiveRequirements
    ),
    listApprovedBriefFieldProposalValues(supabase, projectId),
    countPendingSubmittedSessionsByProjectIds(supabase, [projectId]),
  ]);
  const pendingSubmittedSessionsCount =
    pendingSubmittedSessionsMap.get(projectId) ?? 0;
  const workspaceContradictions = persistedContradictions.map(
    toWorkspaceContradictionItem
  );
  const openConflictCount = workspaceContradictions.filter(
    (c) => c.resolutionStatus === "open"
  ).length;
  const cleanedWarnings = baseOriginal.analysisWarnings.filter(
    (w) => !w.includes("conflicting requirement(s) detected")
  );
  if (openConflictCount > 0) {
    cleanedWarnings.push(
      `${openConflictCount} conflicting requirement(s) detected and awaiting human review in the Conflicts tab.`
    );
  }

  const originalResult: AnalysisResult = {
    ...baseOriginal,
    projectTitle: project.title as string,
    projectSummary:
      effectiveRequirements.length > 0
        ? buildVerifiedProjectSummary(
            project.title as string,
            effectiveRequirements
          )
        : baseOriginal.projectSummary,
    originalRequest: project.original_request as string,
    messages,
    requirements: effectiveRequirements,
    analysisWarnings: cleanedWarnings,
    summaryCounts: computeSummaryCounts(effectiveRequirements),
    contradictions: workspaceContradictions,
    conflictDetectionStatus:
      baseOriginal.conflictDetectionStatus ?? "complete",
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

  const autoReconciledBaseline = reconcileProjectState({
    projectTitle: project.title as string,
    requirements: effectiveRequirements,
    brief: baseOriginal.brief,
    editedBriefFields: [],
    questions,
    contradictions: workspaceContradictions,
    approvedClarifications,
  });
  const initialEditedFields = computeManualEditedBriefFields({
    projectTitle: project.title as string,
    originalBrief: baseOriginal.brief,
    draftBrief,
    autoSyncedBrief: autoReconciledBaseline.brief,
    approvedBriefValues,
    requirements: effectiveRequirements,
    contradictions: workspaceContradictions,
  });
  const reconciledSaved = reconcileProjectState({
    projectTitle: project.title as string,
    requirements: effectiveRequirements,
    brief: draftBrief,
    editedBriefFields: initialEditedFields,
    questions,
    contradictions: workspaceContradictions,
    approvedClarifications,
  });
  const normalizedDeliverables = normalizeAndConsolidateDeliverables(
    deliverables,
    reconciledSaved.requirements
  );

  const originalResultReconciled: AnalysisResult = {
    ...originalResult,
    projectSummary: buildVerifiedProjectSummary(
      project.title as string,
      reconciledSaved.requirements
    ),
    requirements: reconciledSaved.requirements,
    summaryCounts: reconciledSaved.summaryCounts,
  };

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
      originalResult: originalResultReconciled,
      briefState: {
        draft: reconciledSaved.brief,
        editedFields: initialEditedFields,
      },
      deliverables: normalizedDeliverables,
      questions: reconciledSaved.filteredQuestions,
      ...(approvedClarifications.length > 0
        ? { approvedClarifications }
        : {}),
      pendingSubmittedSessionsCount,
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
    p_messages: input.messages ?? input.originalAnalysis.messages ?? null,
  });

  if (error || !data || typeof data !== "string") {
    throw new Error(error?.message || "Failed to save project atomically.");
  }

  const savedProjectId = data;

  if (
    !input.projectId &&
    input.originalAnalysis.contradictions &&
    input.originalAnalysis.contradictions.length > 0
  ) {
    const { data: msgRows } = await supabase
      .from("client_messages")
      .select("id, sequence_number, label, body")
      .eq("project_id", savedProjectId)
      .order("sequence_number", { ascending: true });

    const persistedMsgs = (msgRows ?? []).map((row) => ({
      id: row.id as string,
      sequenceNumber: Number(row.sequence_number),
      label: row.label as string,
      body: row.body as string,
    }));

    if (persistedMsgs.length > 0) {
      await syncContradictionsForPersistedProject({
        supabase,
        projectId: savedProjectId,
        expectedScopeRevision: 1,
        contradictions: input.originalAnalysis.contradictions,
        persistedMessages: persistedMsgs,
        mode: "stage",
      });
    }
  }

  return savedProjectId;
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

export async function appendClientMessageToProject(
  supabase: SupabaseClient,
  projectId: string,
  input: {
    sourceType: "client_chat" | "follow_up_email" | "other";
    label: string;
    body: string;
    clientSentAt?: string | null;
  }
): Promise<
  | { ok: true; message: ClientMessageItem; scopeRevision: number }
  | { ok: false; status: 400 | 404 | 413 | 500; code: string; message: string }
> {
  const { data, error } = await supabase.rpc("append_project_client_message", {
    p_project_id: projectId,
    p_source_type: input.sourceType,
    p_label: input.label,
    p_body: input.body,
    p_client_sent_at: input.clientSentAt ?? null,
  });

  if (error) {
    const msg = error.message ?? "";
    const code = error.code ?? "";
    if (code === "42501" && msg.toLowerCase().includes("access denied")) {
      return {
        ok: false,
        status: 404,
        code: "NOT_FOUND",
        message: "Project not found.",
      };
    }
    if (
      msg.includes("MESSAGE_LIMIT_EXCEEDED") ||
      msg.includes("THREAD_SIZE_EXCEEDED")
    ) {
      return {
        ok: false,
        status: 413,
        code: "THREAD_LIMIT_EXCEEDED",
        message: msg.replace(/^(MESSAGE_LIMIT_EXCEEDED|THREAD_SIZE_EXCEEDED):\s*/i, ""),
      };
    }
    if (code === "22023") {
      return {
        ok: false,
        status: 400,
        code: "VALIDATION_ERROR",
        message: msg || "Invalid follow-up message.",
      };
    }
    return {
      ok: false,
      status: 500,
      code: "DB_ERROR",
      message: "Unable to append follow-up message.",
    };
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    return {
      ok: false,
      status: 500,
      code: "DB_ERROR",
      message: "Follow-up message was not returned by database.",
    };
  }

  return {
    ok: true,
    message: {
      id: row.id as string,
      sequenceNumber: Number(row.sequence_number),
      label: row.label as string,
      sourceType: row.source_type as ClientMessageSourceType,
      body: row.body as string,
      clientSentAt: (row.client_sent_at as string | null) ?? null,
      analysisStatus:
        (row.analysis_status as ClientMessageAnalysisStatus) ??
        "pending_analysis",
      createdAt: row.created_at as string,
    },
    scopeRevision: Number(row.scope_revision ?? 1),
  };
}

const BRIEF_STRING_KEYS: Array<
  "projectOverview" | "objective" | "timeline" | "responsibilities" | "contentOwnership" | "acceptanceCriteria"
> = [
  "projectOverview",
  "objective",
  "timeline",
  "responsibilities",
  "contentOwnership",
  "acceptanceCriteria",
];

function isTbcText(value: string): boolean {
  const lower = value.trim().toLowerCase();
  return lower.length === 0 || lower === "to be confirmed" || lower.startsWith("to be confirmed (");
}

function mergeBriefPreservingEdits(
  existing: ProjectBrief,
  editedFields: BriefFieldKey[],
  regenerated: ProjectBrief
): ProjectBrief {
  const next: ProjectBrief = { ...regenerated };
  const editedSet = new Set(editedFields);

  for (const key of BRIEF_STRING_KEYS) {
    const prevVal = existing[key];
    const nextVal = regenerated[key];
    // Preserve custom non-TBC approved/manual text unless regenerated newly resolves a TBC field
    if (
      (editedSet.has(key) || !isTbcText(prevVal)) &&
      isTbcText(nextVal)
    ) {
      next[key] = prevVal;
    } else if (editedSet.has(key) && !isTbcText(prevVal)) {
      next[key] = prevVal;
    }
  }

  return next;
}

export async function reanalyzeProjectMessageThread(
  supabase: SupabaseClient,
  projectId: string,
  options: {
    expectedScopeRevision?: number;
    provider: ModelAnalysisProvider;
  }
): Promise<
  | { ok: true; project: SavedProjectRecord; warnings: string[] }
  | { ok: false; status: 404 | 409 | 500; code: string; message: string }
> {
  const saved = await getSavedProjectById(supabase, projectId);
  if (!saved) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Project not found.",
    };
  }

  const expectedRevision = options.expectedScopeRevision ?? saved.scopeRevision ?? 1;
  if (
    typeof saved.scopeRevision === "number" &&
    expectedRevision !== saved.scopeRevision
  ) {
    return {
      ok: false,
      status: 409,
      code: "STALE_SCOPE_REVISION",
      message:
        "Project scope changed before thread reanalysis started. Reloading latest project state.",
    };
  }

  const threadMessages = saved.session.originalResult.messages ?? [
    {
      id: "msg-1",
      sequenceNumber: 1,
      label: "Original Request",
      sourceType: "original_request" as const,
      body: saved.session.originalResult.originalRequest,
    },
  ];

  const approvedRequirements = saved.session.originalResult.requirements.filter(
    (r) =>
      r.provenanceType === "clarification_answer" ||
      r.provenanceType === "human_edit"
  );

  const nextAnalysis = await runAnalysisPipeline(
    saved.session.originalResult.originalRequest,
    {
      projectTitle: saved.title,
      messages: threadMessages,
      approvedRequirements,
      existingContradictions: saved.session.originalResult.contradictions,
      provider: options.provider,
    }
  );

  const mergedBrief = mergeBriefPreservingEdits(
    saved.session.briefState.draft,
    saved.session.briefState.editedFields,
    nextAnalysis.brief
  );

  const survivingReqIds = new Set([
    ...nextAnalysis.requirements.map((r) => r.id),
    ...approvedRequirements.map((r) => r.id),
  ]);

  // Preserve completion status & manual/edited deliverables
  const existingDeliverableMap = new Map(
    saved.session.deliverables.map((d) => [d.title.trim().toLowerCase(), d])
  );
  const manualOrEditedDeliverables = saved.session.deliverables
    .filter((d) => d.source === "manual" || d.isEdited)
    .map((d) =>
      d.source === "ai" && !survivingReqIds.has(d.requirementId)
        ? { ...d, source: "manual" as const, requirementId: "manual" }
        : d
    );
  const manualDelivTitles = new Set(
    manualOrEditedDeliverables.map((d) => d.title.trim().toLowerCase())
  );
  const aiDeliverables: WorkspaceDeliverable[] = nextAnalysis.deliverables
    .filter((d) => !manualDelivTitles.has(d.title.trim().toLowerCase()))
    .map((d) => {
      const prev = existingDeliverableMap.get(d.title.trim().toLowerCase());
      return {
        id: d.id,
        requirementId: d.requirementId,
        title: d.title,
        isCompleted: prev ? prev.isCompleted : d.isCompleted,
        source: "ai" as const,
        isEdited: false,
      };
    });
  const mergedDeliverables = [...aiDeliverables, ...manualOrEditedDeliverables];

  // Preserve manual/edited questions & stableQuestionId mappings
  const manualOrEditedQuestions = saved.session.questions
    .filter((q) => q.source === "manual" || q.isEdited)
    .map((q) =>
      q.source === "ai" && !survivingReqIds.has(q.requirementId)
        ? { ...q, source: "manual" as const, requirementId: "manual" }
        : q
    );
  const existingAiQuestionByText = new Map(
    saved.session.questions
      .filter((q) => q.source === "ai")
      .map((q) => [q.question.trim().toLowerCase(), q.stableQuestionId ?? q.id])
  );
  const usedStableIds = new Set(
    manualOrEditedQuestions.map((q) => q.stableQuestionId ?? q.id)
  );
  const aiQuestions: WorkspaceQuestion[] = nextAnalysis.clarificationQuestions
    .filter(
      (q) =>
        !manualOrEditedQuestions.some(
          (mq) => mq.question.trim().toLowerCase() === q.question.trim().toLowerCase()
        )
    )
    .map((q, idx) => {
      let stableId =
        existingAiQuestionByText.get(q.question.trim().toLowerCase()) ??
        `thread-q-${idx + 1}-${q.id}`;
      while (usedStableIds.has(stableId)) {
        stableId = `${stableId}-${idx + 1}`;
      }
      usedStableIds.add(stableId);
      return {
        id: stableId,
        stableQuestionId: stableId,
        requirementId: q.requirementId,
        question: q.question,
        priority: q.priority,
        reason: q.reason,
        source: "ai" as const,
        isEdited: false,
      };
    });
  const mergedQuestions = [...aiQuestions, ...manualOrEditedQuestions];

  const { data: applyData, error: applyErr } = await supabase.rpc(
    "apply_thread_reanalysis",
    {
      p_project_id: projectId,
      p_expected_scope_revision: expectedRevision,
      p_brief_json: mergedBrief,
      p_requirements: nextAnalysis.requirements,
      p_deliverables: mergedDeliverables,
      p_questions: mergedQuestions,
      p_mark_message_ids: null,
    }
  );

  if (applyErr) {
    const code = applyErr.code ?? "";
    const msg = applyErr.message ?? "";
    if (code === "40001" || msg.includes("STALE_SCOPE_REVISION")) {
      return {
        ok: false,
        status: 409,
        code: "STALE_SCOPE_REVISION",
        message:
          "Project scope changed before reanalysis could be committed. Reloading latest project state.",
      };
    }
    return {
      ok: false,
      status: 500,
      code: "DB_ERROR",
      message: "Unable to save reanalyzed conversation scope.",
    };
  }

  const newScopeRevision =
    (applyData as Array<{ new_scope_revision?: number }> | null)?.[0]
      ?.new_scope_revision ?? expectedRevision + 1;

  await syncContradictionsForPersistedProject({
    supabase,
    projectId,
    expectedScopeRevision: Number(newScopeRevision),
    contradictions: nextAnalysis.contradictions ?? [],
    persistedMessages: threadMessages,
    mode: "reconcile",
  });

  const refreshed = await getSavedProjectById(supabase, projectId);
  if (!refreshed) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Project not found after reanalysis.",
    };
  }

  refreshed.session.originalResult.analysisWarnings =
    nextAnalysis.analysisWarnings;

  return {
    ok: true,
    project: refreshed,
    warnings: nextAnalysis.analysisWarnings,
  };
}

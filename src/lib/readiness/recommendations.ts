import type { Requirement } from "@/types/analysis";
import type { WorkspaceContradictionItem } from "@/types/contradiction";
import type {
  AnalysisCompletenessState,
  ReadinessBlocker,
  ReadinessCapReason,
  ReadinessRecommendation,
} from "@/types/readiness";
import { READINESS_POLICY } from "@/lib/readiness/readiness-rules";

export interface ScoreProjectionContext {
  requirements: Requirement[];
  contradictions: WorkspaceContradictionItem[];
  blockers: ReadinessBlocker[];
  disputedReqIds: Set<string>;
  currentScore: number;
  currentBaseScore: number;
  analysisCompleteness: AnalysisCompletenessState;
  activeCaps: ReadinessCapReason[];
}

function getDisputedIdsForOpenConflicts(
  requirements: Requirement[],
  openConflicts: WorkspaceContradictionItem[]
): Set<string> {
  const reqIds = new Set(requirements.map((r) => r.id));
  const disputed = new Set<string>();
  for (const conflict of openConflicts) {
    const directId =
      conflict.affectedSourceRequirementId ?? conflict.affectedRequirementId;
    if (directId && reqIds.has(directId)) {
      disputed.add(directId);
    }
    for (const ev of conflict.evidence ?? []) {
      const evReqId = ev.relevantSourceRequirementId ?? ev.relevantRequirementId;
      if (evReqId && reqIds.has(evReqId)) {
        disputed.add(evReqId);
      }
    }
  }
  return disputed;
}

function simulateScore(params: {
  requirements: Requirement[];
  openConflicts: WorkspaceContradictionItem[];
  remainingCriticalBlockerCount: number;
  analysisCompleteness: AnalysisCompletenessState;
}): { score: number; baseScore: number; capMax: number } {
  const total = params.requirements.length;
  if (total === 0) return { score: 0, baseScore: 0, capMax: 100 };

  const disputed = getDisputedIdsForOpenConflicts(
    params.requirements,
    params.openConflicts
  );

  let confirmed = 0;
  let unclear = 0;
  for (const req of params.requirements) {
    if (disputed.has(req.id)) continue;
    if (req.status === "confirmed") confirmed += 1;
    else if (req.status === "unclear") unclear += 1;
  }

  const baseScore =
    ((confirmed * READINESS_POLICY.weights.confirmed +
      unclear * READINESS_POLICY.weights.unclear) /
      total) *
    100;

  let capMax = 100;
  for (const conflict of params.openConflicts) {
    if (conflict.severity === "critical" || conflict.severity === "high") {
      capMax = Math.min(capMax, READINESS_POLICY.caps.openCriticalOrHighConflict);
    } else if (conflict.severity === "medium") {
      capMax = Math.min(capMax, READINESS_POLICY.caps.openMediumConflict);
    } else {
      capMax = Math.min(capMax, READINESS_POLICY.caps.openLowConflict);
    }
  }
  if (params.remainingCriticalBlockerCount > 0) {
    capMax = Math.min(capMax, READINESS_POLICY.caps.criticalBlocker);
  }
  if (params.analysisCompleteness !== "complete") {
    capMax = Math.min(capMax, READINESS_POLICY.caps.incompleteOrStaleAnalysis);
  }

  const score = Math.max(0, Math.min(100, Math.round(Math.min(baseScore, capMax))));
  return { score, baseScore, capMax };
}

function previewResolvingBlocker(
  blocker: ReadinessBlocker,
  ctx: ScoreProjectionContext
): string | null {
  if (ctx.requirements.length === 0) return null;

  // Pending responses and incomplete analysis cannot have reliable exact point jumps predicted
  if (
    blocker.code === "PENDING_CLIENT_RESPONSES" ||
    blocker.code === "STALE_FOLLOWUP_THREAD" ||
    blocker.code === "PARTIAL_CONFLICT_ANALYSIS"
  ) {
    return null;
  }

  const openConflicts = ctx.contradictions.filter(
    (c) => c.resolutionStatus === "open"
  );
  const criticalCount = ctx.blockers.filter((b) => b.severity === "critical").length;

  if (blocker.sourceConflictIds.length > 0) {
    const conflictIdSet = new Set(blocker.sourceConflictIds);
    const remainingOpen = openConflicts.filter((c) => !conflictIdSet.has(c.id));
    const remainingCritical = Math.max(
      0,
      criticalCount - (blocker.severity === "critical" ? 1 : 0)
    );
    const simulated = simulateScore({
      requirements: ctx.requirements,
      openConflicts: remainingOpen,
      remainingCriticalBlockerCount: remainingCritical,
      analysisCompleteness: ctx.analysisCompleteness,
    });

    if (simulated.score > ctx.currentScore) {
      return `Est. impact: ${ctx.currentScore} -> ${simulated.score} (+${
        simulated.score - ctx.currentScore
      } pts if resolved cleanly)`;
    }
    if (simulated.capMax < 100 && Math.round(simulated.baseScore) > simulated.score) {
      return `Removes conflict, though score remains capped at ${simulated.capMax} by another active rule.`;
    }
    return null;
  }

  if (blocker.sourceRequirementIds.length === 1) {
    const targetId = blocker.sourceRequirementIds[0];
    const targetReq = ctx.requirements.find((r) => r.id === targetId);
    if (!targetReq || targetReq.status === "confirmed") return null;

    const updatedReqs = ctx.requirements.map((r) =>
      r.id === targetId ? { ...r, status: "confirmed" as const } : r
    );
    const remainingCritical = Math.max(
      0,
      criticalCount - (blocker.severity === "critical" ? 1 : 0)
    );
    const simulated = simulateScore({
      requirements: updatedReqs,
      openConflicts,
      remainingCriticalBlockerCount: remainingCritical,
      analysisCompleteness: ctx.analysisCompleteness,
    });

    if (simulated.score > ctx.currentScore) {
      return `Est. impact if confirmed: ${ctx.currentScore} -> ${simulated.score} (+${
        simulated.score - ctx.currentScore
      } pts)`;
    }

    const baseGain = Math.round(simulated.baseScore) - Math.round(ctx.currentBaseScore);
    if (baseGain > 0 && simulated.capMax < 100) {
      return `Improves base clarity (+${baseGain} base pts), though final score stays capped at ${simulated.capMax} until blockers/conflicts are resolved.`;
    }
  }

  return null;
}

function getRecommendationPriorityRank(
  blocker: ReadinessBlocker
): {
  sortWeight: number;
  priority: ReadinessRecommendation["priority"];
} {
  if (blocker.sourceConflictIds.length > 0) {
    return blocker.severity === "critical"
      ? { sortWeight: 1, priority: "critical" }
      : { sortWeight: 2, priority: "high" };
  }
  if (blocker.code === "PENDING_CLIENT_RESPONSES") {
    return { sortWeight: 3, priority: "high" };
  }
  if (
    blocker.code === "STALE_FOLLOWUP_THREAD" ||
    blocker.code === "PARTIAL_CONFLICT_ANALYSIS"
  ) {
    return { sortWeight: 2, priority: "critical" };
  }
  if (blocker.severity === "critical") {
    return { sortWeight: 4, priority: "critical" };
  }
  if (blocker.code.startsWith("MISSING_")) {
    return { sortWeight: 5, priority: "medium" };
  }
  return { sortWeight: 6, priority: "low" };
}

export function buildReadinessRecommendations(
  ctx: ScoreProjectionContext
): ReadinessRecommendation[] {
  const ordered = ctx.blockers
    .map((blocker) => ({
      blocker,
      ...getRecommendationPriorityRank(blocker),
    }))
    .sort((a, b) => a.sortWeight - b.sortWeight);

  return ordered.map(({ blocker, priority }, index) => {
    const primaryAction =
      blocker.actions.find(
        (a) =>
          a.type === "review_conflict" ||
          a.type === "review_client_response" ||
          a.type === "reanalyze_thread" ||
          a.type === "ask_client" ||
          a.type === "view_question"
      ) ??
      blocker.actions[0] ?? {
        type: "view_requirement" as const,
        label: "View Requirement",
        targetId: blocker.sourceRequirementIds[0] ?? null,
      };

    return {
      id: `rec-${blocker.id}`,
      rank: index + 1,
      priority,
      category: blocker.category,
      title: blocker.title,
      reason: blocker.whyItBlocks,
      scoreImprovementPreview: previewResolvingBlocker(blocker, ctx),
      action: primaryAction,
      suggestedQuestion: blocker.suggestedQuestion,
    };
  });
}

import type { ContradictionSeverity } from "@/types/contradiction";
import {
  READINESS_DISCLAIMER,
  READINESS_RULES_VERSION,
  type AnalysisCompletenessState,
  type ReadinessCalculationInput,
  type ReadinessCapReason,
  type ReadinessReport,
  type ReadinessStatus,
  type ReadinessSummaryCounts,
} from "@/types/readiness";
import {
  READINESS_POLICY,
  classifyScoreBand,
} from "@/lib/readiness/readiness-rules";
import { detectReadinessBlockers } from "@/lib/readiness/blocker-detector";
import { buildCategoryBreakdown } from "@/lib/readiness/category-breakdown";
import { buildReadinessRecommendations } from "@/lib/readiness/recommendations";
import { buildCalculationExplanation } from "@/lib/readiness/readiness-explanation";

function resolveAnalysisCompleteness(
  input: ReadinessCalculationInput
): {
  state: AnalysisCompletenessState;
  reasons: string[];
} {
  const reasons: string[] = [];
  const hasPendingMessages =
    input.isThreadStale === true ||
    (input.messages ?? []).some((m) => m.analysisStatus === "pending_analysis");

  if (hasPendingMessages) {
    reasons.push(
      "Follow-up client message(s) are pending analysis and have not been incorporated into requirements yet."
    );
  }

  const isPartialConflicts =
    input.conflictDetectionStatus === "partial" ||
    (input.analysisWarnings ?? []).some((w) =>
      /incomplete|partial conflict|timed out|unavailable/i.test(w)
    );

  if (isPartialConflicts) {
    reasons.push(
      "AI semantic conflict or verification analysis was partial in the latest run."
    );
  }

  if (hasPendingMessages) {
    return { state: "stale", reasons };
  }
  if (isPartialConflicts) {
    return { state: "partial", reasons };
  }
  return { state: "complete", reasons };
}

export function calculateProjectReadiness(
  input: ReadinessCalculationInput
): ReadinessReport {
  const requirements = Array.isArray(input?.requirements)
    ? input.requirements
    : [];
  const contradictions = Array.isArray(input?.contradictions)
    ? input.contradictions
    : [];
  const questions = Array.isArray(input?.questions) ? input.questions : [];
  const pendingClientResponsesCount = Math.max(
    0,
    Number(input?.pendingSubmittedSessionsCount ?? 0) || 0
  );

  const { state: analysisCompleteness, reasons: completenessReasons } =
    resolveAnalysisCompleteness(input ?? { requirements: [] });

  const openContradictions = contradictions.filter(
    (c) => c.resolutionStatus === "open"
  );

  const openConflictsBySeverity: Record<ContradictionSeverity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };
  for (const conflict of openContradictions) {
    openConflictsBySeverity[conflict.severity] += 1;
  }

  const { blockers, disputedReqIds } = detectReadinessBlockers({
    projectTitle: input?.projectTitle,
    originalRequest: input?.originalRequest,
    requirements,
    contradictions,
    questions,
    approvedClarifications: input?.approvedClarifications,
    brief: input?.brief ?? null,
    pendingSubmittedSessionsCount: pendingClientResponsesCount,
    analysisCompleteness,
    completenessReasons,
  });

  const counts: ReadinessSummaryCounts = {
    confirmed: 0,
    unclear: 0,
    missing: 0,
    disputed: 0,
    total: requirements.length,
  };

  for (const req of requirements) {
    if (disputedReqIds.has(req.id)) {
      counts.disputed += 1;
    } else if (req.status === "confirmed") {
      counts.confirmed += 1;
    } else if (req.status === "unclear") {
      counts.unclear += 1;
    } else {
      counts.missing += 1;
    }
  }

  const criticalBlockerCount = blockers.filter(
    (b) => b.severity === "critical"
  ).length;
  const importantBlockerCount = blockers.filter(
    (b) => b.severity === "important"
  ).length;

  const baseScore =
    counts.total === 0
      ? 0
      : ((counts.confirmed * READINESS_POLICY.weights.confirmed +
          counts.unclear * READINESS_POLICY.weights.unclear) /
          counts.total) *
        100;

  const activeCaps: ReadinessCapReason[] = [];

  if (
    openConflictsBySeverity.critical > 0 ||
    openConflictsBySeverity.high > 0
  ) {
    activeCaps.push({
      code: "OPEN_HIGH_OR_CRITICAL_CONFLICT",
      maxScore: READINESS_POLICY.caps.openCriticalOrHighConflict,
      reason: `${
        openConflictsBySeverity.critical + openConflictsBySeverity.high
      } open high/critical contradiction(s) unresolved`,
      applied: false,
    });
  }

  if (criticalBlockerCount > 0) {
    activeCaps.push({
      code: "CRITICAL_BLOCKER_PRESENT",
      maxScore: READINESS_POLICY.caps.criticalBlocker,
      reason: `${criticalBlockerCount} critical readiness blocker(s) unresolved`,
      applied: false,
    });
  }

  if (analysisCompleteness !== "complete") {
    activeCaps.push({
      code: "INCOMPLETE_OR_STALE_ANALYSIS",
      maxScore: READINESS_POLICY.caps.incompleteOrStaleAnalysis,
      reason:
        analysisCompleteness === "stale"
          ? "Follow-up messages have not been re-analyzed"
          : "AI conflict/verification analysis is incomplete",
      applied: false,
    });
  }

  if (openConflictsBySeverity.medium > 0) {
    activeCaps.push({
      code: "OPEN_MEDIUM_CONFLICT",
      maxScore: READINESS_POLICY.caps.openMediumConflict,
      reason: `${openConflictsBySeverity.medium} open medium-severity contradiction(s) unresolved`,
      applied: false,
    });
  }

  if (openConflictsBySeverity.low > 0) {
    activeCaps.push({
      code: "OPEN_LOW_CONFLICT",
      maxScore: READINESS_POLICY.caps.openLowConflict,
      reason: `${openConflictsBySeverity.low} open low-severity contradiction(s) unresolved`,
      applied: false,
    });
  }

  const lowestCapMax = activeCaps.reduce(
    (min, cap) => Math.min(min, cap.maxScore),
    100
  );

  const roundedBase = Math.max(0, Math.min(100, Math.round(baseScore)));
  const finalScore =
    counts.total === 0
      ? 0
      : Math.max(0, Math.min(100, Math.round(Math.min(baseScore, lowestCapMax))));

  let appliedCap: ReadinessCapReason | null = null;
  if (counts.total > 0 && activeCaps.length > 0 && roundedBase > lowestCapMax) {
    const sortedCaps = [...activeCaps].sort((a, b) => a.maxScore - b.maxScore);
    const chosen = sortedCaps[0];
    if (chosen) {
      appliedCap = { ...chosen, applied: true };
      for (const cap of activeCaps) {
        if (cap.code === chosen.code) {
          cap.applied = true;
        }
      }
    }
  }

  let status: ReadinessStatus;
  if (counts.total === 0) {
    status = "Insufficient Information";
  } else if (analysisCompleteness !== "complete") {
    status = "Analysis Incomplete";
  } else if (
    (finalScore >= READINESS_POLICY.bands.readyMin ||
      roundedBase >= READINESS_POLICY.bands.readyMin) &&
    (openContradictions.length > 0 ||
      criticalBlockerCount > 0 ||
      pendingClientResponsesCount > 0)
  ) {
    status = "Review Required";
  } else {
    const band = classifyScoreBand(finalScore);
    if (
      band === "Ready for Development Review" &&
      (openContradictions.length > 0 ||
        criticalBlockerCount > 0 ||
        pendingClientResponsesCount > 0 ||
        analysisCompleteness !== "complete")
    ) {
      status = "Review Required";
    } else {
      status = band;
    }
  }

  const categories = buildCategoryBreakdown(requirements, disputedReqIds);
  const recommendations = buildReadinessRecommendations({
    requirements,
    contradictions,
    blockers,
    disputedReqIds,
    currentScore: finalScore,
    currentBaseScore: baseScore,
    analysisCompleteness,
    activeCaps,
  });

  const calculationSteps = buildCalculationExplanation({
    counts,
    baseScore: Number(baseScore.toFixed(2)),
    finalScore,
    status,
    openConflictCount: openContradictions.length,
    criticalBlockerCount,
    pendingClientResponsesCount,
    analysisCompleteness,
    completenessReasons,
    activeCaps,
    appliedCap,
  });

  return {
    rulesVersion: READINESS_RULES_VERSION,
    score: finalScore,
    baseScore: Number(baseScore.toFixed(2)),
    status,
    counts,
    openConflictCount: openContradictions.length,
    openConflictsBySeverity,
    criticalBlockerCount,
    importantBlockerCount,
    pendingClientResponsesCount,
    analysisCompleteness,
    completenessReasons,
    appliedCap,
    activeCaps,
    calculationSteps,
    blockers,
    categories,
    recommendations,
    disclaimer: READINESS_DISCLAIMER,
  };
}

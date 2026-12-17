import { READINESS_RULES_VERSION, type ReadinessStatus } from "@/types/readiness";

/**
 * Reqwise Explainable Readiness Policy (Rules Version 1.0).
 *
 * NOTE: Weights, safety caps, and status bands are an explicit, deterministic
 * product-readiness policy for pre-development clarity review. They are NOT
 * scientifically calibrated predictors of delivery cost or engineering success.
 */
export const READINESS_POLICY = {
  rulesVersion: READINESS_RULES_VERSION,
  weights: {
    confirmed: 1.0,
    unclear: 0.4,
    missing: 0.0,
    disputed: 0.0,
  },
  caps: {
    openCriticalOrHighConflict: 59,
    criticalBlocker: 69,
    incompleteOrStaleAnalysis: 69,
    openMediumConflict: 79,
    openLowConflict: 89,
  },
  bands: {
    notReadyMax: 39,
    needsClarificationMax: 69,
    partiallyReadyMax: 84,
    readyMin: 85,
  },
} as const;

export function classifyScoreBand(score: number): Exclude<
  ReadinessStatus,
  "Insufficient Information" | "Analysis Incomplete" | "Review Required"
> {
  if (score <= READINESS_POLICY.bands.notReadyMax) return "Not Ready";
  if (score <= READINESS_POLICY.bands.needsClarificationMax) {
    return "Needs Clarification";
  }
  if (score <= READINESS_POLICY.bands.partiallyReadyMax) {
    return "Partially Ready";
  }
  return "Ready for Development Review";
}

import type {
  AnalysisCompletenessState,
  ReadinessCapReason,
  ReadinessStatus,
  ReadinessSummaryCounts,
} from "@/types/readiness";
import { READINESS_POLICY } from "@/lib/readiness/readiness-rules";

export function buildCalculationExplanation(params: {
  counts: ReadinessSummaryCounts;
  baseScore: number;
  finalScore: number;
  status: ReadinessStatus;
  openConflictCount: number;
  criticalBlockerCount: number;
  pendingClientResponsesCount: number;
  analysisCompleteness: AnalysisCompletenessState;
  completenessReasons: string[];
  activeCaps: ReadinessCapReason[];
  appliedCap: ReadinessCapReason | null;
}): string[] {
  const {
    counts,
    baseScore,
    finalScore,
    status,
    openConflictCount,
    criticalBlockerCount,
    pendingClientResponsesCount,
    analysisCompleteness,
    completenessReasons,
    appliedCap,
  } = params;

  if (counts.total === 0) {
    return [
      "0 requirements are present in the current project scope, so readiness is 0 / 100 (Insufficient Information).",
    ];
  }

  const lines: string[] = [
    `Extracted requirement tally (mutually exclusive): ${counts.confirmed} Confirmed, ${counts.unclear} Unclear, ${counts.missing} Missing, ${counts.disputed} Disputed (total ${counts.total}).`,
    `Weighted base clarity formula: ((${counts.confirmed} × ${READINESS_POLICY.weights.confirmed.toFixed(
      1
    )}) + (${counts.unclear} × ${READINESS_POLICY.weights.unclear.toFixed(
      1
    )}) + (${counts.missing} × 0.0) + (${counts.disputed} × 0.0)) ÷ ${
      counts.total
    } × 100 = ${baseScore.toFixed(1)} base points.`,
  ];

  if (counts.disputed > 0) {
    lines.push(
      `${counts.disputed} requirement(s) affected by open contradiction(s) receive 0.0 weight (disputed status replaces confirmed/unclear weight until resolved).`
    );
  }

  if (appliedCap) {
    lines.push(
      `Safety cap applied: ${appliedCap.reason} — score capped at ${appliedCap.maxScore} / 100.`
    );
  } else if (params.activeCaps.length > 0) {
    const lowestCeiling = params.activeCaps.reduce((min, cap) =>
      cap.maxScore < min.maxScore ? cap : min
    );
    lines.push(
      `Active ceiling policy: capped at ${lowestCeiling.maxScore} (${lowestCeiling.reason}); current base clarity (${finalScore}) sits within that ceiling.`
    );
  } else {
    lines.push("No safety caps are blocking the score.");
  }

  if (analysisCompleteness !== "complete") {
    lines.push(
      `Analysis completeness is "${analysisCompleteness}": ${
        completenessReasons.join(" ") || "Re-analysis required."
      }`
    );
  }

  if (pendingClientResponsesCount > 0) {
    lines.push(
      `${pendingClientResponsesCount} client clarification response(s) are submitted in the inbox and await engineer approval before affecting readiness.`
    );
  }

  lines.push(
    `Final rounded readiness: ${finalScore} / 100 — Status: "${status}" (open conflicts: ${openConflictCount}, critical blockers: ${criticalBlockerCount}).`
  );

  return lines;
}

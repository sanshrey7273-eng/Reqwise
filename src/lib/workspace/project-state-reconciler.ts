import {
  computeSummaryCounts,
} from "@/lib/formatters/brief-generator";
import {
  preserveExactWithinThresholdSemantics,
  syncResolvedPageCountAcrossAcceptance,
  synchronizeApprovedClarifications,
} from "@/lib/workspace/clarification-sync";
import { collectSafeDisputedRequirementIds } from "@/lib/verification/conflict-requirement-match";
import {
  computeEvidenceCoverage,
  type EvidenceCoverageReport,
} from "@/lib/workspace/evidence-coverage";
import type {
  ProjectBrief,
  Requirement,
  SummaryCounts,
} from "@/types/analysis";
import type { WorkspaceContradictionItem } from "@/types/contradiction";
import type {
  ApprovedClarificationContext,
  BriefFieldKey,
  WorkspaceQuestion,
} from "@/types/workspace";

const INTERNAL_ARTIFACT_PATTERN =
  /\s*\(separated into an atomic requirement from\s+"[^"]*"\)\.?/gi;

export function sanitizeInternalExtractionArtifacts(text: string): string {
  return text.replace(INTERNAL_ARTIFACT_PATTERN, "").replace(/\s{2,}/g, " ").trim();
}

export function cleanRequirementForDisplay(req: Requirement): Requirement {
  const cleanTitle = sanitizeInternalExtractionArtifacts(req.title);
  const cleanDescription = sanitizeInternalExtractionArtifacts(req.description);
  const cleanExplanation = sanitizeInternalExtractionArtifacts(req.explanation);
  if (
    cleanTitle === req.title &&
    cleanDescription === req.description &&
    cleanExplanation === req.explanation
  ) {
    return req;
  }
  return {
    ...req,
    title: cleanTitle || req.title,
    description: cleanDescription || req.description,
    explanation: cleanExplanation || req.explanation,
  };
}

export function buildCurrentProjectOverview(params: {
  projectTitle: string;
  requirements: Requirement[];
  disputedIds?: Set<string>;
  openConflictCount?: number;
}): string {
  const {
    projectTitle,
    requirements,
    disputedIds = new Set<string>(),
    openConflictCount = 0,
  } = params;

  const confirmed = requirements.filter(
    (r) =>
      !disputedIds.has(r.id) &&
      r.status === "confirmed" &&
      r.category !== "exclusions"
  );
  const exclusions = requirements.filter(
    (r) =>
      !disputedIds.has(r.id) &&
      r.status === "confirmed" &&
      r.category === "exclusions"
  );
  const openItems = requirements.filter(
    (r) =>
      !disputedIds.has(r.id) &&
      (r.status === "unclear" || r.status === "missing")
  );
  const disputed = requirements.filter((r) => disputedIds.has(r.id));

  const segments: string[] = [];
  if (confirmed.length > 0) {
    segments.push(
      `Confirmed scope (${confirmed.length}): ${confirmed
        .slice(0, 6)
        .map((r) => sanitizeInternalExtractionArtifacts(r.title))
        .join("; ")}${confirmed.length > 6 ? `; +${confirmed.length - 6} more` : ""}.`
    );
  } else {
    segments.push("Confirmed scope: To be confirmed.");
  }

  if (exclusions.length > 0) {
    segments.push(
      `Exclusions (${exclusions.length}): ${exclusions
        .map((r) => sanitizeInternalExtractionArtifacts(r.title))
        .join("; ")}.`
    );
  }

  if (disputed.length > 0 || openConflictCount > 0) {
    segments.push(
      `${disputed.length} disputed requirement(s) and ${openConflictCount} open conflict(s) require human review.`
    );
  } else if (openItems.length > 0) {
    segments.push(
      `${openItems.length} item(s) still require client clarification.`
    );
  } else if (confirmed.length > 0) {
    segments.push(
      "All active extracted requirements are currently aligned and verified without pending open items."
    );
  }

  return `${projectTitle} — ${segments.join(" ")}`.slice(0, 1200);
}

export interface ReconciledProjectState {
  requirements: Requirement[];
  brief: ProjectBrief;
  filteredQuestions: WorkspaceQuestion[];
  disputedIds: Set<string>;
  summaryCounts: SummaryCounts;
  effectiveCounts: {
    confirmed: number;
    unclear: number;
    missing: number;
    disputed: number;
    total: number;
  };
  evidenceCoverage: EvidenceCoverageReport;
  warnings: string[];
}

/**
 * Single authoritative reconciliation pass shared across AI analysis, saved-project
 * hydration, clarification approvals, conflict resolutions, Copy All Output,
 * and PDF / Markdown / Excel exports.
 * Preserves manual team edits (`editedBriefFields`) and never modifies immutable source inputs.
 */
export function reconcileProjectState(params: {
  projectTitle: string;
  requirements: Requirement[];
  brief: ProjectBrief;
  editedBriefFields: BriefFieldKey[];
  questions: WorkspaceQuestion[];
  contradictions?: WorkspaceContradictionItem[];
  approvedClarifications?: ApprovedClarificationContext[];
}): ReconciledProjectState {
  const contradictions = params.contradictions ?? [];
  const prelimReqs = params.requirements.map(cleanRequirementForDisplay);
  const cleanedRequirements = prelimReqs.map((r) => {
    if (
      r.status !== "confirmed" ||
      (r.category !== "acceptance_criteria" && r.category !== "constraints")
    ) {
      return r;
    }
    let nextDesc =
      r.category === "acceptance_criteria"
        ? syncResolvedPageCountAcrossAcceptance(
            r.description,
            prelimReqs,
            contradictions
          )
        : r.description;
    nextDesc = preserveExactWithinThresholdSemantics(nextDesc, [r.evidenceQuote]);
    return nextDesc !== r.description ? { ...r, description: nextDesc } : r;
  });
  const disputedIds = collectSafeDisputedRequirementIds(
    cleanedRequirements,
    contradictions
  );
  const openConflictCount = contradictions.filter(
    (c) => c.resolutionStatus === "open"
  ).length;

  const synced = synchronizeApprovedClarifications({
    requirements: cleanedRequirements,
    brief: params.brief,
    editedBriefFields: params.editedBriefFields,
    questions: params.questions,
    approvedClarifications: params.approvedClarifications,
    disputedIds,
    contradictions,
  });

  const editedSet = new Set<BriefFieldKey>(params.editedBriefFields);
  const reconciledBrief: ProjectBrief = {
    ...synced.brief,
    confirmedScope: [...synced.brief.confirmedScope],
    functionalRequirements: [...synced.brief.functionalRequirements],
    designRequirements: [...synced.brief.designRequirements],
    constraintsAndExclusions: [...synced.brief.constraintsAndExclusions],
    openDecisions: [...synced.brief.openDecisions],
  };

  const currentOpenCount = cleanedRequirements.filter(
    (r) => !disputedIds.has(r.id) && (r.status === "unclear" || r.status === "missing")
  ).length;
  const unresolvedMatch = /\bUnresolved decisions:\s*(\d+)/i.exec(
    reconciledBrief.projectOverview
  );
  const hasStaleLegacyUnresolvedCount = Boolean(
    unresolvedMatch && Number(unresolvedMatch[1]) !== currentOpenCount
  );
  const hasClarifiedOrResolvedChanges = cleanedRequirements.some(
    (r) =>
      r.provenanceType === "clarification_answer" ||
      r.provenanceType === "human_edit"
  );
  const isCanonicalOverview =
    /\bConfirmed scope(?:\s*\(\d+\))?:/i.test(reconciledBrief.projectOverview) ||
    /\bAll active extracted requirements are currently aligned/i.test(
      reconciledBrief.projectOverview
    ) ||
    /\bTo be confirmed\b/i.test(reconciledBrief.projectOverview) ||
    reconciledBrief.projectOverview.trim().length === 0;
  const hasMisleadingAlignedClaim =
    /\baligned and verified without pending open items\b/i.test(
      reconciledBrief.projectOverview
    ) &&
    (openConflictCount > 0 || currentOpenCount > 0 || disputedIds.size > 0);

  if (
    (!editedSet.has("projectOverview") &&
      (isCanonicalOverview ||
        hasStaleLegacyUnresolvedCount ||
        hasClarifiedOrResolvedChanges ||
        openConflictCount > 0)) ||
    hasStaleLegacyUnresolvedCount ||
    hasMisleadingAlignedClaim
  ) {
    reconciledBrief.projectOverview = buildCurrentProjectOverview({
      projectTitle: params.projectTitle,
      requirements: cleanedRequirements,
      disputedIds,
      openConflictCount,
    });
  }

  let confirmed = 0;
  let unclear = 0;
  let missing = 0;
  let disputed = 0;
  for (const req of cleanedRequirements) {
    if (disputedIds.has(req.id)) {
      disputed += 1;
    } else if (req.status === "confirmed") {
      confirmed += 1;
    } else if (req.status === "unclear") {
      unclear += 1;
    } else {
      missing += 1;
    }
  }

  return {
    requirements: cleanedRequirements,
    brief: reconciledBrief,
    filteredQuestions: synced.filteredQuestions,
    disputedIds,
    summaryCounts: computeSummaryCounts(cleanedRequirements),
    effectiveCounts: {
      confirmed,
      unclear,
      missing,
      disputed,
      total: cleanedRequirements.length,
    },
    evidenceCoverage: computeEvidenceCoverage(cleanedRequirements),
    warnings: synced.manualConflictWarnings,
  };
}

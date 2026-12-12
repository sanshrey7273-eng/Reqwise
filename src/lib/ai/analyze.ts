import {
  buildVerifiedProjectSummary,
  computeSummaryCounts,
  generateProjectBrief,
} from "@/lib/formatters/brief-generator";
import { generateDeliverablesChecklist } from "@/lib/formatters/checklist-generator";
import { prioritizeClarificationQuestions } from "@/lib/formatters/question-prioritizer";
import { AnalysisResultSchema } from "@/lib/validation/analysis-schema";
import { reviewAnalysisConsistency } from "@/lib/verification/consistency-reviewer";
import { validateAndVerifyRequirements } from "@/lib/verification/requirement-validator";
import type {
  AnalysisResult,
  RawModelAnalysisOutput,
} from "@/types/analysis";

export type ModelAnalysisProvider = (
  originalRequest: string,
  projectTitle?: string
) => Promise<{ raw: RawModelAnalysisOutput; modelUsed?: string }>;

export interface AnalyzeRequestOptions {
  projectTitle?: string;
  initialWarnings?: string[];
  provider: ModelAnalysisProvider;
}

/**
 * Pure orchestration pipeline: runs AI extraction via the supplied provider,
 * applies deterministic evidence verification, ambiguity/exclusion/missing checks,
 * consistency review, builds validated brief/deliverables/questions, and enforces the final Zod contract.
 */
export async function runAnalysisPipeline(
  originalRequest: string,
  options: AnalyzeRequestOptions
): Promise<AnalysisResult> {
  const { raw } = await options.provider(
    originalRequest,
    options.projectTitle
  );

  const projectTitle = (
    options.projectTitle?.trim() ||
    raw.suggestedTitle.trim() ||
    "Untitled Project"
  ).slice(0, 120);

  const verification = validateAndVerifyRequirements(
    originalRequest,
    raw.projectTypeContext,
    raw.requirements
  );

  const initialDeliverables = generateDeliverablesChecklist(
    originalRequest,
    verification.requirements,
    raw.deliverables
  );

  const initialQuestions = prioritizeClarificationQuestions(
    verification.requirements,
    raw.clarificationQuestions
  );

  const consistency = reviewAnalysisConsistency({
    originalRequest,
    requirements: verification.requirements,
    deliverables: initialDeliverables,
    clarificationQuestions: initialQuestions,
  });

  const brief = generateProjectBrief(projectTitle, consistency.requirements);
  const projectSummary = buildVerifiedProjectSummary(
    projectTitle,
    consistency.requirements
  );
  const summaryCounts = computeSummaryCounts(consistency.requirements);

  const warnings = [
    ...(options.initialWarnings ?? []),
    ...verification.warnings,
    ...consistency.warnings,
    ...(raw.modelWarnings ?? []),
  ].filter((w, index, arr) => w.trim().length > 0 && arr.indexOf(w) === index);

  const assembled: AnalysisResult = {
    projectTitle,
    projectSummary,
    originalRequest,
    requirements: consistency.requirements,
    brief,
    deliverables: consistency.deliverables,
    clarificationQuestions: consistency.clarificationQuestions,
    analysisWarnings: warnings,
    summaryCounts,
  };

  return AnalysisResultSchema.parse(assembled);
}

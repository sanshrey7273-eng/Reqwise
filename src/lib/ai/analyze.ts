import {
  buildVerifiedProjectSummary,
  computeSummaryCounts,
  generateProjectBrief,
} from "@/lib/formatters/brief-generator";
import { generateDeliverablesChecklist } from "@/lib/formatters/checklist-generator";
import { prioritizeClarificationQuestions } from "@/lib/formatters/question-prioritizer";
import { AnalysisResultSchema } from "@/lib/validation/analysis-schema";
import { reviewAnalysisConsistency } from "@/lib/verification/consistency-reviewer";
import { detectRequirementContradictions } from "@/lib/verification/contradiction-detector";
import { validateAndVerifyRequirements } from "@/lib/verification/requirement-validator";
import type { WorkspaceContradictionItem } from "@/types/contradiction";
import type {
  AnalysisResult,
  ClientMessageItem,
  RawModelAnalysisOutput,
  Requirement,
} from "@/types/analysis";

export type ModelAnalysisProvider = (
  originalRequest: string,
  projectTitle?: string,
  context?: {
    messages?: ClientMessageItem[];
    approvedRequirements?: Requirement[];
  }
) => Promise<{ raw: RawModelAnalysisOutput; modelUsed?: string }>;

export interface AnalyzeRequestOptions {
  projectTitle?: string;
  initialWarnings?: string[];
  messages?: ClientMessageItem[];
  approvedRequirements?: Requirement[];
  existingContradictions?: WorkspaceContradictionItem[];
  semanticConflictDetectionFailed?: boolean;
  provider: ModelAnalysisProvider;
}

const SINGLE_SLOT_APPROVED_CATEGORIES = new Set<Requirement["category"]>([
  "timeline",
  "content_ownership",
  "acceptance_criteria",
  "budget",
  "responsibilities",
  "pages",
  "objective",
  "design",
]);

function normalizeWords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );
}

function overlapsTopic(a: string, b: string): boolean {
  const wordsA = normalizeWords(a);
  const wordsB = normalizeWords(b);
  if (wordsA.size === 0 || wordsB.size === 0) return false;
  let shared = 0;
  for (const w of wordsA) {
    if (wordsB.has(w)) shared += 1;
  }
  return shared / Math.min(wordsA.size, wordsB.size) >= 0.7;
}

function mergePreservingApprovedRequirements(
  extracted: Requirement[],
  approvedRequirements?: Requirement[]
): { requirements: Requirement[]; preservationWarnings: string[] } {
  if (!approvedRequirements || approvedRequirements.length === 0) {
    return { requirements: extracted, preservationWarnings: [] };
  }

  const preservationWarnings: string[] = [];
  const approvedById = new Map(approvedRequirements.map((r) => [r.id, r]));
  const result: Requirement[] = [...approvedRequirements];

  for (const item of extracted) {
    if (approvedById.has(item.id)) {
      continue;
    }

    const isVagueQualifier =
      item.status === "unclear" &&
      (item.id.startsWith("vague-") ||
        /^(?:design|timeline|usability)\s+(?:preference|expectation)/i.test(item.title));

    const vagueAlreadyResolved =
      isVagueQualifier &&
      approvedRequirements.some((approved) => {
        if (approved.status !== "confirmed") return false;
        if (approved.category === item.category && item.category !== "constraints") {
          return true;
        }
        const itemText = `${item.title} ${item.evidenceQuote ?? ""}`.toLowerCase();
        const appText = `${approved.title} ${approved.description} ${approved.evidenceQuote ?? ""}`.toLowerCase();
        const isUsabilityItem =
          /\b(?:user[\s-]?friendly|usability|navigation|clicks?)\b/i.test(itemText);
        if (
          isUsabilityItem &&
          /\b(?:usability|user[\s-]?friendly|clicks?|navigation|accessible|accessibility|responsive)\b/i.test(
            appText
          )
        ) {
          return true;
        }
        return approved.category === item.category && overlapsTopic(approved.title, item.title);
      });

    if (vagueAlreadyResolved) {
      continue;
    }

    const overlapsApproved = approvedRequirements.some(
      (approved) =>
        (SINGLE_SLOT_APPROVED_CATEGORIES.has(item.category) &&
          approved.category === item.category &&
          (item.status === "missing" ||
            (approved.status === "confirmed" &&
              item.status === "unclear" &&
              /^(design|timeline|usability)\s+(?:preference|expectation)/i.test(
                item.title
              )))) ||
        (item.status === "missing" &&
          overlapsTopic(`${approved.title} ${approved.description}`, item.title))
    );

    if (overlapsApproved) {
      continue;
    }

    const conflictsApproved = approvedRequirements.some(
      (approved) =>
        approved.category === item.category &&
        overlapsTopic(approved.title, item.title) &&
        approved.status !== item.status
    );
    if (conflictsApproved) {
      preservationWarnings.push(
        `Preserved previously approved requirement in "${item.category}" while keeping follow-up note "${item.title}" for review.`
      );
      result.push({
        ...item,
        status: "unclear",
        verificationStatus: "flagged",
        explanation: `Review alongside previously approved scope: ${item.explanation}`,
      });
      continue;
    }

    result.push(item);
  }

  return { requirements: result, preservationWarnings };
}

/**
 * Pure orchestration pipeline: runs AI extraction via the supplied provider,
 * applies deterministic per-message evidence verification, ambiguity/exclusion/missing checks,
 * preserves approved human/clarification scope, runs consistency review, builds validated
 * brief/deliverables/questions, and enforces the final Zod contract.
 */
export async function runAnalysisPipeline(
  originalRequest: string,
  options: AnalyzeRequestOptions
): Promise<AnalysisResult> {
  const { raw } = await options.provider(originalRequest, options.projectTitle, {
    messages: options.messages,
    approvedRequirements: options.approvedRequirements,
  });

  const projectTitle = (
    options.projectTitle?.trim() ||
    raw.suggestedTitle.trim() ||
    "Untitled Project"
  ).slice(0, 120);

  const verification = validateAndVerifyRequirements(
    originalRequest,
    raw.projectTypeContext,
    raw.requirements,
    {
      messages: options.messages,
      approvedRequirements: options.approvedRequirements,
    }
  );

  const merged = mergePreservingApprovedRequirements(
    verification.requirements,
    options.approvedRequirements
  );

  const combinedSourceText =
    options.messages && options.messages.length > 0
      ? options.messages.map((m) => m.body).join("\n")
      : originalRequest;

  const initialDeliverables = generateDeliverablesChecklist(
    combinedSourceText,
    merged.requirements,
    raw.deliverables
  );

  const initialQuestions = prioritizeClarificationQuestions(
    merged.requirements,
    raw.clarificationQuestions
  );

  const consistency = reviewAnalysisConsistency({
    originalRequest: combinedSourceText,
    requirements: merged.requirements,
    deliverables: initialDeliverables,
    clarificationQuestions: initialQuestions,
  });

  const brief = generateProjectBrief(projectTitle, consistency.requirements);
  const projectSummary = buildVerifiedProjectSummary(
    projectTitle,
    consistency.requirements
  );
  const summaryCounts = computeSummaryCounts(consistency.requirements);

  const effectiveMessages: ClientMessageItem[] =
    options.messages && options.messages.length > 0
      ? options.messages
      : [
          {
            id: "msg-1",
            sequenceNumber: 1,
            label: "Original Request",
            sourceType: "original_request",
            body: originalRequest,
          },
        ];

  const conflictReport = detectRequirementContradictions({
    messages: effectiveMessages,
    requirements: consistency.requirements,
    rawCandidates: raw.contradictionCandidates,
    semanticAnalysisFailed: options.semanticConflictDetectionFailed,
    existingContradictions: options.existingContradictions,
  });

  const conflictWarnings =
    conflictReport.contradictions.length > 0
      ? [
          `${conflictReport.contradictions.length} conflicting requirement(s) detected and awaiting human review in the Conflicts tab.`,
        ]
      : [];

  const warnings = [
    ...(options.initialWarnings ?? []),
    ...verification.warnings,
    ...merged.preservationWarnings,
    ...consistency.warnings,
    ...conflictReport.warnings,
    ...conflictWarnings,
    ...(raw.modelWarnings ?? []),
  ]
    .map((w) => w.trim().slice(0, 400))
    .filter((w, index, arr) => w.length > 0 && arr.indexOf(w) === index);

  const assembled: AnalysisResult = {
    projectTitle,
    projectSummary,
    originalRequest,
    ...(options.messages && options.messages.length > 0
      ? { messages: options.messages }
      : {}),
    requirements: consistency.requirements,
    brief,
    deliverables: consistency.deliverables,
    clarificationQuestions: consistency.clarificationQuestions,
    analysisWarnings: warnings,
    summaryCounts,
    contradictions: conflictReport.contradictions,
    conflictDetectionStatus: conflictReport.status,
  };

  return AnalysisResultSchema.parse(assembled);
}

import type {
  ClarificationPriority,
  ClientMessageItem,
  ProjectBrief,
  Requirement,
  RequirementCategory,
} from "@/types/analysis";
import type { ApprovedClarificationContext, WorkspaceQuestion } from "@/types/workspace";
import type {
  ConflictDetectionStatus,
  ContradictionSeverity,
  WorkspaceContradictionItem,
} from "@/types/contradiction";

export const READINESS_RULES_VERSION = "1.0" as const;

export const READINESS_DISCLAIMER =
  "This score measures how clearly the project requirements are defined. It does not guarantee project success, delivery time or development completion." as const;

export type ReadinessStatus =
  | "Insufficient Information"
  | "Analysis Incomplete"
  | "Review Required"
  | "Not Ready"
  | "Needs Clarification"
  | "Partially Ready"
  | "Ready for Development Review";

export type AnalysisCompletenessState = "complete" | "partial" | "stale";

export type ReadinessBlockerSeverity = "critical" | "important";

export type ReadinessActionType =
  | "view_requirement"
  | "review_conflict"
  | "view_evidence"
  | "ask_client"
  | "review_client_response"
  | "open_brief"
  | "view_question"
  | "reanalyze_thread";

export interface ReadinessActionLink {
  type: ReadinessActionType;
  label: string;
  targetId?: string | null;
  messageId?: string | null;
  evidenceStart?: number | null;
  evidenceEnd?: number | null;
}

export interface ReadinessSuggestedQuestion {
  question: string;
  priority: ClarificationPriority;
  reason: string;
}

export interface ReadinessBlocker {
  id: string;
  code: string;
  title: string;
  severity: ReadinessBlockerSeverity;
  category: string;
  reason: string;
  whyItBlocks: string;
  sourceRequirementIds: string[];
  sourceConflictIds: string[];
  relatedQuestionIds: string[];
  actions: ReadinessActionLink[];
  suggestedQuestion?: ReadinessSuggestedQuestion;
}

export type ReadinessCategoryKey =
  | "objective"
  | "scope"
  | "pages"
  | "features"
  | "design"
  | "content_ownership"
  | "timeline"
  | "budget"
  | "constraints"
  | "responsibilities"
  | "acceptance_criteria";

export interface ReadinessCategoryItem {
  key: ReadinessCategoryKey;
  label: string;
  sourceCategories: RequirementCategory[];
  isApplicable: boolean;
  score: number | null;
  statusLabel:
    | "Not Applicable"
    | "Clear"
    | "Needs Clarification"
    | "Missing Key Info"
    | "Has Conflict";
  counts: {
    confirmed: number;
    unclear: number;
    missing: number;
    disputed: number;
    total: number;
  };
  explanation: string;
  primaryRequirementId: string | null;
}

export interface ReadinessCapReason {
  code: string;
  maxScore: number;
  reason: string;
  applied: boolean;
}

export interface ReadinessRecommendation {
  id: string;
  rank: number;
  priority: "critical" | "high" | "medium" | "low";
  category: string;
  title: string;
  reason: string;
  scoreImprovementPreview: string | null;
  action: ReadinessActionLink;
  suggestedQuestion?: ReadinessSuggestedQuestion;
}

export interface ReadinessSummaryCounts {
  confirmed: number;
  unclear: number;
  missing: number;
  disputed: number;
  total: number;
}

export interface ReadinessReport {
  rulesVersion: string;
  score: number;
  baseScore: number;
  status: ReadinessStatus;
  counts: ReadinessSummaryCounts;
  openConflictCount: number;
  openConflictsBySeverity: Record<ContradictionSeverity, number>;
  criticalBlockerCount: number;
  importantBlockerCount: number;
  pendingClientResponsesCount: number;
  analysisCompleteness: AnalysisCompletenessState;
  completenessReasons: string[];
  appliedCap: ReadinessCapReason | null;
  activeCaps: ReadinessCapReason[];
  calculationSteps: string[];
  blockers: ReadinessBlocker[];
  categories: ReadinessCategoryItem[];
  recommendations: ReadinessRecommendation[];
  disclaimer: string;
}

export interface ReadinessCalculationInput {
  projectTitle?: string;
  originalRequest?: string;
  requirements: Requirement[];
  contradictions?: WorkspaceContradictionItem[];
  brief?: Partial<ProjectBrief> | null;
  questions?: Array<
    Pick<
      WorkspaceQuestion,
      "id" | "requirementId" | "question" | "priority" | "reason"
    >
  >;
  messages?: Array<Pick<ClientMessageItem, "id" | "analysisStatus">>;
  approvedClarifications?: ApprovedClarificationContext[];
  conflictDetectionStatus?: ConflictDetectionStatus;
  analysisWarnings?: string[];
  pendingSubmittedSessionsCount?: number;
  isThreadStale?: boolean;
}

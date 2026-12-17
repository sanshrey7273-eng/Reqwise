import type {
  AnalysisResult,
  ClarificationPriority,
  ClientMessageItem,
  ProjectBrief,
  Requirement,
  RequirementCategory,
  VerificationStatus,
} from "@/types/analysis";
import type { RequirementProvenanceType } from "@/types/clarification";
import type {
  ContradictionResolutionAction,
  ContradictionSeverity,
  WorkspaceContradictionItem,
} from "@/types/contradiction";
import type {
  ReadinessBlocker,
  ReadinessCategoryItem,
  ReadinessRecommendation,
  ReadinessReport,
} from "@/types/readiness";
import type {
  ApprovedClarificationContext,
  BriefFieldKey,
  WorkspaceDeliverable,
  WorkspaceQuestion,
} from "@/types/workspace";

export type ExportFormatKind = "pdf" | "markdown" | "excel";

export type ExportSourceLabel =
  | "Original Request"
  | "Client Follow-Up"
  | "Approved Client Answer"
  | "Reviewed Decision"
  | "Manual Addition";

export interface ExportRequirementEntry {
  serial: number;
  title: string;
  description: string;
  categoryLabel: string;
  category: RequirementCategory;
  status: "confirmed" | "unclear" | "missing" | "disputed";
  verificationStatus: VerificationStatus;
  sourceLabel: ExportSourceLabel;
  explanation: string;
  isManuallyEdited: boolean;
  provenanceType: RequirementProvenanceType;
}

export interface ExportOpenDecisionRow {
  priority: "High" | "Medium" | "Low";
  decisionRequired: string;
  whyItMatters: string;
  categoryLabel: string;
}

export interface ExportResponsibilityRow {
  responsibility: string;
  assignedTo: string;
  status: "Confirmed" | "To Be Confirmed" | "Edited by Team";
}

export interface ExportDeliverableEntry {
  serial: number;
  title: string;
  isCompleted: boolean;
  sourceLabel: ExportSourceLabel;
  isEdited: boolean;
  awaitingConflictReview: boolean;
}

export interface ExportQuestionEntry {
  priority: ClarificationPriority;
  priorityLabel: "High" | "Medium" | "Low";
  question: string;
  reason: string;
  sourceLabel: "AI Clarification" | "Edited by Team" | "Manual Addition";
}

export interface ExportApprovedDecisionEntry {
  questionText: string;
  answerText: string;
  approvedAtDisplay: string | null;
}

export interface ExportActiveConflictEntry {
  subject: string;
  severityLabel: string;
  earlierSummary: string;
  laterSummary: string;
  reason: string;
  requiredDecision: string;
  statusLabel: "Open";
}

export interface ExportReviewedConflictDecisionEntry {
  subject: string;
  actionLabel: string;
  approvedOutcome: string;
  reason: string;
  resolvedAtDisplay: string | null;
}

export interface ExportTimelineBudgetSummary {
  timeline: string;
  timelineEdited: boolean;
  timelineHasConflict: boolean;
  budget: string;
  budgetHasConflict: boolean;
  scheduleConstraints: string[];
}

export interface ExportDocument {
  projectTitle: string;
  shortTitle: string;
  documentType: "Project Brief";
  exportDateIso: string;
  exportDateDisplay: string;
  reviewStatusLabel: string;
  isDraft: boolean;
  isSavedProject: boolean;
  scopeRevisionLabel: string;
  projectOverview: string;
  projectOverviewEdited: boolean;
  projectObjective: string;
  projectObjectiveEdited: boolean;

  readiness: ReadinessReport;
  readinessSummaryText: string;
  categoryBreakdown: ReadinessCategoryItem[];
  criticalBlockers: ReadinessBlocker[];
  recommendedActions: ReadinessRecommendation[];

  confirmedRequirements: ExportRequirementEntry[];
  unclearRequirements: ExportRequirementEntry[];
  missingRequirements: ExportRequirementEntry[];
  disputedRequirements: ExportRequirementEntry[];

  functionalRequirements: string[];
  designAndTechnicalRequirements: string[];
  technicalConstraints: string[];
  explicitExclusions: string[];
  timelineAndBudget: ExportTimelineBudgetSummary;

  responsibilitiesRows: ExportResponsibilityRow[];
  contentOwnershipSummary: string;
  contentOwnershipEdited: boolean;

  deliverables: ExportDeliverableEntry[];
  acceptanceCriteria: string;
  acceptanceCriteriaConfirmed: boolean;
  acceptanceCriteriaEdited: boolean;

  openDecisions: ExportOpenDecisionRow[];
  clientQuestions: ExportQuestionEntry[];
  approvedClientDecisions: ExportApprovedDecisionEntry[];
  activeConflicts: ExportActiveConflictEntry[];
  reviewedConflictDecisions: ExportReviewedConflictDecisionEntry[];

  analysisCompletenessState: ReadinessReport["analysisCompleteness"];
  completenessReasons: string[];
  discrepancyWarnings: string[];
  disclaimers: string[];
}

export interface ExportSourceSnapshot {
  projectTitle: string;
  projectSummary: string;
  originalRequest: string;
  requirements: Requirement[];
  brief: ProjectBrief;
  editedBriefFields: BriefFieldKey[];
  deliverables: WorkspaceDeliverable[];
  questions: WorkspaceQuestion[];
  messages?: ClientMessageItem[];
  contradictions?: WorkspaceContradictionItem[];
  approvedClarifications?: ApprovedClarificationContext[];
  conflictDetectionStatus?: AnalysisResult["conflictDetectionStatus"];
  analysisWarnings?: string[];
  pendingSubmittedSessionsCount?: number;
  isThreadStale?: boolean;
  isSavedProject?: boolean;
  hasUnsavedEdits?: boolean;
  scopeRevision?: number;
  exportedAtIso?: string;
}

export type { ContradictionResolutionAction, ContradictionSeverity };

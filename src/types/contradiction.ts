export type ContradictionCategory =
  | "timeline"
  | "budget"
  | "project_scope"
  | "functional_requirements"
  | "technical_requirements"
  | "deliverables"
  | "content_ownership"
  | "acceptance_criteria"
  | "other";

export type ContradictionSubtype =
  | "deadline"
  | "feature"
  | "inclusion_exclusion"
  | "budget"
  | "numerical_constraint"
  | "platform"
  | "design"
  | "ownership"
  | "technical_constraint"
  | "other";

export type ConflictDetectionStatus = "complete" | "partial";

export type ContradictionSeverity = "critical" | "high" | "medium" | "low";

export type ContradictionPriorityLevel = "HIGH" | "MEDIUM" | "LOW";

export type ContradictionDetectionMethod = "ai" | "rule" | "hybrid";

export type ContradictionResolutionStatus =
  | "open"
  | "resolved"
  | "dismissed"
  | "superseded";

export type ContradictionResolutionAction =
  | "accept_earlier"
  | "accept_later"
  | "accept_revised"
  | "manual_clarified"
  | "request_clarification"
  | "dismiss_false_positive"
  | "superseded_by_reanalysis";

export type ContradictionEvidenceRole = "earlier" | "later" | "supporting";

export type ContradictionEvidenceSourceType =
  | "client_message"
  | "clarification_answer";

export const PERMITTED_CONTRADICTION_TRANSITIONS: Record<
  ContradictionResolutionStatus,
  readonly ContradictionResolutionStatus[]
> = {
  open: ["resolved", "dismissed", "superseded"],
  resolved: [],
  dismissed: [],
  superseded: [],
} as const;

export interface ContradictionEvidenceRef {
  id?: string;
  role: ContradictionEvidenceRole;
  sourceType: ContradictionEvidenceSourceType;
  messageId: string | null;
  answerId: string | null;
  requirementEvidenceId?: string | null;
  relevantRequirementId?: string | null;
  relevantSourceRequirementId?: string | null;
  sourceSequence: number | null;
  sourceLabel: string;
  evidenceQuote: string;
  evidenceStart: number | null;
  evidenceEnd: number | null;
  sortOrder?: number;
}

export interface WorkspaceContradictionItem {
  id: string;
  dedupeKey: string;
  affectedRequirementId?: string | null;
  affectedSourceRequirementId: string | null;
  category: ContradictionCategory;
  subtype: ContradictionSubtype;
  title: string;
  explanation: string;
  impactSummary: string;
  severity: ContradictionSeverity;
  severityReason: string;
  suggestedQuestion: string;
  detectionMethod: ContradictionDetectionMethod;
  detectedAt?: string;
  detectedScopeRevision?: number;
  resolutionStatus: ContradictionResolutionStatus;
  resolutionAction: ContradictionResolutionAction | null;
  resolutionExplanation: string | null;
  resolutionValue: Record<string, unknown> | null;
  resolvedAt: string | null;
  resolvedBy?: string | null;
  linkedQuestionId?: string | null;
  evidence: ContradictionEvidenceRef[];
}

export interface RawModelContradictionEvidenceRef {
  messageId: string;
  evidenceQuote: string;
}

export interface RawModelContradictionCandidate {
  id: string;
  category: ContradictionCategory;
  subtype?: ContradictionSubtype;
  title: string;
  explanation: string;
  impactSummary?: string;
  severity: ContradictionSeverity;
  severityReason?: string;
  suggestedQuestion?: string;
  affectedRequirementId?: string | null;
  sourceA: RawModelContradictionEvidenceRef;
  sourceB: RawModelContradictionEvidenceRef;
}

export interface ContradictionEvidenceRecord {
  id: string;
  projectId: string;
  contradictionId: string;
  role: ContradictionEvidenceRole;
  sourceType: ContradictionEvidenceSourceType;
  messageId: string | null;
  answerId: string | null;
  requirementEvidenceId: string | null;
  relevantRequirementId: string | null;
  relevantSourceRequirementId: string | null;
  sourceSequence: number | null;
  sourceLabel: string;
  evidenceQuote: string;
  evidenceStart: number | null;
  evidenceEnd: number | null;
  sortOrder: number;
  createdAt: string;
}

export interface StageContradictionEvidenceInput {
  role: ContradictionEvidenceRole;
  sourceType: ContradictionEvidenceSourceType;
  messageId?: string | null;
  answerId?: string | null;
  requirementEvidenceId?: string | null;
  relevantSourceRequirementId?: string | null;
  sourceSequence?: number | null;
  sourceLabel: string;
  evidenceQuote: string;
  evidenceStart?: number | null;
  evidenceEnd?: number | null;
}

export interface RequirementContradictionRecord {
  id: string;
  projectId: string;
  affectedRequirementId: string | null;
  affectedSourceRequirementId: string | null;
  category: ContradictionCategory;
  title: string;
  explanation: string;
  severity: ContradictionSeverity;
  detectionMethod: ContradictionDetectionMethod;
  detectedAt: string;
  detectedScopeRevision: number;
  dedupeKey: string;
  resolutionStatus: ContradictionResolutionStatus;
  resolutionAction: ContradictionResolutionAction | null;
  resolutionExplanation: string | null;
  resolutionValue: Record<string, unknown> | null;
  resolvedAt: string | null;
  resolvedBy: string | null;
  createdAt: string;
  updatedAt: string;
  evidence: ContradictionEvidenceRecord[];
}

export interface StageRequirementContradictionInput {
  dedupeKey: string;
  affectedSourceRequirementId?: string | null;
  category: ContradictionCategory;
  title: string;
  explanation: string;
  severity: ContradictionSeverity;
  detectionMethod: ContradictionDetectionMethod;
  metadata?: Record<string, unknown> | null;
  evidence: StageContradictionEvidenceInput[];
}

export interface ResolveContradictionInput {
  contradictionId: string;
  expectedScopeRevision: number;
  resolutionStatus: Exclude<ContradictionResolutionStatus, "open">;
  resolutionAction: ContradictionResolutionAction;
  resolutionExplanation?: string | null;
  resolutionValue?: Record<string, unknown> | null;
}

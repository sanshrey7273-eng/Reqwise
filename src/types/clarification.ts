import type { ClarificationPriority, RequirementStatus } from "@/types/analysis";

export type RequirementProvenanceType =
  | "original_request"
  | "client_message"
  | "clarification_answer"
  | "human_edit";

export type ClarificationSessionStatus =
  | "active"
  | "submitted"
  | "revoked"
  | "expired";

export type ClarificationAnswerStatus =
  | "answered"
  | "needs_discussion"
  | "not_applicable";

export type ProposalTargetType = "requirement" | "brief_field" | "deliverable";

export type ProposalReviewStatus = "pending" | "approved" | "rejected";

export interface ClarificationSessionRecord {
  id: string;
  projectId: string;
  status: ClarificationSessionStatus;
  clientLabel: string | null;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  submittedAt: string | null;
  revokedAt: string | null;
}

export interface ClarificationSessionQuestionRecord {
  id: string;
  sessionId: string;
  projectId: string;
  stableQuestionId: string;
  sourceQuestionId: string | null;
  targetRequirementId: string | null;
  targetSourceRequirementId: string | null;
  questionText: string;
  priority: ClarificationPriority;
  reason: string;
  isRequired: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface ClarificationAnswerRecord {
  id: string;
  sessionId: string;
  sessionQuestionId: string;
  projectId: string;
  answerStatus: ClarificationAnswerStatus;
  answerText: string | null;
  submittedAt: string;
}

export interface ProposalEvidenceProvenance {
  provenanceType: RequirementProvenanceType;
  sourceAnswerId: string;
  sessionId: string;
  sessionQuestionId?: string;
  stableQuestionId?: string;
  evidenceQuote?: string | null;
}

export interface RequirementChangeProposalRecord {
  id: string;
  projectId: string;
  sessionId: string;
  sourceAnswerId: string;
  targetType: ProposalTargetType;
  targetIdentifier: string;
  targetRequirementId: string | null;
  previousValue: Record<string, unknown>;
  proposedValue: Record<string, unknown>;
  proposedStatus: RequirementStatus | null;
  evidenceProvenance: ProposalEvidenceProvenance;
  explanation: string;
  baseScopeRevision: number;
  reviewStatus: ProposalReviewStatus;
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
}

export interface CreateClarificationSessionQuestionInput {
  stableQuestionId: string;
  targetSourceRequirementId?: string | null;
  questionText: string;
  priority: ClarificationPriority;
  reason?: string;
  isRequired?: boolean;
}

export interface CreateClarificationSessionInput {
  projectId: string;
  tokenHash: string;
  expiresAt: string;
  clientLabel?: string | null;
  questions: CreateClarificationSessionQuestionInput[];
}

export interface SubmitClarificationAnswerItemInput {
  sessionQuestionId: string;
  answerStatus: ClarificationAnswerStatus;
  answerText?: string | null;
}

export type ClarificationExpiryDays = 1 | 3 | 7 | 14 | 30;

export interface ClarificationSessionDto {
  id: string;
  projectId: string;
  clientLabel: string | null;
  status: ClarificationSessionStatus;
  questionCount: number;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  submittedAt: string | null;
  revokedAt: string | null;
}

export interface CreateProjectSessionQuestionPayload {
  stableQuestionId: string;
  questionText: string;
  isRequired: boolean;
}

export interface CreateProjectClarificationSessionPayload {
  clientLabel?: string | null;
  expiryDays: ClarificationExpiryDays;
  questions: CreateProjectSessionQuestionPayload[];
}

export interface CreateProjectClarificationSessionResponse {
  session: ClarificationSessionDto;
  shareUrl: string;
  isLocalOnly: boolean;
  publicFormReady: boolean;
  questionnaireReady?: boolean;
  submissionReady?: boolean;
  notice: string;
}

export interface PublicClarificationQuestionDto {
  id: string;
  questionText: string;
  priority: ClarificationPriority;
  isRequired: boolean;
  sortOrder: number;
}

export interface PublicClarificationActiveResponse {
  status: "active";
  questionnaireReady: true;
  submissionReady: true;
  projectTitle: string;
  clientLabel: string | null;
  expiresAt: string;
  questions: PublicClarificationQuestionDto[];
}

export interface PublicClarificationUnavailableResponse {
  status: "expired" | "revoked" | "submitted";
  code:
    | "SESSION_EXPIRED"
    | "SESSION_REVOKED"
    | "SESSION_ALREADY_SUBMITTED";
  error: string;
  expiresAt?: string;
  questionnaireReady: false;
  submissionReady: false;
}

export interface PublicClarificationInvalidResponse {
  status: "error";
  code:
    | "INVALID_CLARIFICATION_LINK"
    | "RATE_LIMIT_EXCEEDED"
    | "SERVICE_UNAVAILABLE"
    | "RATE_LIMITER_UNAVAILABLE";
  error: string;
  questionnaireReady: false;
  submissionReady: false;
}

export type PublicClarificationLookupResponse =
  | PublicClarificationActiveResponse
  | PublicClarificationUnavailableResponse
  | PublicClarificationInvalidResponse;

export interface PublicClarificationAnswerDraft {
  answerStatus: ClarificationAnswerStatus | null;
  answerText: string;
}

export interface PublicClarificationFormProgress {
  totalCount: number;
  requiredCount: number;
  addressedCount: number;
  addressedRequiredCount: number;
}

export interface PublicClarificationFormValidationResult {
  valid: boolean;
  errorsByQuestionId: Record<string, string>;
  formError: string | null;
  payloadAnswers: SubmitClarificationAnswerItemInput[];
  progress: PublicClarificationFormProgress;
}

export interface SubmitPublicClarificationSuccessResponse {
  submitted: true;
  status: "submitted";
  answerCount: number;
  submittedAt: string;
}

export interface ClarificationSessionDetailAnswerDto {
  id: string;
  answerStatus: ClarificationAnswerStatus;
  answerText: string | null;
  submittedAt: string;
}

export interface ClarificationSessionDetailQuestionDto {
  id: string;
  stableQuestionId: string;
  targetSourceRequirementId: string | null;
  questionText: string;
  priority: ClarificationPriority;
  isRequired: boolean;
  sortOrder: number;
  answer: ClarificationSessionDetailAnswerDto | null;
}

export interface ClarificationSessionDetailDto {
  session: ClarificationSessionDto;
  questions: ClarificationSessionDetailQuestionDto[];
  proposals: RequirementChangeProposalRecord[];
}

export interface GenerateClarificationProposalsResponse {
  createdCount: number;
  proposals: RequirementChangeProposalRecord[];
  warnings: string[];
}

export interface ReviewClarificationProposalsResponse {
  reviewedCount: number;
  decision: ProposalReviewStatus;
  newScopeRevision: number;
  proposals: RequirementChangeProposalRecord[];
}

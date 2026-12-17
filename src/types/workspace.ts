import type {
  AnalysisResult,
  ClarificationQuestion,
  DeliverableItem,
  ProjectBrief,
} from "@/types/analysis";

export type WorkspaceTab =
  | "readiness"
  | "requirements"
  | "conflicts"
  | "brief"
  | "deliverables"
  | "questions";

export type BriefFieldKey = keyof ProjectBrief;

export interface WorkspaceDeliverable extends DeliverableItem {
  source: "ai" | "manual";
  isEdited?: boolean;
}

export interface WorkspaceQuestion extends ClarificationQuestion {
  stableQuestionId?: string;
  source: "ai" | "manual";
  isEdited?: boolean;
}

export interface EditableBriefState {
  draft: ProjectBrief;
  editedFields: BriefFieldKey[];
}

export interface ApprovedClarificationContext {
  answerId: string;
  stableQuestionId: string | null;
  targetSourceRequirementId: string | null;
  questionText: string;
  answerText: string;
  approvedAt?: string | null;
}

export interface WorkspaceAnalysisSession {
  originalResult: AnalysisResult;
  briefState: EditableBriefState;
  deliverables: WorkspaceDeliverable[];
  questions: WorkspaceQuestion[];
  approvedClarifications?: ApprovedClarificationContext[];
  pendingSubmittedSessionsCount?: number;
}

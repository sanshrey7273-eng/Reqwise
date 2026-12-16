import type {
  AnalysisResult,
  ClarificationQuestion,
  DeliverableItem,
  ProjectBrief,
} from "@/types/analysis";

export type WorkspaceTab =
  | "requirements"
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

export interface WorkspaceAnalysisSession {
  originalResult: AnalysisResult;
  briefState: EditableBriefState;
  deliverables: WorkspaceDeliverable[];
  questions: WorkspaceQuestion[];
}

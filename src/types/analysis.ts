import type { RequirementProvenanceType } from "@/types/clarification";

export type RequirementStatus = "confirmed" | "unclear" | "missing";

export type VerificationStatus =
  | "verified"
  | "flagged"
  | "rejected"
  | "not_applicable";

export type RequirementCategory =
  | "objective"
  | "project_type"
  | "scope"
  | "pages"
  | "features"
  | "design"
  | "content_ownership"
  | "timeline"
  | "budget"
  | "constraints"
  | "responsibilities"
  | "acceptance_criteria"
  | "exclusions";

export type ClarificationPriority = "HIGH" | "MEDIUM" | "LOW";

export type ProjectTypeContext =
  | "website"
  | "web_app"
  | "ecommerce"
  | "portfolio"
  | "mobile_app"
  | "api_backend"
  | "other";

export interface Requirement {
  id: string;
  category: RequirementCategory;
  title: string;
  description: string;
  status: RequirementStatus;
  evidenceQuote: string | null;
  evidenceStart: number | null;
  evidenceEnd: number | null;
  verificationStatus: VerificationStatus;
  explanation: string;
  provenanceType?: RequirementProvenanceType;
  sourceAnswerId?: string | null;
  approvedAt?: string | null;
}

export interface ClarificationQuestion {
  id: string;
  requirementId: string;
  question: string;
  priority: ClarificationPriority;
  reason: string;
}

export interface DeliverableItem {
  id: string;
  requirementId: string;
  title: string;
  isCompleted: boolean;
}

export interface ProjectBrief {
  projectOverview: string;
  objective: string;
  confirmedScope: string[];
  functionalRequirements: string[];
  designRequirements: string[];
  constraintsAndExclusions: string[];
  timeline: string;
  responsibilities: string;
  contentOwnership: string;
  acceptanceCriteria: string;
  openDecisions: string[];
}

export interface SummaryCounts {
  confirmed: number;
  unclear: number;
  missing: number;
  total: number;
}

export interface AnalysisResult {
  projectTitle: string;
  projectSummary: string;
  originalRequest: string;
  requirements: Requirement[];
  brief: ProjectBrief;
  deliverables: DeliverableItem[];
  clarificationQuestions: ClarificationQuestion[];
  analysisWarnings: string[];
  summaryCounts: SummaryCounts;
}

export interface RawModelRequirement {
  id: string;
  category: RequirementCategory;
  title: string;
  description: string;
  status: RequirementStatus;
  evidenceQuote: string | null;
  isExplicitExclusion?: boolean;
  explanation: string;
}

export interface RawModelDeliverable {
  id: string;
  requirementId: string;
  title: string;
}

export interface RawModelQuestion {
  id: string;
  requirementId: string;
  question: string;
  priority: ClarificationPriority;
  reason: string;
}

export interface RawModelAnalysisOutput {
  suggestedTitle: string;
  projectTypeContext: ProjectTypeContext;
  requirements: RawModelRequirement[];
  deliverables: RawModelDeliverable[];
  clarificationQuestions: RawModelQuestion[];
  modelWarnings?: string[];
}

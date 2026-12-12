import type { AnalysisResult, ProjectBrief } from "@/types/analysis";
import type {
  BriefFieldKey,
  WorkspaceDeliverable,
  WorkspaceQuestion,
} from "@/types/workspace";

const BRIEF_SECTION_LABELS: Array<{ key: BriefFieldKey; label: string }> = [
  { key: "projectOverview", label: "Project Overview" },
  { key: "objective", label: "Objective" },
  { key: "confirmedScope", label: "Confirmed Scope" },
  { key: "functionalRequirements", label: "Functional Requirements" },
  { key: "designRequirements", label: "Design Requirements" },
  { key: "constraintsAndExclusions", label: "Constraints & Exclusions" },
  { key: "timeline", label: "Timeline" },
  { key: "responsibilities", label: "Responsibilities" },
  { key: "contentOwnership", label: "Content Ownership" },
  { key: "acceptanceCriteria", label: "Acceptance Criteria" },
  { key: "openDecisions", label: "Open Decisions (To Be Clarified)" },
];

export function formatBriefForCopy(
  projectTitle: string,
  brief: ProjectBrief,
  editedFields: BriefFieldKey[] = []
): string {
  const editedSet = new Set(editedFields);
  const lines: string[] = [
    `PROJECT BRIEF — ${projectTitle}`,
    "========================================",
    "",
  ];

  for (const { key, label } of BRIEF_SECTION_LABELS) {
    const editedTag = editedSet.has(key) ? " [Edited by user]" : "";
    const value = brief[key];
    lines.push(`${label}${editedTag}:`);
    if (Array.isArray(value)) {
      const items = value.length > 0 ? value : ["To be confirmed"];
      for (const item of items) {
        lines.push(`- ${item}`);
      }
    } else {
      lines.push(value.trim() || "To be confirmed");
    }
    lines.push("");
  }

  return lines.join("\n").trim();
}

export function formatChecklistForCopy(
  projectTitle: string,
  deliverables: WorkspaceDeliverable[]
): string {
  const completedCount = deliverables.filter((d) => d.isCompleted).length;
  const lines: string[] = [
    `DELIVERABLES CHECKLIST — ${projectTitle} (${completedCount}/${deliverables.length} completed)`,
    "========================================",
  ];

  if (deliverables.length === 0) {
    lines.push("No confirmed deliverables yet. Clarify open requirements first.");
    return lines.join("\n");
  }

  for (const item of deliverables) {
    const check = item.isCompleted ? "[x]" : "[ ]";
    const originTag =
      item.source === "manual"
        ? "[Manual item]"
        : item.isEdited
          ? "[Source-backed, edited]"
          : "[Source-backed]";
    lines.push(`${check} ${item.title} ${originTag}`);
  }

  return lines.join("\n");
}

export function formatSingleQuestionForCopy(q: WorkspaceQuestion): string {
  const sourceTag =
    q.source === "manual"
      ? " [Manual]"
      : q.isEdited
        ? " [Edited]"
        : "";
  return `[${q.priority}]${sourceTag} ${q.question}\nReason: ${q.reason}`;
}

export function formatQuestionsForCopy(
  projectTitle: string,
  questions: WorkspaceQuestion[]
): string {
  const lines: string[] = [
    `CLIENT CLARIFICATION QUESTIONS — ${projectTitle}`,
    "========================================",
  ];

  if (questions.length === 0) {
    lines.push("No open clarification questions.");
    return lines.join("\n");
  }

  const priorities: Array<"HIGH" | "MEDIUM" | "LOW"> = ["HIGH", "MEDIUM", "LOW"];
  let num = 1;

  for (const priority of priorities) {
    const group = questions.filter((q) => q.priority === priority);
    if (group.length === 0) continue;
    lines.push("");
    lines.push(`${priority} PRIORITY:`);
    for (const q of group) {
      const originTag =
        q.source === "manual"
          ? " [Manual]"
          : q.isEdited
            ? " [Edited]"
            : "";
      lines.push(`${num}. ${q.question}${originTag}`);
      lines.push(`   Why it matters: ${q.reason}`);
      num += 1;
    }
  }

  return lines.join("\n").trim();
}

export function formatCompleteAnalysisForCopy(params: {
  result: AnalysisResult;
  brief: ProjectBrief;
  editedBriefFields: BriefFieldKey[];
  deliverables: WorkspaceDeliverable[];
  questions: WorkspaceQuestion[];
}): string {
  const { result, brief, editedBriefFields, deliverables, questions } = params;
  const { confirmed, unclear, missing } = result.summaryCounts;

  const parts: string[] = [
    `REQWISE REQUIREMENT ANALYSIS — ${result.projectTitle}`,
    "========================================",
    `Summary: ${confirmed} Confirmed | ${unclear} Unclear | ${missing} Missing`,
    "",
    "ORIGINAL CLIENT REQUEST (UNTOUCHED):",
    result.originalRequest,
    "",
    formatBriefForCopy(result.projectTitle, brief, editedBriefFields),
    "",
    formatChecklistForCopy(result.projectTitle, deliverables),
    "",
    formatQuestionsForCopy(result.projectTitle, questions),
  ];

  if (result.analysisWarnings.length > 0) {
    parts.push("");
    parts.push("VERIFICATION WARNINGS:");
    for (const warning of result.analysisWarnings) {
      parts.push(`- ${warning}`);
    }
  }

  return parts.join("\n");
}
